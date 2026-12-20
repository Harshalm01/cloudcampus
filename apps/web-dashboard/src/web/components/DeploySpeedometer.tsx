import { useEffect, useState } from "react";
import { Flame, Gauge, Trophy } from "lucide-react";

const PB_KEY = "cc_deploy_pb_v1";

function readPbs(): Record<string, number> {
  try {
    const raw = localStorage.getItem(PB_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function savePb(projectId: string, sec: number): void {
  try {
    const all = readPbs();
    all[projectId] = sec;
    localStorage.setItem(PB_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
}

interface DeploySpeedometerProps {
  projectId: string;
  status: string | null;
  startedAt: number;
  fileCount: number;
}

export function DeploySpeedometer({
  projectId,
  status,
  startedAt,
  fileCount,
}: DeploySpeedometerProps) {
  const s = (status ?? "").toLowerCase();
  const isDone = s === "ready" || s === "error" || s === "canceled";
  const isReady = s === "ready";
  const isError = s === "error" || s === "canceled";
  const isActive = !isDone && startedAt > 0;

  const [elapsed, setElapsed] = useState(0);
  const [pb, setPb] = useState<number | null>(() => readPbs()[projectId] ?? null);
  const [isNewPb, setIsNewPb] = useState(false);

  // Sync PB when project changes
  useEffect(() => {
    setPb(readPbs()[projectId] ?? null);
    setIsNewPb(false);
  }, [projectId]);

  // Reset new-PB flag on fresh deploy start
  useEffect(() => {
    if (isActive) {
      setIsNewPb(false);
    }
  }, [startedAt, isActive]);

  // Live 100ms precision stopwatch
  useEffect(() => {
    if (!startedAt) {
      setElapsed(0);
      return;
    }
    if (isDone) {
      const finalSec = Number(Math.max(0.1, (Date.now() - startedAt) / 1000).toFixed(1));
      setElapsed(finalSec);
      if (isReady) {
        const currentPb = readPbs()[projectId];
        if (currentPb === undefined || finalSec < currentPb) {
          savePb(projectId, finalSec);
          setPb(finalSec);
          setIsNewPb(true);
        }
      }
      return;
    }
    const tick = () => {
      setElapsed(Number(Math.max(0, (Date.now() - startedAt) / 1000).toFixed(1)));
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [startedAt, isDone, isReady, projectId]);

  // Compute gauge needle angle (-120° to +120°) based on stage & elapsed pace
  const pct = isReady
    ? 1
    : isError
      ? 0.08
      : s === "uploading"
        ? Math.min(0.45, 0.15 + elapsed * 0.04)
        : Math.min(0.92, 0.45 + Math.sin(elapsed * 2.1) * 0.08 + elapsed * 0.015);

  const angleDeg = -120 + pct * 240;
  const arcLen = 188.5; // semicircle-ish arc approx for r=40, 270deg
  const strokeOffset = arcLen * (1 - pct);
  const accent = isError ? "#FCA5A5" : isReady ? "#B9F4D5" : s === "uploading" ? "#67E8F9" : "#80DDB7";

  return (
    <div className="px-4 py-2 border-b border-[#303735]/80 bg-[#090B0C] flex flex-wrap items-center justify-between gap-3 shrink-0">
      {/* Left: SVG Tachometer Arc + Digital Readout */}
      <div className="flex items-center gap-3">
        <div className="relative w-20 h-14 flex items-center justify-center shrink-0">
          <svg viewBox="0 0 100 72" className="w-full h-full overflow-visible">
            {/* Background track arc */}
            <path
              d="M 15 62 A 40 40 0 1 1 85 62"
              fill="none"
              stroke="#191D20"
              strokeWidth="8"
              strokeLinecap="round"
            />
            {/* Dynamic active sweep arc */}
            <path
              d="M 15 62 A 40 40 0 1 1 85 62"
              fill="none"
              stroke={accent}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={arcLen}
              strokeDashoffset={strokeOffset}
              className="transition-all duration-200 ease-out"
            />
            {/* Rotating Needle */}
            <g
              transform={`translate(50, 48) rotate(${angleDeg})`}
              className="transition-transform duration-200 ease-out"
            >
              <line
                x1="0"
                y1="2"
                x2="0"
                y2="-30"
                stroke="#F4F5F2"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx="0" cy="0" r="4" fill={accent} />
            </g>
          </svg>
        </div>

        <div className="leading-tight">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-[#727B77]">
            <Gauge className="w-3 h-3 text-[#80DDB7]" />
            Build Telemetry
          </div>
          <div className="font-mono text-2xl font-bold tracking-tight text-[#F4F5F2] tabular-nums">
            {elapsed.toFixed(1)}
            <span className="text-xs font-normal text-[#80DDB7] ml-0.5">s</span>
          </div>
        </div>
      </div>

      {/* Right: Files + Personal Best Record */}
      <div className="flex items-center gap-2.5 text-[11px] font-mono">
        <div className="px-2.5 py-1 rounded-lg border border-[#303735] bg-[#111416] text-[#A4AAA7]">
          <span className="text-[#727B77] mr-1.5">FILES</span>
          <span className="text-[#F4F5F2] font-bold">{fileCount}</span>
        </div>

        <div
          className={`px-2.5 py-1 rounded-lg border inline-flex items-center gap-1.5 ${
            isNewPb
              ? "border-[#FCD34D]/70 bg-[#29200C] text-[#FCD34D] animate-pulse"
              : "border-[#303735] bg-[#111416] text-[#A4AAA7]"
          }`}
        >
          {isNewPb ? (
            <Flame className="w-3.5 h-3.5 text-[#FCD34D]" />
          ) : (
            <Trophy className="w-3.5 h-3.5 text-[#80DDB7]" />
          )}
          <span>
            {isNewPb ? "NEW PB" : "PB"}:{" "}
            <strong className={isNewPb ? "text-[#FCD34D]" : "text-[#B9F4D5]"}>
              {pb !== null ? `${pb.toFixed(1)}s` : "—"}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
}

