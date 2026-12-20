import { useEffect, useState } from "react";
import { Award, Check, Clapperboard, Copy, Download, ExternalLink, Printer, X } from "lucide-react";

interface QrShareModalProps {
  url: string;
  projectName: string;
  onOpenCertificate?: () => void;
  onOpenReel?: () => void;
  onClose: () => void;
}

export function QrShareModal({ url, projectName, onOpenCertificate, onOpenReel, onClose }: QrShareModalProps) {
  const [printKey, setPrintKey] = useState(0);
  const [printing, setPrinting] = useState(true);
  const [copied, setCopied] = useState(false);

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&color=090b0c&bgcolor=f4f5f2&data=${encodeURIComponent(url)}`;

  useEffect(() => {
    setPrinting(true);
    const t = window.setTimeout(() => setPrinting(false), 1850);
    return () => window.clearTimeout(t);
  }, [printKey, url]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = async () => {
    try {
      const res = await fetch(qrImageUrl);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = `${projectName.toLowerCase().replace(/[^a-z0-9-]+/g, "-")}-qr.png`;
      a.click();
      URL.revokeObjectURL(objUrl);
    } catch {
      window.open(qrImageUrl, "_blank", "noreferrer");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 animate-view-enter"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm relative cc-3d-stage"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ transform: "rotateX(7deg) rotateY(-4deg)", transformStyle: "preserve-3d" }}>
        {/* Thermal Printer Head / Slot */}
        <div className="relative z-20 rounded-2xl border border-[#303735] bg-[#191D20] px-5 pt-4 pb-3 shadow-2xl">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-2.5 h-2.5 rounded-full ${
                  printing ? "bg-[#B9F4D5] cc-qr-led-busy" : "bg-[#80DDB7]"
                }`}
              />
              <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#F4F5F2]">
                {printing ? "Printing Pass..." : "Pass Ready"}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-[#727B77] hover:text-[#F4F5F2] hover:bg-[#22272A] cursor-pointer"
              aria-label="Close QR Share Modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Dark Paper Output Slot */}
          <div className="h-3 rounded-full bg-[#090B0C] border border-[#303735] shadow-inner" />
        </div>

        {/* Receipt Paper Feed Window */}
        <div className="relative z-10 -mt-1.5 mx-4 overflow-hidden">
          <div
            key={printKey}
            className="bg-[#F4F5F2] text-[#090B0C] rounded-b-xl px-5 pt-5 pb-4 shadow-2xl border-x border-[#D5D9D6] cc-qr-paper-curl"
          >
            {/* Ticket Header */}
            <div className="flex items-center justify-between border-b border-dashed border-[#090B0C]/25 pb-2.5 mb-4">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#090B0C]/70">
                  CAMPUS CLOUD · LIVE
                </div>
                <div className="font-display text-sm font-bold text-[#090B0C] truncate max-w-[180px]">
                  {projectName}
                </div>
              </div>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#090B0C] text-[#B9F4D5]">
                SCAN ME
              </span>
            </div>

            {/* QR Frame with Laser Scanline */}
            <div className="relative mx-auto w-48 h-48 p-2 rounded-xl border-2 border-[#090B0C] bg-white overflow-hidden">
              <img
                src={qrImageUrl}
                alt={`QR code for ${url}`}
                className="w-full h-full object-contain select-none"
              />
              {!printing && (
                <div className="absolute left-2 right-2 h-0.5 bg-[#10B981] shadow-[0_0_8px_#10B981] pointer-events-none cc-qr-scanline" />
              )}
            </div>

            {/* Live URL Readout */}
            <div className="mt-4 p-2 rounded-lg bg-[#E6EAE7] border border-[#090B0C]/10 text-center">
              <div className="font-mono text-[10px] text-[#090B0C]/80 break-all leading-snug">
                {url}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-3 gap-1.5 mt-4">
              <button
                type="button"
                onClick={handleCopy}
                className="h-8 rounded-lg bg-[#090B0C] text-[#B9F4D5] hover:bg-[#191D20] font-mono text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="h-8 rounded-lg border border-[#090B0C]/20 bg-white hover:bg-[#E6EAE7] text-[#090B0C] font-mono text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                <Download className="w-3 h-3" />
                Save QR
              </button>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="h-8 rounded-lg border border-[#090B0C]/20 bg-white hover:bg-[#E6EAE7] text-[#090B0C] font-mono text-[10px] font-semibold inline-flex items-center justify-center gap-1 transition-colors"
              >
                <ExternalLink className="w-3 h-3" />
                Open
              </a>
            </div>

            {onOpenCertificate && (
              <button
                type="button"
                onClick={onOpenCertificate}
                className="w-full h-8 mt-2 rounded-lg bg-[#162922] text-[#B9F4D5] hover:bg-[#090B0C] font-mono text-[10px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Award className="w-3 h-3" /> Generate Launch Certificate
              </button>
            )}

            {onOpenReel && (
              <button
                type="button"
                onClick={onOpenReel}
                className="w-full h-8 mt-1.5 rounded-lg bg-[#090B0C] text-[#B9F4D5] hover:bg-[#191D20] font-mono text-[10px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Clapperboard className="w-3 h-3" /> Create Launch Reel Video
              </button>
            )}

            {/* Perforated Footer & Reprint */}
            <div className="mt-4 pt-2.5 border-t border-dashed border-[#090B0C]/25 flex items-center justify-between text-[10px] font-mono text-[#090B0C]/60">
              <span>{new Date().toLocaleTimeString()}</span>
              <button
                type="button"
                onClick={() => setPrintKey((k) => k + 1)}
                className="inline-flex items-center gap-1 text-[#090B0C] font-semibold hover:underline cursor-pointer"
              >
                <Printer className="w-3 h-3" /> Reprint
              </button>
            </div>
          </div>

          {/* Sawtooth Tear Edge */}
          <div
            className="h-2.5 w-full"
            style={{
              backgroundImage:
                "linear-gradient(-45deg, transparent 50%, #F4F5F2 50%), linear-gradient(45deg, transparent 50%, #F4F5F2 50%)",
              backgroundSize: "12px 12px",
              backgroundRepeat: "repeat-x",
            }}
          />
        </div>
        </div>
      </div>
    </div>
  );
}

