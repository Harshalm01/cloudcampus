import { useEffect, useState } from "react";
import { Disc3, Download } from "lucide-react";

interface DiscEtchOverlayProps {
  projectName: string;
  onDone: () => void;
}

export function DiscEtchOverlay({ projectName, onDone }: DiscEtchOverlayProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const duration = 1650;
    const iv = window.setInterval(() => {
      const pct = Math.min(100, Math.round(((Date.now() - start) / duration) * 100));
      setProgress(pct);
      if (pct >= 100) window.clearInterval(iv);
    }, 30);
    const done = window.setTimeout(onDone, 1850);
    return () => {
      window.clearInterval(iv);
      window.clearTimeout(done);
    };
  }, [onDone]);

  return (
    <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-black/65 animate-view-enter">
      <div className="w-80 rounded-3xl border border-[#303735] bg-[#111416] p-6 shadow-2xl flex flex-col items-center gap-4">
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#B9F4D5]">
          <Disc3 className="w-3.5 h-3.5 animate-spin" /> Laser Etching Archive
        </div>

        {/* Turntable / Disc Deck */}
        <div className="relative w-44 h-44 rounded-full bg-[#090B0C] border border-[#303735] flex items-center justify-center shadow-inner">
          {/* Spinning Graphite Disc */}
          <div className="relative w-36 h-36 rounded-full cc-disc-drop">
            <div
              className="w-full h-full rounded-full border-2 border-[#303735] cc-disc-spin"
              style={{
                background:
                  "conic-gradient(from 0deg, #111416, #222826 25%, #111416 50%, #1d352b 75%, #111416)",
              }}
            >
              {/* Grooves */}
              <div className="absolute inset-3 rounded-full border border-white/10" />
              <div className="absolute inset-6 rounded-full border border-[#B9F4D5]/20" />
              <div className="absolute inset-9 rounded-full border border-white/10" />
            </div>
            {/* Center Label Spindle */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-11 h-11 rounded-full bg-[#B9F4D5] border-4 border-[#090B0C] flex items-center justify-center">
                <div className="w-2.5 h-2.5 rounded-full bg-[#090B0C]" />
              </div>
            </div>
          </div>

          {/* Sweeping Mint Laser Arm */}
          <div className="absolute top-2 right-2 w-24 h-2 pointer-events-none cc-disc-arm">
            <div className="h-1.5 w-full rounded-full bg-[#303735] border border-[#727B77]/50" />
            <div className="absolute left-0 -bottom-1 w-2.5 h-2.5 rounded-full bg-[#B9F4D5] shadow-[0_0_12px_#B9F4D5]" />
          </div>
        </div>

        {/* Readout */}
        <div className="w-full space-y-2 text-center">
          <div className="font-display text-sm font-semibold text-[#F4F5F2] truncate">
            {projectName}.zip
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#090B0C] border border-[#303735] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#B9F4D5] transition-[width] duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="font-mono text-[10px] text-[#80DDB7] inline-flex items-center gap-1.5">
            <Download className="w-3 h-3" /> {progress < 100 ? `Etching ${progress}%` : "Ready · Downloading"}
          </div>
        </div>
      </div>
    </div>
  );
}

