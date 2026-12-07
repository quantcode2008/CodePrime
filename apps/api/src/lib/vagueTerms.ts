import type { VagueTerm } from "@briefready/shared";

interface LexiconEntry {
  readonly term: string;
  readonly suggestedQuestion: string;
}

const VAGUE_LEXICON: readonly LexiconEntry[] = [
  {
    term: "as soon as possible",
    suggestedQuestion:
      "What exact target launch date or milestone window are you working toward?",
  },
  {
    term: "something like",
    suggestedQuestion:
      "Which specific features or flows from that reference should we include or avoid?",
  },
  {
    term: "user-friendly",
    suggestedQuestion:
      "Which user workflows or accessibility needs matter most for your audience?",
  },
  {
    term: "easy to use",
    suggestedQuestion:
      "What are the top 2-3 tasks users must complete effortlessly on day one?",
  },
  {
    term: "best-in-class",
    suggestedQuestion:
      "Which measurable quality or performance benchmarks define success for you?",
  },
  {
    term: "a few",
    suggestedQuestion:
      "What is the exact count or list of items/pages you need included?",
  },
  {
    term: "professional",
    suggestedQuestion:
      "Do you have brand guidelines or 2-3 reference sites that reflect the tone you want?",
  },
  {
    term: "affordable",
    suggestedQuestion:
      "What target budget range or cap are you planning for this project?",
  },
  {
    term: "intuitive",
    suggestedQuestion:
      "Who are the primary users and what technical comfort level should we design for?",
  },
  {
    term: "lightweight",
    suggestedQuestion:
      "Which core features are essential for launch, and what can be deferred?",
  },
  {
    term: "seamless",
    suggestedQuestion:
      "Which existing tools or steps must connect automatically without manual work?",
  },
  {
    term: "scalable",
    suggestedQuestion:
      "What expected user volume, traffic, or growth do we need to support in year one?",
  },
  {
    term: "minimal",
    suggestedQuestion:
      "Which specific pages, elements, or features should be included in a minimal first release?",
  },
  {
    term: "premium",
    suggestedQuestion:
      "What visual style, custom assets, or interactive polish do you associate with a premium feel?",
  },
  {
    term: "modern",
    suggestedQuestion:
      "Could you share 2-3 reference websites whose visual style feels modern to you?",
  },
  {
    term: "simple",
    suggestedQuestion:
      "Which specific features are in scope so we keep the scope focused and simple?",
  },
  {
    term: "clean",
    suggestedQuestion:
      "Could you share examples of layouts you consider clean and well-structured?",
  },
  {
    term: "quick",
    suggestedQuestion:
      "How many weeks or days do you expect for delivery, and is that flexible?",
  },
  {
    term: "fast",
    suggestedQuestion:
      "Are you referring to delivery timeline or page performance targets?",
  },
  {
    term: "ASAP",
    suggestedQuestion:
      "What exact calendar deadline or event is driving the urgent timeline?",
  },
  {
    term: "soon",
    suggestedQuestion:
      "What specific target date or month are you aiming to launch by?",
  },
  {
    term: "nice",
    suggestedQuestion:
      "What specific visual or functional qualities are most important to your team?",
  },
  {
    term: "cheap",
    suggestedQuestion:
      "What maximum budget ceiling should we scope this project within?",
  },
  {
    term: "sleek",
    suggestedQuestion:
      "Do you have brand colors, typography, or visual references we should follow?",
  },
  {
    term: "robust",
    suggestedQuestion:
      "What reliability, uptime, or edge-case requirements are critical for your business?",
  },
  {
    term: "roughly",
    suggestedQuestion:
      "Can we confirm exact numbers or constraints before locking in an estimate?",
  },
  {
    term: "around",
    suggestedQuestion:
      "Is this figure a firm limit or an approximate target with flexibility?",
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildTermRegex(term: string): RegExp {
  const pattern = `(?<![\\p{L}\\p{M}\\p{N}_])${escapeRegex(term)}(?![\\p{L}\\p{M}\\p{N}_])`;
  return new RegExp(pattern, "giu");
}

function overlapsExisting(
  start: number,
  end: number,
  existing: readonly VagueTerm[],
): boolean {
  return existing.some((item) => start < item.end && end > item.start);
}

/**
 * Finds all occurrences of curated vague terms in `requestText` using
 * case-insensitive word-boundary matching and returns exact character offsets.
 */
export function findVagueTermsInText(requestText: string): VagueTerm[] {
  const matches: VagueTerm[] = [];

  for (const entry of VAGUE_LEXICON) {
    const regex = buildTermRegex(entry.term);
    let match: RegExpExecArray | null = regex.exec(requestText);
    while (match !== null) {
      const start = match.index;
      const quote = match[0];
      const end = start + quote.length;

      if (end > start && !overlapsExisting(start, end, matches)) {
        matches.push({
          term: entry.term,
          quote,
          start,
          end,
          suggestedQuestion: entry.suggestedQuestion,
        });
      }

      match = regex.exec(requestText);
    }
  }

  return matches.sort((a, b) => a.start - b.start);
}

/**
 * Finds the exact substring occurrence and offsets of a model-suggested vague
 * term inside `requestText`. Returns null if the term/quote does not appear.
 */
export function resolveVagueTermOffsets(
  requestText: string,
  term: string,
  quote: string,
  suggestedQuestion: string,
): VagueTerm | null {
  const candidates = [quote.trim(), term.trim()].filter(
    (candidate) => candidate.length > 0,
  );
  const lowerText = requestText.toLowerCase();

  for (const candidate of candidates) {
    const index = lowerText.indexOf(candidate.toLowerCase());
    if (index !== -1) {
      const exactSlice = requestText.slice(index, index + candidate.length);
      if (exactSlice.length > 0) {
        return {
          term: term.trim(),
          quote: exactSlice,
          start: index,
          end: index + exactSlice.length,
          suggestedQuestion,
        };
      }
    }
  }

  return null;
}
