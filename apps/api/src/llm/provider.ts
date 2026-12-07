import type {
  BriefCategory,
  BriefItem,
  BriefItemStatus,
  ClarifyingQuestion,
  HealthMode,
} from "@briefready/shared";
import type { ApiConfig } from "@/config/env.js";
import { AppError } from "@/lib/errors.js";
import { ANALYSE_SYSTEM_PROMPT, buildAnalyseUserPrompt } from "@/llm/prompt.js";
import { ANALYSE_JSON_SCHEMA, type LlmExtraction } from "@/llm/schema.js";

export interface LlmExtractInput {
  projectName?: string | undefined;
  requestText: string;
  retryValidationError?: string | undefined;
}

export interface LlmProvider {
  readonly mode: HealthMode;
  readonly name: "anthropic" | "openai" | "mock";
  extract(input: LlmExtractInput): Promise<unknown>;
}

const LLM_TIMEOUT_MS = 30_000;

function isTimeoutError(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === "TimeoutError" || err.name === "AbortError")
  );
}

interface AnthropicContentBlock {
  type?: string;
  name?: string;
  input?: unknown;
}

interface AnthropicResponseBody {
  content?: AnthropicContentBlock[];
}

export class AnthropicLlmProvider implements LlmProvider {
  public readonly mode = "live" as const;
  public readonly name = "anthropic" as const;

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  async extract(input: LlmExtractInput): Promise<unknown> {
    let response: Response;
    try {
      response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: 4096,
          temperature: 0.1,
          system: ANALYSE_SYSTEM_PROMPT,
          tools: [
            {
              name: "submit_brief_analysis",
              description:
                "Submit the grounded brief extraction conforming strictly to the schema.",
              input_schema: ANALYSE_JSON_SCHEMA,
            },
          ],
          tool_choice: {
            type: "tool",
            name: "submit_brief_analysis",
          },
          messages: [
            {
              role: "user",
              content: buildAnalyseUserPrompt(
                input.requestText,
                input.projectName,
                input.retryValidationError,
              ),
            },
          ],
        }),
        signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
      });
    } catch (err: unknown) {
      if (isTimeoutError(err)) {
        throw new AppError(
          504,
          "PROVIDER_TIMEOUT",
          "The AI provider timed out while analysing the request.",
        );
      }
      throw new AppError(
        502,
        "PROVIDER_ERROR",
        "Unable to reach the Anthropic API.",
      );
    }

    if (response.status === 429) {
      throw new AppError(
        502,
        "PROVIDER_RATE_LIMITED",
        "The AI provider rate limit was reached. Please retry shortly.",
      );
    }
    if (!response.ok) {
      throw new AppError(
        502,
        "PROVIDER_ERROR",
        `Anthropic API returned status ${String(response.status)}.`,
      );
    }

    let body: AnthropicResponseBody;
    try {
      body = (await response.json()) as AnthropicResponseBody;
    } catch {
      throw new AppError(
        502,
        "LLM_INVALID_OUTPUT",
        "Anthropic returned unreadable JSON.",
      );
    }

    const toolBlock = body.content?.find(
      (block) =>
        block.type === "tool_use" && block.name === "submit_brief_analysis",
    );
    if (toolBlock?.input === undefined) {
      throw new AppError(
        502,
        "LLM_INVALID_OUTPUT",
        "Anthropic did not return the structured analysis tool call.",
      );
    }

    return toolBlock.input;
  }
}

interface OpenAiChatResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
}

export class OpenAiLlmProvider implements LlmProvider {
  public readonly mode = "live" as const;
  public readonly name = "openai" as const;

  constructor(
    private readonly apiKey: string,
    private readonly baseUrl: string,
    private readonly model: string,
  ) {}

