import { z } from "zod";
import { HealthModeSchema } from "@/schemas/health.js";

export const MAX_PROJECT_NAME_LENGTH = 100;
export const MIN_REQUEST_TEXT_LENGTH = 20;
export const MAX_REQUEST_TEXT_LENGTH = 8000;
export const MAX_SUMMARY_SENTENCES = 2;

export const BRIEF_CATEGORIES = [
  "deliverable",
  "feature",
  "constraint",
  "timeline",
  "budget",
  "audience",
  "content",
  "responsibility",
  "success_criteria",
  "other",
] as const;
export const BriefCategorySchema = z.enum(BRIEF_CATEGORIES);
export type BriefCategory = z.infer<typeof BriefCategorySchema>;

export const BRIEF_ITEM_STATUSES = ["confirmed", "unclear", "missing"] as const;
export const BriefItemStatusSchema = z.enum(BRIEF_ITEM_STATUSES);
export type BriefItemStatus = z.infer<typeof BriefItemStatusSchema>;

export const QUESTION_PRIORITIES = ["high", "medium", "low"] as const;
export const QuestionPrioritySchema = z.enum(QUESTION_PRIORITIES);
export type QuestionPriority = z.infer<typeof QuestionPrioritySchema>;

/**
 * Counts sentences in a summary while avoiding false splits on decimals and
 * common abbreviations (e.g., "e.g.", "i.e.", "etc.", "vs.").
 */
export function countSentences(text: string): number {
  const normalized = text
    .trim()
    .replace(/\b(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr)\./gi, "")
    .replace(/\d+\.\d+/g, "0");

  if (normalized.length === 0) {
    return 0;
  }

  const segments = normalized
    .split(/[.!?]+(?:\s+|$)/)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);

  return segments.length;
}

export const AnalyseRequestSchema = z.object({
  projectName: z
    .string()
    .trim()
    .max(
      MAX_PROJECT_NAME_LENGTH,
      `Project name must be ${String(MAX_PROJECT_NAME_LENGTH)} characters or fewer.`,
    )
    .optional(),
  requestText: z
    .string()
    .trim()
    .min(
      MIN_REQUEST_TEXT_LENGTH,
      `Request text must be at least ${String(MIN_REQUEST_TEXT_LENGTH)} characters.`,
    )
    .max(
      MAX_REQUEST_TEXT_LENGTH,
      `Request text must be ${String(MAX_REQUEST_TEXT_LENGTH)} characters or fewer.`,
    ),
});
export type AnalyseRequest = z.infer<typeof AnalyseRequestSchema>;

export const BriefItemSchema = z
  .object({
    id: z.string().trim().min(1),
    category: BriefCategorySchema,
    label: z.string().trim().min(1),
    value: z.string().trim().min(1),
    status: BriefItemStatusSchema,
    quote: z.string().nullable(),
    note: z.string().nullable(),
  })
  .superRefine((item, ctx) => {
    if (item.status === "confirmed" || item.status === "unclear") {
      if (item.quote === null || item.quote.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${item.status} items must include a non-empty verbatim quote.`,
          path: ["quote"],
        });
      }
      return;
    }

    if (item.quote !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Missing items must have quote set to null.",
        path: ["quote"],
      });
    }
  });
export type BriefItem = z.infer<typeof BriefItemSchema>;

export const VagueTermSchema = z
  .object({
    term: z.string().trim().min(1),
    quote: z.string().min(1),
    start: z.number().int().nonnegative(),
    end: z.number().int().positive(),
    suggestedQuestion: z.string().trim().min(1),
  })
  .superRefine((entry, ctx) => {
    if (entry.end <= entry.start) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Vague term end offset must be greater than start offset.",
        path: ["end"],
      });
    }
  });
export type VagueTerm = z.infer<typeof VagueTermSchema>;

export const ClarifyingQuestionSchema = z.object({
  id: z.string().trim().min(1),
  question: z.string().trim().min(1),
  priority: QuestionPrioritySchema,
  relatedItemId: z.string().trim().min(1).nullable(),
});
export type ClarifyingQuestion = z.infer<typeof ClarifyingQuestionSchema>;

export const AnalyseMetaSchema = z.object({
  mode: HealthModeSchema,
  demotedCount: z.number().int().nonnegative(),
});
export type AnalyseMeta = z.infer<typeof AnalyseMetaSchema>;

export const AnalyseResponseSchema = z.object({
  projectName: z.string().trim().min(1).max(MAX_PROJECT_NAME_LENGTH).nullable(),
  summary: z
    .string()
    .trim()
    .min(1)
    .refine(
      (value) => countSentences(value) <= MAX_SUMMARY_SENTENCES,
      `Summary must be at most ${String(MAX_SUMMARY_SENTENCES)} sentences.`,
    ),
  items: z.array(BriefItemSchema),
  vagueTerms: z.array(VagueTermSchema),
  questions: z.array(ClarifyingQuestionSchema),
  meta: AnalyseMetaSchema,
});
export type AnalyseResponse = z.infer<typeof AnalyseResponseSchema>;

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string().trim().min(1),
    message: z.string().trim().min(1),
  }),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;
