import { useState } from "react";
import { ArrowUpRight, ExternalLink, Sparkles } from "lucide-react";

const PORTFOLIO_URL = "https://harshalmehta.vercel.app";

interface DeveloperCreditProps {
  compact?: boolean;
}

export function DeveloperCredit({ compact = false }: DeveloperCreditProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const Avatar = (
    <div className={`relative shrink-0 ${compact ? "w-5 h-5" : "w-11 h-11"}`}>
      {!imgFailed ? (
        <img
          src="/harshal.jpg"
          alt="Harshal Mehta"
          onError={() => setImgFailed(true)}
          className="w-full h-full rounded-full object-cover border border-[#80DDB7]/60 shadow-[0_0_16px_-4px_rgba(185,244,213,0.6)]"
        />
      ) : (
        <div
          className={`w-full h-full rounded-full bg-gradient-to-br from-[#B9F4D5] via-[#67E8F9] to-[#80DDB7] p-[1.5px] shadow-[0_0_16px_-4px_rgba(185,244,213,0.6)]`}
        >
          <div className="w-full h-full rounded-full bg-[#0D1012] flex items-center justify-center font-display font-bold text-[#B9F4D5] leading-none"
            style={{ fontSize: compact ? 8 : 14 }}
          >
            HM
          </div>
        </div>
      )}
      <span
        className={`absolute bottom-0 right-0 rounded-full bg-[#B9F4D5] border border-[#07090A] ${
          compact ? "w-1.5 h-1.5" : "w-3 h-3"
        }`}
        aria-hidden="true"
      />
    </div>
  );

  const PreviewPopover = previewOpen && (
    <div
      className={`absolute z-[80] ${
        compact ? "bottom-7 right-0" : "bottom-full left-0 mb-3"
      } w-[310px] sm:w-[340px] max-w-[90vw] rounded-2xl border border-[#80DDB7]/55 bg-[#0B0E10]/98 backdrop-blur-xl shadow-[0_24px_64px_-12px_rgba(0,0,0,0.9),0_0_28px_-10px_rgba(185,244,213,0.45)] overflow-hidden lp-reveal`}
    >
      {/* Mini browser header */}
      <div className="h-8 px-3 border-b border-[#303735] bg-[#121619] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#FCA5A5]/80" />
          <span className="w-2 h-2 rounded-full bg-[#FCD34D]/80" />
          <span className="w-2 h-2 rounded-full bg-[#B9F4D5]/90" />
          <span className="ml-1 font-mono text-[10px] text-[#A4AAA7] truncate max-w-[170px]">
            harshalmehta.vercel.app
          </span>
        </div>
        <a
          href={PORTFOLIO_URL}
          target="_blank"
          rel="noreferrer"
          className="text-[#80DDB7] hover:text-[#B9F4D5] transition-colors"
          title="Open portfolio in new tab"
        >
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {/* Live interactive scaled iframe preview */}
      <div className="relative h-[190px] w-full bg-[#090B0C] overflow-hidden">
        <iframe
          src={PORTFOLIO_URL}
          title="Harshal Mehta Developer Portfolio Preview"
          className="w-[1280px] h-[760px] origin-top-left pointer-events-none border-0 bg-[#090B0C]"
          style={{ transform: "scale(0.265)" }}
          loading="lazy"
        />
        <a
          href={PORTFOLIO_URL}
          target="_blank"
          rel="noreferrer"
          className="absolute inset-0 bg-gradient-to-t from-[#07090A]/85 via-transparent to-transparent flex items-end justify-between p-3 group"
        >
          <span className="font-mono text-[10px] text-[#B9F4D5] inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> Live Portfolio Preview
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#B9F4D5] text-[#07090A] font-mono text-[10px] font-bold inline-flex items-center gap-1 group-hover:scale-105 transition-transform">
            Visit <ArrowUpRight className="w-3 h-3" />
          </span>
        </a>
      </div>
    </div>
  );

  if (compact) {
    return (
      <div
        className="relative inline-flex items-center gap-1.5"
        onMouseEnter={() => setPreviewOpen(true)}
        onMouseLeave={() => setPreviewOpen(false)}
      >
        {Avatar}
        <a
          href={PORTFOLIO_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-mono text-[#A4AAA7] hover:text-[#B9F4D5] transition-colors whitespace-nowrap"
        >
          <span className="hidden md:inline">Developed &amp; Designed by</span>
          <span className="text-[#F4F5F2] font-semibold">Harshal Mehta</span>
          <ArrowUpRight className="w-3 h-3 text-[#80DDB7]" />
        </a>
        {PreviewPopover}
      </div>
    );
  }

  return (
    <div
      className="relative inline-block"
      onMouseEnter={() => setPreviewOpen(true)}
      onMouseLeave={() => setPreviewOpen(false)}
    >
      <div className="group flex items-center gap-3.5 px-4 py-3 rounded-2xl border border-[#303735] bg-[#0F1315]/95 hover:border-[#80DDB7]/60 hover:shadow-[0_0_28px_-10px_rgba(185,244,213,0.45)] transition-all duration-300">
        {Avatar}
        <div className="min-w-0 leading-tight">
          <div className="text-[11px] text-[#A4AAA7]">
            Developed and Designed by{" "}
            <span className="font-display font-bold text-[#F4F5F2] group-hover:text-[#B9F4D5] transition-colors">
              Harshal Mehta
            </span>
          </div>
          <a
            href={PORTFOLIO_URL}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-[#80DDB7] hover:text-[#B9F4D5] transition-colors"
          >
            <span className="underline underline-offset-4 decoration-[#80DDB7]/40 group-hover:decoration-[#B9F4D5]">
              Visit Developer Portfolio
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
        </div>
      </div>

      {PreviewPopover}
    </div>
  );
}

