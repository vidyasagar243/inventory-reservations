import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { releaseExpiredReservations } from "@/lib/expiry";

export async function POST(request: NextRequest) {
  const auth = request.headers.get("authorization") ?? "";
  const expected = env.CRON_SECRET ? `Bearer ${env.CRON_SECRET}` : null;

  if (expected && auth !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const released = await releaseExpiredReservations();
  return NextResponse.json({ released });
}
