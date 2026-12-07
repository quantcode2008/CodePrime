import { AlertTriangle, CheckCircle2, HelpCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export type BriefStatusKind = "confirmed" | "unclear" | "missing";

interface StatusBadgeProps {
  status: BriefStatusKind;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  if (status === "confirmed") {
    return (
      <Badge variant="confirmed">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Confirmed</span>
      </Badge>
    );
  }

  if (status === "unclear") {
    return (
      <Badge variant="unclear">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Unclear</span>
      </Badge>
    );
  }

  return (
    <Badge variant="missing">
      <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Missing</span>
    </Badge>
  );
}
