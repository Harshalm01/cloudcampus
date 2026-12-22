import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { Download, Eraser, PenTool, Trash2, X } from "lucide-react";
import { webApi } from "../services/webApi";

interface WhiteboardDrawerProps {
  projectId: string;
  projectName: string;
  onClose: () => void;
}

interface Stroke {
  color: string;
  width: number;
  pts: number[]; // flat [x0, y0, x1, y1, ...]
}

const BRUSH_COLORS = ["#B9F4D5", "#67E8F9", "#F4F5F2", "#FCD34D", "#FCA5A5"];
const SKETCH_FILE = "__campuscloud_sketch__.json";

export function WhiteboardDrawer({ projectId, projectName, onClose }: WhiteboardDrawerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const lastRemoteTsRef = useRef<string>("");
  const lastSyncRef = useRef<number>(0);
  const bcRef = useRef<BroadcastChannel | null>(null);

  const [color, setColor] = useState(BRUSH_COLORS[0]);
  const [eraser, setEraser] = useState(false);
  const [size, setSize] = useState(3);
  const [liveSynced, setLiveSynced] = useState(false);

  const drawGridBg = useCallback((ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = "#090B0C";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#22272A";
    for (let x = 16; x < w; x += 20) {
      for (let y = 16; y < h; y += 20) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }
  }, []);

  const renderAll = useCallback(
    (list: Stroke[]) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      drawGridBg(ctx, canvas.width, canvas.height);
      for (const s of list) {
        if (s.pts.length < 4) continue;
        ctx.beginPath();
        ctx.moveTo(s.pts[0], s.pts[1]);
        for (let i = 2; i < s.pts.length; i += 2) {
          ctx.lineTo(s.pts[i], s.pts[i + 1]);
        }
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.width;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      }
    },
    [drawGridBg]
  );

  const pushSketch = useCallback(
    (nextStrokes: Stroke[], force = false) => {
      const now = Date.now();
      if (!force && now - lastSyncRef.current < 400) return;
      lastSyncRef.current = now;
      const payload = JSON.stringify({ v: 1, strokes: nextStrokes.slice(-180) });
      // Instant 0ms sync across same-browser tabs
      try {
        bcRef.current?.postMessage({ type: "sketch", strokes: nextStrokes.slice(-180) });
      } catch {
        // ignore
      }
      // Cross-device real-time sync via Supabase cc_collab_files
      webApi
        .collabSaveFile(projectId, SKETCH_FILE, payload)
        .then(() => setLiveSynced(true))
        .catch(() => {});
    },
    [projectId]
  );

  // Initial background + BroadcastChannel + Supabase real-time poll (every 850ms)
  useEffect(() => {
    renderAll([]);

    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel(`cc_sketch_${projectId}`);
      bc.onmessage = (ev) => {
        if (ev.data?.type === "sketch" && Array.isArray(ev.data.strokes)) {
          strokesRef.current = ev.data.strokes as Stroke[];
          if (!drawingRef.current) renderAll(strokesRef.current);
          setLiveSynced(true);
        }
      };
      bcRef.current = bc;
    }

    let cancelled = false;
    const poll = async () => {
      if (drawingRef.current) return;
      try {
        const res = await webApi.collabListFiles(projectId);
        const found = res.items.find((f) => f.path === SKETCH_FILE);
        if (!found || cancelled) return;
        if (found.updated_at !== lastRemoteTsRef.current) {
          lastRemoteTsRef.current = found.updated_at;
          const parsed = JSON.parse(found.content) as { strokes?: Stroke[] };
          if (Array.isArray(parsed.strokes)) {
            strokesRef.current = parsed.strokes;
            renderAll(parsed.strokes);
            setLiveSynced(true);
          }
        }
      } catch {
        // stay quiet if offline
      }
    };

    poll();
    const iv = window.setInterval(poll, 850);
    return () => {
      cancelled = true;
      window.clearInterval(iv);
      bcRef.current?.close();
      bcRef.current = null;
    };
  }, [projectId, renderAll]);

  const getPos = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * e.currentTarget.width),
      y: Math.round(((e.clientY - rect.top) / rect.height) * e.currentTarget.height),
    };
  };

  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    drawingRef.current = true;
    const pos = getPos(e);
    const stroke: Stroke = {
      color: eraser ? "#090B0C" : color,
      width: eraser ? size * 5 : size,
      pts: [pos.x, pos.y],
    };
    activeStrokeRef.current = stroke;
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };

  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pos = getPos(e);
    const s = activeStrokeRef.current;
    s.pts.push(pos.x, pos.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();

    // Broadcast live stroke progress to teammates while drawing!
    pushSketch([...strokesRef.current, s], false);
  };

  const onUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (activeStrokeRef.current && activeStrokeRef.current.pts.length >= 4) {
      const next = [...strokesRef.current, activeStrokeRef.current];
      strokesRef.current = next;
      pushSketch(next, true);
    }
    activeStrokeRef.current = null;
  };

  const handleClear = () => {
    strokesRef.current = [];
    renderAll([]);
    pushSketch([], true);
  };

  const savePng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.download = `${projectName.toLowerCase().replace(/[^a-z0-9-]+/g, "-")}-sketch.png`;
    a.href = canvas.toDataURL("image/png");
    a.click();
  };

  return (
    <div className="w-88 max-w-[92vw] border-l border-[#303735]/80 bg-[#0D1012] flex flex-col shrink-0 cc-drawer-slide">
      <div className="h-10 px-3 border-b border-[#303735]/80 flex items-center justify-between text-xs font-mono shrink-0">
        <span className="inline-flex items-center gap-2 text-[#B9F4D5]">
          <PenTool className="w-3.5 h-3.5" /> Architecture Sketch
          <span
            className={`text-[9px] px-1.5 py-0.5 rounded-full border ${
              liveSynced
                ? "border-[#80DDB7]/50 bg-[#162922] text-[#B9F4D5]"
                : "border-[#303735] bg-[#191D20] text-[#727B77]"
            }`}
          >
            {liveSynced ? "● LIVE" : "SYNCING"}
          </span>
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Controls */}
      <div className="p-2.5 border-b border-[#303735]/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          {BRUSH_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setEraser(false);
                setColor(c);
              }}
              className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform ${
                !eraser && color === c ? "border-white scale-110" : "border-transparent"
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
          <button
            type="button"
            onClick={() => setEraser((v) => !v)}
            title="Eraser"
            className={`p-1 rounded border cursor-pointer ${
              eraser
                ? "border-[#B9F4D5] bg-[#162922] text-[#B9F4D5]"
                : "border-[#303735] bg-[#191D20] text-[#A4AAA7]"
            }`}
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>
        </div>

        <input
          type="range"
          min={2}
          max={10}
          value={size}
          onChange={(e) => setSize(Number(e.target.value))}
          className="w-16 accent-[#B9F4D5]"
          title="Brush size"
        />
      </div>

      {/* Drawing Canvas */}
      <div className="flex-1 p-2.5 flex flex-col gap-2 min-h-0">
        <canvas
          ref={canvasRef}
          width={640}
          height={720}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
          className="flex-1 w-full rounded-xl border border-[#303735] touch-none cursor-crosshair bg-[#090B0C]"
        />
        <div className="grid grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={handleClear}
            className="h-8 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#5B212A] text-[11px] font-mono text-[#FCA5A5] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
          <button
            type="button"
            onClick={savePng}
            className="h-8 rounded-lg bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] text-[11px] font-mono font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Save PNG
          </button>
        </div>
      </div>
    </div>
  );
}
