import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import {
  AlertOctagon,
  ArrowDown,
  ArrowDownCircle,
  ArrowUp,
  GripVertical,
  MinusCircle,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { QUESTION_PRIORITIES, type QuestionPriority } from "@briefready/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useBriefStore } from "@/stores/briefStore";

const PRIORITY_LABELS: Record<QuestionPriority, string> = {
  high: "High priority",
  medium: "Medium priority",
  low: "Low priority",
};

function PriorityBadge({ priority }: { priority: QuestionPriority }) {
  if (priority === "high") {
    return (
      <Badge variant="missing">
        <AlertOctagon className="h-3.5 w-3.5" aria-hidden="true" />
        <span>High</span>
      </Badge>
    );
  }
  if (priority === "medium") {
    return (
      <Badge variant="unclear">
        <MinusCircle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Medium</span>
      </Badge>
    );
  }
  return (
    <Badge variant="secondary">
      <ArrowDownCircle className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Low</span>
    </Badge>
  );
}

export function QuestionsSection() {
  const questions = useBriefStore((s) => s.questions);
  const focusedQuestionId = useBriefStore((s) => s.focusedQuestionId);
  const addQuestion = useBriefStore((s) => s.addQuestion);
  const updateQuestion = useBriefStore((s) => s.updateQuestion);
  const deleteQuestion = useBriefStore((s) => s.deleteQuestion);
  const moveQuestion = useBriefStore((s) => s.moveQuestion);
  const reorderQuestionsById = useBriefStore((s) => s.reorderQuestionsById);
  const clearFocusedQuestion = useBriefStore((s) => s.clearFocusedQuestion);

  const [newQuestionText, setNewQuestionText] = useState("");
  const [newPriority, setNewPriority] = useState<QuestionPriority>("high");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const questionRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const addInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (focusedQuestionId === null) {
      return;
    }
    const targetEl = questionRefs.current.get(focusedQuestionId);
    if (targetEl !== undefined) {
      if (typeof targetEl.scrollIntoView === "function") {
        targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      targetEl.focus();
    }
  }, [focusedQuestionId, questions]);

  const handleAdd = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newQuestionText.trim().length === 0) {
      return;
    }
    addQuestion(newQuestionText, newPriority);
    setNewQuestionText("");
    addInputRef.current?.focus();
  };

  return (
    <section
      aria-labelledby="questions-section-heading"
      className="rounded-xl border border-border bg-card p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3
            id="questions-section-heading"
            className="text-base font-bold tracking-tight text-foreground"
          >
            Clarifying Questions ({questions.length})
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Grouped by priority. Select which questions to include when copying.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleAdd}
        className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        <label htmlFor="add-question-input" className="sr-only">
          Add clarifying question
        </label>
        <input
          ref={addInputRef}
          id="add-question-input"
          type="text"
          value={newQuestionText}
          onChange={(event) => {
            setNewQuestionText(event.target.value);
          }}
          placeholder="Add a clarifying question..."
          className="min-h-11 flex-1 rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground"
        />

        <label htmlFor="add-question-priority" className="sr-only">
          Question priority
        </label>
        <select
          id="add-question-priority"
          value={newPriority}
          onChange={(event) => {
            setNewPriority(event.target.value as QuestionPriority);
          }}
          className="min-h-11 rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground"
        >
          {QUESTION_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {PRIORITY_LABELS[priority]}
            </option>
          ))}
        </select>

        <Button
          type="submit"
          variant="secondary"
          disabled={newQuestionText.trim().length === 0}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add question</span>
        </Button>
      </form>

      {questions.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          No clarifying questions yet. Add one above if anything needs client
          confirmation.
        </p>
      ) : (
        <div className="mt-5 space-y-5">
          {QUESTION_PRIORITIES.map((priorityGroup) => {
            const group = questions.filter((q) => q.priority === priorityGroup);
            if (group.length === 0) {
              return null;
            }

            return (
              <div key={priorityGroup} className="space-y-2.5">
                <h4 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                  {PRIORITY_LABELS[priorityGroup]} ({group.length})
                </h4>

                <ol className="space-y-2.5">
                  {group.map((q) => {
                    const globalIndex = questions.findIndex(
                      (item) => item.id === q.id,
                    );
                    const isFocused = focusedQuestionId === q.id;
                    const isEditing = editingId === q.id;
                    const includeCheckboxId = `include-q-${q.id}`;

                    return (
                      <li
                        key={q.id}
                        tabIndex={-1}
                        ref={(node) => {
                          if (node !== null) {
                            questionRefs.current.set(q.id, node);
                          } else {
                            questionRefs.current.delete(q.id);
                          }
                        }}
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = "move";
                          event.dataTransfer.setData("text/plain", q.id);
                          setDraggedId(q.id);
                        }}
                        onDragOver={(event) => {
                          event.preventDefault();
                        }}
                        onDrop={(event) => {
                          event.preventDefault();
                          const transferredId =
                            event.dataTransfer.getData("text/plain");
                          const sourceId =
                            transferredId.length > 0
                              ? transferredId
                              : draggedId;
                          if (sourceId !== null) {
                            reorderQuestionsById(sourceId, q.id);
                            setDraggedId(null);
                          }
                        }}
                        onBlur={() => {
                          if (isFocused) {
                            clearFocusedQuestion();
                          }
                        }}
                        className={`rounded-lg border p-3.5 transition-colors ${
                          isFocused
                            ? "border-primary bg-secondary/60 ring-2 ring-primary/30"
                            : "border-border bg-card"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="hidden cursor-grab text-muted-foreground sm:inline-flex"
                              aria-hidden="true"
                            >
                              <GripVertical className="h-4 w-4" />
                            </span>
                            <PriorityBadge priority={q.priority} />

                            <label
                              htmlFor={includeCheckboxId}
                              className="inline-flex min-h-8 items-center gap-1.5 text-xs font-medium text-muted-foreground cursor-pointer"
                            >
                              <input
                                id={includeCheckboxId}
                                type="checkbox"
                                checked={q.includeInCopy}
                                onChange={(event) => {
                                  updateQuestion(q.id, {
                                    includeInCopy: event.target.checked,
                                  });
                                }}
                                className="h-4 w-4 accent-[#0f6b63] cursor-pointer"
                              />
                              <span>Include in copy</span>
                            </label>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={globalIndex <= 0}
                              onClick={() => {
                                moveQuestion(q.id, -1);
                              }}
                              aria-label={`Move question up: ${q.question}`}
                              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowUp className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={globalIndex >= questions.length - 1}
                              onClick={() => {
                                moveQuestion(q.id, 1);
                              }}
                              aria-label={`Move question down: ${q.question}`}
                              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowDown
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(isEditing ? null : q.id);
                              }}
                              aria-label={
                                isEditing
                                  ? `Done editing question`
                                  : `Edit question: ${q.question}`
                              }
                              className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground hover:bg-secondary cursor-pointer"
                            >
                              <Pencil
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>{isEditing ? "Done" : "Edit"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteQuestion(q.id);
                              }}
                              aria-label={`Delete question: ${q.question}`}
                              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-md text-[#9f1239] hover:bg-[#fff1f2] cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="mt-3 space-y-2">
                            <label
                              htmlFor={`edit-q-text-${q.id}`}
                              className="sr-only"
                            >
                              Question text
                            </label>
                            <textarea
                              id={`edit-q-text-${q.id}`}
                              rows={2}
                              value={q.question}
                              onChange={(event) => {
                                updateQuestion(q.id, {
                                  question: event.target.value,
                                });
                              }}
                              className="w-full rounded-md border border-input bg-card p-2 text-sm text-foreground"
                            />
                            <div className="flex items-center gap-2">
                              <label
                                htmlFor={`edit-q-prio-${q.id}`}
                                className="text-xs font-medium text-muted-foreground"
                              >
                                Priority
                              </label>
                              <select
                                id={`edit-q-prio-${q.id}`}
                                value={q.priority}
                                onChange={(event) => {
                                  updateQuestion(q.id, {
                                    priority: event.target
                                      .value as QuestionPriority,
                                  });
                                }}
                                className="min-h-9 rounded-md border border-input bg-card px-2 py-1 text-xs text-foreground"
                              >
                                {QUESTION_PRIORITIES.map((p) => (
                                  <option key={p} value={p}>
                                    {PRIORITY_LABELS[p]}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-2 wrap-anywhere text-sm leading-relaxed text-foreground">
                            {q.question}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
