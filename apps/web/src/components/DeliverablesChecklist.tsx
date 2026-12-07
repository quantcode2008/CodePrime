import { CheckSquare } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { useBriefStore } from "@/stores/briefStore";

export function DeliverablesChecklist() {
  const items = useBriefStore((s) => s.items);
  const checkedDeliverables = useBriefStore((s) => s.checkedDeliverables);
  const toggleDeliverableChecked = useBriefStore(
    (s) => s.toggleDeliverableChecked,
  );

  const confirmedScope = items.filter(
    (item) =>
      item.status === "confirmed" &&
      (item.category === "deliverable" || item.category === "feature"),
  );

  const missingScope = items.filter(
    (item) =>
      item.status === "missing" &&
      (item.category === "deliverable" || item.category === "feature"),
  );

  return (
    <section
      aria-labelledby="deliverables-checklist-heading"
      className="rounded-xl border border-border bg-card p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckSquare className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3
            id="deliverables-checklist-heading"
            className="text-base font-bold tracking-tight text-foreground"
          >
            Deliverables Checklist
          </h3>
        </div>
        <span className="text-xs text-muted-foreground">
          Confirmed scope vs. missing slots
        </span>
      </div>

      {confirmedScope.length === 0 && missingScope.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No deliverables or features confirmed yet. Confirm an item with a
          quote to populate this checklist.
        </p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {confirmedScope.map((item) => {
            const checked = checkedDeliverables[item.id] ?? false;
            const checkboxId = `deliverable-check-${item.id}`;
            return (
              <li
                key={item.id}
                className="flex items-start gap-3 rounded-lg border border-border bg-surface-subtle/40 p-3"
              >
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={checked}
                  onChange={() => {
                    toggleDeliverableChecked(item.id);
                  }}
                  className="mt-0.5 h-4 w-4 accent-[#0f6b63] cursor-pointer"
                />
                <label
                  htmlFor={checkboxId}
                  className={`min-w-0 flex-1 wrap-anywhere text-sm cursor-pointer ${
                    checked
                      ? "text-muted-foreground line-through"
                      : "text-foreground"
                  }`}
                >
                  <span className="font-semibold">{item.label}:</span>{" "}
                  <span>{item.value}</span>
                </label>
                <StatusBadge status="confirmed" />
              </li>
            );
          })}

          {missingScope.map((item) => (
            <li
              key={item.id}
              className="flex items-start gap-3 rounded-lg border border-dashed border-rose-300 bg-[#fff1f2]/50 p-3"
            >
              <span
                className="mt-0.5 inline-block h-4 w-4 shrink-0 rounded-xs border border-rose-300 bg-card"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1 wrap-anywhere text-sm">
                <span className="font-semibold text-foreground">
                  {item.label}:
                </span>{" "}
                <span className="font-mono text-xs text-[#9f1239]">
                  To be confirmed
                </span>
              </div>
              <StatusBadge status="missing" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
