import {
  AnalyseResponseSchema,
  ApiErrorSchema,
  HealthStatusSchema,
  type AnalyseRequest,
  type AnalyseResponse,
  type HealthStatus,
} from "@briefready/shared";

const DEFAULT_ANALYSE_TIMEOUT_MS = 35_000;

export function buildApiUrl(
  path: string,
  baseUrl: string = import.meta.env.VITE_API_URL ?? "",
): string {
  const cleanBase = baseUrl.trim().replace(/\/+$/, "");
  if (cleanBase.length === 0) {
    return path;
  }
  return `${cleanBase}${path.startsWith("/") ? path : `/${path}`}`;
}

export class AnalyseApiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "AnalyseApiError";
  }
}

export async function fetchApiHealth(
  signal?: AbortSignal,
): Promise<HealthStatus> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new AnalyseApiError(
      "You appear to be offline. Reconnect and refresh to check API status.",
      "OFFLINE",
      0,
    );
  }

  const response = await fetch(buildApiUrl("/api/health"), {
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

export function parseRetryAfterSeconds(headerValue: string | null): number {
  if (headerValue === null) {
    return 60;
  }
  const trimmed = headerValue.trim();
  if (/^\d+$/.test(trimmed)) {
    const numeric = Number.parseInt(trimmed, 10);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : 60;
  }

  const parsedDateMs = Date.parse(trimmed);
  if (Number.isFinite(parsedDateMs)) {
    const diffSeconds = Math.ceil((parsedDateMs - Date.now()) / 1000);
    return diffSeconds > 0 ? diffSeconds : 1;
  }

  return 60;
}

export interface AnalyseRequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function analyseClientRequest(
  payload: AnalyseRequest,
  options?: AbortSignal | AnalyseRequestOptions,
): Promise<AnalyseResponse> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new AnalyseApiError(
      "You appear to be offline. Reconnect to the internet and try again.",
      "OFFLINE",
      0,
    );
  }

  const callerSignal =
    options instanceof AbortSignal ? options : options?.signal;
  const timeoutMs =
    options instanceof AbortSignal
      ? DEFAULT_ANALYSE_TIMEOUT_MS
      : (options?.timeoutMs ?? DEFAULT_ANALYSE_TIMEOUT_MS);

  const combinedController = new AbortController();
  const timeoutState = { timedOut: false };

  const onCallerAbort = () => {
    combinedController.abort();
  };

  if (callerSignal !== undefined) {
    if (callerSignal.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    callerSignal.addEventListener("abort", onCallerAbort, { once: true });
  }

  const timeoutId = globalThis.setTimeout(() => {
    timeoutState.timedOut = true;
    combinedController.abort();
  }, timeoutMs);

  let response: Response;
  try {
    response = await fetch(buildApiUrl("/api/analyse"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: combinedController.signal,
    });
  } catch (err: unknown) {
    if (timeoutState.timedOut) {
      throw new AnalyseApiError(
        "The request timed out while waiting for the server. Please try again.",
        "TIMEOUT",
        504,
      );
    }
    if (
      callerSignal?.aborted ||
      (err instanceof DOMException && err.name === "AbortError")
    ) {
      throw new DOMException("Aborted", "AbortError");
    }
    throw new AnalyseApiError(
      "Unable to reach the server. Check your network connection and try again.",
      "NETWORK_ERROR",
      0,
    );
  } finally {
    globalThis.clearTimeout(timeoutId);
    callerSignal?.removeEventListener("abort", onCallerAbort);
  }

  let json: unknown = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  if (!response.ok) {
    const parsedErr = ApiErrorSchema.safeParse(json);
    const serverMessage = parsedErr.success
      ? parsedErr.data.error.message
      : null;
    const serverCode = parsedErr.success
      ? parsedErr.data.error.code
      : "HTTP_ERROR";

    if (response.status === 400) {
      throw new AnalyseApiError(
        serverMessage ??
          "Please check your request text (20 to 8,000 characters) and try again.",
        serverCode,
        400,
      );
    }

    if (response.status === 429) {
      const retrySeconds = parseRetryAfterSeconds(
        response.headers.get("retry-after"),
      );
      throw new AnalyseApiError(
        `Too many requests right now. Please wait about ${String(retrySeconds)} seconds and retry.`,
        "RATE_LIMITED",
        429,
        retrySeconds,
      );
    }

    if (response.status === 502 || response.status === 504) {
      throw new AnalyseApiError(
        serverMessage ??
          "The AI analysis provider timed out or returned an invalid response. Please retry.",
        serverCode,
        response.status,
      );
    }

    throw new AnalyseApiError(
      serverMessage ??
        `Analysis failed with server status ${String(response.status)}.`,
      serverCode,
      response.status,
    );
  }

  const parsedResponse = AnalyseResponseSchema.safeParse(json);
  if (!parsedResponse.success) {
    throw new AnalyseApiError(
      "The server returned an unexpected brief shape. Please retry.",
      "INVALID_RESPONSE",
      502,
    );
  }

  return parsedResponse.data;
}
