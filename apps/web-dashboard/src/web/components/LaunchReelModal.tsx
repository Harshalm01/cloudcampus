import { useCallback, useEffect, useRef, useState } from "react";
import { Clapperboard, Download, Film, Loader2, Play, RotateCcw, Smartphone, Monitor, X } from "lucide-react";

interface LaunchReelModalProps {
  projectName: string;
  url: string;
  framework: string;
  filesCount: number;
  authorName: string;
  onClose: () => void;
}

type AspectMode = "16:9" | "9:16";

const DURATION_MS = 6000;

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
}

function easeOutBack(t: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = Math.min(1, Math.max(0, t));
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function seg(t: number, start: number, end: number) {
  return Math.min(1, Math.max(0, (t - start) / (end - start)));
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  elapsedMs: number,
  opts: {
    projectName: string;
    url: string;
    framework: string;
    filesCount: number;
    author: string;
    hookText: string;
    portrait: boolean;
  }
) {
  const t = Math.min(1, elapsedMs / DURATION_MS);
  const cleanUrl = opts.url.replace(/^https?:\/\//, "");
  const cx = W / 2;
  const cy = H / 2;

  // Base graphite background
  ctx.fillStyle = "#090B0C";
  ctx.fillRect(0, 0, W, H);

  // Subtle animated radial mint spotlight
  const pulse = 0.85 + 0.15 * Math.sin(t * Math.PI * 4);
  const glow = ctx.createRadialGradient(cx, cy * 0.9, 20, cx, cy, Math.max(W, H) * 0.65);
  glow.addColorStop(0, `rgba(185, 244, 213, ${0.14 * pulse})`);
  glow.addColorStop(0.5, "rgba(22, 41, 34, 0.22)");
  glow.addColorStop(1, "rgba(9, 11, 12, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Moving subtle grid
  const gridStep = opts.portrait ? 48 : 56;
  const offset = (elapsedMs * 0.018) % gridStep;
  ctx.strokeStyle = "rgba(48, 55, 53, 0.28)";
  ctx.lineWidth = 1;
  for (let x = -gridStep; x < W + gridStep; x += gridStep) {
    ctx.beginPath();
    ctx.moveTo(x + offset, 0);
    ctx.lineTo(x + offset, H);
    ctx.stroke();
  }
  for (let y = -gridStep; y < H + gridStep; y += gridStep) {
    ctx.beginPath();
    ctx.moveTo(0, y + offset);
    ctx.lineTo(W, y + offset);
    ctx.stroke();
  }

  // Ambient floating mint particles
  for (let i = 0; i < 18; i++) {
    const px = ((i * 197.3 + elapsedMs * (0.02 + (i % 5) * 0.008)) % (W + 40)) - 20;
    const py = ((i * 131.7 + Math.sin(elapsedMs * 0.002 + i) * 35) % H + H) % H;
    const r = 1.5 + (i % 3);
    ctx.fillStyle = `rgba(185, 244, 213, ${0.12 + (i % 4) * 0.06})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Persistent minimal top brand pill
  ctx.save();
  const topFade = easeOutCubic(seg(t, 0, 0.12));
  ctx.globalAlpha = topFade;
  const brandY = opts.portrait ? 86 : 48;
  ctx.font = `700 ${opts.portrait ? 18 : 15}px monospace`;
  ctx.textAlign = "center";
  ctx.fillStyle = "#80DDB7";
  ctx.fillText("●  CAMPUS CLOUD · LIVE LAUNCH", cx, brandY);
  ctx.restore();

  // SCENE 1 (0.00 -> 0.28): Kinetic Hook
  if (t < 0.30) {
    const enter = easeOutBack(seg(t, 0.02, 0.18));
    const exit = 1 - easeOutCubic(seg(t, 0.22, 0.30));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(0.88 + 0.12 * enter, 0.88 + 0.12 * enter);
    ctx.globalAlpha = Math.max(0, Math.min(1, exit * seg(t, 0, 0.10)));

    // Expanding shock ring
    const ringR = 40 + easeOutCubic(seg(t, 0.0, 0.25)) * (opts.portrait ? 310 : 380);
    ctx.strokeStyle = `rgba(185, 244, 213, ${(1 - seg(t, 0.0, 0.25)) * 0.55})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#B9F4D5";
    ctx.font = `800 ${opts.portrait ? 78 : 96}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
    ctx.fillText(opts.hookText.toUpperCase().slice(0, 18), 0, 12);

    ctx.fillStyle = "#A4AAA7";
    ctx.font = `500 ${opts.portrait ? 22 : 24}px monospace`;
    ctx.fillText("FROM CODE TO GLOBAL EDGE", 0, opts.portrait ? 66 : 70);
    ctx.restore();
  }

  // SCENE 2 (0.24 -> 0.62): 3D Browser Mockup Reveal
  if (t >= 0.22 && t < 0.66) {
    const enter = easeOutBack(seg(t, 0.24, 0.42));
    const exit = 1 - easeOutCubic(seg(t, 0.56, 0.65));
    const scale = 0.78 + 0.22 * enter;

    ctx.save();
    ctx.translate(cx, cy - (opts.portrait ? 20 : 0));
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.max(0, Math.min(1, seg(t, 0.22, 0.30) * exit));

    const mw = opts.portrait ? 580 : 760;
    const mh = opts.portrait ? 480 : 390;
    const mx = -mw / 2;
    const my = -mh / 2;

    // Outer glow shadow
    ctx.shadowColor = "rgba(185, 244, 213, 0.25)";
    ctx.shadowBlur = 48;
    ctx.fillStyle = "#111416";
    ctx.strokeStyle = "#303735";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 24);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Browser Chrome Bar
    ctx.fillStyle = "#191D20";
    ctx.beginPath();
    ctx.roundRect(mx + 2, my + 2, mw - 4, 52, [22, 22, 0, 0]);
    ctx.fill();

    // Window Dots
    ["#F87171", "#FBBF24", "#4ADE80"].forEach((col, idx) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(mx + 28 + idx * 20, my + 28, 5.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // URL Bar inside browser
    ctx.fillStyle = "#090B0C";
    ctx.beginPath();
    ctx.roundRect(mx + 104, my + 14, mw - 134, 28, 10);
    ctx.fill();
    ctx.fillStyle = "#80DDB7";
    ctx.font = "600 13px monospace";
    ctx.textAlign = "left";
    ctx.fillText(`https://${cleanUrl}`.slice(0, opts.portrait ? 34 : 52), mx + 120, my + 32);

    // Mockup Body — Hero Project Name + Accent Lines
    ctx.textAlign = "center";
    ctx.fillStyle = "#B9F4D5";
    ctx.font = `700 ${opts.portrait ? 15 : 14}px monospace`;
    ctx.fillText(opts.framework.toUpperCase() + "  ·  PRODUCTION BUILD", 0, my + 125);

    ctx.fillStyle = "#F4F5F2";
    ctx.font = `800 ${opts.portrait ? 54 : 62}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
    ctx.fillText(opts.projectName.slice(0, 20), 0, my + (opts.portrait ? 205 : 198));

    // Mint divider beam
    const barW = easeOutCubic(seg(t, 0.32, 0.48)) * 180;
    ctx.fillStyle = "#B9F4D5";
    ctx.fillRect(-barW / 2, my + (opts.portrait ? 236 : 228), barW, 4);

    // Stylized live preview cards inside mockup
    const cardW = opts.portrait ? 150 : 190;
    const cardGap = 20;
    const rowY = my + (opts.portrait ? 286 : 268);
    [-1, 0, 1].forEach((pos, idx) => {
      const pop = easeOutBack(seg(t, 0.34 + idx * 0.05, 0.48 + idx * 0.05));
      const bx = pos * (cardW + cardGap) - cardW / 2;
      ctx.save();
      ctx.globalAlpha *= Math.min(1, pop);
      ctx.fillStyle = "#191D20";
      ctx.strokeStyle = idx === 1 ? "rgba(185,244,213,0.45)" : "#303735";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, rowY + (1 - pop) * 20, cardW, opts.portrait ? 120 : 86, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = idx === 1 ? "#B9F4D5" : "#80DDB7";
      ctx.fillRect(bx + 18, rowY + (1 - pop) * 20 + 22, cardW * 0.45, 8);
      ctx.fillStyle = "#303735";
      ctx.fillRect(bx + 18, rowY + (1 - pop) * 20 + 42, cardW * 0.72, 6);
      ctx.fillRect(bx + 18, rowY + (1 - pop) * 20 + 56, cardW * 0.56, 6);
      ctx.restore();
    });

    // Diagonal Foil Sweep across mockup
    const sweepX = mx - 200 + seg(t, 0.30, 0.54) * (mw + 400);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 24);
    ctx.clip();
    const foil = ctx.createLinearGradient(sweepX - 80, my, sweepX + 80, my + mh);
    foil.addColorStop(0, "rgba(185,244,213,0)");
    foil.addColorStop(0.5, "rgba(185,244,213,0.18)");
    foil.addColorStop(1, "rgba(185,244,213,0)");
    ctx.fillStyle = foil;
    ctx.fillRect(mx, my, mw, mh);
    ctx.restore();

    ctx.restore();
  }

  // SCENE 3 (0.58 -> 0.82): Telemetry Stats & Orbital Ring
  if (t >= 0.56 && t < 0.84) {
    const enter = easeOutCubic(seg(t, 0.56, 0.64));
    const exit = 1 - easeOutCubic(seg(t, 0.77, 0.84));
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, enter * exit));

    // Arc progress ring
    const arcR = opts.portrait ? 150 : 140;
    const arcY = cy - (opts.portrait ? 160 : 75);
    ctx.strokeStyle = "#191D20";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, arcY, arcR, 0, Math.PI * 2);
    ctx.stroke();

    const pct = easeOutCubic(seg(t, 0.58, 0.74));
    ctx.strokeStyle = "#B9F4D5";
    ctx.lineCap = "round";
    ctx.shadowColor = "#B9F4D5";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(cx, arcY, arcR, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign = "center";
    ctx.fillStyle = "#F4F5F2";
    ctx.font = `800 ${opts.portrait ? 58 : 54}px monospace`;
    ctx.fillText(`${Math.round(pct * 100)}%`, cx, arcY + 14);
    ctx.fillStyle = "#80DDB7";
    ctx.font = "700 14px monospace";
    ctx.fillText("DEPLOYED LIVE", cx, arcY + 46);

    // 3 Stat Cards
    const stats = [
      { label: "STATUS", value: "LIVE" },
      { label: "FILES", value: String(opts.filesCount) },
      { label: "EDGE", value: "VERCEL" },
    ];
    if (opts.portrait) {
      stats.forEach((st, i) => {
        const pop = easeOutBack(seg(t, 0.60 + i * 0.04, 0.72 + i * 0.04));
        const sy = cy + 60 + i * 116;
        ctx.save();
        ctx.globalAlpha *= Math.min(1, pop);
        ctx.fillStyle = "#111416";
        ctx.strokeStyle = "#303735";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(cx - 210, sy + (1 - pop) * 20, 420, 92, 18);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = "left";
        ctx.fillStyle = "#727B77";
        ctx.font = "700 14px monospace";
        ctx.fillText(st.label, cx - 176, sy + (1 - pop) * 20 + 40);
        ctx.textAlign = "right";
        ctx.fillStyle = "#B9F4D5";
        ctx.font = "800 34px system-ui, sans-serif";
        ctx.fillText(st.value, cx + 176, sy + (1 - pop) * 20 + 58);
        ctx.restore();
      });
    } else {
      const tw = 240;
      const gap = 28;
      stats.forEach((st, i) => {
        const pop = easeOutBack(seg(t, 0.60 + i * 0.04, 0.72 + i * 0.04));
        const sx = cx + (i - 1) * (tw + gap) - tw / 2;
        const sy = cy + 125;
        ctx.save();
        ctx.globalAlpha *= Math.min(1, pop);
        ctx.fillStyle = "#111416";
        ctx.strokeStyle = "#303735";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(sx, sy + (1 - pop) * 24, tw, 108, 18);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.fillStyle = "#727B77";
        ctx.font = "700 13px monospace";
        ctx.fillText(st.label, sx + tw / 2, sy + (1 - pop) * 24 + 38);
        ctx.fillStyle = "#B9F4D5";
        ctx.font = "800 36px system-ui, sans-serif";
        ctx.fillText(st.value, sx + tw / 2, sy + (1 - pop) * 24 + 82);
        ctx.restore();
      });
    }

    ctx.restore();
  }

  // SCENE 4 (0.79 -> 1.00): Final URL Drop & Outro
  if (t >= 0.78) {
    const enter = easeOutBack(seg(t, 0.79, 0.91));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(0.86 + 0.14 * enter, 0.86 + 0.14 * enter);
    ctx.globalAlpha = seg(t, 0.78, 0.84);

    ctx.textAlign = "center";
    ctx.fillStyle = "#80DDB7";
    ctx.font = `700 ${opts.portrait ? 20 : 18}px monospace`;
    ctx.fillText("CHECK IT OUT LIVE", 0, opts.portrait ? -110 : -92);

    ctx.fillStyle = "#F4F5F2";
    ctx.font = `800 ${opts.portrait ? 60 : 72}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
    ctx.fillText(opts.projectName.slice(0, 18), 0, opts.portrait ? -34 : -20);

    // Glowing URL Pill
    const pillW = Math.min(W - 80, Math.max(opts.portrait ? 480 : 520, cleanUrl.length * 16 + 70));
    const pillY = opts.portrait ? 12 : 24;
    ctx.fillStyle = "#162922";
    ctx.strokeStyle = "#B9F4D5";
    ctx.lineWidth = 2.5;
    ctx.shadowColor = "rgba(185, 244, 213, 0.35)";
    ctx.shadowBlur = 32;
    ctx.beginPath();
    ctx.roundRect(-pillW / 2, pillY, pillW, 68, 34);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = "#B9F4D5";
    ctx.font = `700 ${opts.portrait ? 22 : 24}px monospace`;
    ctx.fillText(cleanUrl.slice(0, opts.portrait ? 34 : 44), 0, pillY + 42);

    ctx.fillStyle = "#A4AAA7";
    ctx.font = `500 ${opts.portrait ? 18 : 17}px monospace`;
    ctx.fillText(`built by ${opts.author.trim() || "Builder"}`, 0, pillY + 126);

    ctx.restore();
  }

  // Bottom Timeline Progress Bar & Watermark
  const footY = H - (opts.portrait ? 54 : 28);
  ctx.fillStyle = "#727B77";
  ctx.font = "600 13px monospace";
  ctx.textAlign = "center";
  ctx.fillText("cloudcampuss.vercel.app", cx, footY);

  ctx.fillStyle = "#191D20";
  ctx.fillRect(0, H - 6, W, 6);
  ctx.fillStyle = "#B9F4D5";
  ctx.fillRect(0, H - 6, W * t, 6);
}

export function LaunchReelModal({
  projectName,
  url,
  framework,
  filesCount,
  authorName,
  onClose,
}: LaunchReelModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number>(0);
  const [aspect, setAspect] = useState<AspectMode>("16:9");
  const [hookText, setHookText] = useState("JUST SHIPPED");
  const [author, setAuthor] = useState(authorName || "Builder");
  const [playingKey, setPlayingKey] = useState(0);
  const [recording, setRecording] = useState(false);
  const [recPct, setRecPct] = useState(0);
  const [exportErr, setExportErr] = useState<string | null>(null);

  const portrait = aspect === "9:16";
  const W = portrait ? 720 : 1280;
  const H = portrait ? 1280 : 720;

  // Live looping preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let start = performance.now();
    const tick = (now: number) => {
      const elapsed = (now - start) % (DURATION_MS + 600);
      drawFrame(ctx, W, H, Math.min(DURATION_MS, elapsed), {
        projectName,
        url,
        framework,
        filesCount,
        author,
        hookText: hookText || "JUST SHIPPED",
        portrait,
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [W, H, portrait, projectName, url, framework, filesCount, author, hookText, playingKey]);

  const handleExportVideo = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || recording) return;
    setExportErr(null);

    if (typeof MediaRecorder === "undefined" || !("captureStream" in canvas)) {
      setExportErr("Your browser does not support in-browser video recording (try Chrome or Edge).");
      return;
    }

    const mimeTypes = [
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8",
      "video/webm",
    ];
    const mimeType = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m));
    if (!mimeType) {
      setExportErr("WebM recording is not supported in this browser.");
      return;
    }

    setRecording(true);
    setRecPct(0);
    cancelAnimationFrame(rafRef.current);

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setRecording(false);
      return;
    }

    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 4_000_000,
    });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const done = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    recorder.start();
    const start = performance.now();

    await new Promise<void>((resolve) => {
      const renderStep = (now: number) => {
        const elapsed = now - start;
        drawFrame(ctx, W, H, Math.min(DURATION_MS, elapsed), {
          projectName,
          url,
          framework,
          filesCount,
          author,
          hookText: hookText || "JUST SHIPPED",
          portrait,
        });
        setRecPct(Math.min(100, Math.round((elapsed / DURATION_MS) * 100)));
        if (elapsed < DURATION_MS) {
          requestAnimationFrame(renderStep);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(renderStep);
    });

    recorder.stop();
    await done;

    const blob = new Blob(chunks, { type: "video/webm" });
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = `${projectName.toLowerCase().replace(/[^a-z0-9-]+/g, "-")}-launch-reel-${aspect.replace(":", "x")}.webm`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(objUrl), 2500);

    setRecording(false);
    setRecPct(0);
    setPlayingKey((k) => k + 1);
  }, [recording, W, H, projectName, url, framework, filesCount, author, hookText, portrait, aspect]);

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/82 flex items-center justify-center p-4 animate-view-enter"
      onClick={() => !recording && onClose()}
    >
      <div
        className="w-full max-w-4xl rounded-3xl border border-[#303735] bg-[#111416] p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#162922] border border-[#80DDB7]/40 flex items-center justify-center">
              <Clapperboard className="w-5 h-5 text-[#B9F4D5]" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#F4F5F2]">
                Cinematic Launch Reel Studio
              </h3>
              <p className="font-mono text-[10px] text-[#80DDB7] uppercase tracking-[0.16em]">
                6-second 30fps WebM promo video · rendered 100% in browser (₹0)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={recording}
              onClick={() => setAspect("16:9")}
              className={`h-8 px-3 rounded-lg border font-mono text-[11px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                aspect === "16:9"
                  ? "border-[#B9F4D5] bg-[#162922] text-[#B9F4D5]"
                  : "border-[#303735] bg-[#191D20] text-[#A4AAA7]"
              }`}
            >
              <Monitor className="w-3.5 h-3.5" /> 16:9
            </button>
            <button
              type="button"
              disabled={recording}
              onClick={() => setAspect("9:16")}
              className={`h-8 px-3 rounded-lg border font-mono text-[11px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                aspect === "9:16"
                  ? "border-[#B9F4D5] bg-[#162922] text-[#B9F4D5]"
                  : "border-[#303735] bg-[#191D20] text-[#A4AAA7]"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> 9:16 Reel
            </button>
            <button
              type="button"
              disabled={recording}
              onClick={onClose}
              className="p-1.5 rounded-lg border border-[#303735] text-[#727B77] hover:text-[#F4F5F2] cursor-pointer disabled:opacity-50"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Video Preview Stage */}
        <div className="rounded-2xl border border-[#303735] bg-[#090B0C] p-3 flex items-center justify-center max-h-[52vh] overflow-hidden">
          <canvas
            ref={canvasRef}
            className={
              portrait
                ? "h-[46vh] w-auto rounded-xl border border-[#303735] shadow-2xl"
                : "w-full h-auto max-h-[46vh] object-contain rounded-xl border border-[#303735] shadow-2xl"
            }
          />
        </div>

        {exportErr && (
          <div className="text-xs font-mono text-[#FCA5A5]">{exportErr}</div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              value={hookText}
              disabled={recording}
              onChange={(e) => setHookText(e.target.value)}
              placeholder="Opening hook (e.g. JUST SHIPPED)"
              className="h-9 w-44 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-[#F4F5F2] font-mono text-xs focus:outline-none focus:border-[#B9F4D5]"
            />
            <input
              value={author}
              disabled={recording}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Builder name"
              className="h-9 w-40 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-[#F4F5F2] font-mono text-xs focus:outline-none focus:border-[#B9F4D5]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={recording}
              onClick={() => setPlayingKey((k) => k + 1)}
              className="h-9 px-3.5 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-xs font-semibold text-[#F4F5F2] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {playingKey > 0 ? <RotateCcw className="w-3.5 h-3.5 text-[#80DDB7]" /> : <Play className="w-3.5 h-3.5 text-[#80DDB7]" />}
              Replay
            </button>
            <button
              type="button"
              disabled={recording}
              onClick={handleExportVideo}
              className="h-9 px-4 rounded-lg bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {recording ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Rendering {recPct}%
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <Film className="w-3.5 h-3.5" />
                  Export .WEBM Video
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

