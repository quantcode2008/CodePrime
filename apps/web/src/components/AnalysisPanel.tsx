import { useRef, useState, type SyntheticEvent } from "react";
import {
  AlertCircle,
  FileSearch,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  BRIEF_CATEGORIES,
  BRIEF_ITEM_STATUSES,
  type BriefCategory,
  type BriefItemStatus,
} from "@briefready/shared";
import { BriefItemCard } from "@/components/BriefItemCard";
import { DeliverablesChecklist } from "@/components/DeliverablesChecklist";
import { ExportBar } from "@/components/ExportBar";
import { QuestionsSection } from "@/components/QuestionsSection";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { formatCategoryLabel } from "@/lib/export";
import { useBriefStore } from "@/stores/briefStore";

interface AnalysisPanelProps {
  mobileSection?: "brief" | "questions" | "all";
}

export function AnalysisPanel({ mobileSection = "all" }: AnalysisPanelProps) {
  const analysisStatus = useBriefStore((s) => s.analysisStatus);
  const error = useBriefStore((s) => s.error);
  const projectName = useBriefStore((s) => s.projectName);
  const summary = useBriefStore((s) => s.summary);
  const items = useBriefStore((s) => s.items);
  const demotedCount = useBriefStore((s) => s.demotedCount);
  const statusFilter = useBriefStore((s) => s.statusFilter);

  const setProjectName = useBriefStore((s) => s.setProjectName);
  const setSummary = useBriefStore((s) => s.setSummary);
  const setStatusFilter = useBriefStore((s) => s.setStatusFilter);
  const generateBrief = useBriefStore((s) => s.generateBrief);
  const cancelGeneration = useBriefStore((s) => s.cancelGeneration);
  const addItem = useBriefStore((s) => s.addItem);
  const reorderItemsById = useBriefStore((s) => s.reorderItemsById);

  const [isEditingSummary, setIsEditingSummary] = useState(false);
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [newCategory, setNewCategory] = useState<BriefCategory>("feature");
  const [newStatus, setNewStatus] = useState<BriefItemStatus>("missing");
  const [newLabel, setNewLabel] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newQuote, setNewQuote] = useState("");
  const [newNote, setNewNote] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);

  const addItemLabelRef = useRef<HTMLInputElement | null>(null);

  if (analysisStatus === "idle") {
    return (
      <section
        aria-labelledby="analysis-empty-heading"
        className="rounded-xl border border-border bg-card p-6 sm:p-8"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-secondary text-primary">
          <FileSearch className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2
          id="analysis-empty-heading"
          className="mt-4 text-lg font-bold tracking-tight text-foreground"
        >
          Ready to turn a raw request into a structured brief
        </h2>
        <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
          Paste a client email or choose an example on the left, then click{" "}
          <strong>Generate Brief</strong>. Every requirement will be sorted into
          Confirmed, Unclear, or Missing with verbatim quotes.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-surface-subtle/40 p-3.5">
            <StatusBadge status="confirmed" />
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Explicitly stated with a verified quote from the original text.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface-subtle/40 p-3.5">
            <StatusBadge status="unclear" />
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Mentioned vaguely or needing client clarification before scoping.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface-subtle/40 p-3.5">
            <StatusBadge status="missing" />
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Omitted from the request—surfaced as &ldquo;To be
              confirmed&rdquo;.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (analysisStatus === "loading") {
    return (
      <section
        aria-live="polite"
        aria-busy="true"
        className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3" role="status">
            <Loader2
              className="h-5 w-5 animate-spin text-primary"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-bold text-foreground">
                Reading your request...
              </h2>
              <p className="text-xs text-muted-foreground">
                Extracting requirements, checking quotes, and flagging vague
                terms.
              </p>
            </div>
          </div>

          <Button variant="outline" size="sm" onClick={cancelGeneration}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cancel</span>
          </Button>
        </div>

        <div className="space-y-3" aria-hidden="true">
          <div className="h-20 animate-pulse rounded-lg bg-secondary" />
          <div className="h-28 animate-pulse rounded-lg bg-secondary" />
          <div className="h-28 animate-pulse rounded-lg bg-secondary" />
        </div>
      </section>
    );
  }

  if (analysisStatus === "error" && error !== null) {
    return (
      <section
        role="alert"
        className="rounded-xl border border-rose-300 bg-[#fff1f2] p-5 text-[#9f1239] sm:p-6"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="space-y-3">
            <div>
              <h2 className="text-base font-bold">Could not generate brief</h2>
              <p className="mt-1 text-sm text-foreground">{error.message}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => {
                  void generateBrief();
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </Button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const confirmedCount = items.filter((i) => i.status === "confirmed").length;
  const unclearCount = items.filter((i) => i.status === "unclear").length;
  const missingCount = items.filter((i) => i.status === "missing").length;

  const filteredItems =
    statusFilter === "all"
      ? items
      : items.filter((item) => item.status === statusFilter);

  const handleOpenAddItem = () => {
    setIsAddingItem(true);
    setAddError(null);
    window.setTimeout(() => {
      addItemLabelRef.current?.focus();
    }, 0);
  };

  const handleAddItemSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanLabel = newLabel.trim();
    const cleanValue = newValue.trim();
    const cleanQuote = newQuote.trim();

    if (cleanLabel.length === 0) {
      setAddError("Label is required.");
      return;
    }
    if (newStatus !== "missing" && cleanValue.length === 0) {
      setAddError("Value is required for Confirmed or Unclear items.");
      return;
    }
    if (newStatus === "confirmed" && cleanQuote.length === 0) {
      setAddError("Confirmed items require a verbatim quote.");
      return;
    }

    addItem({
      category: newCategory,
      label: cleanLabel,
      value: newStatus === "missing" ? "To be confirmed" : cleanValue,
      status: newStatus,
      quote:
        newStatus === "missing"
          ? null
          : cleanQuote.length > 0
            ? cleanQuote
            : null,
      note: newNote.trim().length > 0 ? newNote.trim() : null,
    });

    setNewLabel("");
    setNewValue("");
    setNewQuote("");
    setNewNote("");
    setAddError(null);
    setIsAddingItem(false);
  };

  const showBriefContent = mobileSection === "all" || mobileSection === "brief";
  const showQuestionsContent =
    mobileSection === "all" || mobileSection === "questions";

  return (
    <div className="space-y-6">
      {showBriefContent ? (
        <>
          {/* Summary + Export */}
          <section
            aria-labelledby="brief-summary-heading"
            className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                {isEditingSummary ? (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="edit-brief-project-name"
                        className="block text-xs font-semibold text-foreground"
                      >
                        Project title
                      </label>
                      <input
                        id="edit-brief-project-name"
                        type="text"
                        value={projectName}
                        onChange={(event) => {
                          setProjectName(event.target.value);
                        }}
                        placeholder="Project Brief"
                        className="min-h-10 w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm font-semibold text-foreground"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="edit-brief-summary"
                        className="block text-xs font-semibold text-foreground"
                      >
                        Summary
                      </label>
                      <textarea
                        id="edit-brief-summary"
                        rows={3}
                        value={summary}
                        onChange={(event) => {
                          setSummary(event.target.value);
                        }}
                        className="w-full rounded-md border border-input bg-card p-2.5 text-sm text-foreground"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <h2
                      id="brief-summary-heading"
                      className="wrap-anywhere text-lg font-bold tracking-tight text-foreground"
                    >
                      {projectName.trim().length > 0
                        ? projectName.trim()
                        : "Structured Brief"}
                    </h2>
                    <p className="mt-1.5 max-w-[65ch] wrap-anywhere text-sm leading-relaxed text-muted-foreground">
                      {summary}
                    </p>
                  </div>
                )}
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsEditingSummary((prev) => !prev);
                }}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEditingSummary ? "Done" : "Edit summary"}</span>
              </Button>
            </div>

            {demotedCount > 0 ? (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-amber-300 bg-[#fffbeb] px-3 py-2.5 text-xs text-[#92400e]"
              >
                <ShieldAlert
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {demotedCount === 1
                    ? "1 item couldn't be verified against your request and was marked Unclear."
                    : `${String(demotedCount)} items couldn't be verified against your request and were marked Unclear.`}
                </span>
              </div>
            ) : null}

            <ExportBar />
          </section>

          {/* Filter bar + Add item + Grouped Items */}
          <section aria-labelledby="brief-items-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3
                id="brief-items-heading"
                className="text-base font-bold tracking-tight text-foreground"
              >
                Brief Items ({items.length})
              </h3>

              <Button variant="secondary" size="sm" onClick={handleOpenAddItem}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add item</span>
              </Button>
            </div>

            <div
              role="group"
              aria-label="Filter items by status"
              className="flex flex-wrap gap-2"
            >
              {(
                [
                  { id: "all", label: "All", count: items.length },
                  {
                    id: "confirmed",
                    label: "Confirmed",
                    count: confirmedCount,
                  },
                  { id: "unclear", label: "Unclear", count: unclearCount },
                  { id: "missing", label: "Missing", count: missingCount },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setStatusFilter(tab.id);
                    }}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? "border-foreground bg-foreground text-card"
                        : "border-border-strong bg-card text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="opacity-80">({tab.count})</span>
                  </button>
                );
              })}
            </div>

            {isAddingItem ? (
              <form
                onSubmit={handleAddItemSubmit}
                className="space-y-3 rounded-xl border border-primary bg-card p-4"
              >
                <h4 className="text-sm font-bold text-foreground">
                  Add brief item
                </h4>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="add-item-category"
                      className="block text-xs font-semibold text-foreground"
                    >
                      Category
                    </label>
                    <select
                      id="add-item-category"
                      value={newCategory}
                      onChange={(event) => {
                        setNewCategory(event.target.value as BriefCategory);
                      }}
                      className="min-h-10 w-full rounded-md border border-input bg-card px-2.5 text-sm text-foreground"
                    >
                      {BRIEF_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {formatCategoryLabel(category)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="add-item-status"
                      className="block text-xs font-semibold text-foreground"
                    >
                      Status
                    </label>
                    <select
                      id="add-item-status"
                      value={newStatus}
                      onChange={(event) => {
                        setNewStatus(event.target.value as BriefItemStatus);
                      }}
                      className="min-h-10 w-full rounded-md border border-input bg-card px-2.5 text-sm text-foreground"
                    >
                      {BRIEF_ITEM_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="add-item-label"
                    className="block text-xs font-semibold text-foreground"
                  >
                    Label
                  </label>
                  <input
                    ref={addItemLabelRef}
                    id="add-item-label"
                    type="text"
                    value={newLabel}
                    onChange={(event) => {
                      setNewLabel(event.target.value);
                    }}
                    placeholder="e.g. Booking calendar"
                    className="min-h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground"
                  />
                </div>

                {newStatus !== "missing" ? (
                  <>
                    <div className="space-y-1">
                      <label
                        htmlFor="add-item-value"
                        className="block text-xs font-semibold text-foreground"
                      >
                        Value
                      </label>
                      <input
                        id="add-item-value"
                        type="text"
                        value={newValue}
                        onChange={(event) => {
                          setNewValue(event.target.value);
                        }}
                        placeholder="What the request states"
                        className="min-h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="add-item-quote"
                        className="block text-xs font-semibold text-foreground"
                      >
                        Quote
                      </label>
                      <input
                        id="add-item-quote"
                        type="text"
                        value={newQuote}
                        onChange={(event) => {
                          setNewQuote(event.target.value);
                        }}
                        placeholder="Exact quote from request"
                        className="min-h-10 w-full rounded-md border border-input bg-card px-3 font-mono text-xs text-foreground"
                      />
                    </div>
                  </>
                ) : null}

                <div className="space-y-1">
                  <label
                    htmlFor="add-item-note"
                    className="block text-xs font-semibold text-foreground"
                  >
                    Note (optional)
                  </label>
                  <input
                    id="add-item-note"
                    type="text"
                    value={newNote}
                    onChange={(event) => {
                      setNewNote(event.target.value);
                    }}
                    placeholder="Why it matters or what needs checking"
                    className="min-h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground"
                  />
                </div>

                {addError !== null ? (
                  <p
                    role="alert"
                    className="text-xs font-semibold text-[#9f1239]"
                  >
                    {addError}
                  </p>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm">
                    Save item
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIsAddingItem(false);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            ) : null}

            {filteredItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-strong bg-card p-5 text-sm text-muted-foreground">
                No items match the &ldquo;{statusFilter}&rdquo; filter.
              </div>
            ) : (
              <div className="space-y-6">
                {BRIEF_CATEGORIES.map((category) => {
                  const categoryItems = filteredItems.filter(
                    (item) => item.category === category,
                  );
                  if (categoryItems.length === 0) {
                    return null;
                  }

                  return (
                    <div key={category} className="space-y-3">
                      <h4 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                        {formatCategoryLabel(category)} ({categoryItems.length})
                      </h4>

                      <div className="space-y-3">
                        {categoryItems.map((item, catIdx) => {
                          const prevItem = categoryItems[catIdx - 1];
                          const nextItem = categoryItems[catIdx + 1];
                          return (
                            <BriefItemCard
                              key={item.id}
                              item={item}
                              canMoveUp={prevItem !== undefined}
                              canMoveDown={nextItem !== undefined}
                              onMoveUp={() => {
                                if (prevItem !== undefined) {
                                  reorderItemsById(item.id, prevItem.id);
                                }
                              }}
                              onMoveDown={() => {
                                if (nextItem !== undefined) {
                                  reorderItemsById(item.id, nextItem.id);
                                }
                              }}
                              onDragStartItem={(id) => {
                                setDraggedItemId(id);
                              }}
                              onDropOnItem={(targetId, transferredId) => {
                                const sourceId = transferredId ?? draggedItemId;
                                if (sourceId !== null) {
                                  reorderItemsById(sourceId, targetId);
                                  setDraggedItemId(null);
                                }
                              }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Deliverables Checklist (F8) */}
          <DeliverablesChecklist />
        </>
      ) : null}

      {showQuestionsContent ? <QuestionsSection /> : null}
    </div>
  );
}
