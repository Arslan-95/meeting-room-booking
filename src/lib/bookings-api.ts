import { z } from "zod";
import { bookingSchema } from "./bookings-schema";
import type { Booking, BookingInput } from "./bookings";

const BOOKINGS_ENDPOINT = "/api/bookings";
const errorSchema = z.object({ message: z.string().min(1) });
const NETWORK_ERROR_MESSAGE = "Не удалось связаться с сервером. Проверьте подключение и повторите попытку.";
const REQUEST_ERROR_MESSAGE = "Сервер не смог выполнить запрос. Попробуйте ещё раз.";
const RESPONSE_ERROR_MESSAGE = "Сервер вернул неожиданный ответ. Обновите расписание.";

export class BookingApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = "BookingApiError";
  }
}

function bookingUrl(id: string): string {
  return `${BOOKINGS_ENDPOINT}/${encodeURIComponent(id)}`;
}

async function request(path: string, options: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error(NETWORK_ERROR_MESSAGE);
  }

  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => undefined);
    const error = errorSchema.safeParse(payload);
    throw new BookingApiError(response.status, error.success ? error.data.message : REQUEST_ERROR_MESSAGE);
  }

  return response;
}

async function writeBooking(path: string, method: "POST" | "PATCH", input: BookingInput): Promise<Booking> {
  const response = await request(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const payload: unknown = await response.json().catch(() => undefined);
  const booking = bookingSchema.safeParse(payload);
  if (!booking.success) {
    throw new Error(RESPONSE_ERROR_MESSAGE);
  }

  return booking.data;
}

export function createBooking(input: BookingInput): Promise<Booking> {
  return writeBooking(BOOKINGS_ENDPOINT, "POST", input);
}

export function updateBooking(id: string, input: BookingInput): Promise<Booking> {
  return writeBooking(bookingUrl(id), "PATCH", { ...input, title: input.title ?? "" });
}

export async function deleteBooking(id: string): Promise<void> {
  await request(bookingUrl(id), { method: "DELETE" });
}
