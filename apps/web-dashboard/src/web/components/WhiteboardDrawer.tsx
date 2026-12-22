import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { Download, Eraser, PenTool, Trash2, X } from "lucide-react";
import { webApi } from "../services/webApi";

interface WhiteboardDrawerProps {
  projectId: string;
  projectName: string;
  onClose: () => void;
}

interface Stroke {
  id: string;
  color: string;
  width: number; // relative to LOGICAL_WIDTH (640)
  pts: number[]; // flat normalized [x0, y0, x1, y1, ...] in 0..1 range
  ts: number; // ms epoch when stroke started
}

interface BoardState {
  v: 2;
  clearedAt: number;
  strokes: Stroke[];
}

const BRUSH_COLORS = ["#B9F4D5", "#67E8F9", "#F4F5F2", "#FCD34D", "#FCA5A5"];
const SKETCH_FILE = "__campuscloud_sketch__.json";
const MAX_STROKES = 220;
const LOGICAL_WIDTH = 640;

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizePayload(raw: unknown): BoardState {
  if (!raw || typeof raw !== "object") {
    return { v: 2, clearedAt: 0, strokes: [] };
  }
  const obj = raw as { v?: number; clearedAt?: number; strokes?: unknown[] };
  const clearedAt = typeof obj.clearedAt === "number" && Number.isFinite(obj.clearedAt) ? obj.clearedAt : 0;
  const list = Array.isArray(obj.strokes) ? obj.strokes : [];
  const strokes: Stroke[] = [];

  for (let i = 0; i < list.length; i++) {
    const item = list[i] as Partial<Stroke>;
    if (!item || !Array.isArray(item.pts) || item.pts.length < 4) continue;
    // Detect legacy pixel coordinates (v1 saved values > 1 against 640x720)
    const isLegacyPx = item.pts.some((n) => typeof n === "number" && n > 1.5);
    const pts: number[] = [];
    for (let j = 0; j + 1 < item.pts.length; j += 2) {
      const rx = Number(item.pts[j]);
      const ry = Number(item.pts[j + 1]);
      if (!Number.isFinite(rx) || !Number.isFinite(ry)) continue;
      const nx = isLegacyPx ? rx / 640 : rx;
      const ny = isLegacyPx ? ry / 720 : ry;
      pts.push(Math.round(Math.max(0, Math.min(1, nx)) * 10000) / 10000);
      pts.push(Math.round(Math.max(0, Math.min(1, ny)) * 10000) / 10000);
    }
    if (pts.length < 4) continue;
    strokes.push({
      id: typeof item.id === "string" && item.id ? item.id : `legacy-${i}-${pts[0]}-${pts[1]}`,
      color: typeof item.color === "string" && item.color ? item.color : BRUSH_COLORS[0],
      width: typeof item.width === "number" && item.width > 0 ? item.width : 3,
      pts,
      ts: typeof item.ts === "number" && Number.isFinite(item.ts) ? item.ts : 0,
    });
  }
  return { v: 2, clearedAt, strokes };
}

function mergeBoards(local: BoardState, remote: BoardState): BoardState {
  const effectiveClear = Math.max(local.clearedAt, remote.clearedAt);
  const map = new Map<string, Stroke>();

  const ingest = (list: Stroke[]) => {
    for (const s of list) {
      if (s.ts < effectiveClear) continue;
      const prev = map.get(s.id);
      if (!prev || s.pts.length > prev.pts.length) {
        map.set(s.id, s);
      }
    }
  };

  ingest(local.strokes);
  ingest(remote.strokes);

  const merged = Array.from(map.values()).sort((a, b) => a.ts - b.ts || a.id.localeCompare(b.id));
  return {
    v: 2,
    clearedAt: effectiveClear,
    strokes: merged.slice(-MAX_STROKES),
  };
}

function boardsEqual(a: BoardState, b: BoardState): boolean {
  if (a.clearedAt !== b.clearedAt) return false;
  if (a.strokes.length !== b.strokes.length) return false;
  for (let i = 0; i < a.strokes.length; i++) {
    if (a.strokes[i].id !== b.strokes[i].id) return false;
    if (a.strokes[i].pts.length !== b.strokes[i].pts.length) return false;
  }
  return true;
}

