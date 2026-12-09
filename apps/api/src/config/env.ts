import { z } from "zod";
import type { HealthMode } from "@briefready/shared";

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  WEB_ORIGIN: z.string().trim().min(1).optional(),
  CORS_ORIGIN: z.string().trim().min(1).optional(),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  LLM_PROVIDER: z.enum(["auto", "anthropic", "openai", "mock"]).default("auto"),
  MOCK_MODE: z
    .enum(["true", "false"])
    .optional()
    .default("false")
    .transform((value) => value === "true"),
  ANTHROPIC_API_KEY: z.string().trim().optional().default(""),
  ANTHROPIC_MODEL: z.string().trim().min(1).default("claude-3-5-sonnet-latest"),
  OPENAI_API_KEY: z.string().trim().optional().default(""),
  OPENAI_BASE_URL: z.string().trim().url().default("https://api.openai.com/v1"),
  OPENAI_MODEL: z.string().trim().min(1).default("gpt-4o-mini"),
  RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(3_600_000)
    .default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1000).default(10),
  VERCEL: z.string().trim().optional(),
  VERCEL_URL: z.string().trim().optional(),
  VERCEL_BRANCH_URL: z.string().trim().optional(),
  VERCEL_PROJECT_PRODUCTION_URL: z.string().trim().optional(),
});

export type SelectedProviderName = "anthropic" | "openai" | "mock";

export interface ApiConfig {
  readonly nodeEnv: "development" | "test" | "production";
  readonly port: number;
  readonly webOrigin: string;
  readonly allowedOrigins: readonly string[];
  readonly logLevel: z.infer<typeof EnvSchema>["LOG_LEVEL"];
  readonly providerName: SelectedProviderName;
  readonly mode: HealthMode;
  readonly anthropicApiKey: string;
  readonly anthropicModel: string;
  readonly openaiApiKey: string;
  readonly openaiBaseUrl: string;
  readonly openaiModel: string;
  readonly rateLimitWindowMs: number;
  readonly rateLimitMax: number;
}

export function parseAllowedOrigins(rawOrigin: string): string[] {
  const origins = rawOrigin
    .split(",")
    .map((entry) => entry.trim().replace(/\/+$/, ""))
    .filter((entry) => entry.length > 0);

  if (origins.length === 0) {
    throw new Error("WEB_ORIGIN must contain at least one valid origin URL.");
  }

  for (const origin of origins) {
    if (origin === "*") {
      throw new Error("Wildcard '*' is not permitted for WEB_ORIGIN.");
    }
    const parsedUrl = new URL(origin);
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      throw new Error(`WEB_ORIGIN must use http or https protocol: ${origin}`);
    }
  }

  return origins;
}

function normalizeVercelHost(hostOrUrl: string | undefined): string | null {
  if (hostOrUrl === undefined) {
    return null;
  }
  const trimmed = hostOrUrl.trim().replace(/\/+$/, "");
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const parsed = EnvSchema.parse(env);
  const configuredOrigin = parsed.WEB_ORIGIN ?? parsed.CORS_ORIGIN;

  const vercelOrigins =
    parsed.VERCEL === "1"
      ? [
          parsed.VERCEL_PROJECT_PRODUCTION_URL,
          parsed.VERCEL_BRANCH_URL,
          parsed.VERCEL_URL,
        ]
          .map((entry) => normalizeVercelHost(entry))
          .filter((entry): entry is string => entry !== null)
      : [];

  if (
    parsed.NODE_ENV === "production" &&
    configuredOrigin === undefined &&
    vercelOrigins.length === 0
  ) {
    throw new Error(
      "WEB_ORIGIN must be explicitly set when NODE_ENV=production.",
    );
  }

  const explicitOrigins =
    configuredOrigin !== undefined ? parseAllowedOrigins(configuredOrigin) : [];
  const combinedOrigins =
    explicitOrigins.length > 0 || vercelOrigins.length > 0
      ? Array.from(new Set([...explicitOrigins, ...vercelOrigins]))
      : ["http://localhost:5173", "http://localhost:3000"];

  const allowedOrigins = parseAllowedOrigins(combinedOrigins.join(","));
  const webOrigin = allowedOrigins[0] ?? "http://localhost:5173";

  let providerName: SelectedProviderName = "mock";
  if (!parsed.MOCK_MODE && parsed.LLM_PROVIDER !== "mock") {
    if (parsed.LLM_PROVIDER === "anthropic") {
      providerName = parsed.ANTHROPIC_API_KEY.length > 0 ? "anthropic" : "mock";
    } else if (parsed.LLM_PROVIDER === "openai") {
      providerName = parsed.OPENAI_API_KEY.length > 0 ? "openai" : "mock";
    } else if (parsed.ANTHROPIC_API_KEY.length > 0) {
      providerName = "anthropic";
    } else if (parsed.OPENAI_API_KEY.length > 0) {
      providerName = "openai";
    }
  }

  return {
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    webOrigin: allowedOrigins[0] ?? webOrigin,
    allowedOrigins,
    logLevel: parsed.LOG_LEVEL,
    providerName,
    mode: providerName === "mock" ? "mock" : "live",
    anthropicApiKey: parsed.ANTHROPIC_API_KEY,
    anthropicModel: parsed.ANTHROPIC_MODEL,
    openaiApiKey: parsed.OPENAI_API_KEY,
    openaiBaseUrl: parsed.OPENAI_BASE_URL.replace(/\/+$/, ""),
    openaiModel: parsed.OPENAI_MODEL,
    rateLimitWindowMs: parsed.RATE_LIMIT_WINDOW_MS,
    rateLimitMax: parsed.RATE_LIMIT_MAX,
  };
}
