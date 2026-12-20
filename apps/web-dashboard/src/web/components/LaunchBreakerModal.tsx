import { useState } from "react";
import { Rocket, ShieldCheck, X } from "lucide-react";

interface LaunchBreakerModalProps {
  projectName: string;
  siteName: string;
  onSiteNameChange: (val: string) => void;
  onConfirmLaunch: () => void;
  onCancel: () => void;
}

export function LaunchBreakerModal({
  projectName,
  siteName,
  onSiteNameChange,
  onConfirmLaunch,
  onCancel,
}: LaunchBreakerModalProps) {
  const [coverOpen, setCoverOpen] = useState(false);
  const [armed, setArmed] = useState(false);

  const handleToggle = () => {
    if (!coverOpen) {
      setCoverOpen(true);
      return;
    }
    if (armed) return;
    setArmed(true);
    window.setTimeout(() => {
      onConfirmLaunch();
    }, 520);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 animate-view-enter"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-3xl border border-[#303735] bg-[#111416] p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#80DDB7] mb-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Production Ignition
            </div>
            <h3 className="font-display text-lg font-bold text-[#F4F5F2]">
              Launch {projectName}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-[#727B77] hover:text-[#F4F5F2] hover:bg-[#191D20] cursor-pointer"
            aria-label="Cancel deploy"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Optional Custom Subdomain */}
        <div className="space-y-1.5">
          <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#727B77]">
            Custom Website Name (Optional)
          </label>
          <div className="flex items-center rounded-xl border border-[#303735] bg-[#090B0C] focus-within:border-[#B9F4D5] overflow-hidden">
            <input
              type="text"
              value={siteName}
              onChange={(e) => onSiteNameChange(e.target.value)}
              placeholder={projectName.toLowerCase()}
              className="flex-1 h-9 px-3 bg-transparent text-xs font-mono text-[#F4F5F2] focus:outline-none"
            />
            <span className="px-3 text-[11px] font-mono text-[#727B77] border-l border-[#303735]">
              .vercel.app
            </span>
          </div>
        </div>

        {/* Physical Guarded Toggle Breaker */}
        <div className="rounded-2xl border border-[#303735] bg-[#090B0C] p-5 flex flex-col items-center gap-4">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em]">
            <span
              className={`w-2.5 h-2.5 rounded-full transition-colors ${
                armed
                  ? "bg-[#B9F4D5] shadow-[0_0_12px_#B9F4D5]"
                  : coverOpen
                  ? "bg-[#FCD34D] animate-pulse"
                  : "bg-[#303735]"
              }`}
            />
            <span className={armed ? "text-[#B9F4D5]" : coverOpen ? "text-[#FCD34D]" : "text-[#727B77]"}>
              {armed ? "ARMED · LAUNCHING" : coverOpen ? "FLIP SWITCH TO LAUNCH" : "SAFETY GUARD LOCKED"}
            </span>
          </div>

          <button
            type="button"
            onClick={handleToggle}
            className="relative w-28 h-36 rounded-2xl border-2 border-[#303735] bg-[#191D20] shadow-inner cursor-pointer focus:outline-none cc-3d-stage"
          >
            {/* Switch Track */}
            <div className="absolute inset-x-8 top-6 bottom-6 rounded-full bg-[#090B0C] border border-[#303735] shadow-inner" />

            {/* Industrial Metal Lever */}
            <div
              className="absolute left-1/2 -translate-x-1/2 w-10 h-16 rounded-xl border transition-all duration-300 ease-out flex items-center justify-center"
              style={{
                top: armed ? "14px" : "60px",
                background: armed
                  ? "linear-gradient(180deg, #B9F4D5 0%, #80DDB7 100%)"
                  : "linear-gradient(180deg, #303735 0%, #191D20 100%)",
                borderColor: armed ? "#B9F4D5" : "#727B77",
                boxShadow: armed ? "0 0 24px rgba(185,244,213,0.55)" : "0 8px 16px rgba(0,0,0,0.6)",
              }}
            >
              <Rocket className={`w-4 h-4 ${armed ? "text-[#090B0C]" : "text-[#F4F5F2]"}`} />
            </div>

            {/* Hinged Safety Cover */}
            <div
              className="absolute inset-1.5 rounded-xl border-2 transition-all duration-500 ease-out pointer-events-none flex items-end justify-center pb-2"
              style={{
                transformOrigin: "top center",
                transform: coverOpen ? "perspective(500px) rotateX(118deg)" : "perspective(500px) rotateX(0deg)",
                background: coverOpen ? "rgba(252,211,77,0.10)" : "rgba(252,211,77,0.16)",
                borderColor: "rgba(252,211,77,0.65)",
                opacity: coverOpen ? 0.45 : 1,
              }}
            >
              <span className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#FCD34D]">
                GUARD
              </span>
            </div>
          </button>

          <p className="text-[11px] text-[#727B77] text-center">
            {coverOpen
              ? "Click the switch again to ignite production deployment."
              : "Click the guard to lift the cover, then flip the switch."}
          </p>
        </div>
      </div>
    </div>
  );
}

