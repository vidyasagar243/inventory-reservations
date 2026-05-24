import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse, normalizeApiError } from "@/lib/api";
import {
  acquireIdempotencyLock,
  getStoredIdempotentResponse,
  releaseIdempotencyLock,
  storeIdempotentResponse,
} from "@/lib/idempotency";
import { reserveUnits } from "@/lib/reservations/service";
import { createReservationSchema } from "@/lib/validation/reservation";

export async function POST(request: NextRequest) {
  const idempotencyKey = request.headers.get("Idempotency-Key")?.trim();

  try {
    const payload = createReservationSchema.parse(await request.json());

    if (idempotencyKey) {
      const stored = await getStoredIdempotentResponse("reserve", idempotencyKey);
      if (stored) {
        return NextResponse.json(stored.body, { status: stored.status });
      }

      const lockToken = await acquireIdempotencyLock("reserve", idempotencyKey);
      if (!lockToken) {
        const existing = await getStoredIdempotentResponse("reserve", idempotencyKey);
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
        const reservation = await reserveUnits(payload);
        const responseBody = { reservation };
        await storeIdempotentResponse("reserve", idempotencyKey, {
          status: 201,
          body: responseBody,
        });
        return NextResponse.json(responseBody, { status: 201 });
      } catch (error) {
        const normalized = normalizeApiError(error);

        // Store failures too so retries are truly idempotent for the same key.
        await storeIdempotentResponse("reserve", idempotencyKey, {
          status: normalized.status,
          body: normalized.body,
        });

        return NextResponse.json(normalized.body, { status: normalized.status });
      } finally {
        await releaseIdempotencyLock("reserve", idempotencyKey, lockToken);
      }
    }

    const reservation = await reserveUnits(payload);
    return NextResponse.json({ reservation }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
