import { useEffect, useRef, useState } from "react";
import { FileCheck2, Menu, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function LandingHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const location = useLocation();

  // Close mobile navigation whenever the route or hash changes
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash]);

  // Close on Escape and return focus to the menu toggle
  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        toggleBtnRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-[2px]">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2.5 rounded-md px-1 text-foreground no-underline"
          >
            <span
              className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground"
              aria-hidden="true"
            >
              <FileCheck2 className="h-4 w-4" />
            </span>
            <span className="text-base font-semibold tracking-tight">
              BriefReady
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-2 md:flex"
          >
            <a
              href="#how-it-works"
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              How it works
            </a>
            <a
              href="#principles"
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Principles
            </a>
            <Button asChild size="default" className="ml-2">
              <Link to="/app">Try it now</Link>
            </Button>
          </nav>

          <div className="flex items-center md:hidden">
            <button
              ref={toggleBtnRef}
              type="button"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border-strong bg-card text-foreground hover:bg-secondary cursor-pointer"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => {
                setMenuOpen((prev) => !prev);
              }}
            >
              {menuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <nav
            id="mobile-nav"
            aria-label="Mobile navigation"
            className="border-t border-border bg-card px-4 py-3 md:hidden"
          >
            <div className="mx-auto flex max-w-[1120px] flex-col gap-1">
              <a
                href="#how-it-works"
                onClick={() => {
                  setMenuOpen(false);
                }}
                className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-foreground hover:bg-secondary"
              >
                How it works
              </a>
              <a
                href="#principles"
                onClick={() => {
                  setMenuOpen(false);
                }}
                className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-foreground hover:bg-secondary"
              >
                Principles
              </a>
              <div className="pt-2">
                <Button asChild className="w-full">
                  <Link
                    to="/app"
                    onClick={() => {
                      setMenuOpen(false);
                    }}
                  >
                    Try it now
                  </Link>
                </Button>
              </div>
            </div>
          </nav>
        ) : null}
      </header>
    </>
  );
}
