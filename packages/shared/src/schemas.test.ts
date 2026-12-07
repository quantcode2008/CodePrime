import { describe, expect, it } from "vitest";
import {
  AnalyseRequestSchema,
  AnalyseResponseSchema,
  ApiErrorSchema,
  BriefItemSchema,
  ClarifyingQuestionSchema,
  HealthStatusSchema,
  MAX_PROJECT_NAME_LENGTH,
  MAX_REQUEST_TEXT_LENGTH,
  MIN_REQUEST_TEXT_LENGTH,
  VagueTermSchema,
  countSentences,
  type AnalyseRequest,
  type AnalyseResponse,
  type ApiError,
  type BriefItem,
  type ClarifyingQuestion,
  type VagueTerm,
} from "@/index.js";

describe("@briefready/shared schemas", () => {
  describe("HealthStatusSchema", () => {
    it("validates live and mock modes", () => {
      expect(HealthStatusSchema.parse({ status: "ok", mode: "live" })).toEqual({
        status: "ok",
        mode: "live",
      });
      expect(HealthStatusSchema.parse({ status: "ok", mode: "mock" })).toEqual({
        status: "ok",
        mode: "mock",
      });
      expect(
        HealthStatusSchema.safeParse({ status: "ok", mode: "other" }).success,
      ).toBe(false);
    });
  });

  describe("AnalyseRequestSchema", () => {
    it("accepts valid trimmed requestText with and without projectName", () => {
      const minimal: AnalyseRequest = AnalyseRequestSchema.parse({
        requestText: "   We need a booking portal for our clinic ASAP.   ",
      });
      expect(minimal.requestText).toBe(
        "We need a booking portal for our clinic ASAP.",
      );
      expect(minimal.projectName).toBeUndefined();

      const withProject: AnalyseRequest = AnalyseRequestSchema.parse({
        projectName: "  Clinic Portal  ",
        requestText: "We need a booking portal for our dental clinic ASAP.",
      });
      expect(withProject.projectName).toBe("Clinic Portal");
    });

    it("rejects too-short or too-long requestText and overlong projectName", () => {
      expect(
        AnalyseRequestSchema.safeParse({
          requestText: `   ${"a".repeat(MIN_REQUEST_TEXT_LENGTH - 1)}   `,
        }).success,
      ).toBe(false);

      expect(
        AnalyseRequestSchema.safeParse({
          requestText: "a".repeat(MAX_REQUEST_TEXT_LENGTH + 1),
        }).success,
      ).toBe(false);

      expect(
        AnalyseRequestSchema.safeParse({
          projectName: "p".repeat(MAX_PROJECT_NAME_LENGTH + 1),
          requestText: "We need a booking portal for our dental clinic ASAP.",
        }).success,
      ).toBe(false);
    });
  });

  describe("BriefItemSchema", () => {
    it("accepts confirmed and unclear items with non-empty quotes, and missing items with null quote", () => {
      const confirmed: BriefItem = BriefItemSchema.parse({
        id: "item-1",
        category: "deliverable",
        label: "Booking website",
        value: "Web portal for booking appointments",
        status: "confirmed",
        quote: "booking portal",
        note: null,
      });
      expect(confirmed.status).toBe("confirmed");

      const unclear: BriefItem = BriefItemSchema.parse({
        id: "item-2",
        category: "timeline",
        label: "Launch timing",
        value: "Client asked for ASAP delivery",
        status: "unclear",
        quote: "ASAP",
        note: "ASAP does not specify a calendar deadline.",
      });
      expect(unclear.status).toBe("unclear");

      const missing: BriefItem = BriefItemSchema.parse({
        id: "item-3",
        category: "budget",
        label: "Budget",
        value: "To be confirmed",
        status: "missing",
        quote: null,
        note: "Budget constrains scope and phasing.",
      });
      expect(missing.quote).toBeNull();
    });

    it("rejects confirmed/unclear without non-empty quote, missing with a quote, and invalid categories", () => {
      expect(
        BriefItemSchema.safeParse({
          id: "item-1",
          category: "feature",
          label: "Auth",
          value: "User login",
          status: "confirmed",
          quote: null,
          note: null,
        }).success,
      ).toBe(false);

      expect(
        BriefItemSchema.safeParse({
          id: "item-2",
          category: "timeline",
          label: "Launch date",
          value: "Urgent",
          status: "unclear",
          quote: "   ",
          note: "Needs date",
        }).success,
      ).toBe(false);

      expect(
        BriefItemSchema.safeParse({
          id: "item-3",
          category: "budget",
          label: "Budget",
          value: "To be confirmed",
          status: "missing",
          quote: "around 5k",
          note: null,
        }).success,
      ).toBe(false);

      expect(
        BriefItemSchema.safeParse({
          id: "item-4",
          category: "invalid_category",
          label: "Something",
          value: "To be confirmed",
          status: "missing",
          quote: null,
          note: null,
        }).success,
      ).toBe(false);
    });
  });

  describe("VagueTermSchema", () => {
    it("accepts valid vague term spans and rejects invalid offsets", () => {
      const valid: VagueTerm = VagueTermSchema.parse({
        term: "modern",
        quote: "modern booking portal",
        start: 10,
        end: 16,
        suggestedQuestion:
          "Can you share 2-3 reference sites that match your idea of modern?",
      });
      expect(valid.end).toBeGreaterThan(valid.start);

      expect(
        VagueTermSchema.safeParse({
          term: "modern",
          quote: "modern booking portal",
          start: 16,
          end: 10,
          suggestedQuestion: "What does modern mean to you?",
        }).success,
      ).toBe(false);

      expect(
        VagueTermSchema.safeParse({
          term: "modern",
          quote: "modern",
          start: -1,
          end: 5,
          suggestedQuestion: "What does modern mean to you?",
        }).success,
      ).toBe(false);
    });
  });

  describe("ClarifyingQuestionSchema", () => {
    it("validates priority enum and nullable relatedItemId", () => {
      const q: ClarifyingQuestion = ClarifyingQuestionSchema.parse({
        id: "q-1",
        question: "What is your target launch date?",
        priority: "high",
        relatedItemId: "item-2",
      });
      expect(q.priority).toBe("high");

      const unlinked: ClarifyingQuestion = ClarifyingQuestionSchema.parse({
        id: "q-2",
        question: "Who will approve final designs?",
        priority: "medium",
        relatedItemId: null,
      });
      expect(unlinked.relatedItemId).toBeNull();

      expect(
        ClarifyingQuestionSchema.safeParse({
          id: "q-3",
          question: "Invalid priority?",
          priority: "urgent",
          relatedItemId: null,
        }).success,
      ).toBe(false);
    });
  });

  describe("AnalyseResponseSchema", () => {
    it("validates full response payload and 2-sentence summary limit", () => {
      const validResponse: AnalyseResponse = AnalyseResponseSchema.parse({
        projectName: "Clinic Booking Portal",
        summary:
          "Client requested a booking portal (e.g. appointments) for $1.5k. Timeline and target audience details are not yet confirmed.",
        items: [
          {
            id: "item-1",
            category: "deliverable",
            label: "Booking portal",
            value: "Online booking portal",
            status: "confirmed",
            quote: "booking portal",
            note: null,
          },
          {
            id: "item-2",
            category: "audience",
            label: "Target audience",
            value: "To be confirmed",
            status: "missing",
            quote: null,
            note: "Needed to tailor onboarding and UX.",
          },
        ],
        vagueTerms: [
          {
            term: "ASAP",
            quote: "portal ASAP",
            start: 27,
            end: 31,
            suggestedQuestion: "What exact date do you need to launch?",
          },
        ],
        questions: [
          {
            id: "q-1",
            question: "What is your target launch date?",
            priority: "high",
            relatedItemId: null,
          },
        ],
        meta: {
          mode: "mock",
          demotedCount: 0,
        },
      });
      expect(validResponse.meta.mode).toBe("mock");
      expect(countSentences(validResponse.summary)).toBe(2);

      expect(
        AnalyseResponseSchema.safeParse({
          ...validResponse,
          summary:
            "First sentence here. Second sentence here. Third sentence exceeds limit.",
        }).success,
      ).toBe(false);

      expect(
        AnalyseResponseSchema.safeParse({
          ...validResponse,
          meta: { mode: "mock", demotedCount: -1 },
        }).success,
      ).toBe(false);
    });
  });

  describe("ApiErrorSchema", () => {
    it("validates standard API error shape and rejects empty fields", () => {
      const err: ApiError = ApiErrorSchema.parse({
        error: {
          code: "VALIDATION_ERROR",
          message: "Request text is too short.",
        },
      });
      expect(err.error.code).toBe("VALIDATION_ERROR");

      expect(
        ApiErrorSchema.safeParse({
          error: {
            code: "",
            message: "Missing code",
          },
        }).success,
      ).toBe(false);
    });
  });
});
