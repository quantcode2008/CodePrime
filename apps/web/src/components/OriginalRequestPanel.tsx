import {
  useEffect,
  useRef,
  type KeyboardEvent,
  type SyntheticEvent,
} from "react";
import { FileText, Pencil, Quote, Sparkles, Trash2 } from "lucide-react";
import {
  MAX_PROJECT_NAME_LENGTH,
  MAX_REQUEST_TEXT_LENGTH,
  MIN_REQUEST_TEXT_LENGTH,
} from "@briefready/shared";
import { Button } from "@/components/ui/button";
import { EXAMPLE_REQUESTS } from "@/lib/examples";
import {
  buildAnnotatedSegments,
  findAllQuoteSpans,
} from "@/lib/highlightSegments";
import { useBriefStore } from "@/stores/briefStore";

const WARNING_THRESHOLD = 7200;

export function OriginalRequestPanel() {
  const projectName = useBriefStore((s) => s.projectName);
  const requestText = useBriefStore((s) => s.requestText);
  const analyzedRequestText = useBriefStore((s) => s.analyzedRequestText);
  const isEditingRawRequest = useBriefStore((s) => s.isEditingRawRequest);
  const analysisStatus = useBriefStore((s) => s.analysisStatus);
  const vagueTerms = useBriefStore((s) => s.vagueTerms);
  const activeQuoteHighlight = useBriefStore((s) => s.activeQuoteHighlight);
  const activeQuoteOccurrence = useBriefStore((s) => s.activeQuoteOccurrence);
  const selectedRequestText = useBriefStore((s) => s.selectedRequestText);
  const pendingQuoteItemId = useBriefStore((s) => s.pendingQuoteItemId);

  const setProjectName = useBriefStore((s) => s.setProjectName);
  const setRequestText = useBriefStore((s) => s.setRequestText);
  const setIsEditingRawRequest = useBriefStore((s) => s.setIsEditingRawRequest);
  const loadExample = useBriefStore((s) => s.loadExample);
  const clearAll = useBriefStore((s) => s.clearAll);
  const generateBrief = useBriefStore((s) => s.generateBrief);
  const cycleQuoteOccurrence = useBriefStore((s) => s.cycleQuoteOccurrence);
  const clearQuoteHighlight = useBriefStore((s) => s.clearQuoteHighlight);
  const setSelectedRequestText = useBriefStore((s) => s.setSelectedRequestText);
  const setPendingQuoteItemId = useBriefStore((s) => s.setPendingQuoteItemId);
  const applySelectedQuoteToPendingItem = useBriefStore(
    (s) => s.applySelectedQuoteToPendingItem,
  );
  const focusQuestionFromVagueTerm = useBriefStore(
    (s) => s.focusQuestionFromVagueTerm,
  );

  const activeMarkRef = useRef<HTMLElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const trimmedLength = requestText.trim().length;
  const isLoading = analysisStatus === "loading";
  const hasAnalysis =
    analysisStatus === "success" && analyzedRequestText.length > 0;
  const isNearLimit = requestText.length >= WARNING_THRESHOLD;
  const isOverLimit = requestText.length > MAX_REQUEST_TEXT_LENGTH;
  const canSubmit =
    !isLoading && trimmedLength >= MIN_REQUEST_TEXT_LENGTH && !isOverLimit;

  useEffect(() => {
    if (
      activeQuoteHighlight !== null &&
      activeMarkRef.current !== null &&
      typeof activeMarkRef.current.scrollIntoView === "function"
    ) {
      activeMarkRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeQuoteHighlight, activeQuoteOccurrence]);

  const handleShortcutKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>,
  ) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      if (canSubmit) {
        void generateBrief();
      }
    }
  };

  const handleTextareaSelect = (event: SyntheticEvent<HTMLTextAreaElement>) => {
    const el = event.currentTarget;
    const selected = el.value.slice(el.selectionStart, el.selectionEnd).trim();
    setSelectedRequestText(selected);
  };

  const handleAnnotatedSelection = () => {
    const selection = window.getSelection()?.toString().trim() ?? "";
    setSelectedRequestText(selection);
  };

  const showEditor = !hasAnalysis || isEditingRawRequest;
  const quoteMatches = hasAnalysis
    ? findAllQuoteSpans(analyzedRequestText, activeQuoteHighlight)
    : [];
  const normalizedOccurrence =
    quoteMatches.length > 0
      ? ((activeQuoteOccurrence % quoteMatches.length) + quoteMatches.length) %
        quoteMatches.length
      : 0;
  const segments = hasAnalysis
    ? buildAnnotatedSegments(
        analyzedRequestText,
        vagueTerms,
        activeQuoteHighlight,
        normalizedOccurrence,
      )
    : [];

  let attachedActiveRef = false;

  return (
    <aside
      aria-labelledby="original-request-heading"
      className="rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5 lg:sticky lg:top-20"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2
            id="original-request-heading"
            className="text-base font-bold tracking-tight text-foreground"
          >
            Original Request
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasAnalysis && !isEditingRawRequest ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setIsEditingRawRequest(true);
              }}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit request</span>
            </Button>
          ) : null}

          {hasAnalysis && isEditingRawRequest ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setIsEditingRawRequest(false);
              }}
            >
              View annotated
            </Button>
          ) : null}
        </div>
      </div>

      {pendingQuoteItemId !== null ? (
        <div
          role="status"
          className="mb-3 rounded-lg border border-amber-300 bg-[#fffbeb] p-3 text-xs text-[#92400e]"
        >
          <p className="font-semibold">
            Quote needed to mark this item as Confirmed
          </p>
          <p className="mt-1">
            Highlight a phrase in the request text below, then click &ldquo;Use
            as quote&rdquo;.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              disabled={selectedRequestText.length === 0}
              onClick={() => {
                applySelectedQuoteToPendingItem();
              }}
            >
              <Quote className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Use as quote</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setPendingQuoteItemId(null);
              }}
            >
              Cancel
            </Button>
          </div>
          {selectedRequestText.length > 0 ? (
            <p className="mt-2 font-mono text-[11px] text-foreground">
              Selected: &ldquo;{selectedRequestText}&rdquo;
            </p>
          ) : null}
        </div>
      ) : null}

      {showEditor ? (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (canSubmit) {
              void generateBrief();
            }
          }}
          noValidate
        >
          <div className="space-y-1.5">
            <label
              htmlFor="project-name-input"
              className="block text-sm font-medium text-foreground"
            >
              Project name{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </label>
            <input
              id="project-name-input"
              type="text"
              value={projectName}
              maxLength={MAX_PROJECT_NAME_LENGTH}
              disabled={isLoading}
              onChange={(event) => {
                setProjectName(event.target.value);
              }}
              onKeyDown={handleShortcutKeyDown}
              placeholder="e.g. Maple Street Cafe"
              className="min-h-11 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 disabled:bg-secondary"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="request-textarea"
                className="text-sm font-medium text-foreground"
              >
                Client request
              </label>

              <select
                id="example-request-select"
                aria-label="Try an example"
                value=""
                disabled={isLoading}
                onChange={(event) => {
                  if (event.target.value.length > 0) {
                    loadExample(event.target.value);
                  }
                }}
                className="min-h-9 rounded-md border border-input bg-card px-2.5 py-1 text-xs font-medium text-foreground"
              >
                <option value="">Try an example...</option>
                {EXAMPLE_REQUESTS.map((example) => (
                  <option key={example.id} value={example.id}>
                    {example.label}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              ref={textareaRef}
              id="request-textarea"
              rows={10}
              value={requestText}
              disabled={isLoading}
              onChange={(event) => {
                setRequestText(event.target.value);
              }}
              onKeyDown={handleShortcutKeyDown}
              onSelect={handleTextareaSelect}
              placeholder="Paste a raw client email, message, or brief here..."
              aria-describedby="request-char-hint"
              className="w-full resize-y rounded-md border border-input bg-card p-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/70 disabled:bg-secondary"
            />

            <div
              id="request-char-hint"
              className="flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <span className="text-muted-foreground">
                {trimmedLength < MIN_REQUEST_TEXT_LENGTH
                  ? `Enter at least ${String(MIN_REQUEST_TEXT_LENGTH)} characters (${String(MIN_REQUEST_TEXT_LENGTH - trimmedLength)} more).`
                  : "Press Ctrl+Enter (Cmd+Enter on Mac) to generate."}
              </span>
              <span
                className={`font-mono ${
                  isOverLimit
                    ? "font-semibold text-[#9f1239]"
                    : isNearLimit
                      ? "font-semibold text-[#92400e]"
                      : "text-muted-foreground"
                }`}
              >
                {requestText.length.toLocaleString()} /{" "}
                {MAX_REQUEST_TEXT_LENGTH.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={!canSubmit}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>
                {isLoading ? "Reading your request..." : "Generate Brief"}
              </span>
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={
                isLoading ||
                (requestText.length === 0 &&
                  projectName.length === 0 &&
                  !hasAnalysis)
              }
              onClick={clearAll}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Clear</span>
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {vagueTerms.length > 0
                ? "Amber underlines mark vague terms — click one to jump to its question."
                : "Original request text shown verbatim."}
            </span>

            {activeQuoteHighlight !== null ? (
              <div className="flex flex-wrap items-center gap-2">
                {quoteMatches.length > 1 ? (
                  <button
                    type="button"
                    onClick={cycleQuoteOccurrence}
                    className="font-medium text-primary underline underline-offset-2 cursor-pointer"
                  >
                    Match {String(normalizedOccurrence + 1)} of{" "}
                    {String(quoteMatches.length)} — Next
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={clearQuoteHighlight}
                  className="font-medium text-primary underline underline-offset-2 cursor-pointer"
                >
                  Clear highlight
                </button>
              </div>
            ) : null}
          </div>

          <div
            role="region"
            aria-label="Annotated original client request"
            onMouseUp={handleAnnotatedSelection}
            onKeyUp={handleAnnotatedSelection}
            className="max-h-[56vh] overflow-y-auto rounded-lg border border-border bg-surface-subtle/60 p-4 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap text-foreground select-text"
          >
            {segments.map((segment) => {
              const key = `${String(segment.start)}-${String(segment.end)}`;

              if (segment.isActiveQuote && segment.vagueTerm !== null) {
                const refCallback =
                  segment.isFocusedQuote && !attachedActiveRef
                    ? (node: HTMLElement | null) => {
                        activeMarkRef.current = node;
                      }
                    : undefined;
                if (segment.isFocusedQuote) {
                  attachedActiveRef = true;
                }
                const vt = segment.vagueTerm;
                return (
                  <mark
                    key={key}
                    ref={refCallback}
                    data-active-quote="true"
                    data-focused-quote={
                      segment.isFocusedQuote ? "true" : undefined
                    }
                    className={`rounded-xs px-0.5 text-foreground ${
                      segment.isFocusedQuote
                        ? "bg-emerald-200/90 ring-2 ring-emerald-700"
                        : "bg-emerald-100/80 ring-1 ring-emerald-500"
                    }`}
                  >
                    <button
                      type="button"
                      title={vt.suggestedQuestion}
                      onClick={() => {
                        focusQuestionFromVagueTerm(vt);
                      }}
                      className="inline border-b-2 border-amber-500 text-left font-inherit cursor-pointer"
                    >
                      {segment.text}
                    </button>
                  </mark>
                );
              }

              if (segment.isActiveQuote) {
                const refCallback =
                  segment.isFocusedQuote && !attachedActiveRef
                    ? (node: HTMLElement | null) => {
                        activeMarkRef.current = node;
                      }
                    : undefined;
                if (segment.isFocusedQuote) {
                  attachedActiveRef = true;
                }
                return (
                  <mark
                    key={key}
                    ref={refCallback}
                    data-active-quote="true"
                    data-focused-quote={
                      segment.isFocusedQuote ? "true" : undefined
                    }
                    className={`rounded-xs px-0.5 text-foreground ${
                      segment.isFocusedQuote
                        ? "bg-emerald-200/90 ring-2 ring-emerald-700"
                        : "bg-emerald-100/80 ring-1 ring-emerald-500"
                    }`}
                  >
                    {segment.text}
                  </mark>
                );
              }

              if (segment.vagueTerm !== null) {
                const vt = segment.vagueTerm;
                return (
                  <span key={key} className="group/vt relative inline">
                    <button
                      type="button"
                      title={vt.suggestedQuestion}
                      aria-label={`${segment.text} — vague term: ${vt.suggestedQuestion}`}
                      onClick={() => {
                        focusQuestionFromVagueTerm(vt);
                      }}
                      className="inline rounded-xs border-b-2 border-amber-500 bg-amber-100/70 px-0.5 text-left text-foreground hover:bg-amber-200/70 cursor-pointer"
                    >
                      {segment.text}
                    </button>
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute bottom-full left-0 z-20 mb-1.5 hidden w-60 rounded-md border border-border-strong bg-card p-2 text-xs font-normal text-foreground shadow-md group-hover/vt:block group-focus-within/vt:block"
                    >
                      {vt.suggestedQuestion}
                    </span>
                  </span>
                );
              }

              return <span key={key}>{segment.text}</span>;
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void generateBrief();
              }}
              disabled={!canSubmit}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Re-analyse</span>
            </Button>

            <Button variant="ghost" size="sm" onClick={clearAll}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </Button>
          </div>
        </div>
      )}
    </aside>
  );
}
