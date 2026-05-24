import { randomUUID } from "crypto";
import { env } from "@/lib/env";
import { redis } from "@/lib/redis";

export type IdempotencyScope = "reserve" | "confirm";

export type StoredResponse = {
  status: number;
  body: unknown;
};

const LOCK_TTL_MS = 15_000;

function responseKey(scope: IdempotencyScope, idempotencyKey: string) {
  return `idem:response:${scope}:${idempotencyKey}`;
}

function lockKey(scope: IdempotencyScope, idempotencyKey: string) {
  return `idem:lock:${scope}:${idempotencyKey}`;
}

export async function getStoredIdempotentResponse(
  scope: IdempotencyScope,
  idempotencyKey: string,
) {
  if (!redis) {
    return null;
  }

  const response = await redis.get<StoredResponse>(responseKey(scope, idempotencyKey));
  return response ?? null;
}

export async function storeIdempotentResponse(
  scope: IdempotencyScope,
  idempotencyKey: string,
  response: StoredResponse,
) {
  if (!redis) {
    return;
  }

  await redis.set(responseKey(scope, idempotencyKey), response, {
    ex: env.IDEMPOTENCY_TTL_SECONDS,
  });
}

export async function acquireIdempotencyLock(
  scope: IdempotencyScope,
  idempotencyKey: string,
) {
  if (!redis) {
    return null;
  }

  const token = randomUUID();
  const acquired = await redis.set(lockKey(scope, idempotencyKey), token, {
    nx: true,
    px: LOCK_TTL_MS,
  });

  if (acquired !== "OK") {
    return null;
  }

  return token;
}

export async function releaseIdempotencyLock(
  scope: IdempotencyScope,
  idempotencyKey: string,
  token: string | null,
) {
  if (!redis || !token) {
    return;
  }

  const current = await redis.get<string>(lockKey(scope, idempotencyKey));
  if (current === token) {
    await redis.del(lockKey(scope, idempotencyKey));
  }
}
