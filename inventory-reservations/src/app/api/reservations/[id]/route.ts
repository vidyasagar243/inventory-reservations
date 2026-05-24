import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api";
import { getReservationById } from "@/lib/reservations/service";
import { reservationIdParamsSchema } from "@/lib/validation/reservation";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_: Request, context: RouteContext) {
  try {
    const params = reservationIdParamsSchema.parse(await context.params);
    const reservation = await getReservationById(params.id);
    return NextResponse.json({ reservation });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
