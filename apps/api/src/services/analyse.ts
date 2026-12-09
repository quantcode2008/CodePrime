import {
  AnalyseResponseSchema,
  MAX_PROJECT_NAME_LENGTH,
  MAX_SUMMARY_SENTENCES,
  MIN_REQUEST_TEXT_LENGTH,
  countSentences,
  type AnalyseRequest,
  type AnalyseResponse,
  type BriefCategory,
  type BriefItem,
  type ClarifyingQuestion,
  type QuestionPriority,
  type VagueTerm,
} from "@briefready/shared";
import { AppError } from "../lib/errors.js";
import {
  findVagueTermsInText,
  resolveVagueTermOffsets,
} from "../lib/vagueTerms.js";
import { verifyBriefItemQuotes } from "../lib/verifyQuotes.js";
import type { LlmProvider } from "../llm/provider.js";
import { LlmExtractionSchema, type LlmExtraction } from "../llm/schema.js";

const PRIORITY_ORDER: Record<QuestionPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const MAX_QUESTIONS = 10;

function stripControlCharacters(value: string): string {
  let result = "";
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    const isAllowedWhitespace = code === 9 || code === 10;
    const isControl = (code < 32 && !isAllowedWhitespace) || code === 127;
    if (!isControl) {
      result += value[i] ?? "";
    }
  }
  return result;
}

/**
 * Strips ASCII control characters (preserving tabs and newlines), normalises
 * line endings to LF, and trims surrounding whitespace.
 */
export function sanitiseRequestText(raw: string): string {
  const normalizedLines = raw.replace(/\r\n?/g, "\n");
  return stripControlCharacters(normalizedLines).trim();
}

function sanitiseOptionalProjectName(
  projectName: string | undefined,
): string | undefined {
  if (projectName === undefined) {
    return undefined;
  }
  const cleaned = sanitiseRequestText(projectName);
  return cleaned.length > 0
    ? cleaned.slice(0, MAX_PROJECT_NAME_LENGTH)
    : undefined;
}

function formatZodIssues(
  issues: readonly { path: (string | number)[]; message: string }[],
): string {
  return issues
    .slice(0, 6)
    .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
    .join("; ");
}

function parseAndValidateExtraction(
  raw: unknown,
):
  | { success: true; data: LlmExtraction }
  | { success: false; errorMessage: string } {
  let candidate: unknown = raw;

  if (typeof raw === "string") {
    try {
      candidate = JSON.parse(raw) as unknown;
    } catch {
      return {
        success: false,
        errorMessage: "Model output was not valid JSON.",
      };
    }
  }

  const parsed = LlmExtractionSchema.safeParse(candidate);
  if (!parsed.success) {
    return {
      success: false,
      errorMessage: formatZodIssues(parsed.error.issues),
    };
  }

  return { success: true, data: parsed.data };
}

function enforceTwoSentenceSummary(summary: string): string {
  const trimmed = summary.trim();
  if (countSentences(trimmed) <= MAX_SUMMARY_SENTENCES) {
    return trimmed;
  }

  const parts = trimmed
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  const capped = parts.slice(0, MAX_SUMMARY_SENTENCES).join(" ");
  return capped.length > 0 ? capped : trimmed;
}

function mergeVagueTerms(
  sanitisedText: string,
  modelTerms: LlmExtraction["vagueTerms"],
): VagueTerm[] {
  const merged: VagueTerm[] = findVagueTermsInText(sanitisedText);

  for (const modelTerm of modelTerms) {
    const resolved = resolveVagueTermOffsets(
      sanitisedText,
      modelTerm.term,
      modelTerm.quote,
      modelTerm.suggestedQuestion,
    );
    if (resolved === null) {
      continue;
    }

    const overlaps = merged.some(
      (existing) =>
        resolved.start < existing.end && resolved.end > existing.start,
    );
    const sameTerm = merged.some(
      (existing) => existing.term.toLowerCase() === resolved.term.toLowerCase(),
    );
    if (!overlaps && !sameTerm) {
      merged.push(resolved);
    }
  }

  return merged.sort((a, b) => a.start - b.start);
}

