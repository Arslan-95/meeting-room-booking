import "server-only";
import { randomUUID } from "node:crypto";
import type { ZodType } from "zod";
import { bookingInputSchema, bookingPatchSchema } from "./bookings-schema";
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

const processGlobal: typeof globalThis & {
  madmaxBookingStore?: Map<string, Booking>;
} = globalThis;

type BookingErrorStatus = 400 | 404 | 409;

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
  return [...getStore().values()]
    .filter((booking) => booking.date === date)
    .sort((first, second) => first.start.localeCompare(second.start));
}

export function addBooking(input: unknown): Booking {
  return saveBooking(getStore(), randomUUID(), parseInput(bookingInputSchema, input));
}

export function editBooking(id: string, input: unknown): Booking {
  const store = getStore();
  const existing = store.get(id);
  if (!existing) {
    throw new BookingStoreError(404, "Бронирование не найдено. Возможно, его уже удалили.");
  }

  const patch = parseInput(bookingPatchSchema, input);
  return saveBooking(store, id, parseInput(bookingInputSchema, { ...existing, ...patch }));
}

export function removeBooking(id: string): void {
  if (!getStore().delete(id)) {
    throw new BookingStoreError(404, "Бронирование не найдено. Возможно, его уже удалили.");
  }
}
