import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  OctagonX,
  Radio,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { formatUptime } from "../lib/format";
import type { ProjectItem, PublicAccessStatus } from "../types/system";

export function PublicAccessView() {
  const [status, setStatus] = useState<PublicAccessStatus | null>(null);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [makeDefaultRoot, setMakeDefaultRoot] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLogs, setShowLogs] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);

  const loadAll = useCallback(async () => {
    try {
      const [pa, projRes] = await Promise.all([api.publicAccessStatus(), api.projects()]);
      setStatus(pa);
      const runningProjects = projRes.items.filter((p) => p.status === "running");
      setProjects(runningProjects);
      if (runningProjects.length > 0 && !selectedProjectId) {
        setSelectedProjectId(runningProjects[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Public Access status.");
    }
  }, [selectedProjectId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleEnable(e: FormEvent) {
    e.preventDefault();
    if (!selectedProjectId) return;
    setError(null);
    setBusy(true);
    try {
      await api.enablePublicAccess(selectedProjectId, makeDefaultRoot);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to enable Public Access.");
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenLogs() {
    const res = await api.tunnelLogs(200);
    setLogs(res.items);
    setShowLogs(true);
  }

  const tunnel = status?.tunnel;
  const binary = status?.binary;

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Header & Emergency Stop */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#A1A1AA]">
          Publish selected local applications to a temporary public HTTPS URL via Cloudflare Quick Tunnels (₹0).
        </p>
        <div className="flex items-center gap-2">
          <button
            onClick={async () => {
              setBusy(true);
              try {
                await api.emergencyStopPublicAccess();
                await loadAll();
              } finally {
                setBusy(false);
              }
            }}
            disabled={busy || tunnel?.status !== "active"}
            className="h-9 px-3 rounded-lg bg-[#1C1214] border border-[#4C1D24] text-xs text-[#FCA5A5] hover:bg-[#2A1517] disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <OctagonX className="w-3.5 h-3.5" />
            Emergency Stop All
          </button>
          <button
            onClick={loadAll}
            className="h-9 px-3 rounded-lg bg-[#111114] border border-[#242429] text-xs text-[#A1A1AA] hover:text-[#F4F4F5] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Zero-Cost & Security Transparency Notice */}
      <div className="bg-[#111114] border border-[#242429] rounded-xl p-4 flex items-start gap-3">
        <ShieldAlert className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
        <div className="text-xs text-[#A1A1AA] space-y-1 leading-relaxed">
          <div className="font-medium text-[#F4F4F5]">
            Free Quick Tunnel Limitations &amp; Security Notice
          </div>
          <p>
            Your PC remains the host: it must stay powered on, awake, and connected to the internet. Free{" "}
            <span className="font-mono text-[#D4D4D8]">*.trycloudflare.com</span> URLs are temporary for dev/testing,
            change on restart, and do not guarantee uptime. Only published apps are exposed via Caddy (:8088) — your
            Core Agent (:4310) and PostgreSQL databases remain private.
          </p>
        </div>
      </div>

      {/* cloudflared Guided Setup Banner */}
      {binary && !binary.installed && (
        <div className="bg-[#14120E] border border-[#3F3117] rounded-xl p-4 space-y-2.5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <div className="font-medium text-[#F4F4F5] text-sm">cloudflared CLI Not Detected</div>
              <p className="text-[#A1A1AA]">{binary.guidance}</p>
            </div>
          </div>
          <div className="bg-[#09090B] border border-[#242429] rounded-lg px-3 py-2 font-mono text-xs text-[#D4D4D8] flex items-center justify-between gap-2">
            <span>{binary.install_command}</span>
            <button
              onClick={() => navigator.clipboard.writeText(binary.install_command)}
              className="px-2 py-1 rounded bg-[#18181C] text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
            >
              Copy
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-[#1C1214] border border-[#4C1D24] text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {/* Public Access Overview Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111114] border border-[#242429] rounded-xl p-4">
          <div className="text-xs text-[#71717A]">Published Apps</div>
          <div className="font-mono text-xl font-semibold text-[#F4F4F5] mt-1 tabular-nums">
            {status?.total_published ?? 0}
          </div>
        </div>
        <div className="bg-[#111114] border border-[#242429] rounded-xl p-4">
          <div className="text-xs text-[#71717A]">Tunnel Status</div>
          <div className="font-mono text-sm font-medium mt-2 flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                tunnel?.status === "active"
                  ? "bg-[#22C55E]"
                  : tunnel?.status === "error"
                  ? "bg-[#EF4444]"
                  : "bg-[#71717A]"
              }`}
            />
            <span className="text-[#F4F4F5] uppercase">{tunnel?.status ?? "stopped"}</span>
          </div>
        </div>
        <div className="bg-[#111114] border border-[#242429] rounded-xl p-4">
          <div className="text-xs text-[#71717A]">Tunnel Uptime</div>
          <div className="font-mono text-xl font-semibold text-[#F4F4F5] mt-1 tabular-nums">
            {tunnel?.uptime_seconds ? formatUptime(tunnel.uptime_seconds) : "—"}
          </div>
        </div>
        <div className="bg-[#111114] border border-[#242429] rounded-xl p-4">
          <div className="text-xs text-[#71717A]">Provider</div>
          <div className="font-mono text-xs text-[#D4D4D8] mt-2 truncate">
            {binary?.installed ? binary.version ?? "cloudflared" : "cloudflared missing"}
          </div>
        </div>
      </div>

      {/* Active Tunnel Card */}
      {tunnel?.public_url && (
        <div className="bg-[#111114] border border-[#242429] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-[#22C55E] font-medium flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Public HTTPS Tunnel Active
            </div>
            <a
              href={tunnel.public_url}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-sm text-[#38BDF8] hover:underline inline-flex items-center gap-1.5"
            >
              {tunnel.public_url}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA] mr-2 cursor-pointer">
              <input
                type="checkbox"
                checked={tunnel.auto_recover}
                onChange={async (e) => {
                  await api.updatePublicAccessSettings(e.target.checked);
                  await loadAll();
                }}
                className="accent-[#E4E4E7]"
              />
              Auto-recover
            </label>
            <button
              onClick={() => navigator.clipboard.writeText(tunnel.public_url ?? "")}
              className="h-8 px-3 rounded-lg bg-[#18181C] hover:bg-[#242429] text-xs text-[#E4E4E7] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Copy URL
            </button>
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api.restartTunnel();
                  await loadAll();
                } finally {
                  setBusy(false);
                }
              }}
              className="h-8 px-3 rounded-lg bg-[#18181C] hover:bg-[#242429] text-xs text-[#E4E4E7] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" /> Restart
            </button>
            <button
              onClick={handleOpenLogs}
              className="h-8 px-3 rounded-lg bg-[#18181C] hover:bg-[#242429] text-xs text-[#E4E4E7] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5" /> Logs
            </button>
          </div>
        </div>
      )}

      {/* Enable Public Access Form */}
      <form
        onSubmit={handleEnable}
        className="bg-[#111114] border border-[#242429] rounded-xl p-5 space-y-4"
      >
        <div className="text-xs font-medium text-[#F4F4F5] flex items-center gap-2">
          <Radio className="w-4 h-4 text-[#A1A1AA]" />
          Publish Running Application
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs text-[#A1A1AA] mb-1.5">Running Project</label>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-[#242429] text-xs text-[#F4F4F5]"
            >
              {projects.length === 0 ? (
                <option value="">Start/deploy a project first</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.local_url})
                  </option>
                ))
              )}
            </select>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#A1A1AA] h-9 cursor-pointer">
            <input
              type="checkbox"
              checked={makeDefaultRoot}
              onChange={(e) => setMakeDefaultRoot(e.target.checked)}
              className="accent-[#E4E4E7]"
            />
            Serve at root <span className="font-mono text-[#D4D4D8]">/</span> (recommended for React/Vite SPAs)
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy || projects.length === 0 || !binary?.installed}
              className="h-9 px-4 rounded-lg bg-[#F4F4F5] text-[#09090B] text-xs font-medium hover:bg-[#E4E4E7] disabled:opacity-40 cursor-pointer"
            >
              {busy ? "Starting Tunnel..." : "Enable Public Access"}
            </button>
          </div>
        </div>
      </form>

      {/* Published Projects Table */}
      <div className="bg-[#111114] border border-[#242429] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#141418] border-b border-[#242429] text-[#71717A] uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4 font-medium">Project</th>
                <th className="py-3 px-4 font-medium">Route</th>
                <th className="py-3 px-4 font-medium">Public URL</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E24]">
              {(status?.published_projects ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#71717A]">
                    No applications published yet.
                  </td>
                </tr>
              ) : (
                status!.published_projects.map((p) => (
                  <tr key={p.project_id} className="hover:bg-[#16161B]">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#F4F4F5]">{p.project_name}</div>
                      <div className="font-mono text-[10px] text-[#71717A]">{p.local_url}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[#D4D4D8]">{p.route_path}</td>
                    <td className="py-3 px-4 font-mono">
                      {p.public_url ? (
                        <a
                          href={p.public_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#38BDF8] hover:underline inline-flex items-center gap-1"
                        >
                          {p.public_url}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-[#71717A]">Inactive</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                          p.enabled
                            ? "bg-[#122619] text-[#22C55E]"
                            : "bg-[#18181C] text-[#A1A1AA]"
                        }`}
                      >
                        {p.enabled ? "published" : "disabled"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {p.enabled && (
                        <button
                          onClick={async () => {
                            await api.disablePublicAccess(p.project_id);
                            await loadAll();
                          }}
                          title="Disable Public Access"
                          className="p-1.5 rounded bg-[#18181C] hover:bg-[#2A1517] text-[#A1A1AA] hover:text-[#FCA5A5] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tunnel Logs */}
      {showLogs && (
        <div className="bg-[#111114] border border-[#242429] rounded-xl overflow-hidden animate-view-enter">
          <div className="h-10 px-4 border-b border-[#242429] flex items-center justify-between">
            <span className="font-mono text-xs text-[#F4F4F5]">cloudflared Tunnel Logs</span>
            <button
              onClick={() => setShowLogs(false)}
              className="p-1 text-[#71717A] hover:text-[#F4F4F5] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <pre className="p-4 max-h-64 overflow-y-auto font-mono text-[11px] text-[#D4D4D8] bg-[#09090B]">
            {logs.length > 0 ? logs.join("\n") : "No tunnel log lines yet."}
          </pre>
        </div>
      )}
    </div>
  );
}

