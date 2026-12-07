import { describe, expect, it } from "vitest";
import {
  formatFullBriefMarkdown,
  formatPlainTextBrief,
  formatQuestionsOnly,
  type ExportBriefInput,
} from "@/lib/export";

const SAMPLE_BRIEF: ExportBriefInput = {
  projectName: "Maple Street Cafe",
  summary:
    "Client requested a website for their neighborhood cafe. Timeline and budget are not yet confirmed.",
  items: [
    {
      id: "item-1",
      category: "deliverable",
      label: "Cafe website",
      value: "Website for a neighborhood cafe",
      status: "confirmed",
      quote: "website for my cafe",
      note: null,
    },
    {
      id: "item-2",
      category: "timeline",
      label: "Launch timing",
      value: "Requested ASAP without a calendar date",
      status: "unclear",
      quote: "ASAP",
      note: "Needs exact opening date.",
    },
    {
      id: "missing-budget",
      category: "budget",
      label: "Project budget",
      value: "To be confirmed",
      status: "missing",
      quote: null,
      note: "No budget ceiling stated.",
    },
  ],
  questions: [
    {
      id: "q-2",
      question: "Could you share 2-3 reference websites?",
      priority: "low",
      relatedItemId: null,
      includeInCopy: true,
    },
    {
      id: "q-1",
      question: "What exact opening date are you targeting?",
      priority: "high",
      relatedItemId: "item-2",
      includeInCopy: true,
    },
    {
      id: "q-3",
      question: "Internal excluded question",
      priority: "high",
      relatedItemId: null,
      includeInCopy: false,
    },
  ],
};

describe("export formatters", () => {
  it("formats full brief markdown with sections, quotes, and included questions sorted by priority", () => {
    const md = formatFullBriefMarkdown(SAMPLE_BRIEF);

    expect(md).toContain("# Maple Street Cafe");
    expect(md).toContain("## Confirmed");
    expect(md).toContain(
      "- **Cafe website** (Deliverable): Website for a neighborhood cafe",
    );
    expect(md).toContain('  > "website for my cafe"');
    expect(md).toContain("## Unclear");
    expect(md).toContain('  > "ASAP"');
    expect(md).toContain("## Missing / To be confirmed");
    expect(md).toContain("- **Project budget** (Budget): To be confirmed");
    expect(md).toContain("## Clarifying Questions");
    expect(md).toContain(
      "1. [HIGH] What exact opening date are you targeting?",
    );
    expect(md).toContain("2. [LOW] Could you share 2-3 reference websites?");
    expect(md).not.toContain("Internal excluded question");
  });

  it("formats client-ready numbered questions respecting includeInCopy", () => {
    const output = formatQuestionsOnly(
      SAMPLE_BRIEF.questions,
      SAMPLE_BRIEF.projectName,
    );

    expect(output).toContain("Maple Street Cafe");
    expect(output).toContain("1. What exact opening date are you targeting?");
    expect(output).toContain("2. Could you share 2-3 reference websites?");
    expect(output).not.toContain("Internal excluded question");

    const noneIncluded = formatQuestionsOnly([
      { ...SAMPLE_BRIEF.questions[2]! },
    ]);
    expect(noneIncluded).toContain("No clarifying questions selected.");
  });

  it("formats plain text brief cleanly for .txt download", () => {
    const txt = formatPlainTextBrief(SAMPLE_BRIEF);

    expect(txt).toContain("MAPLE STREET CAFE");
    expect(txt).toContain("CONFIRMED");
    expect(txt).toContain("UNCLEAR");
    expect(txt).toContain("MISSING / TO BE CONFIRMED");
    expect(txt).toContain("CLARIFYING QUESTIONS");
    expect(txt).toContain('Quote: "website for my cafe"');
    expect(txt).not.toContain("Internal excluded question");
  });
});
