import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse, normalizeApiError } from "@/lib/api";
import {
  acquireIdempotencyLock,
  getStoredIdempotentResponse,
  releaseIdempotencyLock,
  storeIdempotentResponse,
} from "@/lib/idempotency";
import { confirmReservation } from "@/lib/reservations/service";
import { reservationIdParamsSchema } from "@/lib/validation/reservation";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: NextRequest, context: RouteContext) {
  const idempotencyKey = request.headers.get("Idempotency-Key")?.trim();

  try {
    const params = reservationIdParamsSchema.parse(await context.params);

    if (idempotencyKey) {
      const stored = await getStoredIdempotentResponse("confirm", idempotencyKey);
      if (stored) {
        return NextResponse.json(stored.body, { status: stored.status });
      }

      const lockToken = await acquireIdempotencyLock("confirm", idempotencyKey);
      if (!lockToken) {
        const existing = await getStoredIdempotentResponse("confirm", idempotencyKey);
        if (existing) {
          return NextResponse.json(existing.body, { status: existing.status });
        }

        return NextResponse.json(
          {
            error: "Request with this Idempotency-Key is already being processed",
          },
          { status: 409 },
        );
      }

      try {
        const reservation = await confirmReservation(params.id);
        const responseBody = { reservation };
        await storeIdempotentResponse("confirm", idempotencyKey, {
          status: 200,
          body: responseBody,
        });
        return NextResponse.json(responseBody);
      } catch (error) {
        const normalized = normalizeApiError(error);
        await storeIdempotentResponse("confirm", idempotencyKey, {
          status: normalized.status,
          body: normalized.body,
        });
        return NextResponse.json(normalized.body, { status: normalized.status });
      } finally {
        await releaseIdempotencyLock("confirm", idempotencyKey, lockToken);
      }
    }

    const reservation = await confirmReservation(params.id);
    return NextResponse.json({ reservation });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
