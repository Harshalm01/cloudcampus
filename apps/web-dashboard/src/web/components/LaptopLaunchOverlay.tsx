import { useEffect } from "react";
import { Code2 } from "lucide-react";

interface LaptopLaunchOverlayProps {
  projectName: string;
  onDone: () => void;
}

export function LaptopLaunchOverlay({ projectName, onDone }: LaptopLaunchOverlayProps) {
  useEffect(() => {
    const t = window.setTimeout(onDone, 620);
    return () => window.clearTimeout(t);
  }, [onDone]);

  return (
    <div className="fixed inset-0 z-[60] bg-[#090B0C]/92 flex items-center justify-center p-6 pointer-events-none">
      <div className="flex flex-col items-center cc-3d-stage">
        {/* Hinged 3D Laptop Screen */}
        <div className="cc-laptop-lid w-72 h-44 rounded-t-2xl border-2 border-[#80DDB7]/70 bg-[#111416] shadow-2xl flex flex-col items-center justify-center gap-2.5 p-4">
          <div className="w-10 h-10 rounded-xl bg-[#162922] border border-[#80DDB7]/40 flex items-center justify-center">
            <Code2 className="w-5 h-5 text-[#B9F4D5]" />
          </div>
          <div className="font-display text-sm font-bold text-[#F4F5F2] truncate max-w-full">
            {projectName}
          </div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#80DDB7]">
            Opening Studio...
          </div>
        </div>
        {/* Laptop Base Deck */}
        <div className="w-80 h-3.5 rounded-b-xl bg-[#22272A] border border-[#303735] shadow-2xl flex items-start justify-center">
          <div className="w-14 h-1 rounded-b-full bg-[#303735]" />
        </div>
      </div>
    </div>
  );
}

