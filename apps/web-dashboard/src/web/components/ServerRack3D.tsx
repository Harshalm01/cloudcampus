interface RackBlade {
  id: string;
  label: string;
  status: string;
  online: boolean;
  detail: string;
}

interface ServerRack3DProps {
  blades: RackBlade[];
  onBladeClick?: (id: string) => void;
}

export function ServerRack3D({ blades, onBladeClick }: ServerRack3DProps) {
  return (
    <div className="cc-3d-stage select-none">
      <div
        className="rounded-2xl border border-[#303735] bg-[#0D1012] p-3.5 space-y-2 shadow-2xl transition-transform duration-500 hover:rotate-x-0 hover:rotate-y-0"
        style={{
          transform: "rotateX(8deg) rotateY(-6deg)",
          transformStyle: "preserve-3d",
        }}
      >
        <div className="flex items-center justify-between px-1 pb-1 border-b border-[#303735]/60 text-[10px] font-mono text-[#727B77]">
          <span>RACK-01 · ONLINE</span>
          <span className="inline-flex items-center gap-1 text-[#80DDB7]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#80DDB7] animate-pulse" />
            LIVE
          </span>
        </div>

        <div className="space-y-2 py-0.5">
          {blades.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => onBladeClick?.(b.id)}
              className="group w-full text-left rounded-xl border border-[#303735] bg-[#111416] hover:border-[#80DDB7]/70 hover:bg-[#162922] px-3 py-2.5 flex items-center justify-between gap-2 transition-all duration-300 cursor-pointer"
              style={{
                transform: `translateZ(${(blades.length - i) * 2}px)`,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateX(10px) translateZ(18px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = `translateZ(${(blades.length - i) * 2}px)`;
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {/* Physical Server Vent Slots */}
                <div className="flex gap-0.5 shrink-0">
                  <span className="w-0.5 h-4 rounded-full bg-[#303735] group-hover:bg-[#80DDB7]/50" />
                  <span className="w-0.5 h-4 rounded-full bg-[#303735] group-hover:bg-[#80DDB7]/50" />
                  <span className="w-0.5 h-4 rounded-full bg-[#303735] group-hover:bg-[#80DDB7]/50" />
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-[11px] font-semibold text-[#F4F5F2] truncate">
                    {b.label}
                  </div>
                  <div className="font-mono text-[9px] text-[#727B77] group-hover:text-[#A4AAA7] truncate">
                    {b.detail}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className={`font-mono text-[10px] ${b.online ? "text-[#B9F4D5]" : "text-[#727B77]"}`}>
                  {b.status}
                </span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    b.online
                      ? "bg-[#80DDB7] shadow-[0_0_6px_rgba(128,221,183,0.8)] animate-pulse"
                      : "bg-[#303735]"
                  }`}
                />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

