import "server-only";
import { BlobError, BlobNotFoundError, BlobPreconditionFailedError, get, head, put } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { z, type ZodType } from "zod";
import { bookingInputSchema, bookingPatchSchema, bookingSchema } from "./bookings-schema";
import {
  findOverlap,
  getOfficeNow,
  shiftDate,
  validateBookableTime,
  type Booking,
  type BookingInput,
} from "./bookings";

const DEMO_BOOKINGS = [
  { day: 0, start: "10:00", end: "10:45", title: "Планирование недели" },
  { day: 0, start: "12:00", end: "13:00", title: "Встреча команды" },
  { day: 0, start: "15:30", end: "16:30", title: "Ревью макетов" },
  { day: 1, start: "09:30", end: "10:15", title: "Синхронизация команды" },
  { day: 1, start: "11:00", end: "12:00", title: "Обсуждение проекта" },
  { day: 1, start: "14:00", end: "15:00", title: "Встреча с дизайнером" },
];

const STORE_PATH = "bookings.json";
const WRITE_ATTEMPTS = 5;
const storedBookingsSchema = z.array(bookingSchema);

const processGlobal: typeof globalThis & {
  madmaxBookingStore?: Map<string, Booking>;
} = globalThis;

type BookingErrorStatus = 400 | 404 | 409 | 503;

interface SharedStore {
  bookings: Map<string, Booking>;
  etag: string;
}

export class BookingStoreError extends Error {
  constructor(readonly status: BookingErrorStatus, message: string) {
    super(message);
    this.name = "BookingStoreError";
  }
}

function buildStore(): Map<string, Booking> {
  const { date } = getOfficeNow();
  const store = new Map<string, Booking>();

  for (const { day, ...input } of DEMO_BOOKINGS) {
    const id = randomUUID();
    store.set(id, { ...input, id, date: shiftDate(date, day) });
  }

  return store;
}

function getStore(): Map<string, Booking> {
  return (processGlobal.madmaxBookingStore ??= buildStore());
}

function getStorageToken(): string | undefined {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token && process.env.VERCEL_ENV === "production") {
    throw new BookingStoreError(503, "Хранилище бронирований недоступно.");
  }
  return token;
}

async function readSharedStore(token: string): Promise<SharedStore | null> {
  const result = await get(STORE_PATH, { access: "private", token, useCache: false });
  if (!result) return null;
  if (result.statusCode !== 200) throw new Error("Unexpected booking storage response");

  const payload: unknown = await new Response(result.stream).json();
  const bookings = storedBookingsSchema.parse(payload);
  return { bookings: new Map(bookings.map((booking) => [booking.id, booking])), etag: result.blob.etag };
}

function putSharedStore(token: string, bookings: Map<string, Booking>, etag?: string) {
  return put(STORE_PATH, JSON.stringify([...bookings.values()]), {
    access: "private",
    token,
    contentType: "application/json",
    allowOverwrite: etag !== undefined,
    ifMatch: etag,
  });
}

async function getSharedStore(token: string, forWrite = false): Promise<SharedStore> {
  // Blob metadata provides the canonical ETag for writes even when GET compresses the JSON.
  // Read it first so an intervening overwrite forces the following conditional write to retry.
  const version = forWrite ? await head(STORE_PATH, { token }).catch((error: unknown) => {
    if (error instanceof BlobNotFoundError) return null;
    throw error;
  }) : null;
  const current = await readSharedStore(token);
  if (current) return { bookings: current.bookings, etag: version?.etag ?? current.etag };

  // If two requests initialize storage at once, only one may create the blob.
  const bookings = buildStore();
  try {
    const created = await putSharedStore(token, bookings);
    return { bookings, etag: created.etag };
  } catch (error) {
    if (!(error instanceof BlobError)) throw error;
    const initialized = await readSharedStore(token);
    if (!initialized) throw error;
    return initialized;
  }
}

async function mutateBookings<T>(update: (bookings: Map<string, Booking>) => T): Promise<T> {
  const token = getStorageToken();
  if (!token) return update(getStore());

  for (let attempt = 0; attempt < WRITE_ATTEMPTS; attempt++) {
    const { bookings, etag } = await getSharedStore(token, true);
    const result = update(bookings);
    try {
      await putSharedStore(token, bookings, etag);
      return result;
    } catch (error) {
      if (!(error instanceof BlobPreconditionFailedError)) throw error;
    }
  }
  throw new BookingStoreError(503, "Расписание обновляется. Повторите попытку.");
}

function parseInput<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new BookingStoreError(400, result.error.issues[0]?.message ?? "Проверьте данные бронирования.");
  }
  return result.data;
}

function saveBooking(store: Map<string, Booking>, id: string, input: BookingInput): Booking {
  const pastError = validateBookableTime(input);
  if (pastError) {
    throw new BookingStoreError(400, pastError);
  }

  const overlap = findOverlap([...store.values()], input, id);
  if (overlap) {
    throw new BookingStoreError(409, `Переговорная уже занята с ${overlap.start} до ${overlap.end}. Выберите другой интервал.`);
  }

  const { title, ...schedule } = input;
  const booking = { id, ...schedule, ...(title ? { title } : {}) };
  store.set(id, booking);
  return booking;
}

export async function listBookings(date: string): Promise<Booking[]> {
  const token = getStorageToken();
  const store = token ? (await getSharedStore(token)).bookings : getStore();
  return [...store.values()]
    .filter((booking) => booking.date === date)
    .sort((first, second) => first.start.localeCompare(second.start));
}

export async function addBooking(input: unknown): Promise<Booking> {
  const data = parseInput(bookingInputSchema, input);
  const id = randomUUID();
  return mutateBookings((store) => saveBooking(store, id, data));
}

export async function editBooking(id: string, input: unknown): Promise<Booking> {
  const patch = parseInput(bookingPatchSchema, input);
  return mutateBookings((store) => {
    const existing = store.get(id);
    if (!existing) {
      throw new BookingStoreError(404, "Бронирование не найдено. Возможно, его уже удалили.");
    }
    return saveBooking(store, id, parseInput(bookingInputSchema, { ...existing, ...patch }));
  });
}

export async function removeBooking(id: string): Promise<void> {
  return mutateBookings((store) => {
    if (!store.delete(id)) {
      throw new BookingStoreError(404, "Бронирование не найдено. Возможно, его уже удалили.");
    }
  });
}
