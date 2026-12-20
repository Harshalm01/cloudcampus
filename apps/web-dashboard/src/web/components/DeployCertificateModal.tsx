import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Award, Check, Copy, Download, ExternalLink, RotateCcw, X } from "lucide-react";

interface DeployCertificateModalProps {
  projectName: string;
  url: string;
  framework: string;
  builderName?: string;
  onClose: () => void;
}

function makeSerial(name: string, url: string): string {
  const seed = `${name}:${url}`;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const hex = (h >>> 0).toString(16).toUpperCase().padStart(8, "0");
  return `CC-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

export function DeployCertificateModal({
  projectName,
  url,
  framework,
  builderName = "CAMPUS CLOUD Builder",
  onClose,
}: DeployCertificateModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [author, setAuthor] = useState(builderName);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [animKey, setAnimKey] = useState(0);
  const [flashing, setFlashing] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 11,
      ry: (px - 0.5) * 13,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const serial = makeSerial(projectName, url);
  const dateStr = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&color=090b0c&bgcolor=f4f5f2&data=${encodeURIComponent(url)}`;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1200;
    const H = 630;
    canvas.width = W;
    canvas.height = H;

    const drawCard = (qrImg?: HTMLImageElement) => {
      // Base graphite background
      ctx.fillStyle = "#090B0C";
      ctx.fillRect(0, 0, W, H);

      // Subtle architectural grid
      ctx.strokeStyle = "rgba(48, 55, 53, 0.35)";
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // Main boarding-pass ticket body
      const px = 48;
      const py = 48;
      const pw = W - 96;
      const ph = H - 96;
      const splitX = px + pw - 310;

      ctx.fillStyle = "#111416";
      ctx.strokeStyle = "#303735";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 28);
      ctx.fill();
      ctx.stroke();

      // Right stub subtle surface
      ctx.fillStyle = "#0D1012";
      ctx.beginPath();
      ctx.roundRect(splitX, py + 1, px + pw - splitX - 1, ph - 2, [0, 27, 27, 0]);
      ctx.fill();

      // Perforated vertical tear line
      ctx.save();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = "#303735";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(splitX, py + 24);
      ctx.lineTo(splitX, py + ph - 24);
      ctx.stroke();
      ctx.restore();

      // Semicircular punch notches top & bottom
      ctx.fillStyle = "#090B0C";
      ctx.beginPath();
      ctx.arc(splitX, py, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(splitX, py + ph, 16, 0, Math.PI * 2);
      ctx.fill();

      // Top mint accent strip inside left panel
      ctx.fillStyle = "#B9F4D5";
      ctx.fillRect(px + 48, py + 44, 44, 4);

      // Brand header
      ctx.font = "700 18px monospace";
      ctx.fillStyle = "#B9F4D5";
      ctx.fillText("CAMPUS CLOUD · LAUNCH CERTIFICATE", px + 48, py + 80);

      // Framework pill
      ctx.fillStyle = "#162922";
      ctx.strokeStyle = "rgba(128, 221, 183, 0.55)";
      ctx.lineWidth = 1.5;
      const fwText = framework.toUpperCase();
      ctx.font = "700 14px monospace";
      const fwW = ctx.measureText(fwText).width + 28;
      ctx.beginPath();
      ctx.roundRect(splitX - 44 - fwW, py + 58, fwW, 30, 15);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#B9F4D5";
      ctx.fillText(fwText, splitX - 30 - fwW, py + 78);

      // Hero Project Name
      ctx.fillStyle = "#F4F5F2";
      ctx.font = "700 62px system-ui, -apple-system, 'Segoe UI', sans-serif";
      const displayName = projectName.length > 20 ? `${projectName.slice(0, 19)}…` : projectName;
      ctx.fillText(displayName, px + 48, py + 190);

      // Subtitle
      ctx.fillStyle = "#A4AAA7";
      ctx.font = "400 22px system-ui, -apple-system, 'Segoe UI', sans-serif";
      ctx.fillText("Successfully built & deployed live to production", px + 48, py + 236);

      // Live URL pill box
      ctx.fillStyle = "#090B0C";
      ctx.strokeStyle = "#303735";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(px + 48, py + 278, splitX - px - 92, 62, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#80DDB7";
      ctx.beginPath();
      ctx.arc(px + 78, py + 309, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#B9F4D5";
      ctx.font = "600 20px monospace";
      const cleanUrl = url.replace(/^https?:\/\//, "");
      const truncUrl = cleanUrl.length > 42 ? `${cleanUrl.slice(0, 41)}…` : cleanUrl;
      ctx.fillText(truncUrl, px + 98, py + 316);

      // Footer metadata grid
      const metaY = py + 412;
      ctx.font = "600 12px monospace";
      ctx.fillStyle = "#727B77";
      ctx.fillText("BUILDER", px + 48, metaY);
      ctx.fillText("DEPLOY DATE", px + 310, metaY);
      ctx.fillText("SERIAL", px + 510, metaY);

      ctx.font = "700 20px system-ui, -apple-system, 'Segoe UI', sans-serif";
      ctx.fillStyle = "#F4F5F2";
      ctx.fillText((author.trim() || "Builder").slice(0, 20), px + 48, metaY + 32);

      ctx.font = "600 18px monospace";
      ctx.fillStyle = "#F4F5F2";
      ctx.fillText(dateStr.toUpperCase(), px + 310, metaY + 32);
      ctx.fillStyle = "#80DDB7";
      ctx.fillText(serial, px + 510, metaY + 32);

      // Subtle Verified Mint Stamp
      ctx.save();
      ctx.translate(splitX - 115, py + 455);
      ctx.rotate(-0.14);
      ctx.strokeStyle = "rgba(185, 244, 213, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = "700 10px monospace";
      ctx.fillStyle = "rgba(185, 244, 213, 0.65)";
      ctx.textAlign = "center";
      ctx.fillText("VERIFIED", 0, -4);
      ctx.fillText("LIVE", 0, 10);
      ctx.restore();

      // Right Stub: QR Code & Boarding Pass label
      const stubCenterX = splitX + 155;
      ctx.textAlign = "center";
      ctx.font = "700 13px monospace";
      ctx.fillStyle = "#80DDB7";
      ctx.fillText("SCAN TO VISIT", stubCenterX, py + 92);

      // White QR container
      const qSize = 200;
      const qx = stubCenterX - qSize / 2;
      const qy = py + 124;
      ctx.fillStyle = "#F4F5F2";
      ctx.beginPath();
      ctx.roundRect(qx - 12, qy - 12, qSize + 24, qSize + 24, 18);
      ctx.fill();

      if (qrImg) {
        ctx.drawImage(qrImg, qx, qy, qSize, qSize);
      } else {
        ctx.fillStyle = "#090B0C";
        ctx.font = "700 14px monospace";
        ctx.fillText("LIVE QR", stubCenterX, qy + qSize / 2);
      }

      ctx.fillStyle = "#F4F5F2";
      ctx.font = "700 15px monospace";
      ctx.fillText("STATUS: LIVE", stubCenterX, py + 392);

      ctx.fillStyle = "#727B77";
      ctx.font = "500 12px monospace";
      ctx.fillText("cloudcampuss.vercel.app", stubCenterX, py + 422);

      // Decorative barcode strip
      const bcX = stubCenterX - 96;
      const bcY = py + 448;
      ctx.fillStyle = "#303735";
      for (let i = 0; i < 32; i++) {
        const bw = (i * 7 + serial.charCodeAt(i % serial.length)) % 3 === 0 ? 4 : 2;
        ctx.fillRect(bcX + i * 6, bcY, bw, 28);
      }
      ctx.textAlign = "left";
    };

    drawCard();

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => drawCard(img);
    img.onerror = () => drawCard();
    img.src = qrUrl;
  }, [projectName, url, framework, author, serial, dateStr, qrUrl, animKey]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setFlashing(true);
    window.setTimeout(() => setFlashing(false), 400);
    const link = document.createElement("a");
    link.download = `${projectName.toLowerCase().replace(/[^a-z0-9-]+/g, "-")}-launch-certificate.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleCopyCaption = async () => {
    const text = `Just deployed ${projectName} live using CAMPUS CLOUD! 🚀\nCheck it out: ${url}\n\n#CampusCloud #WebDev #BuildInPublic`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/80 flex items-center justify-center p-4 animate-view-enter"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#162922] border border-[#80DDB7]/40 flex items-center justify-center">
              <Award className="w-5 h-5 text-[#B9F4D5]" />
            </div>
            <div>
              <div className="font-display text-base font-bold text-[#F4F5F2]">
                Deploy Launch Certificate
              </div>
              <div className="font-mono text-[10px] text-[#80DDB7] uppercase tracking-wider">
                1200 × 630 PNG · Ready for LinkedIn &amp; X
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAnimKey((k) => k + 1)}
              className="h-8 px-3 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-[11px] font-mono text-[#B9F4D5] inline-flex items-center gap-1.5 cursor-pointer"
              title="Replay 3D reveal animation"
            >
              <RotateCcw className="w-3 h-3" /> Replay Reveal
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg border border-[#303735] text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live 3D Holographic Certificate Preview */}
        <div
          className="cc-3d-stage"
          onMouseMove={handleMove}
          onMouseLeave={resetTilt}
        >
          <div
            key={animKey}
            className="relative rounded-xl border border-[#303735] bg-[#090B0C] overflow-hidden shadow-2xl cc-cert-entrance transition-transform duration-150 ease-out"
            style={
              tilt.active
                ? { transform: `perspective(1200px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)` }
                : undefined
            }
          >
            <canvas
              ref={canvasRef}
              className="w-full h-auto block"
            />

            {/* Diagonal Holographic Foil Sweep on Entrance */}
            <div
              className="pointer-events-none absolute inset-y-0 w-1/3 cc-cert-foil"
              style={{
                background:
                  "linear-gradient(90deg, transparent, rgba(185,244,213,0.28), rgba(103,232,249,0.22), rgba(244,245,242,0.18), transparent)",
              }}
            />

            {/* Interactive Cursor Foil Glare */}
            <div
              className="pointer-events-none absolute inset-0 transition-opacity duration-200"
              style={{
                opacity: tilt.active ? 1 : 0,
                background: `radial-gradient(360px circle at ${tilt.gx}% ${tilt.gy}%, rgba(185,244,213,0.18), rgba(103,232,249,0.08) 40%, transparent 70%)`,
              }}
            />

            {/* Animated Slamming Verified Stamp Overlay */}
            <div className="pointer-events-none absolute right-[29%] bottom-[13%] cc-cert-stamp">
              <div className="w-20 h-20 rounded-full border-2 border-[#B9F4D5]/70 bg-[#162922]/55 flex flex-col items-center justify-center shadow-[0_0_20px_rgba(185,244,213,0.35)]">
                <span className="font-mono text-[9px] font-bold tracking-widest text-[#B9F4D5]">VERIFIED</span>
                <span className="font-mono text-[11px] font-extrabold tracking-widest text-[#F4F5F2]">LIVE</span>
              </div>
            </div>

            {/* Camera Shutter Mint Flash on Download */}
            {flashing && (
              <div className="pointer-events-none absolute inset-0 bg-[#B9F4D5] cc-cert-flash" />
            )}
          </div>
        </div>

        {/* Builder Name + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono text-[#727B77]">Builder name:</span>
            <input
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Your Name"
              className="h-9 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-xs text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCaption}
              className="h-9 px-3.5 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-xs font-semibold text-[#F4F5F2] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedCaption ? <Check className="w-3.5 h-3.5 text-[#B9F4D5]" /> : <Copy className="w-3.5 h-3.5 text-[#80DDB7]" />}
              {copiedCaption ? "Caption Copied!" : "Copy Share Post"}
            </button>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="h-9 px-3.5 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-xs font-semibold text-[#F4F5F2] inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#80DDB7]" />
              Open Live
            </a>
            <button
              type="button"
              onClick={handleDownload}
              className="h-9 px-4 rounded-lg bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download PNG
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

