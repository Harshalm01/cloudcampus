import { lazy, Suspense, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownUp,
  Code2,
  Cpu,
  Database,
  FolderGit2,
  HardDrive,
  MemoryStick,
  Radio,
  Rocket,
} from "lucide-react";
import { StatusBadge, SurfacePanel } from "../design-system/primitives";
import { api } from "../lib/api";
import { formatBytes, formatRate, formatUptime } from "../lib/format";
import type {
  DatabaseItem,
  HardwareProfile,
  HealthStatus,
  ProjectItem,
  PublicAccessStatus,
  SystemMetrics,
} from "../types/system";
import type { NavSection } from "./CommandPalette";
import { Sparkline } from "./Sparkline";

const InfrastructureCore3D = lazy(() =>
  import("./InfrastructureCore3D").then((m) => ({ default: m.InfrastructureCore3D }))
);

interface OverviewViewProps {
  health: HealthStatus | null;
  hardware: HardwareProfile | null;
  metrics: SystemMetrics | null;
  cpuHistory: number[];
  memHistory: number[];
  onNavigate: (s: NavSection) => void;
}

export function OverviewView({
  health,
  hardware,
  metrics,
  cpuHistory,
  memHistory,
  onNavigate,
}: OverviewViewProps) {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [databases, setDatabases] = useState<DatabaseItem[]>([]);
  const [publicAccess, setPublicAccess] = useState<PublicAccessStatus | null>(null);

  useEffect(() => {
    api.projects().then((r) => setProjects(r.items)).catch(() => {});
    api.databases().then((r) => setDatabases(r.items)).catch(() => {});
    api.publicAccessStatus().then(setPublicAccess).catch(() => {});
  }, []);

  const prereqs = hardware?.prerequisites;
  const dockerReady = prereqs?.docker_installed && prereqs?.docker_running;
  const runningApps = projects.filter((p) => p.status === "running").length;
  const runningDbs = databases.filter((d) => d.status === "running").length;

  return (
    <div className="space-y-4 animate-view-enter">
      {/* Compact Workstation Header Strip */}
      <SurfacePanel className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-[#F5F3EE]">
              {hardware?.hostname ?? "Local Host"}
            </span>
            <span className="text-zinc-600">·</span>
            <StatusBadge
              tone={dockerReady ? "mint" : "gold"}
              label={dockerReady ? "Docker Ready" : "Docker Standby"}
              pulse={Boolean(dockerReady)}
            />
            {publicAccess?.tunnel.status === "active" && (
              <StatusBadge tone="cyan" label="Public Tunnel Active" pulse />
            )}
          </div>
          <div className="hidden md:flex items-center gap-3 text-[11px] font-mono text-[#71717A]">
            <span>Apps: <strong className="text-[#F5F3EE]">{runningApps}/{projects.length}</strong></span>
            <span>DBs: <strong className="text-[#F5F3EE]">{runningDbs}/{databases.length}</strong></span>
            <span>Uptime: <strong className="text-[#F5F3EE]">{health ? formatUptime(health.uptime_seconds) : "—"}</strong></span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate("studio")}
            className="h-7 px-3 rounded-lg bg-[#F5F3EE] text-[#070709] text-xs font-medium hover:bg-white transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" /> Open Studio
          </button>
          <button
            type="button"
            onClick={() => onNavigate("projects")}
            className="h-7 px-3 rounded-lg border border-white/12 bg-[#131318] text-xs text-zinc-200 hover:border-white/25 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Rocket className="w-3.5 h-3.5 text-[#34D399]" /> Deploy
          </button>
          <button
            type="button"
            onClick={() => onNavigate("databases")}
            className="h-7 px-3 rounded-lg border border-white/12 bg-[#131318] text-xs text-zinc-200 hover:border-white/25 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-[#38BDF8]" /> Databases
          </button>
        </div>
      </SurfacePanel>

      {/* Docker Standby Guidance (only when unavailable) */}
      {prereqs && !dockerReady && (
        <SurfacePanel className="p-3.5 border-[#D4AF37]/30 flex items-center justify-between gap-3">
          <div className="flex items-start gap-3 text-xs">
            <AlertTriangle className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
            <div>
              <span className="font-medium text-[#F5F3EE]">Docker Engine via WSL2 is inactive: </span>
              <span className="text-[#B8B2A6]">{prereqs.guidance}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("environment")}
            className="h-7 px-3 rounded-lg border border-[#D4AF37]/40 text-[11px] font-mono text-[#D4AF37] hover:bg-[#D4AF37]/10 shrink-0 cursor-pointer"
          >
            Open Environment Manager
          </button>
        </SurfacePanel>
      )}

      {/* Real-Time System Telemetry */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        <SurfacePanel className="p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#B8B2A6] flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-[#34D399]" /> CPU Load
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-[#F5F3EE]">
              {metrics ? `${metrics.cpu.percent.toFixed(1)}%` : "—"}
            </span>
          </div>
          <Sparkline values={cpuHistory} strokeColor="#34D399" />
          <div className="text-[11px] font-mono text-[#71717A] truncate">
            {hardware ? `${hardware.cpu.physical_cores}C / ${hardware.cpu.logical_cores}T` : "Detecting..."}
          </div>
        </SurfacePanel>

        <SurfacePanel className="p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#B8B2A6] flex items-center gap-1.5">
              <MemoryStick className="w-3.5 h-3.5 text-[#38BDF8]" /> Memory
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-[#F5F3EE]">
              {metrics ? `${metrics.memory.percent.toFixed(1)}%` : "—"}
            </span>
          </div>
          <Sparkline values={memHistory} strokeColor="#38BDF8" />
          <div className="text-[11px] font-mono text-[#71717A] tabular-nums">
            {metrics ? `${formatBytes(metrics.memory.used_bytes)} / ${formatBytes(metrics.memory.total_bytes)}` : "—"}
          </div>
        </SurfacePanel>

        <SurfacePanel className="p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#B8B2A6] flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-[#D4AF37]" /> Storage ({metrics?.disk.mount ?? "D:\\"})
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-[#F5F3EE]">
              {metrics ? `${metrics.disk.percent.toFixed(1)}%` : "—"}
            </span>
          </div>
          <div className="w-full h-1.5 bg-[#09090D] rounded-full overflow-hidden my-2 border border-white/[0.06]">
            <div
              className="h-full bg-[#D4AF37] transition-all duration-300"
              style={{ width: `${Math.min(metrics?.disk.percent ?? 0, 100)}%` }}
            />
          </div>
          <div className="text-[11px] font-mono text-[#71717A] tabular-nums">
            {metrics ? `${formatBytes(metrics.disk.free_bytes)} free` : "—"}
          </div>
        </SurfacePanel>

        <SurfacePanel className="p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#B8B2A6] flex items-center gap-1.5">
              <ArrowDownUp className="w-3.5 h-3.5 text-[#A3E635]" /> Network I/O
            </span>
            <StatusBadge tone="mint" label="Live" pulse />
          </div>
          <div className="space-y-1 font-mono text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#71717A]">RX</span>
              <span className="text-[#F5F3EE]">{metrics ? formatRate(metrics.network.rx_bytes_per_sec) : "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#71717A]">TX</span>
              <span className="text-[#F5F3EE]">{metrics ? formatRate(metrics.network.tx_bytes_per_sec) : "—"}</span>
            </div>
          </div>
          <div className="text-[11px] font-mono text-[#71717A] tabular-nums">
            Total RX: {metrics ? formatBytes(metrics.network.total_rx_bytes) : "—"}
          </div>
        </SurfacePanel>
      </div>

      {/* Topology + Active Workloads Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <SurfacePanel className="lg:col-span-7 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-medium text-[#F5F3EE] flex items-center gap-2">
              <Radio className="w-3.5 h-3.5 text-[#34D399]" />
              Local Infrastructure Topology
            </h3>
            <span className="text-[11px] font-mono text-[#71717A]">
              {projects.length} project(s) · {databases.length} database(s)
            </span>
          </div>
          <Suspense
            fallback={
              <div className="h-64 w-full rounded-xl bg-[#09090D] border border-white/[0.08] flex items-center justify-center text-xs font-mono text-[#71717A]">
                Loading Topology...
              </div>
            }
          >
            <InfrastructureCore3D
              hostname={hardware?.hostname ?? "Host"}
              projects={projects}
              databases={databases}
              publicAccess={publicAccess}
            />
          </Suspense>
        </SurfacePanel>

        <SurfacePanel className="lg:col-span-5 p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-medium text-[#F5F3EE] flex items-center gap-2">
                <FolderGit2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                Active Workloads
              </h3>
              <button
                type="button"
                onClick={() => onNavigate("projects")}
                className="text-[11px] font-mono text-[#71717A] hover:text-[#F5F3EE] cursor-pointer"
              >
                View all
              </button>
            </div>

            {projects.length === 0 && databases.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#71717A]">
                No projects or databases provisioned yet.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {projects.slice(0, 4).map((p) => (
                  <div key={p.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-[#F5F3EE] truncate">{p.name}</div>
                      <div className="text-[11px] font-mono text-[#71717A]">
                        {p.detected_framework || "app"} {p.assigned_port ? `· :${p.assigned_port}` : ""}
                      </div>
                    </div>
                    <StatusBadge
                      tone={p.status === "running" ? "mint" : "neutral"}
                      label={p.status}
                    />
                  </div>
                ))}
                {databases.slice(0, 2).map((d) => (
                  <div key={d.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-[#F5F3EE] truncate">{d.name}</div>
                      <div className="text-[11px] font-mono text-[#71717A]">
                        PostgreSQL · :{d.port}
                      </div>
                    </div>
                    <StatusBadge
                      tone={d.status === "running" ? "mint" : "neutral"}
                      label={d.status}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </SurfacePanel>
      </div>

      {/* Logical Core Activity */}
      <SurfacePanel className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-medium text-[#F5F3EE] flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-[#34D399]" />
            Logical Core Telemetry
          </h3>
          <span className="text-[11px] font-mono text-[#71717A]">
            {metrics ? `${metrics.cpu.per_core.length} threads` : "—"}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {(metrics?.cpu.per_core ?? []).map((load, idx) => (
            <div key={idx} className="bg-[#09090D] border border-white/[0.06] rounded-lg px-2.5 py-1.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-[#71717A]">C{idx}</span>
                <span className="text-[#F5F3EE] tabular-nums">{load.toFixed(0)}%</span>
              </div>
              <div className="h-1 w-full bg-[#181820] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#34D399] transition-all duration-300"
                  style={{ width: `${Math.min(load, 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </SurfacePanel>
    </div>
  );
}
