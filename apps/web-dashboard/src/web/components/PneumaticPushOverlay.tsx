import { useEffect } from "react";
import { GitCommitHorizontal, Send } from "lucide-react";

interface PneumaticPushOverlayProps {
  repoName: string;
  branch?: string;
  message: string;
  onDone: () => void;
}

export function PneumaticPushOverlay({
  repoName,
  branch = "main",
  message,
  onDone,
}: PneumaticPushOverlayProps) {
  useEffect(() => {
    const t = window.setTimeout(onDone, 1850);
    return () => window.clearTimeout(t);
  }, [onDone]);

  return (
    <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-black/55 animate-view-enter">
      <div className="relative flex flex-col items-center">
        {/* Glass Pneumatic Tube Housing */}
        <div className="relative w-56 h-80 rounded-3xl border border-[#80DDB7]/35 bg-[#090B0C]/85 overflow-hidden shadow-[0_0_60px_rgba(185,244,213,0.16)]">
          {/* Vertical Glass Reflections */}
          <div className="absolute inset-y-0 left-3 w-2 bg-gradient-to-r from-white/10 to-transparent pointer-events-none" />
          <div className="absolute inset-y-0 right-3 w-1.5 bg-gradient-to-l from-[#B9F4D5]/15 to-transparent pointer-events-none" />

          {/* Pressure Rings */}
          <div className="absolute bottom-14 left-6 right-6 h-3 rounded-full border border-[#B9F4D5]/60 cc-pneu-ring" />
          <div
            className="absolute bottom-10 left-8 right-8 h-3 rounded-full border border-[#80DDB7]/50 cc-pneu-ring"
            style={{ animationDelay: "320ms" }}
          />
          <div
            className="absolute bottom-6 left-10 right-10 h-3 rounded-full border border-[#B9F4D5]/40 cc-pneu-ring"
            style={{ animationDelay: "640ms" }}
          />

          {/* Dispatch Capsule */}
          <div className="absolute bottom-6 left-5 right-5 cc-pneu-capsule">
            <div className="rounded-2xl border-2 border-[#B9F4D5] bg-[#162922] px-3.5 py-3 shadow-[0_0_24px_rgba(185,244,213,0.35)]">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#B9F4D5]">
                  <GitCommitHorizontal className="w-3 h-3" /> COMMIT
                </span>
                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[#090B0C] text-[#80DDB7]">
                  {branch}
                </span>
              </div>
              <div className="text-xs font-semibold text-[#F4F5F2] truncate">
                {message || "Update from Web Studio"}
              </div>
              <div className="mt-1 font-mono text-[10px] text-[#80DDB7] truncate">
                → {repoName}
              </div>
            </div>
          </div>

          {/* Top Airlock Collar */}
          <div className="absolute top-0 inset-x-0 h-8 bg-[#191D20] border-b border-[#303735] flex items-center justify-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#B9F4D5] animate-pulse" />
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#B9F4D5]">
              Tube Dispatch
            </span>
          </div>
        </div>

        {/* Status Pill */}
        <div className="mt-4 px-4 py-2 rounded-full border border-[#80DDB7]/40 bg-[#111416] text-[#B9F4D5] font-mono text-[11px] uppercase tracking-[0.16em] inline-flex items-center gap-2 shadow-xl">
          <Send className="w-3.5 h-3.5" /> Pushed to Remote
        </div>
      </div>
    </div>
  );
}

