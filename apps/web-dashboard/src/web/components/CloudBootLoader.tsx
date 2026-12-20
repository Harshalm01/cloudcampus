import { useEffect, useState } from "react";
import { CampusCloudLogoMark } from "../../public/PublicLayout";

const BOOT_MESSAGES = [
  "Initializing Cloud Studio...",
  "Syncing encrypted session...",
  "Loading workspace runtime...",
  "Preparing developer console...",
];

interface CloudBootLoaderProps {
  label?: string;
}

export function CloudBootLoader({ label }: CloudBootLoaderProps) {
  const [msgIdx, setMsgIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setMsgIdx((i) => (i + 1) % BOOT_MESSAGES.length);
    }, 900);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="min-h-screen w-full bg-[#090B0C] text-[#F4F5F2] flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Subtle drifting architectural grid */}
      <div className="absolute inset-0 cc-auth-grid opacity-35 pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center gap-6 animate-view-enter">
        {/* Orbital Brand Core */}
        <div className="relative w-32 h-32 flex items-center justify-center">
          <div className="absolute inset-2 rounded-full border border-[#80DDB7]/30 cc-auth-pulse-ring" />
          <div className="absolute inset-0 rounded-full border border-dashed border-[#303735] cc-auth-spin" />
          <div className="absolute inset-4 rounded-full border border-[#80DDB7]/35 border-t-[#B9F4D5] cc-auth-spin-rev" />
          <div className="relative w-16 h-16 rounded-2xl bg-[#111416] border border-[#80DDB7]/50 flex items-center justify-center shadow-2xl cc-orbit-float">
            <CampusCloudLogoMark className="w-11 h-8" />
          </div>
        </div>

        {/* Brand + Sweeping Progress Bar */}
        <div className="text-center space-y-3 w-64">
          <div>
            <div className="font-display text-sm font-bold tracking-[0.14em] text-[#F4F5F2]">
              CAMPUS CLOUD
            </div>
            <div className="font-mono text-[10px] text-[#80DDB7] uppercase tracking-[0.22em] mt-0.5">
              Online Ecosystem
            </div>
          </div>

          <div className="h-1 w-full rounded-full bg-[#191D20] overflow-hidden relative">
            <div className="cc-radar-packet absolute top-0 bottom-0 w-24 rounded-full bg-[#B9F4D5]" />
          </div>

          <div className="font-mono text-[11px] text-[#727B77] h-4">
            {label ?? BOOT_MESSAGES[msgIdx]}
          </div>
        </div>
      </div>
    </div>
  );
}

