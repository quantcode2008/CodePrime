import { Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  copyTextWithFallback,
  downloadTextFile,
  formatFullBriefMarkdown,
  formatPlainTextBrief,
  formatQuestionsOnly,
} from "@/lib/export";
import { useBriefStore } from "@/stores/briefStore";

function slugifyFileName(projectName: string): string {
  const clean = projectName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return clean.length > 0 ? clean : "briefready-brief";
}

export function ExportBar() {
  const projectName = useBriefStore((s) => s.projectName);
  const summary = useBriefStore((s) => s.summary);
  const items = useBriefStore((s) => s.items);
  const questions = useBriefStore((s) => s.questions);
  const showToast = useBriefStore((s) => s.showToast);

  const exportInput = {
    projectName: projectName.trim().length > 0 ? projectName.trim() : null,
    summary,
    items,
    questions,
  };

  const handleCopyFullBrief = async () => {
    const ok = await copyTextWithFallback(formatFullBriefMarkdown(exportInput));
    if (ok) {
      showToast("Full brief copied to clipboard as Markdown.", "success");
    } else {
      showToast(
        "Clipboard copy failed. Try downloading the .md file instead.",
        "error",
      );
    }
  };

  const handleCopyQuestions = async () => {
    const ok = await copyTextWithFallback(
      formatQuestionsOnly(questions, exportInput.projectName),
    );
    if (ok) {
      showToast(
        "Selected clarifying questions copied to clipboard.",
        "success",
      );
    } else {
      showToast(
        "Clipboard copy failed. Try downloading the brief instead.",
        "error",
      );
    }
  };

  const handleDownloadMd = () => {
    const filename = `${slugifyFileName(projectName)}.md`;
    downloadTextFile(
      filename,
      formatFullBriefMarkdown(exportInput),
      "text/markdown;charset=utf-8",
    );
    showToast(`Downloaded ${filename}.`, "success");
  };

  const handleDownloadTxt = () => {
    const filename = `${slugifyFileName(projectName)}.txt`;
    downloadTextFile(
      filename,
      formatPlainTextBrief(exportInput),
      "text/plain;charset=utf-8",
    );
    showToast(`Downloaded ${filename}.`, "success");
  };

  return (
    <div
      role="region"
      aria-label="Export actions"
      className="flex flex-wrap items-center gap-2"
    >
      <Button
        size="sm"
        onClick={() => {
          void handleCopyFullBrief();
        }}
      >
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Copy full brief</span>
      </Button>

      <Button
        variant="secondary"
        size="sm"
        onClick={() => {
          void handleCopyQuestions();
        }}
      >
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Copy questions only</span>
      </Button>

      <Button variant="outline" size="sm" onClick={handleDownloadMd}>
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Download .md</span>
      </Button>

      <Button variant="outline" size="sm" onClick={handleDownloadTxt}>
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Download .txt</span>
      </Button>
    </div>
  );
}