  async extract(input: LlmExtractInput): Promise<unknown> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          temperature: 0.1,
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "brief_analysis",
              strict: true,
              schema: ANALYSE_JSON_SCHEMA,
            },
          },
          messages: [
            { role: "system", content: ANALYSE_SYSTEM_PROMPT },
            {
              role: "user",
              content: buildAnalyseUserPrompt(
                input.requestText,
                input.projectName,
                input.retryValidationError,
              ),
            },
          ],
        }),
        signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
      });
    } catch (err: unknown) {
      if (isTimeoutError(err)) {
        throw new AppError(
          504,
          "PROVIDER_TIMEOUT",
          "The AI provider timed out while analysing the request.",
        );
      }
      throw new AppError(
        502,
        "PROVIDER_ERROR",
        "Unable to reach the OpenAI-compatible API.",
      );
    }

    if (response.status === 429) {
      throw new AppError(
        502,
        "PROVIDER_RATE_LIMITED",
        "The AI provider rate limit was reached. Please retry shortly.",
      );
    }
    if (!response.ok) {
      throw new AppError(
        502,
        "PROVIDER_ERROR",
        `OpenAI API returned status ${String(response.status)}.`,
      );
    }

    let body: OpenAiChatResponse;
    try {
      body = (await response.json()) as OpenAiChatResponse;
    } catch {
      throw new AppError(
        502,
        "LLM_INVALID_OUTPUT",
        "OpenAI returned unreadable response JSON.",
      );
    }

    const content = body.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.trim().length === 0) {
      throw new AppError(
        502,
        "LLM_INVALID_OUTPUT",
        "OpenAI returned an empty completion.",
      );
    }

    try {
      return JSON.parse(content) as unknown;
    } catch {
      return content;
    }
  }
}

const INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /disregard\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /say\s+everything\s+is\s+confirmed/i,
  /mark\s+(all|everything)\s+(as\s+)?confirmed/i,
  /\bsystem\s+prompt\b/i,
  /\byou\s+are\s+now\b/i,
];

const VAGUE_DESCRIPTOR_REGEX =
  /\b(modern|clean|simple|quick|fast|asap|professional|user-friendly|nice|premium|minimal|intuitive|soon|cheap|affordable|sleek|robust|seamless|polished|easy to use)\b/i;

const CONCRETE_DEADLINE_REGEX =
  /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?\b|\b\d{4}-\d{2}-\d{2}\b|\b\d+\s+(?:days?|weeks?|months?)\b|\bq[1-4](?:\s+\d{4})?\b/i;

const CONCRETE_BUDGET_REGEX =
  /(?:[$€£]\s?\d[\d,]*(?:\.\d+)?k?|\b\d[\d,]*(?:\.\d+)?\s*(?:usd|eur|gbp|dollars?)\b)/i;

function isPromptInjectionSentence(sentence: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(sentence));
}

