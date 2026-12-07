import {
  ArrowRight,
  ClipboardCopy,
  FileSearch,
  Lock,
  MessageSquareQuote,
  PencilLine,
  Quote,
  Scale,
  Send,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { Link } from "react-router-dom";
import { CafePreviewCard } from "@/components/CafePreviewCard";
import { LandingHeader } from "@/components/LandingHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";

const PROBLEM_POINTS = [
  {
    icon: Scale,
    title: "Misaligned expectations",
    description:
      'Words like "modern", "clean", or "quick" mean one thing to a client and another to a delivery team until work is already underway.',
  },
  {
    icon: PencilLine,
    title: "Rework",
    description:
      "Guessing missing details—page counts, menu updates, content ownership, or deadlines—leads to building the wrong scope and rebuilding it later.",
  },
  {
    icon: MessageSquareQuote,
    title: "Scope arguments",
    description:
      "Without a written record tied to the client's exact words, unstated assumptions turn into awkward mid-project disputes over time and cost.",
  },
] as const;

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    icon: ClipboardCopy,
    title: "Paste",
    description:
      "Drop in the client's raw email, chat thread, or meeting notes as-is.",
  },
  {
    step: "02",
    icon: FileSearch,
    title: "Analyse",
    description:
      "BriefReady separates stated facts from vague phrases and unmentioned decisions.",
  },
  {
    step: "03",
    icon: SlidersHorizontal,
    title: "Edit",
    description:
      "Review every item side-by-side with the original text and adjust anything before sharing.",
  },
  {
    step: "04",
    icon: Send,
    title: "Send questions",
    description:
      "Copy the prioritised clarifying questions and send them straight back to the client.",
  },
] as const;

const STATUS_EXAMPLES = [
  {
    status: "confirmed" as const,
    heading: "Explicitly stated by the client",
    quote: '"website for my cafe"',
    meaning:
      "Mapped to Deliverable: Cafe website. Every Confirmed item requires a verbatim quote verified against the request.",
  },
  {
    status: "unclear" as const,
    heading: "Mentioned, but open to interpretation",
    quote: '"modern, ... clean and quick"',
    meaning:
      "Flagged with exact phrasing so you know to ask for design references and a calendar target date.",
  },
  {
    status: "missing" as const,
    heading: "Not stated anywhere in the request",
    quote: null,
    meaning:
      'Surfaced as "To be confirmed" for Budget, Page count, Content ownership, and Target audience.',
  },
] as const;

const PRINCIPLES = [
  {
    icon: ShieldCheck,
    title: "We never invent requirements",
    description:
      "Anything not written in the request is labelled Missing, never guessed or presented as Confirmed.",
  },
  {
    icon: Quote,
    title: "Every point is quoted from the request",
    description:
      "Confirmed and Unclear items must carry an exact verbatim substring from the original text, checked by the server.",
  },
  {
    icon: SlidersHorizontal,
    title: "You have the final word",
    description:
      "Every label, note, vague term, and clarifying question is editable before you copy it out.",
  },
  {
    icon: Lock,
    title: "Nothing is stored",
    description:
      "No user accounts, no database, and no saved history. Your client request stays in your browser session.",
  },
] as const;

