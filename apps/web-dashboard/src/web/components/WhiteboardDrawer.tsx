import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Download, Eraser, PenTool, Trash2, X } from "lucide-react";

interface WhiteboardDrawerProps {
  projectName: string;
  onClose: () => void;
}

const BRUSH_COLORS = ["#B9F4D5", "#67E8F9", "#F4F5F2", "#FCD34D", "#FCA5A5"];

export function WhiteboardDrawer({ projectName, onClose }: WhiteboardDrawerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [color, setColor] = useState(BRUSH_COLORS[0]);
  const [eraser, setEraser] = useState(false);
  const [size, setSize] = useState(3);

  const fillBg = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#090B0C";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // subtle dot grid
    ctx.fillStyle = "#22272A";
    for (let x = 16; x < canvas.width; x += 20) {
      for (let y = 16; y < canvas.height; y += 20) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }
  };

  useEffect(() => {
    fillBg();
  }, []);

  const getPos = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    drawingRef.current = true;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };

  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = eraser ? "#090B0C" : color;
    ctx.lineWidth = eraser ? size * 5 : size;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  };

  const onUp = () => {
    drawingRef.current = false;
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
        <span className="inline-flex items-center gap-1.5 text-[#B9F4D5]">
          <PenTool className="w-3.5 h-3.5" /> Architecture Sketch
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
            onClick={fillBg}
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

