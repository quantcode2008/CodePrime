import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalyseResponse } from "@briefready/shared";
import { App } from "@/App";
import { useBriefStore } from "@/stores/briefStore";

const MOCK_RESPONSE: AnalyseResponse = {
  projectName: "Maple Street Cafe",
  summary:
    "Client requested a website for their cafe with a menu. Budget and launch date remain unconfirmed.",
  items: [
    {
      id: "item-1",
      category: "deliverable",
      label: "Cafe website",
      value: "Website for a neighborhood cafe",
      status: "confirmed",
      quote: "website ASAP",
      note: null,
    },
    {
      id: "item-2",
      category: "feature",
      label: "Menu display",
      value: "Show cafe menu",
      status: "unclear",
      quote: "our menu",
      note: "PDF vs web menu unclear.",
    },
    {
      id: "missing-scope-size",
      category: "deliverable",
      label: "Number of pages / screens",
      value: "To be confirmed",
      status: "missing",
      quote: null,
      note: "Page count not specified.",
    },
  ],
  vagueTerms: [
    {
      term: "modern",
      quote: "modern",
      start: 49,
      end: 55,
      suggestedQuestion:
        "Could you share 2-3 reference websites whose visual style feels modern to you?",
    },
  ],
  questions: [
    {
      id: "q-1",
      question: "How many pages do you need on the cafe website?",
      priority: "high",
      relatedItemId: "missing-scope-size",
    },
    {
      id: "q-2",
      question:
        "Could you share 2-3 reference websites whose visual style feels modern to you?",
      priority: "medium",
      relatedItemId: null,
    },
  ],
  meta: {
    mode: "mock",
    demotedCount: 1,
  },
};

function resolveUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") {
    return input;
  }
  if (input instanceof URL) {
    return input.toString();
  }
  return input.url;
}

