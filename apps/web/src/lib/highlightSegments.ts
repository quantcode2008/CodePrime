import type { VagueTerm } from "@briefready/shared";

export interface QuoteSpan {
  readonly start: number;
  readonly end: number;
}

export interface TextSegment {
  readonly text: string;
  readonly start: number;
  readonly end: number;
  readonly isActiveQuote: boolean;
  readonly isFocusedQuote: boolean;
  readonly vagueTerm: VagueTerm | null;
}

/**
 * Finds all non-overlapping occurrences of `quote` inside `sourceText`,
 * matching exact text, case-insensitive text, and flexible whitespace runs.
 */
export function findAllQuoteSpans(
  sourceText: string,
  quote: string | null,
): QuoteSpan[] {
  if (quote === null) {
    return [];
  }
  const trimmed = quote.trim();
  if (trimmed.length === 0 || sourceText.length === 0) {
    return [];
  }

  const tokens = trimmed
    .split(/\s+/)
    .filter((token) => token.length > 0)
    .map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

  if (tokens.length === 0) {
    return [];
  }

  const pattern = tokens.join("\\s+");
  const regex = new RegExp(pattern, "gi");
  const spans: QuoteSpan[] = [];

  let match: RegExpExecArray | null = regex.exec(sourceText);
  while (match !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (end > start) {
      spans.push({ start, end });
    }
    if (match[0].length === 0) {
      regex.lastIndex += 1;
    }
    match = regex.exec(sourceText);
  }

  return spans;
}

/**
 * Finds the first span of `quote` inside `sourceText`.
 */
export function findQuoteSpan(
  sourceText: string,
  quote: string | null,
): QuoteSpan | null {
  return findAllQuoteSpans(sourceText, quote)[0] ?? null;
}

/**
 * Splits `sourceText` into ordered, non-overlapping segments annotated with
 * active quote highlights (all occurrences + focused occurrence) and vague terms.
 */
export function buildAnnotatedSegments(
  sourceText: string,
  vagueTerms: readonly VagueTerm[],
  activeQuote: string | null,
  focusedOccurrenceIndex: number = 0,
): TextSegment[] {
  if (sourceText.length === 0) {
    return [];
  }

  const activeSpans = findAllQuoteSpans(sourceText, activeQuote);
  const safeFocusedIdx =
    activeSpans.length > 0
      ? ((focusedOccurrenceIndex % activeSpans.length) + activeSpans.length) %
        activeSpans.length
      : -1;
  const focusedSpan =
    safeFocusedIdx >= 0 ? (activeSpans[safeFocusedIdx] ?? null) : null;

  const boundaries = new Set<number>([0, sourceText.length]);

  for (const vt of vagueTerms) {
    if (vt.start >= 0 && vt.end <= sourceText.length && vt.end > vt.start) {
      boundaries.add(vt.start);
      boundaries.add(vt.end);
    }
  }

  for (const span of activeSpans) {
    boundaries.add(span.start);
    boundaries.add(span.end);
  }

  const sortedPoints = [...boundaries].sort((a, b) => a - b);
  const segments: TextSegment[] = [];

  for (let i = 0; i < sortedPoints.length - 1; i += 1) {
    const start = sortedPoints[i];
    const end = sortedPoints[i + 1];
    if (start === undefined || end === undefined || end <= start) {
      continue;
    }

    const isActiveQuote = activeSpans.some(
      (span) => start >= span.start && end <= span.end,
    );
    const isFocusedQuote =
      focusedSpan !== null &&
      start >= focusedSpan.start &&
      end <= focusedSpan.end;
    const vagueTerm =
      vagueTerms.find((vt) => start >= vt.start && end <= vt.end) ?? null;

    segments.push({
      text: sourceText.slice(start, end),
      start,
      end,
      isActiveQuote,
      isFocusedQuote,
      vagueTerm,
    });
  }

  return segments;
}
