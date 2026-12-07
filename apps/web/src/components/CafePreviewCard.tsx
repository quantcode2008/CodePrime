import { StatusBadge } from "@/components/StatusBadge";

export function CafePreviewCard() {
  return (
    <aside
      aria-label="Sample brief analysis preview"
      className="rounded-xl border border-border-strong bg-card shadow-xs"
    >
      <div className="border-b border-border bg-surface-subtle/60 px-5 py-3.5">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Original Client Request
        </p>
        <p className="mt-1.5 font-mono text-sm leading-relaxed text-foreground">
          &ldquo;Need a modern website for my cafe, something clean and
          quick&rdquo;
        </p>
      </div>

      <div className="divide-y divide-border px-5 py-2">
        <div className="py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-foreground">
              Primary deliverable: Cafe website
            </span>
            <StatusBadge status="confirmed" />
          </div>
          <p className="mt-1.5 border-l-2 border-border-strong pl-3 font-mono text-xs text-muted-foreground">
            &ldquo;website for my cafe&rdquo;
          </p>
        </div>

        <div className="py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-foreground">
              Visual style &amp; turnaround
            </span>
            <StatusBadge status="unclear" />
          </div>
          <p className="mt-1.5 border-l-2 border-border-strong pl-3 font-mono text-xs text-muted-foreground">
            &ldquo;modern, ... clean and quick&rdquo;
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Subjective descriptors—needs reference sites and a target launch
            date.
          </p>
        </div>

        <div className="py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-foreground">
              Budget, pages &amp; content owner
            </span>
            <StatusBadge status="missing" />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            To be confirmed — not mentioned anywhere in the request.
          </p>
        </div>
      </div>
    </aside>
  );
}
