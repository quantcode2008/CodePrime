import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Cpu,
  FileCheck2,
  RotateCcw,
  TestTube2,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { AnalysisPanel } from "@/components/AnalysisPanel";
import { OriginalRequestPanel } from "@/components/OriginalRequestPanel";
import { Badge } from "@/components/ui/badge";
import { useBriefStore } from "@/stores/briefStore";
import { useHealthStore } from "@/stores/healthStore";

export function WorkspacePage() {
  const healthStatus = useHealthStore((s) => s.status);
  const healthData = useHealthStore((s) => s.data);
  const checkHealth = useHealthStore((s) => s.checkHealth);

  const activeTab = useBriefStore((s) => s.activeTab);
  const analysisMode = useBriefStore((s) => s.mode);
  const setActiveTab = useBriefStore((s) => s.setActiveTab);
  const items = useBriefStore((s) => s.items);
  const questions = useBriefStore((s) => s.questions);
  const toast = useBriefStore((s) => s.toast);
  const undoDeleteItem = useBriefStore((s) => s.undoDeleteItem);
  const dismissToast = useBriefStore((s) => s.dismissToast);
  const hasUnsavedEdits = useBriefStore((s) => s.hasUnsavedEdits);

  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return true;
    }
    return window.matchMedia("(min-width: 1024px)").matches;
  });

  useEffect(() => {
    const controller = new AbortController();
    void checkHealth(controller.signal);
    return () => {
      controller.abort();
    };
  }, [checkHealth]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => {
      setIsDesktop(mq.matches);
    };
    update();
    mq.addEventListener("change", update);
    return () => {
      mq.removeEventListener("change", update);
    };
  }, []);

  // Warn before closing/reloading if user made edits (in-memory only, no localStorage)
  useEffect(() => {
    if (!hasUnsavedEdits) {
      return;
    }
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasUnsavedEdits]);

  // Auto-dismiss non-undo toasts after 4 seconds
  useEffect(() => {
    if (toast === null || toast.canUndoDelete) {
      return;
    }
    const timer = window.setTimeout(() => {
      dismissToast();
    }, 4000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [toast, dismissToast]);

  const effectiveMode =
    analysisMode ??
    (healthStatus === "success" ? (healthData?.mode ?? null) : null);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Skip to workspace
      </a>

      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-[2px]">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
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

            {healthStatus === "success" && healthData !== null ? (
              healthData.mode === "live" ? (
                <Badge variant="confirmed">
                  <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Live AI</span>
                </Badge>
              ) : (
                <Badge variant="unclear">
                  <TestTube2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mock mode</span>
                </Badge>
              )
            ) : null}
          </div>

          <div className="flex items-center gap-3">
            {hasUnsavedEdits ? (
              <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
                Edited in session (not stored)
              </span>
            ) : null}

            <Link
              to="/"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Overview</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Explicit Mock Mode Banner (only shown when API reports mode "mock") */}
      {effectiveMode === "mock" ? (
        <div
          role="status"
          className="border-b border-amber-300 bg-[#fffbeb] px-4 py-2 text-xs text-[#92400e] sm:px-6"
        >
          <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-2">
            <TestTube2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              <strong>Mock mode:</strong> The API is running without a live AI
              provider key, so generated briefs use deterministic local
              heuristics rather than live AI output.
            </span>
          </div>
        </div>
      ) : null}

      {/* Mobile/tablet tab switcher */}
      {!isDesktop ? (
        <div className="border-b border-border bg-card px-4 py-2 sm:px-6">
          <div
            role="tablist"
            aria-label="Workspace sections"
            className="mx-auto grid max-w-[1360px] grid-cols-3 gap-1 rounded-lg bg-surface-subtle p-1"
          >
            {(
              [
                { id: "request", label: "Request" },
                {
                  id: "brief",
                  label:
                    items.length > 0
                      ? `Brief (${String(items.length)})`
                      : "Brief",
                },
                {
                  id: "questions",
                  label:
                    questions.length > 0
                      ? `Questions (${String(questions.length)})`
                      : "Questions",
                },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveTab(tab.id);
                  }}
                  className={`min-h-10 rounded-md px-2 text-xs font-semibold transition-colors cursor-pointer ${
                    selected
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <main
        id="workspace-main"
        className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6"
      >
        <h1 className="sr-only">BriefReady Scoping Workspace</h1>
        {isDesktop ? (
          <div className="grid grid-cols-12 items-start gap-6">
            <div className="col-span-5 min-w-0">
              <OriginalRequestPanel />
            </div>
            <div className="col-span-7 min-w-0">
              <AnalysisPanel mobileSection="all" />
            </div>
          </div>
        ) : (
          <div className="min-w-0">
            {activeTab === "request" ? <OriginalRequestPanel /> : null}
            {activeTab === "brief" ? (
              <AnalysisPanel mobileSection="brief" />
            ) : null}
            {activeTab === "questions" ? (
              <AnalysisPanel mobileSection="questions" />
            ) : null}
          </div>
        )}
      </main>

      {/* Accessible Toast Region */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 flex justify-end sm:left-auto"
      >
        {toast !== null ? (
          <div
            role="status"
            className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-lg border px-4 py-3 text-sm shadow-md ${
              toast.tone === "error"
                ? "border-rose-300 bg-[#fff1f2] text-[#9f1239]"
                : toast.tone === "success"
                  ? "border-emerald-300 bg-[#ecfdf5] text-[#065f46]"
                  : "border-border-strong bg-card text-foreground"
            }`}
          >
            {toast.tone === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : null}
            <span className="flex-1">{toast.message}</span>

            {toast.canUndoDelete ? (
              <button
                type="button"
                onClick={undoDeleteItem}
                className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border-strong bg-card px-2.5 text-xs font-semibold text-foreground hover:bg-secondary cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Undo</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-md hover:bg-black/5 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
