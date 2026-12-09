import "dotenv/config";
import { createApp } from "@/app.js";
import { loadConfig } from "@/config/env.js";
import { createLogger } from "@/lib/logger.js";
import { createLlmProvider } from "@/llm/provider.js";

const config = loadConfig();
const logger = createLogger(config.logLevel);
const provider = createLlmProvider(config);

const app = createApp({
  provider,
  webOrigin: config.allowedOrigins,
  logger,
  analyseRateLimitWindowMs: config.rateLimitWindowMs,
  analyseRateLimitMax: config.rateLimitMax,
});

const isVercelServerless =
  process.env.VERCEL === "1" && process.env.NODE_ENV === "production";

if (!isVercelServerless) {
  app.listen(config.port, () => {
    logger.info(
      {
        nodeEnv: config.nodeEnv,
        port: config.port,
        mode: provider.mode,
        provider: provider.name,
        rateLimitWindowMs: config.rateLimitWindowMs,
        rateLimitMax: config.rateLimitMax,
      },
      "BriefReady API server listening",
    );
  });
}

export default app;
