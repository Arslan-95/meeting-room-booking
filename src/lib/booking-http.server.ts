import { BookingStoreError } from "./bookings.server";

export async function readBookingBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new BookingStoreError(400, "Отправьте данные бронирования в формате JSON.");
  }
}

export function bookingErrorResponse(error: unknown): Response {
  if (error instanceof BookingStoreError) {
    return Response.json({ message: error.message }, { status: error.status });
  }

  console.error("Ошибка API бронирования", error);
  return Response.json({ message: "Не удалось обработать запрос. Попробуйте ещё раз." }, { status: 500 });
}
