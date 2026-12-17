import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Box,
  Copy,
  OctagonX,
  Play,
  RefreshCw,
  RotateCw,
  Square,
  Terminal,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import type { ContainerItem, ContainerStatItem } from "../types/system";

export function ContainersView() {
  const [dockerAvailable, setDockerAvailable] = useState<boolean | null>(null);
  const [guidance, setGuidance] = useState<string | null>(null);
  const [containers, setContainers] = useState<ContainerItem[]>([]);
  const [statsById, setStatsById] = useState<Record<string, ContainerStatItem>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [selectedLogs, setSelectedLogs] = useState<{
    id: string;
    name: string;
    lines: string[];
  } | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.containers();
      setDockerAvailable(res.docker_available);
      setGuidance(res.guidance);
      setContainers(res.items);

      if (res.docker_available) {
        const statsRes = await api.containerStats();
        const mapped: Record<string, ContainerStatItem> = {};
        for (const s of statsRes.items) {
          mapped[s.id] = s;
        }
        setStatsById(mapped);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to query container status from Core Agent."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function runAction(id: string, action: "start" | "stop" | "restart") {
    setBusyId(id);
    setError(null);
    try {
      if (action === "start") await api.startContainer(id);
      if (action === "stop") await api.stopContainer(id);
      if (action === "restart") await api.restartContainer(id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} container.`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleStopAll() {
    setBusyId("stop-all");
    setError(null);
    try {
      await api.stopAllManaged();
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to stop managed containers.");
    } finally {
      setBusyId(null);
    }
  }

  async function openLogs(c: ContainerItem) {
    setBusyId(c.id);
    try {
      const res = await api.containerLogs(c.id, 200);
      setSelectedLogs({ id: c.id, name: c.name, lines: res.lines });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch container logs.");
    } finally {
      setBusyId(null);
    }
  }

  if (dockerAvailable === false) {
    return (
      <div className="max-w-2xl bg-[#111114] border border-[#242429] rounded-xl p-6 space-y-4 animate-view-enter">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <h2 className="text-sm font-semibold text-[#F4F4F5]">
              Docker Engine Required for Containers
            </h2>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              {guidance ??
                "Install Docker Desktop for Windows with WSL2 backend and ensure it is running."}
            </p>
          </div>
        </div>

        <div className="bg-[#09090B] border border-[#242429] rounded-lg p-4 font-mono text-xs text-[#D4D4D8] space-y-1.5">
          <div className="text-[#71717A]"># 1. Enable WSL2 (Elevated PowerShell, then reboot)</div>
          <div>wsl --install</div>
          <div className="text-[#71717A] pt-2"># 2. Install &amp; start Docker Desktop (WSL2 backend)</div>
          <div>docker info</div>
        </div>

        <button
          onClick={refresh}
          className="h-9 px-4 rounded-lg bg-[#F4F4F5] text-[#09090B] text-xs font-medium hover:bg-[#E4E4E7] transition-colors inline-flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Re-check Docker Engine
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-view-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#A1A1AA]">
          Manage local Docker containers running on your WSL2 engine.
        </p>

        <div className="flex items-center gap-2">
          <button
            onClick={handleStopAll}
            disabled={busyId === "stop-all" || containers.length === 0}
            className="h-9 px-3 rounded-lg bg-[#1C1214] border border-[#4C1D24] text-xs text-[#FCA5A5] hover:bg-[#2A1517] transition-colors inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <OctagonX className="w-3.5 h-3.5" />
            Stop All Managed
          </button>
          <button
            onClick={refresh}
            className="h-9 px-3 rounded-lg bg-[#111114] border border-[#242429] text-xs text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-[#34343C] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-[#1C1214] border border-[#4C1D24] text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      <div className="bg-[#111114] border border-[#242429] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#141418] border-b border-[#242429] text-[#71717A] uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4 font-medium">Container</th>
                <th className="py-3 px-4 font-medium">Image</th>
                <th className="py-3 px-4 font-medium">State</th>
                <th className="py-3 px-4 font-medium">CPU / RAM</th>
                <th className="py-3 px-4 font-medium">Ports</th>
                <th className="py-3 px-4 font-medium text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E24]">
              {containers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#71717A]">
                    <Box className="w-5 h-5 mx-auto mb-2 opacity-60" />
                    {loading ? "Inspecting Docker containers..." : "No containers found on this host."}
                  </td>
                </tr>
              ) : (
                containers.map((c) => {
                  const stat = statsById[c.id];
                  const isRunning = c.state.toLowerCase() === "running";
                  return (
                    <tr key={c.id} className="hover:bg-[#16161B] transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-mono text-[#F4F4F5] font-medium">{c.name}</div>
                        <div className="font-mono text-[10px] text-[#71717A]">{c.id}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#A1A1AA] max-w-[180px] truncate">
                        {c.image}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono ${
                            isRunning
                              ? "bg-[#122619] text-[#22C55E]"
                              : "bg-[#18181C] text-[#A1A1AA]"
                          }`}
                        >
                          {c.state}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#D4D4D8] tabular-nums">
                        {stat ? `${stat.cpu_percent} • ${stat.memory_usage}` : "—"}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#71717A] max-w-[180px] truncate">
                        {c.ports || "—"}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                        {!isRunning ? (
                          <button
                            disabled={busyId === c.id}
                            onClick={() => runAction(c.id, "start")}
                            title="Start container"
                            className="p-1.5 rounded bg-[#18181C] hover:bg-[#242429] text-[#22C55E] disabled:opacity-40 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            disabled={busyId === c.id}
                            onClick={() => runAction(c.id, "stop")}
                            title="Stop container"
                            className="p-1.5 rounded bg-[#18181C] hover:bg-[#242429] text-[#FCA5A5] disabled:opacity-40 cursor-pointer"
                          >
                            <Square className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          disabled={busyId === c.id}
                          onClick={() => runAction(c.id, "restart")}
                          title="Restart container"
                          className="p-1.5 rounded bg-[#18181C] hover:bg-[#242429] text-[#E4E4E7] disabled:opacity-40 cursor-pointer"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          disabled={busyId === c.id}
                          onClick={() => openLogs(c)}
                          title="View logs"
                          className="p-1.5 rounded bg-[#18181C] hover:bg-[#242429] text-[#A1A1AA] hover:text-[#F4F4F5] disabled:opacity-40 cursor-pointer"
                        >
                          <Terminal className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Scrollable Container Logs Panel */}
      {selectedLogs && (
        <div className="bg-[#111114] border border-[#242429] rounded-xl overflow-hidden animate-view-enter">
          <div className="h-11 px-4 border-b border-[#242429] flex items-center justify-between">
            <span className="font-mono text-xs text-[#F4F4F5]">
              Logs: {selectedLogs.name} ({selectedLogs.id})
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => navigator.clipboard.writeText(selectedLogs.lines.join("\n"))}
                className="h-7 px-2.5 rounded bg-[#18181C] hover:bg-[#242429] text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5] inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
              <button
                onClick={() => setSelectedLogs(null)}
                className="p-1 rounded hover:bg-[#18181C] text-[#71717A] hover:text-[#F4F4F5] cursor-pointer"
                aria-label="Close logs"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <pre className="p-4 max-h-72 overflow-y-auto font-mono text-[11px] text-[#D4D4D8] leading-relaxed bg-[#09090B]">
            {selectedLogs.lines.length > 0 ? selectedLogs.lines.join("\n") : "No log output."}
          </pre>
        </div>
      )}
    </div>
  );
}