function stubMatchMedia(matchesDesktop: boolean = true) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: matchesDesktop,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("@briefready/web", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useBriefStore.getState().clearAll();
    stubMatchMedia(true);
    localStorage.clear();
  });

  describe("Landing page at /", () => {
    it("renders semantic sections, single h1, cafe preview, principles, and footer", () => {
      render(
        <MemoryRouter initialEntries={["/"]}>
          <App />
        </MemoryRouter>,
      );

      expect(screen.getByRole("banner")).toBeInTheDocument();
      expect(screen.getByRole("main")).toBeInTheDocument();
      expect(screen.getByRole("contentinfo")).toBeInTheDocument();

      const headings = screen.getAllByRole("heading", { level: 1 });
      expect(headings).toHaveLength(1);
      expect(headings[0]).toHaveTextContent(
        "Turn vague requests into clear briefs.",
      );
      expect(screen.getByText("Built by Team CodePrime")).toBeInTheDocument();
    });

    it("opens mobile menu, closes on Escape, and navigates to /app", async () => {
      const user = userEvent.setup();
      vi.stubGlobal(
        "fetch",
        vi.fn(() =>
          Promise.resolve(
            new Response(JSON.stringify({ status: "ok", mode: "mock" }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          ),
        ),
      );

      render(
        <MemoryRouter initialEntries={["/"]}>
          <App />
        </MemoryRouter>,
      );

      const menuBtn = screen.getByRole("button", { name: /open menu/i });
      await user.click(menuBtn);
      expect(
        screen.getByRole("navigation", { name: /mobile navigation/i }),
      ).toBeInTheDocument();

      await user.keyboard("{Escape}");
      expect(
        screen.queryByRole("navigation", { name: /mobile navigation/i }),
      ).not.toBeInTheDocument();

      const tryNowLinks = screen.getAllByRole("link", { name: /try it now/i });
      await user.click(tryNowLinks[0]!);

      await waitFor(() => {
        expect(
          screen.getByText(/deterministic local heuristics/i),
        ).toBeInTheDocument();
      });
    });
  });

  describe("Workspace page at /app", () => {
    it("validates minimum input, loads examples, supports Cancel on loading, and handles errors with Retry", async () => {
      const user = userEvent.setup();

      let rejectOrAbort!: (reason?: unknown) => void;
      let analyseCalls = 0;

      vi.stubGlobal(
        "fetch",
        vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
          const url = resolveUrl(input);
          if (url.endsWith("/api/health")) {
            return Promise.resolve(
              new Response(JSON.stringify({ status: "ok", mode: "mock" }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }

          analyseCalls += 1;
          if (analyseCalls === 1) {
            return new Promise<Response>((_resolve, reject) => {
              rejectOrAbort = reject;
              init?.signal?.addEventListener("abort", () => {
                reject(new DOMException("Aborted", "AbortError"));
              });
            });
          }
          if (analyseCalls === 2) {
            return Promise.resolve(
              new Response(
                JSON.stringify({
                  error: { code: "RATE_LIMITED", message: "Slow down" },
                }),
                {
                  status: 429,
                  headers: {
                    "Content-Type": "application/json",
                    "Retry-After": "45",
                  },
                },
              ),
            );
          }
          return Promise.resolve(
            new Response(JSON.stringify(MOCK_RESPONSE), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }),
      );

      render(
        <MemoryRouter initialEntries={["/app"]}>
          <App />
        </MemoryRouter>,
      );

      const generateBtn = screen.getByRole("button", {
        name: /generate brief/i,
      });
      expect(generateBtn).toBeDisabled();

      // Load example from dropdown
      await user.selectOptions(
        screen.getByLabelText(/try an example/i),
        "cafe-website",
      );
      expect(generateBtn).toBeEnabled();

      // Submit via Ctrl+Enter -> loading state + Cancel
      const textarea = screen.getByLabelText(/client request/i);
      await user.click(textarea);
      await user.keyboard("{Control>}{Enter}{/Control}");

      expect(
        screen.getByRole("heading", { name: /reading your request/i }),
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /cancel/i }));
      await waitFor(() => {
        expect(
          screen.getByText(/brief generation cancelled/i),
        ).toBeInTheDocument();
      });
      expect(rejectOrAbort).toBeDefined();

      // Submit again -> 429 error preserves input and shows Retry-After seconds
      await user.click(screen.getByRole("button", { name: /generate brief/i }));
      await waitFor(() => {
        expect(screen.getByText(/wait about 45 seconds/i)).toBeInTheDocument();
      });

      // Retry succeeds
      await user.click(screen.getByRole("button", { name: /retry/i }));
      await waitFor(() => {
        expect(
          screen.getByRole("heading", { name: "Maple Street Cafe" }),
        ).toBeInTheDocument();
      });

      // Demoted notice appears
      expect(
        screen.getByText(
          /1 item couldn't be verified against your request and was marked unclear/i,
        ),
      ).toBeInTheDocument();

      // Privacy check: nothing written to localStorage
      expect(localStorage.length).toBe(0);
    });

    it("supports filter bar, item editor status rules, undo delete, checklist, questions, and export", async () => {
      const user = userEvent.setup();
      const writeTextMock = vi.fn((_text: string) => Promise.resolve());
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: writeTextMock },
        configurable: true,
      });

      vi.stubGlobal(
        "fetch",
        vi.fn((input: RequestInfo | URL) => {
          const url = resolveUrl(input);
          if (url.endsWith("/api/health")) {
            return Promise.resolve(
              new Response(JSON.stringify({ status: "ok", mode: "mock" }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }
          return Promise.resolve(
            new Response(JSON.stringify(MOCK_RESPONSE), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }),
      );

      render(
        <MemoryRouter initialEntries={["/app"]}>
          <App />
        </MemoryRouter>,
      );

      await user.selectOptions(
        screen.getByLabelText(/try an example/i),
        "cafe-website",
      );
      await user.click(screen.getByRole("button", { name: /generate brief/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("heading", { name: "Maple Street Cafe" }),
        ).toBeInTheDocument();
      });

      // Filter bar
      const filterGroup = screen.getByRole("group", {
        name: /filter items by status/i,
      });
      await user.click(
        within(filterGroup).getByRole("button", { name: /unclear \(1\)/i }),
      );
      expect(
        screen.getByRole("heading", { name: "Menu display" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Cafe website" }),
      ).not.toBeInTheDocument();

      await user.click(
        within(filterGroup).getByRole("button", { name: /all \(3\)/i }),
      );

      // Show in request highlights quote
      await user.click(
        screen.getByRole("button", {
          name: /show in request: quote for cafe website/i,
        }),
      );
      expect(
        document.querySelector('mark[data-active-quote="true"]')?.textContent,
      ).toBe("website ASAP");

      // Inline edit item label
      await user.click(
        screen.getByRole("button", { name: /edit cafe website/i }),
      );
      const labelInput = screen.getByLabelText(/^label$/i);
      await user.clear(labelInput);
      await user.type(labelInput, "Cafe Flagship Site");
      await user.click(
        screen.getByRole("button", {
          name: /done editing cafe flagship site/i,
        }),
      );
      expect(
        screen.getByRole("heading", { name: "Cafe Flagship Site" }),
      ).toBeInTheDocument();

      // Status rule: changing to Missing resets value to "To be confirmed" and hides quote
      const flagshipStatusGroup = screen.getByRole("group", {
        name: /status for cafe flagship site/i,
      });
      await user.click(
        within(flagshipStatusGroup).getByRole("button", { name: /^missing$/i }),
      );
      expect(
        screen.getAllByText("To be confirmed").length,
      ).toBeGreaterThanOrEqual(2);

      // Status rule: changing back to Confirmed without a quote prompts for quote
      await user.click(
        within(flagshipStatusGroup).getByRole("button", {
          name: /^confirmed$/i,
        }),
      );
      expect(
        screen.getByText(
          /a quote is required before marking this item confirmed/i,
        ),
      ).toBeInTheDocument();

      // Supply inline quote to confirm
      await user.type(
        screen.getByLabelText(/quote for cafe flagship site/i),
        "website ASAP",
      );
      await user.click(
        screen.getByRole("button", { name: /confirm with quote/i }),
      );

      // Deliverables checklist (F8) shows Confirmed item + Missing slot
      const checklistSection = screen.getByRole("region", {
        name: /deliverables checklist/i,
      });
      expect(
        within(checklistSection).getByText(/cafe flagship site:/i),
      ).toBeInTheDocument();
      expect(
        within(checklistSection).getByText(/number of pages \/ screens:/i),
      ).toBeInTheDocument();

      // Delete item + Undo toast
      await user.click(
        screen.getByRole("button", { name: /delete menu display/i }),
      );
      expect(
        screen.queryByRole("heading", { name: "Menu display" }),
      ).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: /undo/i }));
      expect(
        screen.getByRole("heading", { name: "Menu display" }),
      ).toBeInTheDocument();

      // Questions: toggle include in copy + add question
      const includeCheckboxes = screen.getAllByLabelText(/include in copy/i);
      await user.click(includeCheckboxes[1]!);

      await user.type(
        screen.getByLabelText(/add clarifying question/i),
        "Do you already own a domain name?",
      );
      await user.click(screen.getByRole("button", { name: /add question/i }));
      expect(
        screen.getByText("Do you already own a domain name?"),
      ).toBeInTheDocument();

      // Export: Copy full brief & Copy questions only
      await user.click(
        screen.getByRole("button", { name: /copy full brief/i }),
      );
      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(writeTextMock.mock.calls[0]?.[0]).toContain("Cafe Flagship Site");
      expect(writeTextMock.mock.calls[0]?.[0]).toContain(
        "Do you already own a domain name?",
      );

      await user.click(
        screen.getByRole("button", { name: /copy questions only/i }),
      );
      expect(writeTextMock).toHaveBeenCalledTimes(2);
      expect(writeTextMock.mock.calls[1]?.[0]).not.toContain(
        "reference websites whose visual style feels modern",
      );
    });

    it("renders Mock mode banner only in mock mode, escapes HTML/script tags safely, cycles repeated quotes, and handles zero vague terms", async () => {
      const user = userEvent.setup();

      const edgeText =
        "<script>alert('xss')</script><img src=x onerror=alert(1)> We need a website. Yes, we need a   website.";
      const edgeResponse: AnalyseResponse = {
        projectName: null,
        summary: "Client requested a website.",
        items: [
          {
            id: "item-1",
            category: "deliverable",
            label: "Website",
            value: "Website",
            status: "confirmed",
            quote: "we need a website",
            note: null,
          },
        ],
        vagueTerms: [],
        questions: [],
        meta: {
          mode: "live",
          demotedCount: 0,
        },
      };

      vi.stubGlobal(
        "fetch",
        vi.fn((input: RequestInfo | URL) => {
          const url = resolveUrl(input);
          if (url.endsWith("/api/health")) {
            return Promise.resolve(
              new Response(JSON.stringify({ status: "ok", mode: "live" }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }
          return Promise.resolve(
            new Response(JSON.stringify(edgeResponse), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }),
      );

      render(
        <MemoryRouter initialEntries={["/app"]}>
          <App />
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(screen.getByText(/live ai/i)).toBeInTheDocument();
      });
      // Mock banner must NOT appear in live mode
      expect(
        screen.queryByText(/deterministic local heuristics/i),
      ).not.toBeInTheDocument();

      const textarea = screen.getByLabelText(/client request/i);
      await user.type(textarea, edgeText);
      await user.click(screen.getByRole("button", { name: /generate brief/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("heading", { name: "Structured Brief" }),
        ).toBeInTheDocument();
      });

      // XSS payload rendered strictly as text, never parsed into DOM elements
      expect(document.querySelectorAll("script")).toHaveLength(0);
      expect(document.querySelectorAll("img")).toHaveLength(0);
      expect(
        screen.getByText(/<script>alert\('xss'\)<\/script>/i),
      ).toBeInTheDocument();

      // Zero vague terms copy shown
      expect(
        screen.getByText(/original request text shown verbatim/i),
      ).toBeInTheDocument();

      // Repeated quote highlight + cycling across whitespace difference
      await user.click(
        screen.getByRole("button", {
          name: /show in request: quote for website/i,
        }),
      );
      expect(
        document.querySelectorAll('mark[data-active-quote="true"]'),
      ).toHaveLength(2);
      expect(
        document.querySelector('mark[data-focused-quote="true"]')?.textContent,
      ).toBe("We need a website");

      await user.click(screen.getByRole("button", { name: /match 1 of 2/i }));
      expect(
        document.querySelector('mark[data-focused-quote="true"]')?.textContent,
      ).toBe("we need a   website");
    });
  });
});
