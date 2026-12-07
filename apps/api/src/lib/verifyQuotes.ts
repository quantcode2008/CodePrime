import type { BriefItem } from "@briefready/shared";

export interface QuoteVerificationResult {
  items: BriefItem[];
  demotedCount: number;
}

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "into",
  "need",
  "needs",
  "want",
  "wants",
  "will",
  "should",
  "must",
  "confirmed",
  "unclear",
  "missing",
  "client",
  "project",
  "request",
]);

/**
 * Collapses consecutive whitespace into single spaces and trims ends.
 */
export function normaliseWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/**
 * Checks whether `quote` is a non-empty case-insensitive substring of
 * `originalText` after whitespace normalisation.
 */
export function isQuoteSubstring(
  originalText: string,
  quote: string | null | undefined,
): quote is string {
  if (typeof quote !== "string") {
    return false;
  }
  const normQuote = normaliseWhitespace(quote).toLowerCase();
  if (normQuote.length === 0) {
    return false;
  }
  const normOriginal = normaliseWhitespace(originalText).toLowerCase();
  return normOriginal.includes(normQuote);
}

/**
 * Finds a supporting sentence in `originalText` sharing meaningful keywords
 * with the item's label/value so a demoted item retains a valid verbatim quote.
 */
function findSupportingSentence(
  originalText: string,
  item: Pick<BriefItem, "label" | "value">,
): string | null {
  const words = `${item.label} ${item.value}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 4 && !STOPWORDS.has(word));

  if (words.length === 0) {
    return null;
  }

  const sentences = originalText
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);

  let bestSentence: string | null = null;
  let bestScore = 0;

  for (const sentence of sentences) {
    const lowerSentence = sentence.toLowerCase();
    let score = 0;
    for (const word of words) {
      if (lowerSentence.includes(word)) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestSentence = sentence;
    }
  }

  return bestScore > 0 ? bestSentence : null;
}

/**
 * Verifies every confirmed/unclear item's quote against `originalText`.
 * - Verified items stay as-is.
 * - Unverified confirmed items with keyword support in `originalText` are
 *   demoted to `unclear` with a note and verified supporting quote.
 * - Unverified items with no support in `originalText` are dropped.
 * - Missing items always have `quote: null`.
 */
export function verifyBriefItemQuotes(
  originalText: string,
  items: readonly BriefItem[],
): QuoteVerificationResult {
  const verifiedItems: BriefItem[] = [];
  let demotedCount = 0;

  for (const item of items) {
    if (item.status === "missing") {
      verifiedItems.push({
        ...item,
        quote: null,
      });
      continue;
    }

    if (item.quote === null || item.quote.trim().length === 0) {
      demotedCount += 1;
      continue;
    }

    if (isQuoteSubstring(originalText, item.quote)) {
      verifiedItems.push({
        ...item,
        quote: item.quote.trim(),
      });
      continue;
    }

    demotedCount += 1;
    const support = findSupportingSentence(originalText, item);
    if (item.status === "confirmed" && support !== null) {
      const demotionNote =
        "Demoted from confirmed: model quote was not found verbatim in the request.";
      verifiedItems.push({
        ...item,
        status: "unclear",
        quote: support,
        note: item.note ? `${demotionNote} ${item.note}` : demotionNote,
      });
      continue;
    }

    // No verbatim quote or supporting evidence in the request -> drop item
  }

  return {
    items: verifiedItems,
    demotedCount,
  };
}
