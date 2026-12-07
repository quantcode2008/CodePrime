import { useEffect } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  FileCheck2,
  Loader2,
  RefreshCw,
  TestTube2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useHealthStore } from "@/stores/healthStore";

export function WorkspacePage() {
  const { status, data, errorMessage, checkHealth } = useHealthStore();

  useEffect(() => {
    const controller = new AbortController();
    void checkHealth(controller.signal);
    return () => {
      controller.abort();
    };
  }, [checkHealth]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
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
          </div>

          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to overview</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1120px] gap-6 px-4 py-8 sm:px-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>BriefReady Workspace</CardTitle>
            <CardDescription>
              Paste &rarr; Analyse &rarr; Edit &rarr; Copy
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              The interactive analysis workspace connects here to{" "}
              <code>POST /api/analyse</code>.
            </p>
          </CardContent>
        </Card>

        <Card aria-live="polite">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>API Health Status</CardTitle>
              <CardDescription>
                Live check against <code>GET /api/health</code>
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="default"
              onClick={() => {
                void checkHealth();
              }}
              disabled={status === "loading"}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${status === "loading" ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
          </CardHeader>

          <CardContent>
            {status === "idle" || status === "loading" ? (
              <div
                className="flex items-center gap-2.5 rounded-lg border border-border bg-secondary p-3.5 text-sm"
                role="status"
              >
                <Loader2
                  className="h-4 w-4 animate-spin text-primary"
                  aria-hidden="true"
                />
                <span>Checking API health status...</span>
              </div>
            ) : null}

            {status === "error" ? (
              <div
                className="space-y-2 rounded-lg border border-rose-300 bg-[#fff1f2] p-3.5 text-sm text-[#9f1239]"
                role="alert"
              >
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>API Unreachable</span>
                </div>
                <p>{errorMessage ?? "Could not connect to /api/health."}</p>
              </div>
            ) : null}

            {status === "success" && data !== null ? (
              <div className="space-y-3 rounded-lg border border-border bg-secondary/50 p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="confirmed">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>API Status: {data.status.toUpperCase()}</span>
                  </Badge>

                  {data.mode === "live" ? (
                    <Badge variant="default">
                      <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Mode: Live</span>
                    </Badge>
                  ) : (
                    <Badge variant="unclear">
                      <TestTube2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Mode: Mock</span>
                    </Badge>
                  )}
                </div>

                <p className="text-sm text-muted-foreground">
                  {data.mode === "live"
                    ? "An LLM provider API key is configured on the server."
                    : "Running in mock mode (no server LLM API key configured yet)."}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
