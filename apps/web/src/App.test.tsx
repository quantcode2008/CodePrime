import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";

describe("@briefready/web", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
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

      expect(
        screen.getAllByText(
          /Need a modern website for my cafe, something clean and quick/i,
        ).length,
      ).toBeGreaterThanOrEqual(2);

      expect(
        screen.getByText("We never invent requirements"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Every point is quoted from the request"),
      ).toBeInTheDocument();
      expect(screen.getByText("You have the final word")).toBeInTheDocument();
      expect(screen.getByText("Nothing is stored")).toBeInTheDocument();

      expect(screen.getByText("Built by Team CodePrime")).toBeInTheDocument();
    });

    it("opens mobile menu, closes on Escape, and navigates to /app from CTA", async () => {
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
      expect(menuBtn).toHaveAttribute("aria-expanded", "false");

      await user.click(menuBtn);
      expect(
        screen.getByRole("button", { name: /close menu/i }),
      ).toHaveAttribute("aria-expanded", "true");
      expect(
        screen.getByRole("navigation", { name: /mobile navigation/i }),
      ).toBeInTheDocument();

      await user.keyboard("{Escape}");
      expect(
        screen.queryByRole("navigation", { name: /mobile navigation/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /open menu/i }),
      ).toHaveAttribute("aria-expanded", "false");

      const tryNowLinks = screen.getAllByRole("link", { name: /try it now/i });
      await user.click(tryNowLinks[0]!);

      await waitFor(() => {
        expect(screen.getByText(/api status: ok/i)).toBeInTheDocument();
      });
    });
  });

  describe("Workspace page at /app", () => {
    it("shows loading state and then renders mock API health status", async () => {
      let resolveHealth!: (res: Response) => void;
      const pending = new Promise<Response>((resolve) => {
        resolveHealth = resolve;
      });

      vi.stubGlobal(
        "fetch",
        vi.fn(() => pending),
      );

      render(
        <MemoryRouter initialEntries={["/app"]}>
          <App />
        </MemoryRouter>,
      );

      expect(
        screen.getByText(/checking api health status/i),
      ).toBeInTheDocument();

      resolveHealth(
        new Response(JSON.stringify({ status: "ok", mode: "mock" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

      await waitFor(() => {
        expect(screen.getByText(/api status: ok/i)).toBeInTheDocument();
      });
      expect(screen.getByText(/mode: mock/i)).toBeInTheDocument();
    });

    it("renders error state and allows manual refresh", async () => {
      const user = userEvent.setup();
      const fetchMock = vi
        .fn<() => Promise<Response>>()
        .mockResolvedValueOnce(new Response("Server error", { status: 500 }))
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ status: "ok", mode: "live" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );

      vi.stubGlobal("fetch", fetchMock);

      render(
        <MemoryRouter initialEntries={["/app"]}>
          <App />
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(screen.getByText(/api unreachable/i)).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /refresh/i }));

      await waitFor(() => {
        expect(screen.getByText(/api status: ok/i)).toBeInTheDocument();
      });
      expect(screen.getByText(/mode: live/i)).toBeInTheDocument();
    });
  });
});
