import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { LandingPage } from "@/pages/LandingPage";

const WorkspacePage = lazy(() =>
  import("@/pages/WorkspacePage").then((mod) => ({
    default: mod.WorkspacePage,
  })),
);

export function App() {
  return (
    <Suspense
      fallback={
        <div
          className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground"
          role="status"
        >
          Loading BriefReady...
        </div>
      }
    >
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/app" element={<WorkspacePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default App;
