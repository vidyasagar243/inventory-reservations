import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const [blr, hyd, mum] = await Promise.all([
    prisma.warehouse.upsert({
      where: { code: "BLR-1" },
      update: { name: "Bengaluru Central", city: "Bengaluru" },
      create: { code: "BLR-1", name: "Bengaluru Central", city: "Bengaluru" },
    }),
    prisma.warehouse.upsert({
      where: { code: "HYD-1" },
      update: { name: "Hyderabad Hub", city: "Hyderabad" },
      create: { code: "HYD-1", name: "Hyderabad Hub", city: "Hyderabad" },
    }),
    prisma.warehouse.upsert({
      where: { code: "MUM-1" },
      update: { name: "Mumbai West", city: "Mumbai" },
      create: { code: "MUM-1", name: "Mumbai West", city: "Mumbai" },
    }),
  ]);

  const [keyboard, headset, monitor] = await Promise.all([
    prisma.product.upsert({
      where: { sku: "SKU-KEY-001" },
      update: { name: "Mechanical Keyboard", description: "Wireless 75% keyboard" },
      create: {
        sku: "SKU-KEY-001",
        name: "Mechanical Keyboard",
        description: "Wireless 75% keyboard",
      },
    }),
    prisma.product.upsert({
      where: { sku: "SKU-HS-002" },
      update: { name: "Studio Headset", description: "Noise cancelling headset" },
      create: {
        sku: "SKU-HS-002",
        name: "Studio Headset",
        description: "Noise cancelling headset",
      },
    }),
    prisma.product.upsert({
      where: { sku: "SKU-MON-003" },
      update: { name: "4K Monitor", description: "27 inch UHD display" },
      create: {
        sku: "SKU-MON-003",
        name: "4K Monitor",
        description: "27 inch UHD display",
      },
    }),
  ]);

  const stocks = [
    { productId: keyboard.id, warehouseId: blr.id, totalUnits: 15 },
    { productId: keyboard.id, warehouseId: hyd.id, totalUnits: 5 },
    { productId: headset.id, warehouseId: blr.id, totalUnits: 8 },
    { productId: headset.id, warehouseId: mum.id, totalUnits: 12 },
    { productId: monitor.id, warehouseId: hyd.id, totalUnits: 3 },
    { productId: monitor.id, warehouseId: mum.id, totalUnits: 7 },
  ];

  await Promise.all(
    stocks.map((stock) =>
      prisma.stock.upsert({
        where: {
          productId_warehouseId: {
            productId: stock.productId,
            warehouseId: stock.warehouseId,
          },
        },
        update: {
          totalUnits: stock.totalUnits,
          reservedUnits: 0,
        },
        create: {
          productId: stock.productId,
          warehouseId: stock.warehouseId,
          totalUnits: stock.totalUnits,
          reservedUnits: 0,
        },
      }),
    ),
  );

  console.info("Seed complete");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
