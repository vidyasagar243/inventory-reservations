import { prisma } from "@/lib/prisma";
import { releaseExpiredReservations } from "@/lib/expiry";

type ProductWithStockRows = Array<{
  id: string;
  sku: string;
  name: string;
  description: string | null;
  stocks: Array<{
    warehouseId: string;
    totalUnits: number;
    reservedUnits: number;
    warehouse: {
      code: string;
      name: string;
      city: string;
    };
  }>;
}>;

export async function listProductsWithAvailability() {
  await releaseExpiredReservations();

  const products = (await prisma.product.findMany({
    include: {
      stocks: {
        include: {
          warehouse: true,
        },
        orderBy: {
          warehouse: {
            name: "asc",
          },
        },
      },
    },
    orderBy: {
      name: "asc",
    },
  })) as ProductWithStockRows;

  return products.map((product) => ({
    id: product.id,
    sku: product.sku,
    name: product.name,
    description: product.description,
    stocks: product.stocks.map((stock) => ({
      warehouseId: stock.warehouseId,
      warehouseCode: stock.warehouse.code,
      warehouseName: stock.warehouse.name,
      city: stock.warehouse.city,
      totalUnits: stock.totalUnits,
      reservedUnits: stock.reservedUnits,
      availableUnits: stock.totalUnits - stock.reservedUnits,
    })),
  }));
}

export async function listWarehouses() {
  return prisma.warehouse.findMany({
    orderBy: {
      name: "asc",
    },
  }) as Promise<
    Array<{
      id: string;
      code: string;
      name: string;
      city: string;
    }>
  >;
}
