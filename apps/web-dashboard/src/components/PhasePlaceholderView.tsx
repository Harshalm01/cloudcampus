import type { LucideIcon } from "lucide-react";

interface PhasePlaceholderViewProps {
  icon: LucideIcon;
  title: string;
  phase: string;
  description: string;
  capabilities: string[];
}

export function PhasePlaceholderView({
  icon: Icon,
  title,
  phase,
  description,
  capabilities,
}: PhasePlaceholderViewProps) {
  return (
    <div className="max-w-xl bg-[#111114] border border-[#242429] rounded-xl p-7 animate-view-enter">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-lg bg-[#18181C] border border-[#2C2C34] flex items-center justify-center">
          <Icon className="w-5 h-5 text-[#E4E4E7]" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-medium text-[#F4F4F5]">{title}</h2>
            <span className="px-2 py-0.5 rounded bg-[#18181C] border border-[#2C2C34] font-mono text-[10px] text-[#A1A1AA]">
              {phase}
            </span>
          </div>
          <p className="text-xs text-[#71717A] mt-0.5">Scheduled in the incremental roadmap</p>
        </div>
      </div>

      <p className="text-xs text-[#A1A1AA] leading-relaxed mb-4">{description}</p>

      <ul className="space-y-2 border-t border-[#242429] pt-4">
        {capabilities.map((cap) => (
          <li key={cap} className="text-xs text-[#D4D4D8] flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#52525B]" />
            {cap}
          </li>
        ))}
      </ul>
    </div>
  );
}

