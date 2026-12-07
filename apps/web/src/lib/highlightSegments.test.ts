import { describe, expect, it } from "vitest";
import {
  buildAnnotatedSegments,
  findAllQuoteSpans,
  findQuoteSpan,
} from "@/lib/highlightSegments";

describe("highlightSegments", () => {
  it("finds exact, case-insensitive, and flexible-whitespace quote spans", () => {
    const text = "Need a   modern website\nfor my cafe.";
    expect(findQuoteSpan(text, "modern website")).toEqual({
      start: 9,
      end: 23,
    });
    expect(findQuoteSpan(text, "MODERN WEBSITE")).toEqual({
      start: 9,
      end: 23,
    });
    expect(findQuoteSpan(text, "website for my cafe")).toEqual({
      start: 16,
      end: 35,
    });
    expect(findQuoteSpan(text, "missing text")).toBeNull();
  });

  it("finds multiple occurrences and cycles focused highlight cleanly", () => {
    const text =
      "We need a website. Also booking. And we need a\n  website ASAP.";
    const spans = findAllQuoteSpans(text, "need a website");
    expect(spans).toHaveLength(2);
    expect(text.slice(spans[0]!.start, spans[0]!.end)).toBe("need a website");
    expect(text.slice(spans[1]!.start, spans[1]!.end)).toBe(
      "need a\n  website",
    );

    const firstFocused = buildAnnotatedSegments(text, [], "need a website", 0);
    expect(
      firstFocused.filter((s) => s.isFocusedQuote).map((s) => s.text),
    ).toEqual(["need a website"]);

    const secondFocused = buildAnnotatedSegments(text, [], "need a website", 1);
    expect(
      secondFocused.filter((s) => s.isFocusedQuote).map((s) => s.text),
    ).toEqual(["need a\n  website"]);
  });

  it("builds non-overlapping annotated segments for vague terms and active quote", () => {
    const text = "Need a ☕ modern website for my cafe.";
    const segments = buildAnnotatedSegments(
      text,
      [
        {
          term: "modern",
          quote: "modern",
          start: 9,
          end: 15,
          suggestedQuestion: "Share 2-3 reference sites?",
        },
      ],
      "a ☕ modern website",
    );

    expect(segments.map((s) => s.text).join("")).toBe(text);
    expect(segments.some((s) => s.vagueTerm !== null && s.isActiveQuote)).toBe(
      true,
    );
  });
});
