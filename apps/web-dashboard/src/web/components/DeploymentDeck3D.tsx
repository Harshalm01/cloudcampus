import { ExternalLink, Rocket } from "lucide-react";

interface PassItem {
  id: string;
  name: string;
  url: string;
  framework: string;
}

interface DeploymentDeck3DProps {
  items: PassItem[];
  onOpenStudio: () => void;
}

export function DeploymentDeck3D({ items, onOpenStudio }: DeploymentDeck3DProps) {
  if (items.length === 0) {
    return (
      <div className="py-6 text-center space-y-2">
        <Rocket className="w-5 h-5 text-[#727B77] mx-auto" />
        <div className="text-xs text-[#727B77]">No live deployment passes yet.</div>
        <button
          type="button"
          onClick={onOpenStudio}
          className="text-xs text-[#B9F4D5] hover:underline cursor-pointer"
        >
          Open Web Studio to deploy →
        </button>
      </div>
    );
  }

  return (
    <div className="cc-3d-stage relative h-44 flex items-center justify-center">
      {items.slice(0, 4).map((p, idx) => {
        const total = Math.min(items.length, 4);
        const offset = idx - (total - 1) / 2;
        const baseRotate = offset * 6;
        const baseY = idx * 4;
        const baseX = offset * 14;
        return (
          <a
            key={p.id}
            href={p.url}
            target="_blank"
            rel="noreferrer"
            className="absolute w-64 rounded-2xl border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] hover:bg-[#162922] p-4 shadow-2xl transition-all duration-300 ease-out group"
            style={{
              transform: `translateX(${baseX}px) translateY(${baseY}px) rotateZ(${baseRotate}deg) rotateX(10deg)`,
              zIndex: total - idx,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-16px) rotateZ(0deg) rotateX(0deg) scale(1.06)";
              e.currentTarget.style.zIndex = "20";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = `translateX(${baseX}px) translateY(${baseY}px) rotateZ(${baseRotate}deg) rotateX(10deg)`;
              e.currentTarget.style.zIndex = String(total - idx);
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[9px] uppercase tracking-widest px-2 py-0.5 rounded bg-[#162922] border border-[#80DDB7]/30 text-[#B9F4D5]">
                {p.framework}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[9px] text-[#80DDB7]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#80DDB7] animate-pulse" />
                LIVE
              </span>
            </div>
            <div className="font-display text-sm font-bold text-[#F4F5F2] truncate">{p.name}</div>
            <div className="font-mono text-[10px] text-[#80DDB7] truncate mt-1 inline-flex items-center gap-1 max-w-full">
              <span className="truncate">{p.url.replace(/^https?:\/\//, "")}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </div>
          </a>
        );
      })}
    </div>
  );
}