interface MissingDecisionSpec {
  readonly idSuffix: string;
  readonly category: BriefCategory;
  readonly label: string;
  readonly note: string;
  readonly isCovered: (items: readonly BriefItem[]) => boolean;
}

const STANDARD_MISSING_DECISIONS: readonly MissingDecisionSpec[] = [
  {
    idSuffix: "audience",
    category: "audience",
    label: "Target audience",
    note: "No target users or customer segment was specified.",
    isCovered: (items) => items.some((item) => item.category === "audience"),
  },
  {
    idSuffix: "timeline",
    category: "timeline",
    label: "Launch deadline",
    note: "No fixed delivery date or milestone timeline was provided.",
    isCovered: (items) => items.some((item) => item.category === "timeline"),
  },
  {
    idSuffix: "budget",
    category: "budget",
    label: "Project budget",
    note: "No budget range or financial ceiling was stated.",
    isCovered: (items) => items.some((item) => item.category === "budget"),
  },
  {
    idSuffix: "content",
    category: "content",
    label: "Content ownership",
    note: "Not stated who will write copy or supply photos and brand assets.",
    isCovered: (items) => items.some((item) => item.category === "content"),
  },
  {
    idSuffix: "scope-size",
    category: "deliverable",
    label: "Number of pages / screens",
    note: "Total number of pages, views, or screens is not specified.",
    isCovered: (items) =>
      items.some((item) =>
        /\b\d+[-\s]+(?:page|screen|view)s?\b|number of (?:pages|screens)|page count|screen count/i.test(
          `${item.label} ${item.value} ${item.quote ?? ""}`,
        ),
      ),
  },
  {
    idSuffix: "success",
    category: "success_criteria",
    label: "Success criteria",
    note: "No measurable KPIs or outcome targets were specified.",
    isCovered: (items) =>
      items.some((item) => item.category === "success_criteria"),
  },
];

function appendMissingDecisions(items: BriefItem[]): BriefItem[] {
  const result = [...items];

  for (const spec of STANDARD_MISSING_DECISIONS) {
    if (!spec.isCovered(result)) {
      result.push({
        id: `missing-${spec.idSuffix}`,
        category: spec.category,
        label: spec.label,
        value: "To be confirmed",
        status: "missing",
        quote: null,
        note: spec.note,
      });
    }
  }

  return result;
}

function defaultQuestionForItem(item: BriefItem): {
  question: string;
  priority: QuestionPriority;
} {
  const isHighImpact =
    item.category === "deliverable" ||
    item.category === "timeline" ||
    item.category === "budget" ||
    item.category === "content";

  const priority: QuestionPriority = isHighImpact
    ? "high"
    : item.category === "audience" || item.category === "success_criteria"
      ? "medium"
      : "low";

  switch (item.category) {
    case "timeline":
      return {
        question:
          "What target launch date or milestone deadline are you aiming for?",
        priority: "high",
      };
    case "budget":
      return {
        question:
          "What budget range do you have in mind for this project so we can scope options accurately?",
        priority: "high",
      };
    case "content":
      return {
        question:
          "Will your team provide the written copy, photos, and brand assets, or would you like us to include content creation?",
        priority: "high",
      };
    case "audience":
      return {
        question:
          "Who are the primary users or customers for this project, and what is their main goal?",
        priority: "medium",
      };
    case "success_criteria":
      return {
        question:
          "How will you measure success after launch (for example, bookings, leads, or conversion rate)?",
        priority: "medium",
      };
    case "deliverable":
      return {
        question:
          item.label === "Number of pages / screens"
            ? "Roughly how many pages or screens do you expect in the initial release, and what are they?"
            : `Could you confirm the exact scope and deliverables expected for "${item.label}"?`,
        priority: "high",
      };
    default:
      return {
        question: `Could you share a bit more detail on "${item.label}" so we can estimate accurately?`,
        priority,
      };
  }
}

