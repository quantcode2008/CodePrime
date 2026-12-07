import { create } from "zustand";
import {
  MIN_REQUEST_TEXT_LENGTH,
  type BriefCategory,
  type BriefItem,
  type BriefItemStatus,
  type HealthMode,
  type QuestionPriority,
  type VagueTerm,
} from "@briefready/shared";
import { AnalyseApiError, analyseClientRequest } from "@/lib/api";
import { EXAMPLE_REQUESTS } from "@/lib/examples";
import type { ExportableQuestion } from "@/lib/export";

export type AnalysisStatus = "idle" | "loading" | "success" | "error";
export type MobileTab = "request" | "brief" | "questions";
export type StatusFilter = "all" | BriefItemStatus;

export interface ToastNotice {
  id: number;
  message: string;
  tone: "info" | "success" | "error";
  canUndoDelete?: boolean;
}

export interface AnalysisErrorState {
  code: string;
  message: string;
  statusCode: number;
  retryAfterSeconds?: number;
}

interface DeletedItemSnapshot {
  item: BriefItem;
  index: number;
}

interface BriefStoreState {
  // Input state
  projectName: string;
  requestText: string;
  isEditingRawRequest: boolean;

  // Request lifecycle
  analysisStatus: AnalysisStatus;
  error: AnalysisErrorState | null;
  abortController: AbortController | null;

  // Analysis result (all editable in memory; never written to localStorage)
  analyzedRequestText: string;
  summary: string;
  items: BriefItem[];
  vagueTerms: VagueTerm[];
  questions: ExportableQuestion[];
  mode: HealthMode | null;
  demotedCount: number;
  checkedDeliverables: Record<string, boolean>;

  // Interactive workspace state
  activeTab: MobileTab;
  statusFilter: StatusFilter;
  activeQuoteHighlight: string | null;
  activeQuoteOccurrence: number;
  selectedRequestText: string;
  pendingQuoteItemId: string | null;
  focusedQuestionId: string | null;
  deletedItemUndo: DeletedItemSnapshot | null;
  toast: ToastNotice | null;
  hasUnsavedEdits: boolean;

  // Actions
  setProjectName: (name: string) => void;
  setRequestText: (text: string) => void;
  setIsEditingRawRequest: (editing: boolean) => void;
  loadExample: (exampleId: string) => void;
  clearAll: () => void;
  generateBrief: () => Promise<void>;
  cancelGeneration: () => void;

  setActiveTab: (tab: MobileTab) => void;
  setStatusFilter: (filter: StatusFilter) => void;
  setSummary: (summary: string) => void;

  // Item actions
  updateItem: (id: string, patch: Partial<BriefItem>) => void;
  addItem: (item: {
    category: BriefCategory;
    label: string;
    value: string;
    status: BriefItemStatus;
    quote: string | null;
    note: string | null;
  }) => string;
  deleteItem: (id: string) => void;
  undoDeleteItem: () => void;
  moveItem: (id: string, direction: -1 | 1) => void;
  reorderItemsById: (draggedId: string, targetId: string) => void;
  toggleDeliverableChecked: (id: string) => void;

  // Quote & vague-term actions
  showQuoteInRequest: (quote: string) => void;
  cycleQuoteOccurrence: () => void;
  clearQuoteHighlight: () => void;
  setSelectedRequestText: (selected: string) => void;
  setPendingQuoteItemId: (itemId: string | null) => void;
  applySelectedQuoteToPendingItem: () => boolean;
  focusQuestionFromVagueTerm: (vagueTerm: VagueTerm) => void;
  clearFocusedQuestion: () => void;

  // Question actions
  addQuestion: (question: string, priority: QuestionPriority) => string;
  updateQuestion: (
    id: string,
    patch: Partial<
      Pick<ExportableQuestion, "question" | "priority" | "includeInCopy">
    >,
  ) => void;
  deleteQuestion: (id: string) => void;
  moveQuestion: (id: string, direction: -1 | 1) => void;
  reorderQuestionsById: (draggedId: string, targetId: string) => void;

  // Toast actions
  showToast: (
    message: string,
    tone?: ToastNotice["tone"],
    canUndoDelete?: boolean,
  ) => void;
  dismissToast: () => void;
}

function moveArrayElement<T extends { id: string }>(
  list: readonly T[],
  id: string,
  direction: -1 | 1,
): T[] {
  const index = list.findIndex((entry) => entry.id === id);
  if (index === -1) {
    return [...list];
  }
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= list.length) {
    return [...list];
  }
  const copy = [...list];
  const current = copy[index];
  const target = copy[targetIndex];
  if (current === undefined || target === undefined) {
    return copy;
  }
  copy[index] = target;
  copy[targetIndex] = current;
  return copy;
}

