import { Activity, Cpu, HardDrive, MemoryStick, Server } from "lucide-react";
import { StatusBadge, SurfacePanel } from "../design-system/primitives";
import { formatBytes, formatRate, formatUptime } from "../lib/format";
import type { HardwareProfile, HealthStatus, SystemMetrics } from "../types/system";
import { Sparkline } from "./Sparkline";

interface MonitoringViewProps {
  health: HealthStatus | null;
  hardware: HardwareProfile | null;
  metrics: SystemMetrics | null;
  cpuHistory: number[];
  memHistory: number[];
}

export function MonitoringView({
  health,
  hardware,
  metrics,
  cpuHistory,
  memHistory,
}: MonitoringViewProps) {
  return (
    <div className="space-y-6 animate-view-enter">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SurfacePanel className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#B8B2A6] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#34D399]" /> CPU Utilization Stream
            </span>
            <span className="font-mono text-xl font-semibold text-[#F5F3EE] tabular-nums">
              {metrics ? `${metrics.cpu.percent.toFixed(1)}%` : "—"}
            </span>
          </div>
          <Sparkline values={cpuHistory} strokeColor="#34D399" height={72} />
        </SurfacePanel>

        <SurfacePanel className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#B8B2A6] flex items-center gap-2">
              <MemoryStick className="w-4 h-4 text-[#38BDF8]" /> Memory Pressure Stream
            </span>
            <span className="font-mono text-xl font-semibold text-[#F5F3EE] tabular-nums">
              {metrics ? `${metrics.memory.percent.toFixed(1)}%` : "—"}
            </span>
          </div>
          <Sparkline values={memHistory} strokeColor="#38BDF8" height={72} />
        </SurfacePanel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SurfacePanel className="lg:col-span-2 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-[#F5F3EE] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#34D399]" /> Per-Core Load
            </h3>
            <StatusBadge tone="mint" label="2s SSE Sample" pulse />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(metrics?.cpu.per_core ?? []).map((load, idx) => (
              <div key={idx} className="rounded-xl bg-[#09090D] border border-white/[0.06] px-3 py-2.5 space-y-1.5">
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="text-[#71717A]">Core {idx}</span>
                  <span className="text-[#F5F3EE] tabular-nums">{load.toFixed(0)}%</span>
                </div>
                <div className="h-1.5 bg-[#181820] rounded-full overflow-hidden">
                  <div className="h-full bg-[#34D399] transition-all duration-300" style={{ width: `${Math.min(load, 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </SurfacePanel>

        <SurfacePanel className="p-5 space-y-3 text-xs">
          <h3 className="text-sm font-medium text-[#F5F3EE] flex items-center gap-2 mb-3">
            <Server className="w-4 h-4 text-[#D4AF37]" /> Host Specification
          </h3>
          {[
            ["Hostname", hardware?.hostname ?? "—"],
            ["OS", hardware ? `${hardware.os.system} ${hardware.os.release}` : "—"],
            ["CPU Threads", hardware ? `${hardware.cpu.physical_cores}C / ${hardware.cpu.logical_cores}T` : "—"],
            ["Safe RAM Budget", hardware ? `${hardware.memory.recommended_budget_gb} GB` : "—"],
            ["Disk Free", metrics ? `${formatBytes(metrics.disk.free_bytes)}` : "—"],
            ["Net RX / TX", metrics ? `${formatRate(metrics.network.rx_bytes_per_sec)} / ${formatRate(metrics.network.tx_bytes_per_sec)}` : "—"],
            ["Agent Uptime", health ? formatUptime(health.uptime_seconds) : "—"],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between border-b border-white/[0.06] pb-2">
              <span className="text-[#71717A]">{k}</span>
              <span className="font-mono text-[#F5F3EE]">{v}</span>
            </div>
          ))}
          <div className="pt-1 flex items-center gap-2 text-[11px] text-[#B8B2A6]">
            <HardDrive className="w-3.5 h-3.5 text-[#D4AF37]" />
            Drive {metrics?.disk.mount ?? "D:\\"} monitored live
          </div>
        </SurfacePanel>
      </div>
    </div>
  );
}

