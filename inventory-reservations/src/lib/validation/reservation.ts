import { z } from "zod";

export const createReservationSchema = z.object({
  productId: z.string().min(1),
  warehouseId: z.string().min(1),
  quantity: z.number().int().positive().max(10_000),
});

export const reservationIdParamsSchema = z.object({
  id: z.string().min(1),
});

export type CreateReservationInput = z.infer<typeof createReservationSchema>;
