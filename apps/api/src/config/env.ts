import { z } from "zod";
import type { HealthMode } from "@briefready/shared";

const EnvSchema = z.object({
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
});

export type SelectedProviderName = "anthropic" | "openai" | "mock";

export interface ApiConfig {
  readonly port: number;
  readonly webOrigin: string;
  readonly logLevel: z.infer<typeof EnvSchema>["LOG_LEVEL"];
  readonly providerName: SelectedProviderName;
  readonly mode: HealthMode;
  readonly anthropicApiKey: string;
  readonly anthropicModel: string;
  readonly openaiApiKey: string;
  readonly openaiBaseUrl: string;
  readonly openaiModel: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const parsed = EnvSchema.parse(env);
  const webOrigin =
    parsed.WEB_ORIGIN ?? parsed.CORS_ORIGIN ?? "http://localhost:5173";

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
    port: parsed.PORT,
    webOrigin,
    logLevel: parsed.LOG_LEVEL,
    providerName,
    mode: providerName === "mock" ? "mock" : "live",
    anthropicApiKey: parsed.ANTHROPIC_API_KEY,
    anthropicModel: parsed.ANTHROPIC_MODEL,
    openaiApiKey: parsed.OPENAI_API_KEY,
    openaiBaseUrl: parsed.OPENAI_BASE_URL.replace(/\/+$/, ""),
    openaiModel: parsed.OPENAI_MODEL,
  };
}