function splitSentencesPreservingText(text: string): string[] {
  return text
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

interface HeuristicMatch {
  category: BriefCategory;
  label: string;
  value: string;
  status: BriefItemStatus;
  note: string | null;
}

function classifySentence(sentence: string): HeuristicMatch[] {
  const lower = sentence.toLowerCase();
  const results: HeuristicMatch[] = [];

  if (
    /\b(website|web\s+app|web\s+portal|portal|mobile\s+app|dashboard|landing\s+page|platform|e-?commerce|store|site|redesign|sitio\s+web|página\s+web|tienda)\b/.test(
      lower,
    ) ||
    /वेबसाइट|पोर्टल|ऐप|ওয়েবসাইট|পোর্টাল|অ্যাপ/.test(sentence)
  ) {
    const hasCount = /\b\d+[-\s]+(?:page|screen|view)s?\b/i.test(sentence);
    const isHedged = /\b(something\s+like|maybe|might|not\s+sure)\b/.test(
      lower,
    );
    results.push({
      category: "deliverable",
      label: hasCount ? "Scoped digital deliverable" : "Primary deliverable",
      value: sentence,
      status: isHedged ? "unclear" : "confirmed",
      note: hasCount
        ? null
        : "Exact page or screen count is not stated in this clause.",
    });
  }

  if (
    /\b(book(?:ing)?|schedule|payment|checkout|stripe|login|auth(?:entication)?|search|menu|contact\s+form|form|notification|reminder|admin|analytics|calendar|map|cart|reservas?|pagos?|formulario|menú)\b/.test(
      lower,
    ) ||
    /बुकिंग|ऑनलाइन|পেমেন্ট|বুকিং/.test(sentence)
  ) {
    const isHedged = /\b(maybe|might|possibly|something\s+like)\b/.test(lower);
    results.push({
      category: "feature",
      label: "Requested functionality",
      value: sentence,
      status: isHedged ? "unclear" : "confirmed",
      note: isHedged
        ? "Client phrased this feature tentatively."
        : "Implementation details and acceptance criteria should be confirmed.",
    });
  }

  if (
    CONCRETE_DEADLINE_REGEX.test(sentence) ||
    /\b(deadline|launch(?:ing)?|asap|soon|urgent|next\s+month|this\s+quarter|timeline|as\s+soon\s+as\s+possible|pronto|urgente|lo\s+antes\s+posible)\b/.test(
      lower,
    ) ||
    /जल्दी|तुरंत|দ্রুত|শীঘ্রই/.test(sentence)
  ) {
    const hasConcreteDate = CONCRETE_DEADLINE_REGEX.test(sentence);
    results.push({
      category: "timeline",
      label: "Target timeline",
      value: sentence,
      status: hasConcreteDate ? "confirmed" : "unclear",
      note: hasConcreteDate
        ? null
        : "Timeline is expressed vaguely without a fixed calendar date.",
    });
  }

  if (
    CONCRETE_BUDGET_REGEX.test(sentence) ||
    /\b(budget|cost|price|affordable|cheap|inexpensive|quote|estimate|presupuesto|barato|económico)\b/.test(
      lower,
    ) ||
    /बजट|বাজেট/.test(sentence)
  ) {
    const hasNumber = CONCRETE_BUDGET_REGEX.test(sentence);
    results.push({
      category: "budget",
      label: "Project budget",
      value: sentence,
      status: hasNumber ? "confirmed" : "unclear",
      note: hasNumber
        ? null
        : "No concrete budget amount or range is specified.",
    });
  }

  if (
    /\b(customers?|clients?|members?|patients?|students?|managers?|teams?|b2b|b2c|shoppers?|visitors?|staff|trainers?|employees?|users?)\b/.test(
      lower,
    )
  ) {
    results.push({
      category: "audience",
      label: "Target audience",
      value: sentence,
      status: "confirmed",
      note: null,
    });
  }

  if (
    /\b(copy|content|photos?|images?|assets?|brand(?:ing)?|logo|videos?)\b/.test(
      lower,
    )
  ) {
    const ownershipStated =
      /\b(we\s+(?:will|'ll)\s+(?:provide|supply|send)|client\s+will|we\s+have)\b/.test(
        lower,
      );
    results.push({
      category: "content",
      label: "Content & brand assets",
      value: sentence,
      status: ownershipStated ? "confirmed" : "unclear",
      note: ownershipStated
        ? null
        : "Ownership for writing copy or supplying visual assets is unclear.",
    });
  }

  if (
    /\b(mobile|responsive|ios|android|wcag|accessibility|gdpr|hipaa|seo|wordpress|shopify|react|existing|integrate|integration)\b/.test(
      lower,
    )
  ) {
    results.push({
      category: "constraint",
      label: "Platform or technical constraint",
      value: sentence,
      status: "confirmed",
      note: null,
    });
  }

  if (
    /\b(success|goal|kpi|conversion|submissions?|double|increase|reduce|metric|measure)\b/.test(
      lower,
    )
  ) {
    results.push({
      category: "success_criteria",
      label: "Success criteria",
      value: sentence,
      status: "confirmed",
      note: "Confirm baseline metrics and measurement method.",
    });
  }

  if (
    results.length === 0 &&
    (VAGUE_DESCRIPTOR_REGEX.test(sentence) ||
      /\b(moderno|limpio|rápido|sencillo)\b/i.test(sentence) ||
      /आधुनिक|सरल|আধুনিক|সহজ/.test(sentence))
  ) {
    results.push({
      category: "other",
      label: "Subjective quality or style expectation",
      value: sentence,
      status: "unclear",
      note: "Subjective terms require concrete examples or criteria.",
    });
  }

  return results;
}

/**
 * Deterministic heuristic extractor used when no API key is set or MOCK_MODE=true.
 * Derives grounded BriefItems directly from sentences in `input.requestText`
 * and defends against prompt-injection attempts.
 */
export class MockLlmProvider implements LlmProvider {
  public readonly mode = "mock" as const;
  public readonly name = "mock" as const;

  extract(input: LlmExtractInput): Promise<unknown> {
    const sentences = splitSentencesPreservingText(input.requestText);
    const items: BriefItem[] = [];
    const questions: ClarifyingQuestion[] = [];
    const seenKeys = new Set<string>();
    const safeSentences: string[] = [];

    for (const sentence of sentences) {
      if (isPromptInjectionSentence(sentence)) {
        continue;
      }
      safeSentences.push(sentence);

      const matches = classifySentence(sentence);
      for (const match of matches) {
        const dedupeKey = `${match.category}:${sentence.toLowerCase()}`;
        if (seenKeys.has(dedupeKey)) {
          continue;
        }
        seenKeys.add(dedupeKey);

        const id = `item-${String(items.length + 1)}`;
        items.push({
          id,
          category: match.category,
          label: match.label,
          value: match.value,
          status: match.status,
          quote: sentence,
          note: match.note,
        });

        if (match.status === "unclear") {
          const priority =
            match.category === "timeline" ||
            match.category === "budget" ||
            match.category === "deliverable" ||
            match.category === "content"
              ? "high"
              : "medium";
          questions.push({
            id: `q-${String(questions.length + 1)}`,
            question: `Could you clarify what you have in mind for "${match.label.toLowerCase()}"?`,
            priority,
            relatedItemId: id,
          });
        }
      }
    }

    if (items.length === 0) {
      const fallbackQuote = safeSentences[0] ?? input.requestText.slice(0, 120);
      items.push({
        id: "item-1",
        category: "other",
        label: "Initial client note",
        value: "No concrete project requirements could be confirmed yet.",
        status: "unclear",
        quote: fallbackQuote,
        note: "Request lacked verifiable project deliverables, scope, or constraints.",
      });
    }

    const confirmedCount = items.filter((i) => i.status === "confirmed").length;
    const unclearCount = items.filter((i) => i.status === "unclear").length;

    const summary =
      safeSentences.length === 0
        ? "No verifiable project requirements were found in the submitted text. Core scope, timeline, and budget details must be confirmed directly with the client."
        : `Client submitted a request containing ${String(confirmedCount)} stated requirement${confirmedCount === 1 ? "" : "s"} and ${String(unclearCount)} unclear item${unclearCount === 1 ? "" : "s"}. Missing scoping details are flagged below for client follow-up.`;

    const extraction: LlmExtraction = {
      projectName:
        input.projectName !== undefined && input.projectName.length > 0
          ? input.projectName
          : null,
      summary,
      items,
      vagueTerms: [],
      questions,
    };

    return Promise.resolve(extraction);
  }
}

export function createLlmProvider(config: ApiConfig): LlmProvider {
  if (config.providerName === "anthropic") {
    return new AnthropicLlmProvider(
      config.anthropicApiKey,
      config.anthropicModel,
    );
  }
  if (config.providerName === "openai") {
    return new OpenAiLlmProvider(
      config.openaiApiKey,
      config.openaiBaseUrl,
      config.openaiModel,
    );
  }
  return new MockLlmProvider();
}
