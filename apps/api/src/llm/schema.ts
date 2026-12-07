import { z } from "zod";
import {
  BRIEF_CATEGORIES,
  BRIEF_ITEM_STATUSES,
  BriefCategorySchema,
  BriefItemStatusSchema,
  MAX_PROJECT_NAME_LENGTH,
  QUESTION_PRIORITIES,
  QuestionPrioritySchema,
} from "@briefready/shared";

export const LlmBriefItemSchema = z.object({
  id: z.string().trim().min(1),
  category: BriefCategorySchema,
  label: z.string().trim().min(1),
  value: z.string().trim().min(1),
  status: BriefItemStatusSchema,
  quote: z.string().nullable(),
  note: z.string().nullable(),
});

export const LlmVagueTermSchema = z.object({
  term: z.string().trim().min(1),
  quote: z.string().trim().min(1),
  suggestedQuestion: z.string().trim().min(1),
});

export const LlmClarifyingQuestionSchema = z.object({
  id: z.string().trim().min(1),
  question: z.string().trim().min(1),
  priority: QuestionPrioritySchema,
  relatedItemId: z.string().trim().min(1).nullable(),
});

export const LlmExtractionSchema = z.object({
  projectName: z.string().trim().min(1).max(MAX_PROJECT_NAME_LENGTH).nullable(),
  summary: z.string().trim().min(1),
  items: z.array(LlmBriefItemSchema).min(1),
  vagueTerms: z.array(LlmVagueTermSchema),
  questions: z.array(LlmClarifyingQuestionSchema),
});

export type LlmExtraction = z.infer<typeof LlmExtractionSchema>;

/**
 * JSON Schema passed to Anthropic tool use and OpenAI structured output.
 */
export const ANALYSE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["projectName", "summary", "items", "vagueTerms", "questions"],
  properties: {
    projectName: {
      type: ["string", "null"],
      description: "Short factual project name if stated, otherwise null.",
    },
    summary: {
      type: "string",
      description:
        "Maximum 2 sentences restating only what is explicitly written in the request.",
    },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "id",
          "category",
          "label",
          "value",
          "status",
          "quote",
          "note",
        ],
        properties: {
          id: { type: "string" },
          category: { type: "string", enum: [...BRIEF_CATEGORIES] },
          label: { type: "string" },
          value: { type: "string" },
          status: { type: "string", enum: [...BRIEF_ITEM_STATUSES] },
          quote: { type: ["string", "null"] },
          note: { type: ["string", "null"] },
        },
      },
    },
    vagueTerms: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["term", "quote", "suggestedQuestion"],
        properties: {
          term: { type: "string" },
          quote: { type: "string" },
          suggestedQuestion: { type: "string" },
        },
      },
    },
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "question", "priority", "relatedItemId"],
        properties: {
          id: { type: "string" },
          question: { type: "string" },
          priority: { type: "string", enum: [...QUESTION_PRIORITIES] },
          relatedItemId: { type: ["string", "null"] },
        },
      },
    },
  },
} as const;
