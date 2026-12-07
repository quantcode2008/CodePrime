import { create } from "zustand";
import type { HealthStatus } from "@briefready/shared";
import { fetchApiHealth } from "@/lib/api";

export type HealthFetchState = "idle" | "loading" | "success" | "error";

interface HealthStore {
  status: HealthFetchState;
  data: HealthStatus | null;
  errorMessage: string | null;
  checkHealth: (signal?: AbortSignal) => Promise<void>;
}

export const useHealthStore = create<HealthStore>((set) => ({
  status: "idle",
  data: null,
  errorMessage: null,
  checkHealth: async (signal?: AbortSignal) => {
    set({ status: "loading", errorMessage: null });
    try {
      const data = await fetchApiHealth(signal);
      set({ status: "success", data, errorMessage: null });
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : "Unable to reach the BriefReady API.";
      set({ status: "error", data: null, errorMessage: message });
    }
  },
}));
