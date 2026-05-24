import { prisma } from "@/lib/prisma";

type PrismaExecutor = {
  $queryRaw<T>(query: TemplateStringsArray, ...values: unknown[]): Promise<T>;
};

export async function releaseExpiredReservations(
  executor: PrismaExecutor = prisma as unknown as PrismaExecutor,
) {
  const result = await executor.$queryRaw<Array<{ count: number }>>`
    WITH expired AS (
      SELECT r.id, r."productId", r."warehouseId", r.quantity
      FROM "Reservation" r
      WHERE r.status = 'PENDING'
        AND r."expiresAt" <= NOW()
      FOR UPDATE SKIP LOCKED
    ),
    stock_update AS (
      UPDATE "Stock" s
      SET "reservedUnits" = GREATEST(0, s."reservedUnits" - e.quantity),
          "updatedAt" = NOW()
      FROM expired e
      WHERE s."productId" = e."productId"
        AND s."warehouseId" = e."warehouseId"
    ),
    reservation_update AS (
      UPDATE "Reservation" r
      SET status = 'RELEASED',
          "releasedAt" = NOW(),
          "updatedAt" = NOW()
      FROM expired e
      WHERE r.id = e.id
      RETURNING r.id
    )
    SELECT COUNT(*)::int AS count FROM reservation_update;
  `;

  return result[0]?.count ?? 0;
}
