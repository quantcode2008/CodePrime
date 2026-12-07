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
  webOrigin: config.webOrigin,
  logger,
});

app.listen(config.port, () => {
  logger.info(
    {
      port: config.port,
      mode: provider.mode,
      provider: provider.name,
    },
    "BriefReady API server listening",
  );
});