export function WhiteboardDrawer({ projectId, projectName, onClose }: WhiteboardDrawerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const boardRef = useRef<BoardState>({ v: 2, clearedAt: 0, strokes: [] });
  const activeStrokeRef = useRef<Stroke | null>(null);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const bcRef = useRef<BroadcastChannel | null>(null);
  const saveInFlightRef = useRef(false);
  const pendingSaveRef = useRef(false);
  const lastPushAtRef = useRef(0);
  const lastRemoteTsRef = useRef("");
  const singleGetSupportedRef = useRef(true);

  const [color, setColor] = useState(BRUSH_COLORS[0]);
  const [eraser, setEraser] = useState(false);
  const [size, setSize] = useState(3);
  const [syncState, setSyncState] = useState<"syncing" | "live" | "error">("syncing");

  const drawGridBg = useCallback((ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = "#090B0C";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#22272A";
    const step = 20;
    for (let x = 16; x < w; x += step) {
      for (let y = 16; y < h; y += step) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }
  }, []);

  const strokeWidthForCanvas = useCallback((logicalWidth: number, canvasCssWidth: number) => {
    const scale = Math.max(0.5, canvasCssWidth / LOGICAL_WIDTH);
    return logicalWidth * scale;
  }, []);

  const renderStroke = useCallback(
    (ctx: CanvasRenderingContext2D, s: Stroke, cssW: number, cssH: number) => {
      if (s.pts.length < 4) return;
      ctx.beginPath();
      ctx.moveTo(s.pts[0] * cssW, s.pts[1] * cssH);
      for (let i = 2; i + 1 < s.pts.length; i += 2) {
        ctx.lineTo(s.pts[i] * cssW, s.pts[i + 1] * cssH);
      }
      ctx.strokeStyle = s.color;
      ctx.lineWidth = strokeWidthForCanvas(s.width, cssW);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    },
    [strokeWidthForCanvas]
  );

  const renderAll = useCallback(
    (state: BoardState, active?: Stroke | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const rect = canvas.getBoundingClientRect();
      const cssW = rect.width || canvas.clientWidth || 320;
      const cssH = rect.height || canvas.clientHeight || 360;
      drawGridBg(ctx, cssW, cssH);
      for (const s of state.strokes) {
        renderStroke(ctx, s, cssW, cssH);
      }
      if (active && active.pts.length >= 4) {
        renderStroke(ctx, active, cssW, cssH);
      }
    },
    [drawGridBg, renderStroke]
  );

  const broadcastBoard = useCallback((state: BoardState) => {
    try {
      bcRef.current?.postMessage({ type: "sketch-v2", board: state });
    } catch {
      // ignore
    }
  }, []);

  const flushSave = useCallback(async () => {
    if (saveInFlightRef.current) {
      pendingSaveRef.current = true;
      return;
    }
    saveInFlightRef.current = true;
    pendingSaveRef.current = false;
    try {
      const snapshot = activeStrokeRef.current
        ? mergeBoards(boardRef.current, {
            v: 2,
            clearedAt: boardRef.current.clearedAt,
            strokes: [activeStrokeRef.current],
          })
        : boardRef.current;

      const payload = JSON.stringify(snapshot);
      await webApi.collabSaveFile(projectId, SKETCH_FILE, payload);
      lastPushAtRef.current = Date.now();
      setSyncState("live");
    } catch {
      setSyncState("error");
    } finally {
      saveInFlightRef.current = false;
      if (pendingSaveRef.current) {
        pendingSaveRef.current = false;
        void flushSave();
      }
    }
  }, [projectId]);

  const schedulePush = useCallback(
    (force = false) => {
      const snapshot = activeStrokeRef.current
        ? mergeBoards(boardRef.current, {
            v: 2,
            clearedAt: boardRef.current.clearedAt,
            strokes: [activeStrokeRef.current],
          })
        : boardRef.current;

      broadcastBoard(snapshot);

      const now = Date.now();
      if (!force && now - lastPushAtRef.current < 260) {
        pendingSaveRef.current = true;
        return;
      }
      lastPushAtRef.current = now;
      void flushSave();
    },
    [broadcastBoard, flushSave]
  );

  // Keep canvas backing store crisp & matched to rendered CSS dimensions
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      renderAll(boardRef.current, activeStrokeRef.current);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [renderAll]);

  // BroadcastChannel + non-overlapping lightweight Supabase poll
  useEffect(() => {
    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel(`cc_sketch_${projectId}`);
      bc.onmessage = (ev) => {
        if (ev.data?.type === "sketch-v2" && ev.data.board) {
          const remote = normalizePayload(ev.data.board);
          const merged = mergeBoards(boardRef.current, remote);
          if (!boardsEqual(boardRef.current, merged)) {
            boardRef.current = merged;
            renderAll(merged, activeStrokeRef.current);
          }
          setSyncState("live");
        }
      };
      bcRef.current = bc;
    }

    let cancelled = false;
    let timerId: number | null = null;

    const fetchSketch = async () => {
      if (singleGetSupportedRef.current) {
        try {
          const res = await webApi.collabGetFile(projectId, SKETCH_FILE);
          return res.item;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (/404|405|not found|no handler/i.test(msg)) {
            singleGetSupportedRef.current = false;
          } else {
            throw err;
          }
        }
      }
      const res = await webApi.collabListFiles(projectId);
      return res.items.find((f) => f.path === SKETCH_FILE) ?? null;
    };

    const poll = async () => {
      if (cancelled) return;
      try {
        const found = await fetchSketch();
        if (cancelled) return;
        if (found && found.updated_at !== lastRemoteTsRef.current) {
          lastRemoteTsRef.current = found.updated_at;
          const remote = normalizePayload(JSON.parse(found.content));
          const merged = mergeBoards(boardRef.current, remote);
          if (!boardsEqual(boardRef.current, merged)) {
            boardRef.current = merged;
            renderAll(merged, activeStrokeRef.current);
          }
        }
        setSyncState("live");
      } catch {
        if (!cancelled) setSyncState("error");
      } finally {
        if (!cancelled) {
          timerId = window.setTimeout(poll, drawingRef.current ? 900 : 450);
        }
      }
    };

    void poll();
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      bcRef.current?.close();
      bcRef.current = null;
    };
  }, [projectId, renderAll]);

  const getPos = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cssW = rect.width || 1;
    const cssH = rect.height || 1;
    const cx = Math.max(0, Math.min(cssW, e.clientX - rect.left));
    const cy = Math.max(0, Math.min(cssH, e.clientY - rect.top));
    return {
      cx,
      cy,
      cssW,
      cssH,
      nx: Math.round((cx / cssW) * 10000) / 10000,
      ny: Math.round((cy / cssH) * 10000) / 10000,
    };
  };

  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = getPos(e);
    drawingRef.current = true;
    lastPointRef.current = { x: pos.cx, y: pos.cy };
    const stroke: Stroke = {
      id: makeId(),
      color: eraser ? "#090B0C" : color,
      width: eraser ? size * 5 : size * 1.4,
      pts: [pos.nx, pos.ny],
      ts: Date.now(),
    };
    activeStrokeRef.current = stroke;
  };

  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !activeStrokeRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const pos = getPos(e);
    const prev = lastPointRef.current;
    // Skip microscopic sub-pixel jitter
    if (Math.hypot(pos.cx - prev.x, pos.cy - prev.y) < 1.5) return;

    const s = activeStrokeRef.current;
    s.pts.push(pos.nx, pos.ny);

    // Draw only the new segment for crisp, lag-free rendering
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pos.cx, pos.cy);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = strokeWidthForCanvas(s.width, pos.cssW);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();

    lastPointRef.current = { x: pos.cx, y: pos.cy };
    schedulePush(false);
  };

  const onUp = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    lastPointRef.current = null;

    if (finished && finished.pts.length >= 4) {
      boardRef.current = mergeBoards(boardRef.current, {
        v: 2,
        clearedAt: boardRef.current.clearedAt,
        strokes: [finished],
      });
      renderAll(boardRef.current);
      schedulePush(true);
    }
  };

  const handleClear = () => {
    const clearTs = Date.now();
    boardRef.current = { v: 2, clearedAt: clearTs, strokes: [] };
    activeStrokeRef.current = null;
    lastPointRef.current = null;
    renderAll(boardRef.current);
    schedulePush(true);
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
    <div className="absolute inset-0 z-30 w-full md:static md:w-88 md:max-w-[92vw] md:border-l border-[#303735]/80 bg-[#0D1012] flex flex-col shrink-0 cc-drawer-slide pb-14 md:pb-0">
      <div className="h-10 px-3 border-b border-[#303735]/80 flex items-center justify-between text-xs font-mono shrink-0">
        <span className="inline-flex items-center gap-2 text-[#B9F4D5]">
          <PenTool className="w-3.5 h-3.5" /> Architecture Sketch
          <span
            className={`text-[9px] px-1.5 py-0.5 rounded-full border ${
              syncState === "live"
                ? "border-[#80DDB7]/50 bg-[#162922] text-[#B9F4D5]"
                : syncState === "error"
                  ? "border-[#FCA5A5]/50 bg-[#2C161A] text-[#FCA5A5]"
                  : "border-[#303735] bg-[#191D20] text-[#727B77]"
            }`}
          >
            {syncState === "live" ? "● LIVE" : syncState === "error" ? "● RETRY" : "SYNCING"}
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
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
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
