import { randomUUID } from "node:crypto";
import cors from "cors";
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import type { Logger } from "pino";
import {
  ApiErrorSchema,
  HealthStatusSchema,
  type ApiError,
} from "@briefready/shared";
import { AppError } from "./lib/errors.js";
import { createLogger } from "./lib/logger.js";
import { MockLlmProvider, type LlmProvider } from "./llm/provider.js";
import { createAnalyseRouter } from "./routes/analyse.js";
import { AnalyseService } from "./services/analyse.js";

export interface CreateAppOptions {
  provider?: LlmProvider;
  webOrigin: string | readonly string[];
  logger?: Logger;
  enableRateLimit?: boolean;
  analyseRateLimitWindowMs?: number;
  analyseRateLimitMax?: number;
  trustProxy?: boolean | number;
}

function buildApiError(code: string, message: string): ApiError {
  return ApiErrorSchema.parse({
    error: { code, message },
  });
}

function isBodyParserSyntaxError(err: unknown): boolean {
  return err instanceof SyntaxError && "body" in err;
}

function isPayloadTooLargeError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "type" in err &&
    (err as { type?: unknown }).type === "entity.too.large"
  );
}

export function createApp(options: CreateAppOptions): Express {
  const app = express();
  app.set("trust proxy", options.trustProxy ?? 1);
  const logger = options.logger ?? createLogger("silent");
  const provider = options.provider ?? new MockLlmProvider();
  const analyseService = new AnalyseService(provider);

  const rawOrigins: readonly string[] =
    typeof options.webOrigin === "string"
      ? [options.webOrigin]
      : options.webOrigin;
  const allowedOrigins = rawOrigins.map((origin) =>
    origin.trim().replace(/\/+$/, ""),
  );

  app.use(helmet());
  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        if (requestOrigin === undefined) {
          callback(null, true);
          return;
        }
        const normalized = requestOrigin.trim().replace(/\/+$/, "");
        if (allowedOrigins.includes(normalized)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, "CORS_FORBIDDEN", "Origin not allowed."));
      },
      methods: ["GET", "POST", "OPTIONS"],
    }),
  );
  app.use(express.json({ limit: "50kb" }));

  // Attach request ID and log metadata only (never request body or API keys)
  app.use((req: Request, res: Response, next: NextFunction) => {
    const incomingId = req.header("x-request-id")?.trim();
    const requestId =
      incomingId !== undefined && incomingId.length > 0
        ? incomingId.slice(0, 64)
        : randomUUID();

    res.locals.requestId = requestId;
    res.setHeader("X-Request-Id", requestId);

    const startedAt = Date.now();
    res.on("finish", () => {
      logger.info(
        {
          requestId,
          method: req.method,
          path: req.originalUrl.split("?")[0] ?? req.path,
          statusCode: res.statusCode,
          durationMs: Date.now() - startedAt,
        },
        "http request",
      );
    });

    next();
  });

  app.get("/api/health", (_req: Request, res: Response) => {
    const payload = HealthStatusSchema.parse({
      status: "ok",
      mode: provider.mode,
    });
    res.json(payload);
  });

  if (options.enableRateLimit !== false) {
    app.use(
      "/api/analyse",
      rateLimit({
        windowMs: options.analyseRateLimitWindowMs ?? 60_000,
        limit: options.analyseRateLimitMax ?? 10,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (_req: Request, res: Response) => {
          res
            .status(429)
            .json(
              buildApiError(
                "RATE_LIMITED",
                "Too many analysis requests. Please wait a minute before trying again.",
              ),
            );
        },
      }),
    );
  }

  app.use("/api/analyse", createAnalyseRouter(analyseService));

  // Central error handler: always returns ApiError and never leaks stack traces
  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
      const requestId =
        typeof res.locals.requestId === "string"
          ? res.locals.requestId
          : "unknown";

      if (err instanceof AppError) {
        logger.warn(
          { requestId, code: err.code, statusCode: err.statusCode },
          "request failed with application error",
        );
        res.status(err.statusCode).json(buildApiError(err.code, err.message));
        return;
      }

      if (isPayloadTooLargeError(err)) {
        logger.warn(
          { requestId, code: "PAYLOAD_TOO_LARGE", statusCode: 413 },
          "request payload exceeded 50kb limit",
        );
        res
          .status(413)
          .json(
            buildApiError(
              "PAYLOAD_TOO_LARGE",
              "Request body exceeds the 50KB limit.",
            ),
          );
        return;
      }

      if (isBodyParserSyntaxError(err)) {
        logger.warn(
          { requestId, code: "VALIDATION_ERROR", statusCode: 400 },
          "malformed JSON body",
        );
        res
          .status(400)
          .json(buildApiError("VALIDATION_ERROR", "Invalid JSON payload."));
        return;
      }

      logger.error(
        { requestId, code: "INTERNAL_ERROR", statusCode: 500 },
        "unexpected error",
      );
      res
        .status(500)
        .json(
          buildApiError(
            "INTERNAL_ERROR",
            "An unexpected server error occurred.",
          ),
        );
    },
  );

  return app;
}
