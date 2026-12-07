import pino, { type Logger } from "pino";

export function createLogger(level: string = "info"): Logger {
  return pino({
    level,
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "req.body",
        "apiKey",
        "*.apiKey",
      ],
      censor: "[REDACTED]",
    },
  });
}
