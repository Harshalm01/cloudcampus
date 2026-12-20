import { useEffect } from "react";
import { Cpu, HardDriveDownload } from "lucide-react";

interface CartridgeInsertOverlayProps {
  title: string;
  subtitle: string;
  badge?: string;
  onDone: () => void;
}

export function CartridgeInsertOverlay({
  title,
  subtitle,
  badge = "READY",
  onDone,
}: CartridgeInsertOverlayProps) {
  useEffect(() => {
    const t = window.setTimeout(onDone, 1650);
    return () => window.clearTimeout(t);
  }, [onDone]);

  return (
    <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-black/60 animate-view-enter">
      <div className="w-80 cc-3d-stage flex flex-col items-center">
        {/* Sliding Cartridge */}
        <div className="relative z-10 w-64 rounded-t-2xl border-2 border-[#B9F4D5]/70 border-b-0 bg-[#191D20] p-4 shadow-2xl cc-cartridge-drop">
          {/* Grip Ridges */}
          <div className="flex justify-center gap-1.5 mb-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="w-6 h-1 rounded-full bg-[#303735]" />
            ))}
          </div>
          {/* Label Sticker */}
          <div className="rounded-xl border border-[#303735] bg-[#F4F5F2] text-[#090B0C] px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#090B0C]/65">
                CAMPUS CLOUD · MODULE
              </span>
              <span className="font-mono text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#090B0C] text-[#B9F4D5]">
                {badge}
              </span>
            </div>
            <div className="font-display text-sm font-bold truncate">{title}</div>
            <div className="font-mono text-[10px] text-[#090B0C]/70 truncate mt-0.5">
              {subtitle}
            </div>
          </div>
          {/* Gold/Mint Contact Pins */}
          <div className="flex justify-center gap-1.5 mt-3">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div key={i} className="w-3 h-2.5 rounded-t-sm bg-[#80DDB7]/75" />
            ))}
          </div>
        </div>

        {/* Dock Bay Housing */}
        <div className="relative z-20 -mt-1 w-72 rounded-2xl border border-[#303735] bg-[#111416] p-4 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
          {/* Slot Opening */}
          <div className="h-3 rounded-full bg-[#090B0C] border border-[#303735] shadow-inner mb-3" />

          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] mb-2">
            <span className="inline-flex items-center gap-1.5 text-[#B9F4D5]">
              <HardDriveDownload className="w-3.5 h-3.5" /> Cartridge Locked
            </span>
            <span className="inline-flex items-center gap-1 text-[#80DDB7]">
              <Cpu className="w-3 h-3" /> Mounting
            </span>
          </div>

          {/* Power LED Progress Strip */}
          <div className="h-1.5 w-full rounded-full bg-[#090B0C] border border-[#303735] overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-[#80DDB7] to-[#B9F4D5] cc-cartridge-led shadow-[0_0_10px_#B9F4D5]" />
          </div>
        </div>
      </div>
    </div>
  );
}

