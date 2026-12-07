import { HealthStatusSchema, type HealthStatus } from "@briefready/shared";

export async function fetchApiHealth(
  signal?: AbortSignal,
): Promise<HealthStatus> {
  const response = await fetch("/api/health", {
    ...(signal !== undefined ? { signal } : {}),
  });

  if (!response.ok) {
    throw new Error(
      `API health check failed with status ${String(response.status)}.`,
    );
  }

  const json: unknown = await response.json();
  const parsed = HealthStatusSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error("API health payload did not match expected schema.");
  }

  return parsed.data;
}