function reorderArrayById<T extends { id: string }>(
  list: readonly T[],
  draggedId: string,
  targetId: string,
): T[] {
  if (draggedId === targetId) {
    return [...list];
  }
  const fromIndex = list.findIndex((entry) => entry.id === draggedId);
  const toIndex = list.findIndex((entry) => entry.id === targetId);
  if (fromIndex === -1 || toIndex === -1) {
    return [...list];
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIndex, 1);
  if (moved === undefined) {
    return [...list];
  }
  copy.splice(toIndex, 0, moved);
  return copy;
}

let toastCounter = 1;

export const useBriefStore = create<BriefStoreState>((set, get) => ({
  projectName: "",
  requestText: "",
  isEditingRawRequest: true,

  analysisStatus: "idle",
  error: null,
  abortController: null,

  analyzedRequestText: "",
  summary: "",
  items: [],
  vagueTerms: [],
  questions: [],
  mode: null,
  demotedCount: 0,
  checkedDeliverables: {},

  activeTab: "request",
  statusFilter: "all",
  activeQuoteHighlight: null,
  activeQuoteOccurrence: 0,
  selectedRequestText: "",
  pendingQuoteItemId: null,
  focusedQuestionId: null,
  deletedItemUndo: null,
  toast: null,
  hasUnsavedEdits: false,

  setProjectName: (projectName) => {
    const hasAnalysis = get().analysisStatus === "success";
    set({
      projectName,
      ...(hasAnalysis ? { hasUnsavedEdits: true } : {}),
    });
  },

  setRequestText: (requestText) => {
    set({ requestText });
  },

  setIsEditingRawRequest: (isEditingRawRequest) => {
    set({
      isEditingRawRequest,
      selectedRequestText: "",
    });
  },

  loadExample: (exampleId) => {
    const example = EXAMPLE_REQUESTS.find((entry) => entry.id === exampleId);
    if (example === undefined) {
      return;
    }
    set({
      projectName: example.projectName,
      requestText: example.requestText,
      isEditingRawRequest: true,
      error: null,
    });
  },

  clearAll: () => {
    get().abortController?.abort();
    set({
      projectName: "",
      requestText: "",
      isEditingRawRequest: true,
      analysisStatus: "idle",
      error: null,
      abortController: null,
      analyzedRequestText: "",
      summary: "",
      items: [],
      vagueTerms: [],
      questions: [],
      mode: null,
      demotedCount: 0,
      checkedDeliverables: {},
      activeTab: "request",
      statusFilter: "all",
      activeQuoteHighlight: null,
      activeQuoteOccurrence: 0,
      selectedRequestText: "",
      pendingQuoteItemId: null,
      focusedQuestionId: null,
      deletedItemUndo: null,
      toast: null,
      hasUnsavedEdits: false,
    });
  },

  generateBrief: async () => {
    const state = get();
    const trimmed = state.requestText.trim();
    if (trimmed.length < MIN_REQUEST_TEXT_LENGTH) {
      return;
    }

    state.abortController?.abort();
    const controller = new AbortController();

    set({
      analysisStatus: "loading",
      error: null,
      abortController: controller,
      activeQuoteHighlight: null,
      pendingQuoteItemId: null,
      selectedRequestText: "",
      deletedItemUndo: null,
      activeTab: "brief",
    });

    try {
      const cleanProjectName = state.projectName.trim();
      const response = await analyseClientRequest(
        {
          requestText: state.requestText,
          ...(cleanProjectName.length > 0
            ? { projectName: cleanProjectName }
            : {}),
        },
        controller.signal,
      );

      set({
        analysisStatus: "success",
        error: null,
        abortController: null,
        analyzedRequestText: trimmed,
        isEditingRawRequest: false,
        projectName: response.projectName ?? cleanProjectName,
        summary: response.summary,
        items: response.items,
        vagueTerms: response.vagueTerms,
        questions: response.questions.map((q) => ({
          ...q,
          includeInCopy: true,
        })),
        mode: response.meta.mode,
        demotedCount: response.meta.demotedCount,
        checkedDeliverables: {},
        statusFilter: "all",
        hasUnsavedEdits: false,
      });
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        const hadPrevious = get().items.length > 0;
        set({
          analysisStatus: hadPrevious ? "success" : "idle",
          abortController: null,
        });
        return;
      }

      const nextError: AnalysisErrorState =
        err instanceof AnalyseApiError
          ? {
              code: err.code,
              message: err.message,
              statusCode: err.statusCode,
              ...(err.retryAfterSeconds !== undefined
                ? { retryAfterSeconds: err.retryAfterSeconds }
                : {}),
            }
          : {
              code: "UNKNOWN_ERROR",
              message:
                "An unexpected error occurred while generating the brief.",
              statusCode: 500,
            };

      set({
        analysisStatus: "error",
        error: nextError,
        abortController: null,
      });
    }
  },

  cancelGeneration: () => {
    const controller = get().abortController;
    controller?.abort();
    const hadPrevious = get().items.length > 0;
    set({
      abortController: null,
      analysisStatus: hadPrevious ? "success" : "idle",
      toast: {
        id: toastCounter++,
        message: "Brief generation cancelled.",
        tone: "info",
      },
    });
  },

  setActiveTab: (activeTab) => {
    set({ activeTab });
  },

  setStatusFilter: (statusFilter) => {
    set({ statusFilter });
  },

  setSummary: (summary) => {
    set({ summary, hasUnsavedEdits: true });
  },

  updateItem: (id, patch) => {
    set((state) => {
      const nextItems = state.items.map((item) => {
        if (item.id !== id) {
          return item;
        }
        const nextStatus = patch.status ?? item.status;
        if (nextStatus === "missing") {
          return {
            ...item,
            ...patch,
            status: "missing" as const,
            value: "To be confirmed",
            quote: null,
          };
        }
        return {
          ...item,
          ...patch,
          status: nextStatus,
        };
      });

      return {
        items: nextItems,
        hasUnsavedEdits: true,
        pendingQuoteItemId:
          state.pendingQuoteItemId === id &&
          patch.quote !== undefined &&
          patch.quote !== null &&
          patch.quote.trim().length > 0
            ? null
            : state.pendingQuoteItemId,
      };
    });
  },

  addItem: (input) => {
    const id = `item-${String(Date.now())}-${String(Math.floor(Math.random() * 1000))}`;
    const created: BriefItem = {
      id,
      category: input.category,
      label: input.label.trim(),
      value:
        input.status === "missing" ? "To be confirmed" : input.value.trim(),
      status: input.status,
      quote:
        input.status === "missing"
          ? null
          : input.quote !== null && input.quote.trim().length > 0
            ? input.quote.trim()
            : null,
      note:
        input.note !== null && input.note.trim().length > 0
          ? input.note.trim()
          : null,
    };

    set((state) => ({
      items: [...state.items, created],
      hasUnsavedEdits: true,
      toast: {
        id: toastCounter++,
        message: `Added "${created.label}".`,
        tone: "success",
      },
    }));

    return id;
  },

  deleteItem: (id) => {
    set((state) => {
      const index = state.items.findIndex((item) => item.id === id);
      if (index === -1) {
        return state;
      }
      const deleted = state.items[index];
      if (deleted === undefined) {
        return state;
      }
      const remaining = state.items.filter((item) => item.id !== id);
      return {
        items: remaining,
        deletedItemUndo: { item: deleted, index },
        pendingQuoteItemId:
          state.pendingQuoteItemId === id ? null : state.pendingQuoteItemId,
        hasUnsavedEdits: true,
        toast: {
          id: toastCounter++,
          message: `Removed "${deleted.label}".`,
          tone: "info",
          canUndoDelete: true,
        },
      };
    });
  },

  undoDeleteItem: () => {
    set((state) => {
      const snapshot = state.deletedItemUndo;
      if (snapshot === null) {
        return state;
      }
      const restored = [...state.items];
      const insertAt = Math.min(snapshot.index, restored.length);
      restored.splice(insertAt, 0, snapshot.item);
      return {
        items: restored,
        deletedItemUndo: null,
        hasUnsavedEdits: true,
        toast: {
          id: toastCounter++,
          message: `Restored "${snapshot.item.label}".`,
          tone: "success",
        },
      };
    });
  },

  moveItem: (id, direction) => {
    set((state) => ({
      items: moveArrayElement(state.items, id, direction),
      hasUnsavedEdits: true,
    }));
  },

  reorderItemsById: (draggedId, targetId) => {
    set((state) => ({
      items: reorderArrayById(state.items, draggedId, targetId),
      hasUnsavedEdits: true,
    }));
  },

  toggleDeliverableChecked: (id) => {
    set((state) => ({
      checkedDeliverables: {
        ...state.checkedDeliverables,
        [id]: !(state.checkedDeliverables[id] ?? false),
      },
    }));
  },

  showQuoteInRequest: (quote) => {
    const current = get();
    const isSameQuote =
      current.activeQuoteHighlight !== null &&
      current.activeQuoteHighlight.trim().toLowerCase() ===
        quote.trim().toLowerCase();
    set({
      isEditingRawRequest: false,
      activeQuoteHighlight: quote,
      activeQuoteOccurrence: isSameQuote
        ? current.activeQuoteOccurrence + 1
        : 0,
      activeTab: "request",
    });
  },

  cycleQuoteOccurrence: () => {
    set((state) => ({
      activeQuoteOccurrence: state.activeQuoteOccurrence + 1,
    }));
  },

  clearQuoteHighlight: () => {
    set({ activeQuoteHighlight: null, activeQuoteOccurrence: 0 });
  },

  setSelectedRequestText: (selectedRequestText) => {
    set({ selectedRequestText });
  },

  setPendingQuoteItemId: (pendingQuoteItemId) => {
    set({
      pendingQuoteItemId,
      ...(pendingQuoteItemId !== null ? { activeTab: "request" as const } : {}),
    });
  },

  applySelectedQuoteToPendingItem: () => {
    const state = get();
    const quote = state.selectedRequestText.trim();
    const targetId = state.pendingQuoteItemId;
    if (quote.length === 0 || targetId === null) {
      return false;
    }

    set({
      items: state.items.map((item) =>
        item.id === targetId
          ? {
              ...item,
              status: "confirmed",
              quote,
              value: item.value === "To be confirmed" ? quote : item.value,
            }
          : item,
      ),
      pendingQuoteItemId: null,
      selectedRequestText: "",
      activeQuoteHighlight: quote,
      activeTab: "brief",
      hasUnsavedEdits: true,
      toast: {
        id: toastCounter++,
        message: "Applied selected text as verbatim quote.",
        tone: "success",
      },
    });
    return true;
  },

  focusQuestionFromVagueTerm: (vagueTerm) => {
    const state = get();
    const normalizedTerm = vagueTerm.term.toLowerCase();
    const normalizedSuggested = vagueTerm.suggestedQuestion
      .trim()
      .toLowerCase();

    const matched =
      state.questions.find(
        (q) => q.question.trim().toLowerCase() === normalizedSuggested,
      ) ??
      state.questions.find((q) =>
        q.question.toLowerCase().includes(normalizedTerm),
      );

    if (matched !== undefined) {
      set({
        focusedQuestionId: matched.id,
        activeTab: "questions",
      });
      return;
    }

    // Create a linked clarifying question if none matched yet
    const newId = `q-${String(Date.now())}`;
    const created: ExportableQuestion = {
      id: newId,
      question: vagueTerm.suggestedQuestion,
      priority: "medium",
      relatedItemId: null,
      includeInCopy: true,
    };

    set({
      questions: [...state.questions, created],
      focusedQuestionId: newId,
      activeTab: "questions",
      hasUnsavedEdits: true,
    });
  },

  clearFocusedQuestion: () => {
    set({ focusedQuestionId: null });
  },

  addQuestion: (question, priority) => {
    const id = `q-${String(Date.now())}-${String(Math.floor(Math.random() * 1000))}`;
    const created: ExportableQuestion = {
      id,
      question: question.trim(),
      priority,
      relatedItemId: null,
      includeInCopy: true,
    };
    set((state) => ({
      questions: [...state.questions, created],
      hasUnsavedEdits: true,
      toast: {
        id: toastCounter++,
        message: "Added clarifying question.",
        tone: "success",
      },
    }));
    return id;
  },

  updateQuestion: (id, patch) => {
    set((state) => ({
      questions: state.questions.map((q) =>
        q.id === id ? { ...q, ...patch } : q,
      ),
      hasUnsavedEdits: true,
    }));
  },

  deleteQuestion: (id) => {
    set((state) => ({
      questions: state.questions.filter((q) => q.id !== id),
      hasUnsavedEdits: true,
    }));
  },

  moveQuestion: (id, direction) => {
    set((state) => ({
      questions: moveArrayElement(state.questions, id, direction),
      hasUnsavedEdits: true,
    }));
  },

  reorderQuestionsById: (draggedId, targetId) => {
    set((state) => ({
      questions: reorderArrayById(state.questions, draggedId, targetId),
      hasUnsavedEdits: true,
    }));
  },

  showToast: (message, tone = "info", canUndoDelete = false) => {
    set({
      toast: {
        id: toastCounter++,
        message,
        tone,
        canUndoDelete,
      },
    });
  },

  dismissToast: () => {
    set({ toast: null });
  },
}));
