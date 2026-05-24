import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api";
import { listProductsWithAvailability } from "@/lib/products";

export async function GET() {
  try {
    const products = await listProductsWithAvailability();
    return NextResponse.json({ products });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
