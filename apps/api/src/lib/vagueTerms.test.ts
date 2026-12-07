import { describe, expect, it } from "vitest";
import {
  findVagueTermsInText,
  resolveVagueTermOffsets,
} from "@/lib/vagueTerms.js";

describe("findVagueTermsInText", () => {
  it("finds multiple case-insensitive occurrences with exact start/end offsets", () => {
    const text =
      "We need a Modern site ASAP, and another modern portal asap with a CLEAN layout.";
    const matches = findVagueTermsInText(text);

    expect(matches.map((m) => [m.term, m.quote])).toEqual([
      ["modern", "Modern"],
      ["ASAP", "ASAP"],
      ["modern", "modern"],
      ["ASAP", "asap"],
      ["clean", "CLEAN"],
    ]);

    for (const match of matches) {
      expect(text.slice(match.start, match.end)).toBe(match.quote);
    }
  });

  it("respects word boundaries so cleanup does not match clean", () => {
    const text =
      "After data cleanup, modernize and fasten the workflow with a clean UI.";
    const matches = findVagueTermsInText(text);

    expect(matches.map((m) => m.term)).toEqual(["clean"]);
    expect(matches[0]?.quote).toBe("clean");
    expect(text.slice(matches[0]!.start, matches[0]!.end)).toBe("clean");
  });

  it("avoids overlapping sub-matches for multi-word phrases", () => {
    const text =
      "Deliver as soon as possible, and launch another phase soon after.";
    const matches = findVagueTermsInText(text);

    expect(matches.map((m) => [m.term, m.quote])).toEqual([
      ["as soon as possible", "as soon as possible"],
      ["soon", "soon"],
    ]);
    for (const match of matches) {
      expect(text.slice(match.start, match.end)).toBe(match.quote);
    }
  });

  it("resolves model-suggested vague terms to exact text offsets or returns null", () => {
    const text = "Build a super sleek dashboard quickly.";
    const resolved = resolveVagueTermOffsets(
      text,
      "sleek",
      "SLEEK",
      "What visual style do you consider sleek?",
    );
    expect(resolved).toEqual({
      term: "sleek",
      quote: "sleek",
      start: 14,
      end: 19,
      suggestedQuestion: "What visual style do you consider sleek?",
    });

    expect(
      resolveVagueTermOffsets(text, "enterprise", "enterprise", "Missing?"),
    ).toBeNull();
  });
});
