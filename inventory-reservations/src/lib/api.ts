import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { isServiceError } from "@/lib/errors";

export function normalizeApiError(error: unknown): {
  status: number;
  body: Record<string, unknown>;
} {
  if (error instanceof ZodError) {
    return {
      status: 400,
      body: {
        error: "Validation failed",
        details: error.issues,
      },
    };
  }

  if (isServiceError(error)) {
    return {
      status: error.statusCode,
      body: {
        error: error.message,
        code: error.code,
      },
    };
  }

  if (error instanceof Error && error.name === "PrismaClientInitializationError") {
    return {
      status: 503,
      body: {
        error:
          "Database is unavailable. Set DATABASE_URL to a reachable Postgres instance (Supabase/Neon) and run migrations/seed.",
        code: "DATABASE_UNAVAILABLE",
      },
    };
  }

  console.error(error);

  return {
    status: 500,
    body: {
      error: "Internal server error",
    },
  };
}

export function apiErrorResponse(error: unknown) {
  const normalized = normalizeApiError(error);
  return NextResponse.json(normalized.body, { status: normalized.status });
}
