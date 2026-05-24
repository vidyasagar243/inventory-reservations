import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api";
import { listWarehouses } from "@/lib/products";

export async function GET() {
  try {
    const warehouses = await listWarehouses();
    return NextResponse.json({ warehouses });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
