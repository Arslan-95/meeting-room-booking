import { dateSchema } from "@/lib/bookings-schema";
import { bookingErrorResponse, readBookingBody } from "@/lib/booking-http.server";
import { addBooking, BookingStoreError, listBookings } from "@/lib/bookings.server";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    const result = dateSchema.safeParse(new URL(request.url).searchParams.get("date"));
    if (!result.success) {
      throw new BookingStoreError(400, "Укажите существующую дату в параметре date (ГГГГ-ММ-ДД).");
    }

    return Response.json(await listBookings(result.data), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return bookingErrorResponse(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const booking = await addBooking(await readBookingBody(request));
    return Response.json(booking, { status: 201 });
  } catch (error) {
    return bookingErrorResponse(error);
  }
}
