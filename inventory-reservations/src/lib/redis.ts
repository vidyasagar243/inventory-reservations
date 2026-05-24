import { Redis } from "@upstash/redis";
import { env } from "@/lib/env";

const hasRedisConfig =
  Boolean(env.UPSTASH_REDIS_REST_URL) && Boolean(env.UPSTASH_REDIS_REST_TOKEN);

export const redis = hasRedisConfig
  ? new Redis({
      url: env.UPSTASH_REDIS_REST_URL!,
      token: env.UPSTASH_REDIS_REST_TOKEN!,
    })
  : null;

export async function isRedisHealthy() {
  if (!redis) {
    return false;
  }

  try {
    const result = await redis.ping();
    return result === "PONG";
  } catch {
    return false;
  }
}