function buildPrioritisedQuestions(
  items: readonly BriefItem[],
  modelQuestions: LlmExtraction["questions"],
  vagueTerms: readonly VagueTerm[],
): ClarifyingQuestion[] {
  const itemIds = new Set(items.map((item) => item.id));
  const collected: ClarifyingQuestion[] = [];
  const seenQuestions = new Set<string>();
  const coveredItemIds = new Set<string>();

  const pushQuestion = (candidate: Omit<ClarifyingQuestion, "id">): void => {
    const norm = candidate.question.trim().toLowerCase();
    if (norm.length === 0 || seenQuestions.has(norm)) {
      return;
    }
    seenQuestions.add(norm);
    if (candidate.relatedItemId !== null) {
      coveredItemIds.add(candidate.relatedItemId);
    }
    collected.push({
      id: `q-${String(collected.length + 1)}`,
      ...candidate,
    });
  };

  // 1. Keep valid model questions whose relatedItemId exists (or null)
  for (const mq of modelQuestions) {
    const validRelatedId =
      mq.relatedItemId !== null && itemIds.has(mq.relatedItemId)
        ? mq.relatedItemId
        : null;
    pushQuestion({
      question: mq.question,
      priority: mq.priority,
      relatedItemId: validRelatedId,
    });
  }

  // 2. Ensure every unclear/missing item has a client-ready question
  for (const item of items) {
    if (item.status === "confirmed" || coveredItemIds.has(item.id)) {
      continue;
    }
    const generated = defaultQuestionForItem(item);
    pushQuestion({
      question: generated.question,
      priority: generated.priority,
      relatedItemId: item.id,
    });
  }

  // 3. Add vague-term questions if useful
  for (const vt of vagueTerms) {
    pushQuestion({
      question: vt.suggestedQuestion,
      priority: "medium",
      relatedItemId: null,
    });
  }

  return collected
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
    .slice(0, MAX_QUESTIONS)
    .map((q, idx) => ({
      ...q,
      id: `q-${String(idx + 1)}`,
    }));
}

export class AnalyseService {
  constructor(private readonly provider: LlmProvider) {}

  async analyse(request: AnalyseRequest): Promise<AnalyseResponse> {
    // (a) Sanitise input
    const sanitisedText = sanitiseRequestText(request.requestText);
    if (sanitisedText.length < MIN_REQUEST_TEXT_LENGTH) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        `Request text must contain at least ${String(MIN_REQUEST_TEXT_LENGTH)} valid characters after sanitisation.`,
      );
    }
    const sanitisedProjectName = sanitiseOptionalProjectName(
      request.projectName,
    );

    // (b) & (c) Call provider and validate with zod; retry once on invalid output
    const firstRaw = await this.provider.extract({
      projectName: sanitisedProjectName,
      requestText: sanitisedText,
    });

    let extractionResult = parseAndValidateExtraction(firstRaw);
    if (!extractionResult.success) {
      const retryRaw = await this.provider.extract({
        projectName: sanitisedProjectName,
        requestText: sanitisedText,
        retryValidationError: extractionResult.errorMessage,
      });

      extractionResult = parseAndValidateExtraction(retryRaw);
      if (!extractionResult.success) {
        throw new AppError(
          502,
          "LLM_INVALID_OUTPUT",
          "Model output failed validation after retry.",
        );
      }
    }

    const extraction = extractionResult.data;

    // (d) Verify quotes against sanitised request text
    const verified = verifyBriefItemQuotes(sanitisedText, extraction.items);

    // (e) Merge deterministic vague-term matches with verified model terms
    const vagueTerms = mergeVagueTerms(sanitisedText, extraction.vagueTerms);

    // (f) Ensure standard missing decisions coverage
    const itemsWithMissingCoverage = appendMissingDecisions(verified.items);

    // (g) Generate / validate prioritised clarifying questions (max 10)
    const questions = buildPrioritisedQuestions(
      itemsWithMissingCoverage,
      extraction.questions,
      vagueTerms,
    );

    const projectName = sanitisedProjectName ?? extraction.projectName ?? null;
    const summary = enforceTwoSentenceSummary(extraction.summary);

    return AnalyseResponseSchema.parse({
      projectName,
      summary,
      items: itemsWithMissingCoverage,
      vagueTerms,
      questions,
      meta: {
        mode: this.provider.mode,
        demotedCount: verified.demotedCount,
      },
    });
  }
}
