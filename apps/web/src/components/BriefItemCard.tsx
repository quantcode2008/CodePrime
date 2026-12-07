import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  LocateFixed,
  Pencil,
  Quote,
  Trash2,
} from "lucide-react";
import {
  BRIEF_ITEM_STATUSES,
  type BriefItem,
  type BriefItemStatus,
} from "@briefready/shared";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { useBriefStore } from "@/stores/briefStore";

interface BriefItemCardProps {
  item: BriefItem;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDragStartItem: (id: string) => void;
  onDropOnItem: (targetId: string, transferredId?: string) => void;
}

const STATUS_DISPLAY: Record<BriefItemStatus, string> = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
};

export function BriefItemCard({
  item,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  onDragStartItem,
  onDropOnItem,
}: BriefItemCardProps) {
  const updateItem = useBriefStore((s) => s.updateItem);
  const deleteItem = useBriefStore((s) => s.deleteItem);
  const showQuoteInRequest = useBriefStore((s) => s.showQuoteInRequest);
  const setPendingQuoteItemId = useBriefStore((s) => s.setPendingQuoteItemId);
  const pendingQuoteItemId = useBriefStore((s) => s.pendingQuoteItemId);

  const [isEditing, setIsEditing] = useState(false);
  const [quotePromptOpen, setQuotePromptOpen] = useState(false);
  const [draftQuote, setDraftQuote] = useState(item.quote ?? "");

  const isWaitingForQuote = quotePromptOpen || pendingQuoteItemId === item.id;

  const handleStatusChange = (nextStatus: BriefItemStatus) => {
    if (nextStatus === item.status) {
      return;
    }

    if (nextStatus === "missing") {
      setQuotePromptOpen(false);
      updateItem(item.id, {
        status: "missing",
        value: "To be confirmed",
        quote: null,
      });
      return;
    }

    if (nextStatus === "confirmed") {
      const existingQuote = item.quote?.trim() ?? "";
      if (existingQuote.length === 0) {
        setDraftQuote("");
        setQuotePromptOpen(true);
        setPendingQuoteItemId(item.id);
        return;
      }
    }

    setQuotePromptOpen(false);
    updateItem(item.id, { status: nextStatus });
  };

  const handleApplyInlineQuote = () => {
    const clean = draftQuote.trim();
    if (clean.length === 0) {
      return;
    }
    updateItem(item.id, {
      status: "confirmed",
      quote: clean,
      value: item.value === "To be confirmed" ? clean : item.value,
    });
    setQuotePromptOpen(false);
  };

  return (
    <article
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", item.id);
        onDragStartItem(item.id);
      }}
      onDragOver={(event) => {
        event.preventDefault();
      }}
      onDrop={(event) => {
        event.preventDefault();
        const transferredId = event.dataTransfer.getData("text/plain");
        onDropOnItem(
          item.id,
          transferredId.length > 0 ? transferredId : undefined,
        );
      }}
      className={`min-w-0 rounded-xl border bg-card p-4 transition-colors ${
        pendingQuoteItemId === item.id
          ? "border-amber-400 ring-1 ring-amber-400"
          : "border-border"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="hidden cursor-grab text-muted-foreground sm:inline-flex"
            aria-hidden="true"
            title="Drag to reorder"
          >
            <GripVertical className="h-4 w-4" />
          </span>
          <StatusBadge status={item.status} />
          <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {item.category.replace("_", " ")}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            disabled={!canMoveUp}
            onClick={onMoveUp}
            aria-label={`Move ${item.label} up`}
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-40 cursor-pointer"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!canMoveDown}
            onClick={onMoveDown}
            aria-label={`Move ${item.label} down`}
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-40 cursor-pointer"
          >
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsEditing((prev) => !prev);
            }}
            aria-label={
              isEditing ? `Done editing ${item.label}` : `Edit ${item.label}`
            }
            className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEditing ? "Done" : "Edit"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              deleteItem(item.id);
            }}
            aria-label={`Delete ${item.label}`}
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-md text-[#9f1239] hover:bg-[#fff1f2] cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Inline status segmented control */}
      <div
        role="group"
        aria-label={`Status for ${item.label}`}
        className="mt-3 inline-flex flex-wrap gap-1 rounded-lg border border-border bg-surface-subtle p-1"
      >
        {BRIEF_ITEM_STATUSES.map((statusOption) => {
          const active = item.status === statusOption;
          return (
            <button
              key={statusOption}
              type="button"
              aria-pressed={active}
              onClick={() => {
                handleStatusChange(statusOption);
              }}
              className={`min-h-8 rounded-md px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {STATUS_DISPLAY[statusOption]}
            </button>
          );
        })}
      </div>

      {isWaitingForQuote ? (
        <div
          role="status"
          className="mt-3 space-y-2 rounded-lg border border-amber-300 bg-[#fffbeb] p-3 text-xs text-[#92400e]"
        >
          <p className="font-semibold">
            A quote is required before marking this item Confirmed.
          </p>
          <p>
            Select text in the Original Request panel and click &ldquo;Use as
            quote&rdquo;, or enter an exact quote below:
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              aria-label={`Quote for ${item.label}`}
              value={draftQuote}
              onChange={(event) => {
                setDraftQuote(event.target.value);
              }}
              placeholder="Paste exact quote from request..."
              className="min-h-9 flex-1 rounded-md border border-input bg-card px-2.5 py-1 font-mono text-xs text-foreground"
            />
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={draftQuote.trim().length === 0}
                onClick={handleApplyInlineQuote}
              >
                <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Confirm with quote</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQuotePromptOpen(false);
                  setPendingQuoteItemId(null);
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {isEditing ? (
        <div className="mt-3 space-y-3 rounded-lg border border-border bg-surface-subtle/50 p-3">
          <div className="space-y-1">
            <label
              htmlFor={`item-label-${item.id}`}
              className="block text-xs font-semibold text-foreground"
            >
              Label
            </label>
            <input
              id={`item-label-${item.id}`}
              type="text"
              value={item.label}
              onChange={(event) => {
                updateItem(item.id, { label: event.target.value });
              }}
              className="min-h-10 w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor={`item-value-${item.id}`}
              className="block text-xs font-semibold text-foreground"
            >
              Value
            </label>
            <textarea
              id={`item-value-${item.id}`}
              rows={2}
              value={item.value}
              disabled={item.status === "missing"}
              onChange={(event) => {
                updateItem(item.id, { value: event.target.value });
              }}
              className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground disabled:bg-secondary"
            />
          </div>

          {item.status !== "missing" ? (
            <div className="space-y-1">
              <label
                htmlFor={`item-quote-${item.id}`}
                className="block text-xs font-semibold text-foreground"
              >
                Quote
              </label>
              <input
                id={`item-quote-${item.id}`}
                type="text"
                value={item.quote ?? ""}
                onChange={(event) => {
                  updateItem(item.id, {
                    quote:
                      event.target.value.length > 0 ? event.target.value : null,
                  });
                }}
                className="min-h-10 w-full rounded-md border border-input bg-card px-3 py-1.5 font-mono text-xs text-foreground"
              />
            </div>
          ) : null}

          <div className="space-y-1">
            <label
              htmlFor={`item-note-${item.id}`}
              className="block text-xs font-semibold text-foreground"
            >
              Note
            </label>
            <input
              id={`item-note-${item.id}`}
              type="text"
              value={item.note ?? ""}
              onChange={(event) => {
                updateItem(item.id, {
                  note:
                    event.target.value.length > 0 ? event.target.value : null,
                });
              }}
              placeholder="Optional scoping note..."
              className="min-h-10 w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground"
            />
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <h4 className="wrap-anywhere text-sm font-semibold text-foreground">
            {item.label}
          </h4>
          <p className="wrap-anywhere text-sm leading-relaxed text-foreground/90">
            {item.value}
          </p>

          {item.status !== "missing" &&
          item.quote !== null &&
          item.quote.trim().length > 0 ? (
            <div className="rounded-r-md border-l-2 border-border-strong bg-surface-subtle/60 px-3 py-2">
              <blockquote className="wrap-anywhere font-mono text-xs leading-relaxed text-foreground">
                &ldquo;{item.quote}&rdquo;
              </blockquote>
              <button
                type="button"
                onClick={() => {
                  showQuoteInRequest(item.quote ?? "");
                }}
                aria-label={`Show in request: quote for ${item.label}`}
                className="mt-1.5 inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-primary underline-offset-2 hover:underline cursor-pointer"
              >
                <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Show in request</span>
              </button>
            </div>
          ) : null}

          {item.note !== null && item.note.trim().length > 0 ? (
            <p className="wrap-anywhere text-xs leading-relaxed text-muted-foreground">
              Note: {item.note}
            </p>
          ) : null}
        </div>
      )}
    </article>
  );
}
