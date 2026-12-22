import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { Clapperboard, Download, Film, ImagePlus, Loader2, Monitor, Play, RotateCcw, Smartphone, Trash2, X } from "lucide-react";

interface LaunchReelModalProps {
  projectName: string;
  url: string;
  framework: string;
  filesCount: number;
  authorName: string;
  onClose: () => void;
}

type AspectMode = "16:9" | "9:16";

const DURATION_MS = 15000;

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
}

function easeInOutSine(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return -(Math.cos(Math.PI * x) - 1) / 2;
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
    siteImg: HTMLImageElement | null;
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
  const pulse = 0.85 + 0.15 * Math.sin(t * Math.PI * 6);
  const glow = ctx.createRadialGradient(cx, cy * 0.9, 20, cx, cy, Math.max(W, H) * 0.65);
  glow.addColorStop(0, `rgba(185, 244, 213, ${0.14 * pulse})`);
  glow.addColorStop(0.5, "rgba(22, 41, 34, 0.22)");
  glow.addColorStop(1, "rgba(9, 11, 12, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Moving subtle grid
  const gridStep = opts.portrait ? 48 : 56;
  const offset = (elapsedMs * 0.015) % gridStep;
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
    const px = ((i * 197.3 + elapsedMs * (0.018 + (i % 5) * 0.006)) % (W + 40)) - 20;
    const py = (((i * 131.7 + Math.sin(elapsedMs * 0.0018 + i) * 35) % H) + H) % H;
    const r = 1.5 + (i % 3);
    ctx.fillStyle = `rgba(185, 244, 213, ${0.12 + (i % 4) * 0.06})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Persistent minimal top brand pill
  ctx.save();
  ctx.globalAlpha = easeOutCubic(seg(t, 0, 0.06));
  const brandY = opts.portrait ? 78 : 42;
  ctx.font = `700 ${opts.portrait ? 18 : 14}px monospace`;
  ctx.textAlign = "center";
  ctx.fillStyle = "#80DDB7";
  ctx.fillText("●  CAMPUS CLOUD · LIVE LAUNCH", cx, brandY);
  ctx.restore();

  // SCENE 1 (0.00 -> 0.16 = 0s–2.4s): Kinetic Hook
  if (t < 0.17) {
    const enter = easeOutBack(seg(t, 0.01, 0.09));
    const exit = 1 - easeOutCubic(seg(t, 0.12, 0.17));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(0.88 + 0.12 * enter, 0.88 + 0.12 * enter);
    ctx.globalAlpha = Math.max(0, Math.min(1, exit * seg(t, 0, 0.05)));

    const ringR = 40 + easeOutCubic(seg(t, 0.0, 0.14)) * (opts.portrait ? 310 : 390);
    ctx.strokeStyle = `rgba(185, 244, 213, ${(1 - seg(t, 0.0, 0.14)) * 0.55})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#B9F4D5";
    ctx.font = `800 ${opts.portrait ? 76 : 96}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
    ctx.fillText(opts.hookText.toUpperCase().slice(0, 18), 0, 12);

    ctx.fillStyle = "#A4AAA7";
    ctx.font = `500 ${opts.portrait ? 22 : 24}px monospace`;
    ctx.fillText(opts.projectName.toUpperCase().slice(0, 24), 0, opts.portrait ? 66 : 70);
    ctx.restore();
  }

  // SCENE 2 (0.14 -> 0.68 = ~8.1 seconds!): REAL Live Website Landing Page Showcase
  if (t >= 0.13 && t < 0.70) {
    const enter = easeOutBack(seg(t, 0.14, 0.22));
    const exit = 1 - easeOutCubic(seg(t, 0.63, 0.69));
    const panProgress = easeInOutSine(seg(t, 0.20, 0.63));
    const scale = 0.84 + 0.16 * enter + panProgress * 0.03;

    ctx.save();
    ctx.translate(cx, cy + (opts.portrait ? 10 : 12));
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.max(0, Math.min(1, seg(t, 0.13, 0.18) * exit));

    const mw = opts.portrait ? 640 : 1020;
    const mh = opts.portrait ? 840 : 540;
    const mx = -mw / 2;
    const my = -mh / 2;
    const chromeH = 48;

    // Outer glow shadow
    ctx.shadowColor = "rgba(185, 244, 213, 0.28)";
    ctx.shadowBlur = 46;
    ctx.fillStyle = "#111416";
    ctx.strokeStyle = "#303735";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 22);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Browser Chrome Bar
    ctx.fillStyle = "#191D20";
    ctx.beginPath();
    ctx.roundRect(mx + 2, my + 2, mw - 4, chromeH, [20, 20, 0, 0]);
    ctx.fill();

    ["#F87171", "#FBBF24", "#4ADE80"].forEach((col, idx) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(mx + 26 + idx * 18, my + 26, 5.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // URL Bar inside browser
    ctx.fillStyle = "#090B0C";
    ctx.beginPath();
    ctx.roundRect(mx + 96, my + 12, mw - 122, 26, 9);
    ctx.fill();
    ctx.fillStyle = "#80DDB7";
    ctx.font = "600 13px monospace";
    ctx.textAlign = "left";
    ctx.fillText(`https://${cleanUrl}`.slice(0, opts.portrait ? 38 : 68), mx + 112, my + 29);

    // Clipped Viewport Area for Real Website Screenshot
    const vx = mx + 3;
    const vy = my + chromeH + 2;
    const vw = mw - 6;
    const vh = mh - chromeH - 5;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(vx, vy, vw, vh, [0, 0, 19, 19]);
    ctx.clip();

    if (opts.siteImg && opts.siteImg.complete && opts.siteImg.naturalWidth > 0) {
      const img = opts.siteImg;
      const drawW = vw;
      const drawH = (img.naturalHeight / img.naturalWidth) * drawW;
      const maxScroll = Math.max(0, drawH - vh);
      const scrollY = -maxScroll * panProgress;
      ctx.drawImage(img, vx, vy + scrollY, drawW, Math.max(vh, drawH));

      // Subtle bottom vignette + live badge
      const vig = ctx.createLinearGradient(0, vy + vh - 72, 0, vy + vh);
      vig.addColorStop(0, "rgba(9,11,12,0)");
      vig.addColorStop(1, "rgba(9,11,12,0.72)");
      ctx.fillStyle = vig;
      ctx.fillRect(vx, vy + vh - 72, vw, 72);

      ctx.fillStyle = "#B9F4D5";
      ctx.font = "700 12px monospace";
      ctx.textAlign = "left";
      ctx.fillText("● LIVE PREVIEW", vx + 18, vy + vh - 18);
      ctx.fillStyle = "#F4F5F2";
      ctx.textAlign = "right";
      ctx.fillText(opts.projectName.toUpperCase().slice(0, 26), vx + vw - 18, vy + vh - 18);
    } else {
      // Fallback stylized mockup while screenshot loads
      ctx.fillStyle = "#0D1012";
      ctx.fillRect(vx, vy, vw, vh);
      ctx.textAlign = "center";
      ctx.fillStyle = "#B9F4D5";
      ctx.font = "700 14px monospace";
      ctx.fillText(`${opts.framework.toUpperCase()} · PRODUCTION BUILD`, cx - (cx - vx - vw / 2), vy + vh * 0.34);
      ctx.fillStyle = "#F4F5F2";
      ctx.font = `800 ${opts.portrait ? 48 : 58}px system-ui, sans-serif`;
      ctx.fillText(opts.projectName.slice(0, 20), vx + vw / 2, vy + vh * 0.48);
      ctx.fillStyle = "#80DDB7";
      ctx.font = "500 16px monospace";
      ctx.fillText(cleanUrl.slice(0, 44), vx + vw / 2, vy + vh * 0.58);
      ctx.fillStyle = "#727B77";
      ctx.font = "500 13px monospace";
      ctx.fillText("Tip: Click 'Upload Screenshot' below for a custom capture", vx + vw / 2, vy + vh * 0.72);
    }

    // Subtle glass foil sweep
    const sweepX = vx - 220 + seg(t, 0.18, 0.38) * (vw + 440);
    const foil = ctx.createLinearGradient(sweepX - 90, vy, sweepX + 90, vy + vh);
    foil.addColorStop(0, "rgba(185,244,213,0)");
    foil.addColorStop(0.5, "rgba(185,244,213,0.14)");
    foil.addColorStop(1, "rgba(185,244,213,0)");
    ctx.fillStyle = foil;
    ctx.fillRect(vx, vy, vw, vh);

    ctx.restore();
    ctx.restore();
  }

  // SCENE 3 (0.67 -> 0.85 = ~2.7s): Telemetry Stats & Orbital Ring
  if (t >= 0.66 && t < 0.86) {
    const enter = easeOutCubic(seg(t, 0.66, 0.71));
    const exit = 1 - easeOutCubic(seg(t, 0.81, 0.86));
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, enter * exit));

    const arcR = opts.portrait ? 150 : 138;
    const arcY = cy - (opts.portrait ? 160 : 76);
    ctx.strokeStyle = "#191D20";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, arcY, arcR, 0, Math.PI * 2);
    ctx.stroke();

    const pct = easeOutCubic(seg(t, 0.68, 0.79));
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

    const stats = [
      { label: "STATUS", value: "LIVE" },
      { label: "FILES", value: String(opts.filesCount) },
      { label: "EDGE", value: "VERCEL" },
    ];
    if (opts.portrait) {
      stats.forEach((st, i) => {
        const pop = easeOutBack(seg(t, 0.69 + i * 0.025, 0.77 + i * 0.025));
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
        const pop = easeOutBack(seg(t, 0.69 + i * 0.025, 0.77 + i * 0.025));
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

  // SCENE 4 (0.84 -> 1.00 = ~2.4s): Final URL Drop & Outro
  if (t >= 0.83) {
    const enter = easeOutBack(seg(t, 0.84, 0.92));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(0.86 + 0.14 * enter, 0.86 + 0.14 * enter);
    ctx.globalAlpha = seg(t, 0.83, 0.88);

    ctx.textAlign = "center";
    ctx.fillStyle = "#80DDB7";
    ctx.font = `700 ${opts.portrait ? 20 : 18}px monospace`;
    ctx.fillText("CHECK IT OUT LIVE", 0, opts.portrait ? -110 : -92);

    ctx.fillStyle = "#F4F5F2";
    ctx.font = `800 ${opts.portrait ? 60 : 72}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
    ctx.fillText(opts.projectName.slice(0, 18), 0, opts.portrait ? -34 : -20);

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
  const footY = H - (opts.portrait ? 54 : 26);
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
  const fileRef = useRef<HTMLInputElement | null>(null);
  const siteImgRef = useRef<HTMLImageElement | null>(null);

  const [aspect, setAspect] = useState<AspectMode>("16:9");
  const [hookText, setHookText] = useState("JUST SHIPPED");
  const [author, setAuthor] = useState(authorName || "Builder");
  const [playingKey, setPlayingKey] = useState(0);
  const [recording, setRecording] = useState(false);
  const [recPct, setRecPct] = useState(0);
  const [shotStatus, setShotStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const [captureStep, setCaptureStep] = useState("Connecting to live site...");
  const [captureKey, setCaptureKey] = useState(0);
  const [exportErr, setExportErr] = useState<string | null>(null);

  const portrait = aspect === "9:16";
  const W = portrait ? 720 : 1280;
  const H = portrait ? 1280 : 720;

  // Auto-capture real live website landing page screenshot (4-tier free CORS-safe waterfall)
  useEffect(() => {
    let cancelled = false;
    siteImgRef.current = null;
    setShotStatus("loading");

    const loadCorsImg = (src: string, timeoutMs = 12000): Promise<HTMLImageElement> =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        const t = window.setTimeout(() => reject(new Error("img timeout")), timeoutMs);
        img.onload = () => {
          window.clearTimeout(t);
          if (img.naturalWidth >= 200 && img.naturalHeight >= 150) {
            resolve(img);
          } else {
            reject(new Error("placeholder image"));
          }
        };
        img.onerror = () => {
          window.clearTimeout(t);
          reject(new Error("img failed"));
        };
        img.src = src;
      });

    const buildCandidateUrls = (rawUrl: string): string[] => {
      const list: string[] = [];
      try {
        const u = new URL(rawUrl);
        const host = u.hostname;
        // Prefer clean public alias (e.g. aerqon-website.vercel.app) over team-protected *-3folksmedia.vercel.app
        const m = host.match(/^([a-z0-9-]+?)-(?:[a-z0-9]+)\.vercel\.app$/i);
        if (m && m[1]) {
          list.push(`https://${m[1]}.vercel.app`);
        }
        list.push(rawUrl);
      } catch {
        list.push(rawUrl);
      }
      return Array.from(new Set(list));
    };

    const tryMicrolink = async (targetUrl: string, fullPage: boolean): Promise<HTMLImageElement | null> => {
      try {
        const qs = fullPage
          ? `url=${encodeURIComponent(targetUrl)}&screenshot=true&fullPage=true&waitFor=1500`
          : `url=${encodeURIComponent(targetUrl)}&screenshot=true&waitFor=1200&viewport.width=1280&viewport.height=800`;
        const res = await fetch(`https://api.microlink.io/?${qs}`);
        if (!res.ok) return null;
        const json = (await res.json()) as {
          data?: { title?: string; screenshot?: { url?: string } };
        };
        const pageTitle = String(json.data?.title || "");
        // Reject Vercel Deployment Protection login walls!
        if (/log\s*in\s*to\s*vercel|vercel\s*auth|deployment\s*protection|404:\s*not_found/i.test(pageTitle)) {
          return null;
        }
        const shotUrl = json.data?.screenshot?.url;
        if (!shotUrl) return null;
        return await loadCorsImg(shotUrl, 12000);
      } catch {
        return null;
      }
    };

    (async () => {
      const candidates = buildCandidateUrls(url);
      for (const candidate of candidates) {
        if (cancelled) return;
        setCaptureStep(`Capturing ${candidate.replace(/^https?:\/\//, "")}...`);
        // Tier 1: Fast Microlink viewport capture (checks title to reject Vercel login screens!)
        let img = await tryMicrolink(candidate, false);
        if (img && !cancelled) {
          siteImgRef.current = img;
          setShotStatus("ready");
          setPlayingKey((k) => k + 1);
          return;
        }
        // Tier 2: Microlink fullPage retry
        setCaptureStep(`Retrying full-page capture...`);
        img = await tryMicrolink(candidate, true);
        if (img && !cancelled) {
          siteImgRef.current = img;
          setShotStatus("ready");
          setPlayingKey((k) => k + 1);
          return;
        }
      }
      // Tier 3: Thum.io fallback (only on clean public URL candidate)
      const publicTarget = candidates[0] ?? url;
      setCaptureStep("Trying backup screenshot engine...");
      try {
        const img = await loadCorsImg(
          `https://image.thum.io/get/width/1280/crop/900/noanimate/${publicTarget}`,
          14000
        );
        if (!cancelled) {
          siteImgRef.current = img;
          setShotStatus("ready");
          setPlayingKey((k) => k + 1);
          return;
        }
      } catch {
        // continue
      }
      if (!cancelled) {
        setShotStatus("fallback");
        setPlayingKey((k) => k + 1);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [url, captureKey]);

  const handleUploadScreenshot = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      siteImgRef.current = img;
      setShotStatus("ready");
      setPlayingKey((k) => k + 1);
    };
    img.src = objUrl;
  };

  // Live looping preview — ONLY plays after screenshot capture completes!
  useEffect(() => {
    if (shotStatus === "loading") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const start = performance.now();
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
        siteImg: siteImgRef.current,
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [shotStatus, W, H, portrait, projectName, url, framework, filesCount, author, hookText, playingKey]);

  const handleExportVideo = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || recording) return;
    setExportErr(null);

    if (typeof MediaRecorder === "undefined" || !("captureStream" in canvas)) {
      setExportErr("Your browser does not support in-browser video recording (try Chrome or Edge).");
      return;
    }

    const mimeTypes = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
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
      videoBitsPerSecond: 4_500_000,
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
          siteImg: siteImgRef.current,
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
    a.download = `${projectName.toLowerCase().replace(/[^a-z0-9-]+/g, "-")}-launch-reel-15s-${aspect.replace(":", "x")}.webm`;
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
              <h3 className="font-display text-base font-bold text-[#F4F5F2] flex items-center gap-2">
                Cinematic Launch Reel Studio
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[#162922] border border-[#80DDB7]/40 text-[#B9F4D5]">
                  15s · {shotStatus === "ready" ? "LIVE CAPTURE READY" : shotStatus === "loading" ? "CAPTURING SITE..." : "UPLOAD OR FALLBACK"}
                </span>
              </h3>
              <p className="font-mono text-[10px] text-[#80DDB7] uppercase tracking-[0.14em]">
                ~8s real landing page pan + launch stats · 30fps WebM (₹0)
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

        {/* Live Video Preview Stage — Animated Capture Loader Until Ready */}
        <div className="relative rounded-2xl border border-[#303735] bg-[#090B0C] p-3 flex items-center justify-center min-h-[300px] max-h-[52vh] overflow-hidden">
          {shotStatus === "loading" ? (
            <div className="py-12 flex flex-col items-center justify-center gap-4 text-center">
              <div className="relative w-20 h-20 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border-2 border-[#303735] border-t-[#B9F4D5] animate-spin" />
                <div className="absolute inset-2.5 rounded-full border border-dashed border-[#80DDB7]/40 animate-ping" />
                <Clapperboard className="w-7 h-7 text-[#B9F4D5] animate-pulse" />
              </div>
              <div className="space-y-1">
                <div className="font-display text-sm font-bold text-[#F4F5F2]">
                  Preparing Your Launch Reel...
                </div>
                <div className="font-mono text-[11px] text-[#80DDB7]">
                  {captureStep}
                </div>
              </div>
              <p className="text-[11px] text-[#727B77] max-w-xs">
                The reel will start playing automatically as soon as your live landing page is captured.
              </p>
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              className={
                portrait
                  ? "h-[46vh] w-auto rounded-xl border border-[#303735] shadow-2xl"
                  : "w-full h-auto max-h-[46vh] object-contain rounded-xl border border-[#303735] shadow-2xl"
              }
            />
          )}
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
              placeholder="Opening hook"
              className="h-9 w-36 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-[#F4F5F2] font-mono text-xs focus:outline-none focus:border-[#B9F4D5]"
            />
            <input
              value={author}
              disabled={recording}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Builder name"
              className="h-9 w-36 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-[#F4F5F2] font-mono text-xs focus:outline-none focus:border-[#B9F4D5]"
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleUploadScreenshot}
              className="hidden"
            />
            <button
              type="button"
              disabled={recording || shotStatus === "loading"}
              onClick={() => setCaptureKey((k) => k + 1)}
              className="h-9 px-3 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-xs font-medium text-[#B9F4D5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${shotStatus === "loading" ? "animate-spin" : ""}`} />
              {shotStatus === "loading" ? "Capturing..." : "Re-Capture"}
            </button>
            <button
              type="button"
              disabled={recording}
              onClick={() => fileRef.current?.click()}
              className="h-9 px-3 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-xs font-medium text-[#F4F5F2] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#80DDB7]" /> Upload Screenshot
            </button>
            {shotStatus === "ready" && (
              <button
                type="button"
                disabled={recording}
                onClick={() => {
                  siteImgRef.current = null;
                  if (fileRef.current) fileRef.current.value = "";
                  setShotStatus("fallback");
                  setPlayingKey((k) => k + 1);
                }}
                className="h-9 px-3 rounded-lg border border-[#5B212A] bg-[#2B171B] hover:border-[#FCA5A5] text-xs font-medium text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" /> Discard Screenshot
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={recording || shotStatus === "loading"}
              onClick={() => setPlayingKey((k) => k + 1)}
              className="h-9 px-3.5 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-xs font-semibold text-[#F4F5F2] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {playingKey > 0 ? <RotateCcw className="w-3.5 h-3.5 text-[#80DDB7]" /> : <Play className="w-3.5 h-3.5 text-[#80DDB7]" />}
              Replay
            </button>
            <button
              type="button"
              disabled={recording || shotStatus === "loading"}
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
                  Export 15s .WEBM
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
