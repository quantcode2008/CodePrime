import type {
  BriefCategory,
  BriefItem,
  ClarifyingQuestion,
  QuestionPriority,
} from "@briefready/shared";

export interface ExportableQuestion extends ClarifyingQuestion {
  includeInCopy: boolean;
}

export interface ExportBriefInput {
  projectName: string | null;
  summary: string;
  items: readonly BriefItem[];
  questions: readonly ExportableQuestion[];
}

const CATEGORY_LABELS: Record<BriefCategory, string> = {
  deliverable: "Deliverable",
  feature: "Feature",
  constraint: "Constraint",
  timeline: "Timeline",
  budget: "Budget",
  audience: "Audience",
  content: "Content",
  responsibility: "Responsibility",
  success_criteria: "Success criteria",
  other: "Other",
};

const PRIORITY_RANK: Record<QuestionPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function formatCategoryLabel(category: BriefCategory): string {
  return CATEGORY_LABELS[category];
}

function getIncludedSortedQuestions(
  questions: readonly ExportableQuestion[],
): ExportableQuestion[] {
  return [...questions]
    .filter((q) => q.includeInCopy)
    .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
}

/**
 * Formats the full brief (title, summary, Confirmed, Unclear, Missing, and
 * included Clarifying Questions) as clean Markdown. Pure function.
 */
export function formatFullBriefMarkdown(input: ExportBriefInput): string {
  const title =
    input.projectName !== null && input.projectName.trim().length > 0
      ? input.projectName.trim()
      : "Project Brief";

  const lines: string[] = [`# ${title}`, "", input.summary.trim(), ""];

  const confirmed = input.items.filter((item) => item.status === "confirmed");
  const unclear = input.items.filter((item) => item.status === "unclear");
  const missing = input.items.filter((item) => item.status === "missing");

  lines.push("## Confirmed");
  lines.push("");
  if (confirmed.length === 0) {
    lines.push("- None confirmed yet.");
  } else {
    for (const item of confirmed) {
      lines.push(
        `- **${item.label}** (${formatCategoryLabel(item.category)}): ${item.value}`,
      );
      if (item.quote !== null && item.quote.trim().length > 0) {
        lines.push(`  > "${item.quote.trim()}"`);
      }
      if (item.note !== null && item.note.trim().length > 0) {
        lines.push(`  - Note: ${item.note.trim()}`);
      }
    }
  }
  lines.push("");

  lines.push("## Unclear");
  lines.push("");
  if (unclear.length === 0) {
    lines.push("- No unclear items.");
  } else {
    for (const item of unclear) {
      lines.push(
        `- **${item.label}** (${formatCategoryLabel(item.category)}): ${item.value}`,
      );
      if (item.quote !== null && item.quote.trim().length > 0) {
        lines.push(`  > "${item.quote.trim()}"`);
      }
      if (item.note !== null && item.note.trim().length > 0) {
        lines.push(`  - Note: ${item.note.trim()}`);
      }
    }
  }
  lines.push("");

  lines.push("## Missing / To be confirmed");
  lines.push("");
  if (missing.length === 0) {
    lines.push("- Nothing missing.");
  } else {
    for (const item of missing) {
      lines.push(
        `- **${item.label}** (${formatCategoryLabel(item.category)}): ${item.value}`,
      );
      if (item.note !== null && item.note.trim().length > 0) {
        lines.push(`  - Note: ${item.note.trim()}`);
      }
    }
  }
  lines.push("");

  const includedQuestions = getIncludedSortedQuestions(input.questions);
  lines.push("## Clarifying Questions");
  lines.push("");
  if (includedQuestions.length === 0) {
    lines.push("No clarifying questions selected.");
  } else {
    includedQuestions.forEach((q, index) => {
      lines.push(
        `${String(index + 1)}. [${q.priority.toUpperCase()}] ${q.question}`,
      );
    });
  }

  return lines.join("\n").trimEnd();
}

/**
 * Formats included clarifying questions as a numbered client-ready list.
 * Pure function.
 */
export function formatQuestionsOnly(
  questions: readonly ExportableQuestion[],
  projectName?: string | null,
): string {
  const included = getIncludedSortedQuestions(questions);
  const heading =
    projectName !== undefined &&
    projectName !== null &&
    projectName.trim().length > 0
      ? `Hi,\n\nThanks for sharing the details for ${projectName.trim()}. Before we lock in scope and estimates, could you clarify a few quick points?`
      : "Hi,\n\nThanks for sharing your project request. Before we lock in scope and estimates, could you clarify a few quick points?";

  if (included.length === 0) {
    return `${heading}\n\nNo clarifying questions selected.\n\nBest regards,`;
  }

  const numbered = included.map(
    (q, index) => `${String(index + 1)}. ${q.question}`,
  );
  return [
    heading,
    "",
    ...numbered,
    "",
    "Once we have these details, we can confirm timeline and next steps.",
    "",
    "Best regards,",
  ].join("\n");
}

/**
 * Formats the full brief as clean plain text suitable for .txt downloads.
 * Pure function.
 */
export function formatPlainTextBrief(input: ExportBriefInput): string {
  const title =
    input.projectName !== null && input.projectName.trim().length > 0
      ? input.projectName.trim()
      : "Project Brief";

  const lines: string[] = [
    title.toUpperCase(),
    "=".repeat(title.length),
    "",
    input.summary.trim(),
    "",
  ];

  const writeSection = (
    heading: string,
    sectionItems: readonly BriefItem[],
  ) => {
    lines.push(heading);
    lines.push("-".repeat(heading.length));
    if (sectionItems.length === 0) {
      lines.push("None.");
    } else {
      for (const item of sectionItems) {
        lines.push(
          `* ${item.label} [${formatCategoryLabel(item.category)}]: ${item.value}`,
        );
        if (item.quote !== null && item.quote.trim().length > 0) {
          lines.push(`  Quote: "${item.quote.trim()}"`);
        }
        if (item.note !== null && item.note.trim().length > 0) {
          lines.push(`  Note: ${item.note.trim()}`);
        }
      }
    }
    lines.push("");
  };

  writeSection(
    "CONFIRMED",
    input.items.filter((i) => i.status === "confirmed"),
  );
  writeSection(
    "UNCLEAR",
    input.items.filter((i) => i.status === "unclear"),
  );
  writeSection(
    "MISSING / TO BE CONFIRMED",
    input.items.filter((i) => i.status === "missing"),
  );

  lines.push("CLARIFYING QUESTIONS");
  lines.push("--------------------");
  const included = getIncludedSortedQuestions(input.questions);
  if (included.length === 0) {
    lines.push("No clarifying questions selected.");
  } else {
    included.forEach((q, idx) => {
      lines.push(
        `${String(idx + 1)}. (${q.priority.toUpperCase()}) ${q.question}`,
      );
    });
  }

  return lines.join("\n").trimEnd();
}

export async function copyTextWithFallback(text: string): Promise<boolean> {
  if (
    typeof navigator !== "undefined" &&
    "clipboard" in navigator &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to execCommand fallback
    }
  }

  if (typeof document === "undefined") {
    return false;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  textarea.style.top = "0";
  document.body.appendChild(textarea);
  textarea.select();

  let copied = false;
  try {
    // Fallback for environments where navigator.clipboard is unavailable
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
  }

  return copied;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
