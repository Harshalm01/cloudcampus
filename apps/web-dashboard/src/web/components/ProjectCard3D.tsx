import { useState, type MouseEvent } from "react";
import { Code2, Download, ExternalLink, Info, RotateCcw, Trash2 } from "lucide-react";
import type { WebProjectItem } from "../services/webApi";

interface ProjectCard3DProps {
  project: WebProjectItem;
  isActive: boolean;
  exportUrl: string;
  onExport?: () => void;
  onOpenStudio: () => void;
  onDelete: () => void;
}

export function ProjectCard3D({
  project,
  isActive,
  exportUrl,
  onExport,
  onOpenStudio,
  onDelete,
}: ProjectCard3DProps) {
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const liveUrl = project.production_url || project.preview_url;

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    if (flipped) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 10,
      ry: (px - 0.5) * 12,
      gx: px * 100,
      gy: py * 100,
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });

  return (
    <div
      className="cc-3d-stage h-[268px]"
      onMouseMove={onMove}
      onMouseLeave={resetTilt}
    >
      <div
        className={`relative w-full h-full cc-preserve-3d transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          flipped ? "cc-flip-180" : ""
        }`}
        style={
          flipped
            ? undefined
            : { transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)` }
        }
      >
        {/* Front Face */}
        <div
          className={`absolute inset-0 cc-backface-hidden group rounded-2xl border bg-[#111416] overflow-hidden flex flex-col justify-between shadow-xl ${
            isActive ? "border-[#80DDB7]/70" : "border-[#303735]"
          }`}
        >
          {/* Dynamic Light-Reflection Sheen */}
          <div
            className="pointer-events-none absolute inset-0 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            style={{
              background: `radial-gradient(240px circle at ${tilt.gx}% ${tilt.gy}%, rgba(185,244,213,0.12), transparent 65%)`,
            }}
          />

          {/* Polaroid Browser Chrome Strip */}
          <div className="border-b border-[#303735] bg-[#0D1012]">
            <div className="h-7 px-3 flex items-center justify-between gap-2 border-b border-[#303735]/60">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#303735] group-hover:bg-[#FCA5A5] transition-colors" />
                <span className="w-2 h-2 rounded-full bg-[#303735] group-hover:bg-[#FCD34D] transition-colors" />
                <span className="w-2 h-2 rounded-full bg-[#303735] group-hover:bg-[#80DDB7] transition-colors" />
              </div>
              <div className="flex-1 mx-2 px-2 py-0.5 rounded bg-[#090B0C] border border-[#303735]/70 font-mono text-[9px] text-[#727B77] truncate text-center">
                {liveUrl ? liveUrl.replace(/^https?:\/\//, "") : `${project.slug}.local`}
              </div>
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  liveUrl ? "bg-[#80DDB7] animate-pulse" : "bg-[#303735]"
                }`}
              />
            </div>
            <div className="h-28 bg-[#090B0C] relative overflow-hidden flex items-center justify-center">
              {liveUrl ? (
                <iframe
                  title={`Preview ${project.name}`}
                  src={liveUrl}
                  loading="lazy"
                  className="w-[400%] h-[400%] origin-top-left scale-25 pointer-events-none border-0 absolute top-0 left-0 bg-[#090B0C]"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-[#727B77]">
                  <Code2 className="w-6 h-6 text-[#80DDB7]/70" />
                  <span className="font-mono text-[10px] uppercase tracking-widest">
                    {project.framework} workspace
                  </span>
                </div>
              )}
              <span className="absolute top-2 right-2 font-mono text-[9px] uppercase px-2 py-0.5 rounded bg-[#162922]/90 border border-[#80DDB7]/40 text-[#B9F4D5]">
                {project.framework}
              </span>
            </div>
          </div>

          <div className="p-4 flex flex-col gap-3 relative z-20">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-[#F4F5F2] truncate">
                  {project.name}
                </span>
                {liveUrl && (
                  <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[#162922] text-[#B9F4D5] shrink-0">
                    LIVE
                  </span>
                )}
              </div>
              <div className="font-mono text-[11px] text-[#727B77] truncate">
                {project.source_type}
                {project.repo_full_name ? ` · ${project.repo_full_name}` : ""}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#303735]/80">
              <button
                type="button"
                onClick={onOpenStudio}
                className="h-8 px-3 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Code2 className="w-3.5 h-3.5" /> Open Studio
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    resetTilt();
                    setFlipped(true);
                  }}
                  title="Flip card for details"
                  className="p-2 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-[#A4AAA7] hover:text-[#B9F4D5] transition-colors cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5" />
                </button>
                {onExport ? (
                  <button
                    type="button"
                    onClick={onExport}
                    title="Export ZIP"
                    className="p-2 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-[#A4AAA7] hover:text-[#F4F5F2] transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <a
                    href={exportUrl}
                    title="Export ZIP"
                    className="p-2 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-[#A4AAA7] hover:text-[#F4F5F2] transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={onDelete}
                  title="Delete project"
                  className="p-2 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#5B212A] hover:bg-[#2B171B] text-[#727B77] hover:text-[#FCA5A5] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Back Face (180° Flipped) */}
        <div className="absolute inset-0 cc-backface-hidden cc-flip-180 rounded-2xl border border-[#80DDB7]/50 bg-[#0D1012] p-5 flex flex-col justify-between shadow-xl">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[#303735]/80 pb-2.5">
              <span className="font-display text-sm font-bold text-[#B9F4D5] truncate">
                {project.name}
              </span>
              <button
                type="button"
                onClick={() => setFlipped(false)}
                className="h-7 px-2 rounded-lg border border-[#303735] bg-[#191D20] text-[10px] font-mono text-[#F4F5F2] hover:border-[#B9F4D5] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Back
              </button>
            </div>

            <div className="space-y-2 text-[11px] font-mono">
              <div className="flex justify-between gap-2">
                <span className="text-[#727B77]">Framework</span>
                <span className="text-[#F4F5F2]">{project.framework}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#727B77]">Source</span>
                <span className="text-[#F4F5F2]">{project.source_type}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#727B77]">Branch</span>
                <span className="text-[#80DDB7]">{project.branch ?? "main"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#727B77]">Repo</span>
                <span className="text-[#F4F5F2] truncate max-w-[160px]">
                  {project.repo_full_name ?? "Local workspace"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#727B77]">Updated</span>
                <span className="text-[#A4AAA7]">
                  {project.updated_at ? new Date(project.updated_at).toLocaleDateString() : "—"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-3 border-t border-[#303735]/80">
            <button
              type="button"
              onClick={onOpenStudio}
              className="flex-1 h-8 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] cursor-pointer"
            >
              Open Studio
            </button>
            {liveUrl && (
              <a
                href={liveUrl}
                target="_blank"
                rel="noreferrer"
                className="h-8 px-3 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-xs font-mono text-[#B9F4D5] inline-flex items-center gap-1"
              >
                Live <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

