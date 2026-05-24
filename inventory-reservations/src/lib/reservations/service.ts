import { env } from "@/lib/env";
import { ServiceError } from "@/lib/errors";
import { releaseExpiredReservations } from "@/lib/expiry";
import { prisma } from "@/lib/prisma";
import type { CreateReservationInput } from "@/lib/validation/reservation";

type ReservationStatusValue = "PENDING" | "CONFIRMED" | "RELEASED";

type ReservationIncludeResult = {
  id: string;
  status: ReservationStatusValue;
  quantity: number;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
  confirmedAt: Date | null;
  releasedAt: Date | null;
  productId: string;
  warehouseId: string;
  product: {
    id: string;
    name: string;
    sku: string;
  };
  warehouse: {
    id: string;
    code: string;
    name: string;
    city: string;
  };
};

type TransactionClient = {
  $queryRaw<T>(query: TemplateStringsArray, ...values: unknown[]): Promise<T>;
  stock: {
    update(args: unknown): Promise<unknown>;
  };
  reservation: {
    create(args: unknown): Promise<ReservationIncludeResult>;
    update(args: unknown): Promise<ReservationIncludeResult>;
    findUniqueOrThrow(args: unknown): Promise<ReservationIncludeResult>;
  };
};

type LockedStockRow = {
  productId: string;
  warehouseId: string;
  totalUnits: number;
  reservedUnits: number;
};

function reservationExpiryDate() {
  return new Date(Date.now() + env.RESERVATION_TTL_MINUTES * 60_000);
}

function isExpired(expiresAt: Date) {
  return expiresAt.getTime() <= Date.now();
}

export async function reserveUnits(input: CreateReservationInput) {
  return prisma.$transaction(async (tx: unknown) => {
      const trx = tx as TransactionClient;
      await releaseExpiredReservations(trx);

      // FOR UPDATE guarantees that concurrent reservations for the same stock row serialize.
      const stockRows = await trx.$queryRaw<LockedStockRow[]>`
        SELECT "productId", "warehouseId", "totalUnits", "reservedUnits"
        FROM "Stock"
        WHERE "productId" = ${input.productId}
          AND "warehouseId" = ${input.warehouseId}
        FOR UPDATE
      `;

      const stock = stockRows[0];
      if (!stock) {
        throw new ServiceError("Stock not found for this product and warehouse", 404, "STOCK_NOT_FOUND");
      }

      const availableUnits = stock.totalUnits - stock.reservedUnits;
      if (availableUnits < input.quantity) {
        throw new ServiceError("Not enough stock available", 409, "INSUFFICIENT_STOCK");
      }

      await trx.stock.update({
        where: {
          productId_warehouseId: {
            productId: input.productId,
            warehouseId: input.warehouseId,
          },
        },
        data: {
          reservedUnits: {
            increment: input.quantity,
          },
        },
      });

      return trx.reservation.create({
        data: {
          productId: input.productId,
          warehouseId: input.warehouseId,
          quantity: input.quantity,
          status: "PENDING",
          expiresAt: reservationExpiryDate(),
        },
        include: {
          product: true,
          warehouse: true,
        },
      });
    });
}

export async function confirmReservation(id: string) {
  return prisma.$transaction(async (tx: unknown) => {
      const trx = tx as TransactionClient;
      await releaseExpiredReservations(trx);

      const reservationRows = await trx.$queryRaw<
        Array<{
          id: string;
          productId: string;
          warehouseId: string;
          quantity: number;
          status: ReservationStatusValue;
          expiresAt: Date;
        }>
      >`
        SELECT id, "productId", "warehouseId", quantity, status, "expiresAt"
        FROM "Reservation"
        WHERE id = ${id}
        FOR UPDATE
      `;

      const reservation = reservationRows[0];
      if (!reservation) {
        throw new ServiceError("Reservation not found", 404, "RESERVATION_NOT_FOUND");
      }

      if (reservation.status === "CONFIRMED") {
        return trx.reservation.findUniqueOrThrow({
          where: { id },
          include: { product: true, warehouse: true },
        });
      }

      if (reservation.status === "RELEASED") {
        const code = isExpired(reservation.expiresAt) ? "RESERVATION_EXPIRED" : "RESERVATION_RELEASED";
        const statusCode = isExpired(reservation.expiresAt) ? 410 : 409;
        const message = isExpired(reservation.expiresAt)
          ? "Reservation has expired"
          : "Reservation is already released";

        throw new ServiceError(message, statusCode, code);
      }

      if (isExpired(reservation.expiresAt)) {
        await trx.stock.update({
          where: {
            productId_warehouseId: {
              productId: reservation.productId,
              warehouseId: reservation.warehouseId,
            },
          },
          data: {
            reservedUnits: {
              decrement: reservation.quantity,
            },
          },
        });

        await trx.reservation.update({
          where: { id },
          data: {
            status: "RELEASED",
            releasedAt: new Date(),
          },
        });

        throw new ServiceError("Reservation has expired", 410, "RESERVATION_EXPIRED");
      }

      await trx.stock.update({
        where: {
          productId_warehouseId: {
            productId: reservation.productId,
            warehouseId: reservation.warehouseId,
          },
        },
        data: {
          reservedUnits: {
            decrement: reservation.quantity,
          },
          totalUnits: {
            decrement: reservation.quantity,
          },
        },
      });

      return trx.reservation.update({
        where: { id },
        data: {
          status: "CONFIRMED",
          confirmedAt: new Date(),
        },
        include: {
          product: true,
          warehouse: true,
        },
      });
    });
}

export async function releaseReservation(id: string) {
  return prisma.$transaction(async (tx: unknown) => {
      const trx = tx as TransactionClient;
      const reservationRows = await trx.$queryRaw<
        Array<{
          id: string;
          productId: string;
          warehouseId: string;
          quantity: number;
          status: ReservationStatusValue;
        }>
      >`
        SELECT id, "productId", "warehouseId", quantity, status
        FROM "Reservation"
        WHERE id = ${id}
        FOR UPDATE
      `;

      const reservation = reservationRows[0];
      if (!reservation) {
        throw new ServiceError("Reservation not found", 404, "RESERVATION_NOT_FOUND");
      }

      if (reservation.status === "CONFIRMED") {
        throw new ServiceError(
          "Confirmed reservations cannot be released from this endpoint",
          409,
          "RESERVATION_ALREADY_CONFIRMED",
        );
      }

      if (reservation.status === "RELEASED") {
        return trx.reservation.findUniqueOrThrow({
          where: { id },
          include: { product: true, warehouse: true },
        });
      }

      await trx.stock.update({
        where: {
          productId_warehouseId: {
            productId: reservation.productId,
            warehouseId: reservation.warehouseId,
          },
        },
        data: {
          reservedUnits: {
            decrement: reservation.quantity,
          },
        },
      });

      return trx.reservation.update({
        where: { id },
        data: {
          status: "RELEASED",
          releasedAt: new Date(),
        },
        include: {
          product: true,
          warehouse: true,
        },
      });
    });
}

export async function getReservationById(id: string) {
  await releaseExpiredReservations();

  const reservation = (await prisma.reservation.findUnique({
    where: { id },
    include: {
      product: true,
      warehouse: true,
    },
  })) as ReservationIncludeResult | null;

  if (!reservation) {
    throw new ServiceError("Reservation not found", 404, "RESERVATION_NOT_FOUND");
  }

  return reservation;
}