export function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingHeader />

      <main id="main-content">
        {/* Hero */}
        <section className="border-b border-border py-14 sm:py-20">
          <div className="mx-auto grid max-w-[1120px] items-start gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem] lg:leading-[1.15]">
                Turn vague requests into clear briefs.
              </h1>
              <p className="mt-5 max-w-[65ch] text-base leading-relaxed text-muted-foreground sm:text-lg">
                Separate what is confirmed from what is unclear or missing in
                any client message—grounded in verbatim quotes and ready for
                your edits.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild size="lg">
                  <Link to="/app">
                    <span>Try it now</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>

                <a
                  href="#how-it-works"
                  className="inline-flex min-h-11 items-center justify-center rounded-md border border-border-strong bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
                >
                  How it works
                </a>
              </div>
            </div>

            <div className="fade-in-subtle lg:col-span-6">
              <CafePreviewCard />
            </div>
          </div>
        </section>

        {/* The Problem */}
        <section
          id="the-problem"
          aria-labelledby="problem-heading"
          className="border-b border-border py-14 sm:py-16"
        >
          <div className="mx-auto max-w-[1120px] px-4 sm:px-6">
            <h2
              id="problem-heading"
              className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              The problem with raw client requests
            </h2>
            <p className="mt-3 max-w-[65ch] text-base text-muted-foreground">
              Most projects start with a short email that leaves critical
              decisions unspoken.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {PROBLEM_POINTS.map((point) => {
                const Icon = point.icon;
                return (
                  <article
                    key={point.title}
                    className="rounded-xl border border-border bg-card p-6"
                  >
                    <div
                      className="flex h-9 w-9 items-center justify-center rounded-md bg-secondary text-primary"
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-foreground">
                      {point.title}
                    </h3>
                    <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
                      {point.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          aria-labelledby="how-it-works-heading"
          className="border-b border-border py-14 sm:py-16"
        >
          <div className="mx-auto max-w-[1120px] px-4 sm:px-6">
            <h2
              id="how-it-works-heading"
              className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              How it works
            </h2>
            <p className="mt-3 max-w-[65ch] text-base text-muted-foreground">
              One straightforward workflow from rough message to client-ready
              clarity.
            </p>

            <ol className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              {HOW_IT_WORKS_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.title}
                    className="rounded-xl border border-border bg-card p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-primary">
                        {item.step}
                      </span>
                      <Icon
                        className="h-4 w-4 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-foreground">
                      {item.title}
                    </h3>
                    <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* Status Legend */}
        <section
          id="status-legend"
          aria-labelledby="status-legend-heading"
          className="border-b border-border py-14 sm:py-16"
        >
          <div className="mx-auto max-w-[1120px] px-4 sm:px-6">
            <h2
              id="status-legend-heading"
              className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              How every requirement is labelled
            </h2>
            <p className="mt-3 max-w-[65ch] text-base text-muted-foreground">
              Using the sample request{" "}
              <span className="font-mono text-sm text-foreground">
                &ldquo;Need a modern website for my cafe, something clean and
                quick&rdquo;
              </span>
              :
            </p>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {STATUS_EXAMPLES.map((entry) => (
                <article
                  key={entry.status}
                  className="flex flex-col rounded-xl border border-border bg-card p-6"
                >
                  <div>
                    <StatusBadge status={entry.status} />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-foreground">
                    {entry.heading}
                  </h3>
                  {entry.quote !== null ? (
                    <p className="mt-2.5 border-l-2 border-border-strong pl-3 font-mono text-xs text-foreground">
                      {entry.quote}
                    </p>
                  ) : (
                    <p className="mt-2.5 font-mono text-xs text-muted-foreground">
                      Quote: none (not in request)
                    </p>
                  )}
                  <p className="mt-3 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
                    {entry.meaning}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Principles */}
        <section
          id="principles"
          aria-labelledby="principles-heading"
          className="border-b border-border py-14 sm:py-16"
        >
          <div className="mx-auto max-w-[1120px] px-4 sm:px-6">
            <h2
              id="principles-heading"
              className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              Our principles
            </h2>
            <p className="mt-3 max-w-[65ch] text-base text-muted-foreground">
              BriefReady is designed so AI assists scoping without making things
              up.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
              {PRINCIPLES.map((principle) => {
                const Icon = principle.icon;
                return (
                  <article
                    key={principle.title}
                    className="flex items-start gap-4 rounded-xl border border-border bg-card p-6"
                  >
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary text-primary"
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-foreground">
                        {principle.title}
                      </h3>
                      <p className="mt-1.5 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
                        {principle.description}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final CTA Band */}
        <section
          aria-labelledby="final-cta-heading"
          className="bg-surface-subtle/60 py-14 sm:py-16"
        >
          <div className="mx-auto flex max-w-[1120px] flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center">
            <div>
              <h2
                id="final-cta-heading"
                className="text-2xl font-bold tracking-tight text-foreground"
              >
                Turn your next client message into a clear brief.
              </h2>
              <p className="mt-2 max-w-[65ch] text-base text-muted-foreground">
                Paste a request, inspect every quote side-by-side, edit what you
                need, and copy the brief or client questions.
              </p>
            </div>

            <Button asChild size="lg" className="shrink-0">
              <Link to="/app">
                <span>Try it now</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card py-8">
        <div className="mx-auto flex max-w-[1120px] flex-col justify-between gap-4 px-4 text-sm text-muted-foreground sm:px-6 md:flex-row md:items-center">
          <div>
            <p className="font-semibold text-foreground">
              Built by Team CodePrime
            </p>
            <p className="mt-1 max-w-[65ch] text-xs leading-relaxed">
              Privacy: Request text is sent to an AI provider solely for
              analysis and is not stored by BriefReady.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <Link
              to="/app"
              className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline"
            >
              Open BriefReady
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
