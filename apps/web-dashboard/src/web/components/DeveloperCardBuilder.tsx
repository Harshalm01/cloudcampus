import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Check, Copy, Download, IdCard, Printer } from "lucide-react";

interface DeveloperCardBuilderProps {
  username: string;
  githubHandle: string | null;
  projectsCount: number;
  githubImportsCount: number;
  liveSites: { name: string; url: string }[];
}

export function DeveloperCardBuilder({
  username,
  githubHandle,
  projectsCount,
  githubImportsCount,
  liveSites,
}: DeveloperCardBuilderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [displayName, setDisplayName] = useState(username);
  const [role, setRole] = useState("Full-Stack Developer");
  const [tagline, setTagline] = useState("Building & shipping on CAMPUS CLOUD");
  const [copied, setCopied] = useState(false);
  const [flashing, setFlashing] = useState(false);
  const [printKey, setPrintKey] = useState(0);
  const [printing, setPrinting] = useState(true);
  const [printedAt, setPrintedAt] = useState(() => new Date().toLocaleTimeString());
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  useEffect(() => {
    setPrinting(true);
    setPrintedAt(new Date().toLocaleTimeString());
    const t = window.setTimeout(() => setPrinting(false), 1850);
    return () => window.clearTimeout(t);
  }, [printKey]);

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 9,
      ry: (px - 0.5) * 11,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const initials =
    displayName
      .trim()
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "CC";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1200;
    const H = 630;
    canvas.width = W;
    canvas.height = H;

    // Background graphite
    ctx.fillStyle = "#090B0C";
    ctx.fillRect(0, 0, W, H);

    // Subtle grid
    ctx.strokeStyle = "rgba(48, 55, 53, 0.35)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Outer card shell
    const px = 48;
    const py = 48;
    const pw = W - 96;
    const ph = H - 96;
    ctx.fillStyle = "#111416";
    ctx.strokeStyle = "#303735";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 30);
    ctx.fill();
    ctx.stroke();

    // Top mint bar
    ctx.fillStyle = "#B9F4D5";
    ctx.fillRect(px + 54, py + 44, 52, 4);

    ctx.font = "700 16px monospace";
    ctx.fillStyle = "#B9F4D5";
    ctx.fillText("CAMPUS CLOUD · DEVELOPER CARD", px + 54, py + 80);

    // Verified pill on right
    const badgeW = 166;
    ctx.fillStyle = "#162922";
    ctx.strokeStyle = "rgba(128, 221, 183, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(px + pw - 54 - badgeW, py + 54, badgeW, 34, 17);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#80DDB7";
    ctx.beginPath();
    ctx.arc(px + pw - 54 - badgeW + 20, py + 71, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#B9F4D5";
    ctx.font = "700 13px monospace";
    ctx.fillText("ACTIVE BUILDER", px + pw - 54 - badgeW + 34, py + 76);

    // Avatar initials circle
    const avX = px + 54;
    const avY = py + 126;
    ctx.fillStyle = "#162922";
    ctx.strokeStyle = "#B9F4D5";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(avX, avY, 112, 112, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#B9F4D5";
    ctx.font = "800 46px system-ui, -apple-system, 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(initials, avX + 56, avY + 72);
    ctx.textAlign = "left";

    // Name, Role, Tagline
    ctx.fillStyle = "#F4F5F2";
    ctx.font = "700 50px system-ui, -apple-system, 'Segoe UI', sans-serif";
    ctx.fillText((displayName.trim() || username).slice(0, 24), avX + 144, avY + 46);

    ctx.fillStyle = "#80DDB7";
    ctx.font = "600 22px monospace";
    ctx.fillText(
      `${role.trim() || "Developer"}${githubHandle ? `  ·  @${githubHandle}` : ""}`.slice(0, 44),
      avX + 144,
      avY + 84
    );

    ctx.fillStyle = "#A4AAA7";
    ctx.font = "400 20px system-ui, -apple-system, 'Segoe UI', sans-serif";
    ctx.fillText((tagline.trim() || "").slice(0, 56), avX + 144, avY + 116);

    // 3 Stat Tiles Row
    const stats = [
      { label: "PROJECTS", value: String(projectsCount) },
      { label: "GITHUB IMPORTS", value: String(githubImportsCount) },
      { label: "LIVE SITES", value: String(liveSites.length) },
    ];
    const tileW = 290;
    const tileGap = 24;
    const tileY = py + 290;
    stats.forEach((st, i) => {
      const tx = px + 54 + i * (tileW + tileGap);
      ctx.fillStyle = "#191D20";
      ctx.strokeStyle = "#303735";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(tx, tileY, tileW, 96, 18);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#727B77";
      ctx.font = "600 13px monospace";
      ctx.fillText(st.label, tx + 24, tileY + 34);

      ctx.fillStyle = "#F4F5F2";
      ctx.font = "800 38px system-ui, -apple-system, 'Segoe UI', sans-serif";
      ctx.fillText(st.value, tx + 24, tileY + 76);
    });

    // Featured Live Sites Footer
    const footY = py + 432;
    ctx.fillStyle = "#727B77";
    ctx.font = "600 12px monospace";
    ctx.fillText("LIVE DEPLOYMENTS", px + 54, footY);

    if (liveSites.length === 0) {
      ctx.fillStyle = "#A4AAA7";
      ctx.font = "500 16px monospace";
      ctx.fillText("cloudcampuss.vercel.app", px + 54, footY + 32);
    } else {
      let cx = px + 54;
      liveSites.slice(0, 3).forEach((site) => {
        const label = site.url.replace(/^https?:\/\//, "").slice(0, 28);
        ctx.font = "600 14px monospace";
        const w = ctx.measureText(label).width + 32;
        if (cx + w > px + pw - 54) return;
        ctx.fillStyle = "#090B0C";
        ctx.strokeStyle = "#303735";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(cx, footY + 14, w, 34, 17);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#B9F4D5";
        ctx.fillText(label, cx + 16, footY + 36);
        cx += w + 12;
      });
    }

    // Watermark
    ctx.textAlign = "right";
    ctx.fillStyle = "#727B77";
    ctx.font = "600 14px monospace";
    ctx.fillText("cloudcampuss.vercel.app", px + pw - 54, py + ph - 32);
    ctx.textAlign = "left";
  }, [displayName, role, tagline, username, githubHandle, projectsCount, githubImportsCount, liveSites, initials, printKey]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setFlashing(true);
    window.setTimeout(() => setFlashing(false), 380);
    const link = document.createElement("a");
    link.download = `${(displayName || username).toLowerCase().replace(/[^a-z0-9-]+/g, "-")}-dev-card.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleCopyPost = async () => {
    const sitesList = liveSites.slice(0, 3).map((s) => `• ${s.name}: ${s.url}`).join("\n");
    const txt = `${displayName} — ${role}\n${tagline}\n\n${projectsCount} projects · ${liveSites.length} live sites built on CAMPUS CLOUD${sitesList ? `\n${sitesList}` : ""}`;
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-4 cc-card-lift">
      {/* Action Buttons Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#162922] border border-[#80DDB7]/40 flex items-center justify-center">
            <IdCard className="w-4 h-4 text-[#B9F4D5]" />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-[#F4F5F2]">
              Shareable Developer Card Builder
            </h3>
            <p className="text-[11px] text-[#727B77]">
              Thermal badge printer · auto-built from your GitHub handle &amp; live deployments (1200×630 PNG).
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPrintKey((k) => k + 1)}
            className="h-8 px-3.5 rounded-lg bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Printer className={`w-3.5 h-3.5 ${printing ? "animate-pulse" : ""}`} />
            {printing ? "Printing..." : "Print Badge"}
          </button>
        </div>
      </div>

      {/* Editable Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <input
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Display Name"
          className="h-9 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5]"
        />
        <input
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="Role / Title"
          className="h-9 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5]"
        />
        <input
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="Short Bio / Tagline"
          className="h-9 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5]"
        />
      </div>

      {/* 3D Thermal Badge Printer Stage */}
      <div className="cc-3d-stage pt-1" onMouseMove={handleMove} onMouseLeave={resetTilt}>
        <div
          className="mx-auto max-w-2xl transition-transform duration-200 ease-out"
          style={{
            transform: tilt.active
              ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
              : "rotateX(4deg) rotateY(-2deg)",
            transformStyle: "preserve-3d",
          }}
        >
          {/* Thermal Printer Head / Dispenser Slot */}
          <div className="relative z-20 rounded-2xl border border-[#303735] bg-[#191D20] px-5 pt-3.5 pb-3 shadow-2xl">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-2.5 h-2.5 rounded-full ${
                    printing ? "bg-[#B9F4D5] cc-qr-led-busy" : "bg-[#80DDB7]"
                  }`}
                />
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#F4F5F2]">
                  {printing ? "Printing Badge..." : "Badge Ready"}
                </span>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#727B77]">
                CC-PRINTER · 1200×630
              </span>
            </div>

            {/* Dark Paper Output Slot */}
            <div className="h-3 rounded-full bg-[#090B0C] border border-[#303735] shadow-inner" />
          </div>

          {/* Receipt / Card Paper Feed Window */}
          <div className="relative z-10 -mt-1.5 mx-3 sm:mx-5 overflow-hidden">
            <div
              key={printKey}
              className="bg-[#F4F5F2] text-[#090B0C] rounded-b-xl px-4 sm:px-5 pt-4 pb-3.5 shadow-2xl border-x border-[#D5D9D6] cc-qr-paper-curl"
            >
              {/* Pass Header */}
              <div className="flex items-center justify-between border-b border-dashed border-[#090B0C]/25 pb-2 mb-3">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#090B0C]/70">
                    CAMPUS CLOUD · BUILDER PASS
                  </div>
                  <div className="font-display text-sm font-bold text-[#090B0C] truncate max-w-[260px]">
                    {displayName.trim() || username}
                  </div>
                </div>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#090B0C] text-[#B9F4D5]">
                  {githubHandle ? `@${githubHandle}` : "VERIFIED"}
                </span>
              </div>

              {/* Printed Card Canvas + Laser Scanline + Foil Glare */}
              <div className="relative rounded-xl border-2 border-[#090B0C] bg-[#090B0C] overflow-hidden shadow-inner">
                <canvas ref={canvasRef} className="w-full h-auto block" />
                {!printing && (
                  <div className="absolute left-2 right-2 h-0.5 bg-[#10B981] shadow-[0_0_10px_#10B981] pointer-events-none cc-qr-scanline" />
                )}
                <div
                  className="pointer-events-none absolute inset-0 transition-opacity duration-200"
                  style={{
                    opacity: tilt.active ? 1 : 0,
                    background: `radial-gradient(320px circle at ${tilt.gx}% ${tilt.gy}%, rgba(185,244,213,0.18), transparent 68%)`,
                  }}
                />
                {flashing && (
                  <div className="pointer-events-none absolute inset-0 bg-[#B9F4D5] cc-cert-flash" />
                )}
              </div>

              {/* Action Buttons Inside Printed Sleeve */}
              <div className="grid grid-cols-3 gap-2 mt-3.5">
                <button
                  type="button"
                  onClick={handleCopyPost}
                  className="h-8 rounded-lg bg-[#090B0C] text-[#B9F4D5] hover:bg-[#191D20] font-mono text-[10px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? "Copied!" : "Copy Bio"}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="h-8 rounded-lg border border-[#090B0C]/20 bg-white hover:bg-[#E6EAE7] text-[#090B0C] font-mono text-[10px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Download className="w-3 h-3" />
                  Save PNG
                </button>
                <button
                  type="button"
                  onClick={() => setPrintKey((k) => k + 1)}
                  className="h-8 rounded-lg border border-[#090B0C]/20 bg-white hover:bg-[#E6EAE7] text-[#090B0C] font-mono text-[10px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Printer className="w-3 h-3" />
                  Reprint
                </button>
              </div>

              {/* Perforated Footer */}
              <div className="mt-3 pt-2 border-t border-dashed border-[#090B0C]/25 flex items-center justify-between text-[10px] font-mono text-[#090B0C]/60">
                <span>ISSUED {printedAt}</span>
                <span>{projectsCount} PROJECTS · {liveSites.length} LIVE</span>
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

