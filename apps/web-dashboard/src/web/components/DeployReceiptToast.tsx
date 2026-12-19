import { Award, CheckCircle2, ExternalLink, Printer, X } from "lucide-react";

interface DeployReceiptToastProps {
  projectName: string;
  url: string;
  durationSec: number;
  onPrintQr: () => void;
  onOpenCertificate?: () => void;
  onClose: () => void;
}

export function DeployReceiptToast({
  projectName,
  url,
  durationSec,
  onPrintQr,
  onOpenCertificate,
  onClose,
}: DeployReceiptToastProps) {
  return (
    <div className="fixed bottom-10 right-5 z-50 w-80 cc-auth-enter">
      <div className="rounded-2xl border border-[#80DDB7]/60 bg-[#111416] shadow-2xl overflow-hidden">
        {/* Header Bar */}
        <div className="px-4 py-2.5 bg-[#162922] border-b border-[#80DDB7]/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#B9F4D5]" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#B9F4D5]">
              Deployment Live
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#80DDB7] hover:text-[#F4F5F2] cursor-pointer"
            aria-label="Close deploy receipt"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Receipt Body */}
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-bold text-[#F4F5F2] truncate">{projectName}</span>
            <span className="font-mono text-[10px] text-[#80DDB7] shrink-0 ml-2">
              {durationSec}s build
            </span>
          </div>

          <div className="p-2 rounded-lg bg-[#090B0C] border border-dashed border-[#303735] font-mono text-[10px] text-[#B9F4D5] truncate">
            {url}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onPrintQr}
              className="h-8 rounded-lg bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5" /> Print QR Pass
            </button>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="h-8 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-[#F4F5F2] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#80DDB7]" /> Open Live
            </a>
          </div>
          {onOpenCertificate && (
            <button
              type="button"
              onClick={onOpenCertificate}
              className="w-full h-8 rounded-lg border border-[#80DDB7]/40 bg-[#162922] hover:bg-[#1E352D] text-[#B9F4D5] text-[11px] font-mono font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Award className="w-3.5 h-3.5" /> Launch Certificate (PNG)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

