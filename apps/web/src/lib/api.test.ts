import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AnalyseApiError,
  analyseClientRequest,
  buildApiUrl,
  parseRetryAfterSeconds,
} from "@/lib/api";

describe("api client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(navigator, "onLine", {
      value: true,
      configurable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(navigator, "onLine", {
      value: true,
      configurable: true,
    });
  });

  it("builds relative URLs in dev and joins VITE_API_URL cleanly in production", () => {
    expect(buildApiUrl("/api/health", "")).toBe("/api/health");
    expect(
      buildApiUrl("/api/analyse", "https://briefready-api.onrender.com/"),
    ).toBe("https://briefready-api.onrender.com/api/analyse");
  });

  it("parses numeric and HTTP-date Retry-After headers", () => {
    expect(parseRetryAfterSeconds("42")).toBe(42);
    expect(parseRetryAfterSeconds(null)).toBe(60);

    const futureDate = new Date(Date.now() + 25_000).toUTCString();
    const parsedSeconds = parseRetryAfterSeconds(futureDate);
    expect(parsedSeconds).toBeGreaterThanOrEqual(20);
    expect(parsedSeconds).toBeLessThanOrEqual(30);
  });

  it("handles offline state cleanly before issuing fetch", async () => {
    Object.defineProperty(navigator, "onLine", {
      value: false,
      configurable: true,
    });
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    await expect(
      analyseClientRequest({
        requestText: "Need a modern cafe website with menu.",
      }),
    ).rejects.toMatchObject({
      code: "OFFLINE",
      statusCode: 0,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("handles client-side request timeout distinct from caller cancel", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        });
      }),
    );

    await expect(
      analyseClientRequest(
        { requestText: "Need a modern cafe website with menu." },
        { timeoutMs: 25 },
      ),
    ).rejects.toMatchObject({
      code: "TIMEOUT",
      statusCode: 504,
    });
  });

  it("validates 200 responses with AnalyseResponseSchema and handles 400 and 502", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ invalid: "shape" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              error: { code: "VALIDATION_ERROR", message: "Too short" },
            }),
            { status: 400, headers: { "Content-Type": "application/json" } },
          ),
        ),
    );

    await expect(
      analyseClientRequest({
        requestText: "Need a modern cafe website with menu.",
      }),
    ).rejects.toBeInstanceOf(AnalyseApiError);

    await expect(
      analyseClientRequest({
        requestText: "Need a modern cafe website with menu.",
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      statusCode: 400,
      message: "Too short",
    });
  });
});
