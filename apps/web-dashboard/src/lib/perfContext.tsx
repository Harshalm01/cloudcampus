import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

interface PerfContextValue {
  performanceMode: boolean;
  setPerformanceMode: (v: boolean) => void;
  reducedMotion: boolean;
}

const PerfContext = createContext<PerfContextValue>({
  performanceMode: false,
  setPerformanceMode: () => {},
  reducedMotion: false,
});

const PERF_KEY = "campuscloud_perf_mode";

export function PerformanceProvider({ children }: { children: ReactNode }) {
  const [performanceMode, setPerformanceMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PERF_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PERF_KEY, String(performanceMode));
    } catch {
      // ignore
    }
  }, [performanceMode]);

  return (
    <PerfContext.Provider value={{ performanceMode, setPerformanceMode, reducedMotion }}>
      {children}
    </PerfContext.Provider>
  );
}

export function usePerformance() {
  return useContext(PerfContext);
}

