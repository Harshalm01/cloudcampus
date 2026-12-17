import { useState, type MouseEvent } from "react";
import {
  Box,
  Code2,
  Database,
  Globe,
  HardDrive,
  Network,
  Rocket,
} from "lucide-react";

const NODES = [
  { id: "code", label: "Studio IDE", detail: "Monaco + PTY Terminal", icon: Code2, x: 16, y: 20, tone: "text-emerald-400 border-emerald-400/30" },
  { id: "build", label: "Build Engine", detail: "Docker BuildKit", icon: Box, x: 82, y: 20, tone: "text-cyan-400 border-cyan-400/30" },
  { id: "db", label: "PostgreSQL 16", detail: "Local Volumes", icon: Database, x: 12, y: 74, tone: "text-amber-300 border-amber-300/30" },
  { id: "deploy", label: "Deployments", detail: "Containers & Vercel", icon: Rocket, x: 86, y: 74, tone: "text-emerald-300 border-emerald-300/30" },
  { id: "net", label: "Caddy & Tunnels", detail: "LAN + Quick Tunnel", icon: Network, x: 50, y: 88, tone: "text-cyan-300 border-cyan-300/30" },
  { id: "storage", label: "Backups", detail: "Encrypted Snapshots", icon: HardDrive, x: 50, y: 10, tone: "text-zinc-200 border-white/20" },
];

export function EcosystemHeroVisual() {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [activeId, setActiveId] = useState<string>("code");

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -ny * 8, y: nx * 8 });
  };

  const activeNode = NODES.find((n) => n.id === activeId) ?? NODES[0];

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative w-full h-[400px] sm:h-[440px] rounded-2xl border border-white/10 bg-[#0c0c10] overflow-hidden select-none"
      style={{
        perspective: "1000px",
      }}
    >
      {/* Subtle architectural grid */}
      <div
        className="absolute inset-0 opacity-25 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
          backgroundSize: "36px 36px",
        }}
      />

      {/* Interactive 3D-tilted Plane */}
      <div
        className="relative w-full h-full transition-transform duration-200 ease-out"
        style={{
          transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          transformStyle: "preserve-3d",
        }}
      >
        {/* Connection lines SVG */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {NODES.map((node) => (
            <line
              key={node.id}
              x1="50"
              y1="50"
              x2={node.x}
              y2={node.y}
              stroke={
                activeId === node.id
                  ? "rgba(52, 211, 153, 0.55)"
                  : "rgba(255, 255, 255, 0.1)"
              }
              strokeWidth={activeId === node.id ? "0.45" : "0.25"}
              strokeDasharray={activeId === node.id ? undefined : "1.2 1.2"}
            />
          ))}
        </svg>

        {/* Central Infrastructure Core */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
          <div className="w-24 h-24 rounded-2xl border border-emerald-400/40 bg-[#121319] shadow-[0_0_40px_-10px_rgba(52,211,153,0.3)] flex flex-col items-center justify-center gap-1">
            <Globe className="w-7 h-7 text-emerald-400" />
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-300">
              CORE
            </span>
          </div>
          <div className="mt-2.5 px-3 py-1 rounded-full border border-white/10 bg-[#111116]/95 text-[11px] font-mono text-zinc-300 whitespace-nowrap">
            {activeNode.label}: <span className="text-emerald-400">{activeNode.detail}</span>
          </div>
        </div>

        {/* Orbiting Infrastructure Nodes */}
        {NODES.map((node) => {
          const Icon = node.icon;
          const isActive = activeId === node.id;
          return (
            <button
              key={node.id}
              type="button"
              onMouseEnter={() => setActiveId(node.id)}
              onFocus={() => setActiveId(node.id)}
              onClick={() => setActiveId(node.id)}
              style={{ left: `${node.x}%`, top: `${node.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 px-3 py-2 rounded-xl border bg-[#111116]/95 backdrop-blur-sm transition-all flex items-center gap-2 cursor-pointer ${
                isActive
                  ? `${node.tone} scale-105 shadow-lg`
                  : "border-white/10 text-zinc-300 hover:border-white/25"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="text-xs font-medium whitespace-nowrap">{node.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

