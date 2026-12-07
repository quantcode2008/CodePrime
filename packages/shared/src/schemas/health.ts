import { z } from "zod";

export const HealthModeSchema = z.enum(["live", "mock"]);
export type HealthMode = z.infer<typeof HealthModeSchema>;

export const HealthStatusSchema = z.object({
  status: z.literal("ok"),
  mode: HealthModeSchema,
});
export type HealthStatus = z.infer<typeof HealthStatusSchema>;
