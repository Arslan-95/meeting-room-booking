import { bookingErrorResponse, readBookingBody } from "@/lib/booking-http.server";
import { editBooking, removeBooking } from "@/lib/bookings.server";

interface BookingRouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: BookingRouteContext): Promise<Response> {
  try {
    const { id } = await params;
    const booking = await editBooking(id, await readBookingBody(request));
    return Response.json(booking);
  } catch (error) {
    return bookingErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: BookingRouteContext): Promise<Response> {
  try {
    const { id } = await params;
    await removeBooking(id);
    return new Response(null, { status: 204 });
  } catch (error) {
    return bookingErrorResponse(error);
  }
}
