import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ExternalLink, Globe, Play, Plus, Radio, Square, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import type { DomainItem, NetworkingStatus, ProjectItem } from "../types/system";
import { PublicAccessView } from "./PublicAccessView";

export function NetworkingView() {
  const [mode, setMode] = useState<"local" | "public">("local");
  const [status, setStatus] = useState<NetworkingStatus | null>(null);
  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [hostname, setHostname] = useState("");
  const [tlsEnabled, setTlsEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [st, doms, projs] = await Promise.all([
        api.networkingStatus(),
        api.domains(),
        api.projects(),
      ]);
      setStatus(st);
      setDomains(doms.items);
      const deployable = projs.items.filter((p) => p.assigned_port !== null);
      setProjects(deployable);
      if (deployable.length > 0 && !selectedProjectId) {
        setSelectedProjectId(deployable[0].id);
        setHostname(`${deployable[0].slug}.localhost`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load networking status.");
    }
  }, [selectedProjectId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleAddRoute(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.createDomain({
        project_id: selectedProjectId,
        hostname: hostname.trim(),
        tls_enabled: tlsEnabled,
      });
      setHostname("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create route.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Hosting Mode Switcher: Local / LAN vs Public Access */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#111114] border border-[#242429] rounded-xl p-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode("local")}
            className={`h-8 px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              mode === "local"
                ? "bg-[#1C1C22] text-[#F4F4F5] border border-[#34343C]"
                : "text-[#A1A1AA] hover:text-[#F4F4F5] border border-transparent"
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Local / LAN Access
          </button>
          <button
            type="button"
            onClick={() => setMode("public")}
            className={`h-8 px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              mode === "public"
                ? "bg-[#1C1C22] text-[#F4F4F5] border border-[#34343C]"
                : "text-[#A1A1AA] hover:text-[#F4F4F5] border border-transparent"
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            Public Access (Internet)
          </button>
        </div>
        <span className="text-[11px] font-mono text-[#71717A] px-2">
          {mode === "local" ? "Caddy *.localhost & LAN" : "Cloudflare Quick Tunnel"}
        </span>
      </div>

      {mode === "public" ? (
        <PublicAccessView />
      ) : (
        <>
      {/* Interactive Traffic Flow Topology */}
      <div className="cc-surface rounded-2xl p-5">
        <div className="text-[11px] font-mono uppercase tracking-wider text-[#B8B2A6] mb-4">
          Live Traffic Flow Topology
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-center text-center text-xs">
          {[
            ["Visitor", "Browser / Client", "#F5F3EE"],
            ["Edge Entry", status?.lan_access_enabled ? status.lan_ip : "127.0.0.1", "#38BDF8"],
            ["Reverse Proxy", status?.proxy_running ? "Caddy Active" : "Caddy Standby", status?.proxy_running ? "#34D399" : "#71717A"],
            ["Route Table", `${domains.length} .localhost`, "#D4AF37"],
            ["Containers", `${projects.length} Apps`, "#A3E635"],
          ].map(([title, sub, color]) => (
            <div key={title} className="rounded-xl bg-[#09090D] border border-white/[0.07] p-3 space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider" style={{ color }}>
                {title}
              </div>
              <div className="font-mono text-[11px] text-[#F5F3EE] truncate">{sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Reverse Proxy & LAN Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#111114] border border-[#242429] rounded-xl p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#F4F4F5] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#A1A1AA]" />
              Caddy Local Reverse Proxy
            </div>
            <p className="text-[11px] text-[#71717A]">
              Routes clean <span className="font-mono text-[#D4D4D8]">*.localhost</span> URLs to your deployed containers.
            </p>
            <div className="pt-1 font-mono text-[11px]">
              Status:{" "}
              <span className={status?.proxy_running ? "text-[#22C55E]" : "text-[#A1A1AA]"}>
                {status?.proxy_running ? "Running (ports 80/443)" : "Stopped"}
              </span>
            </div>
          </div>

          {status?.proxy_running ? (
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api.stopProxy();
                  await loadAll();
                } finally {
                  setBusy(false);
                }
              }}
              className="h-9 px-3.5 rounded-lg bg-[#1C1214] border border-[#4C1D24] text-xs text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Square className="w-3.5 h-3.5" /> Stop Proxy
            </button>
          ) : (
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  await api.startProxy();
                  await loadAll();
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Failed to start Caddy proxy.");
                } finally {
                  setBusy(false);
                }
              }}
              className="h-9 px-3.5 rounded-lg bg-[#F4F4F5] text-[#09090B] text-xs font-medium hover:bg-[#E4E4E7] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Play className="w-3.5 h-3.5" /> Start Proxy
            </button>
          )}
        </div>

        <div className="bg-[#111114] border border-[#242429] rounded-xl p-5 space-y-2">
          <div className="text-xs font-medium text-[#F4F4F5]">Local &amp; LAN Endpoints</div>
          <div className="space-y-1.5 text-xs font-mono">
            <div className="flex justify-between">
              <span className="text-[#71717A]">Loopback</span>
              <span className="text-[#F4F4F5]">{status?.agent_local_url ?? "http://127.0.0.1:4310"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#71717A]">Host LAN IP</span>
              <span className="text-[#D4D4D8]">{status?.lan_ip ?? "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#71717A]">LAN Access</span>
              <span className={status?.lan_access_enabled ? "text-[#22C55E]" : "text-[#71717A]"}>
                {status?.lan_access_enabled ? status.agent_lan_url : "Disabled (enable in Settings)"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-[#1C1214] border border-[#4C1D24] text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {/* Add Local Route Form */}
      <form
        onSubmit={handleAddRoute}
        className="bg-[#111114] border border-[#242429] rounded-xl p-5 space-y-4"
      >
        <div className="text-xs font-medium text-[#F4F4F5]">Add Local Project Route</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs text-[#A1A1AA] mb-1.5">Deployed Project</label>
            <select
              value={selectedProjectId}
              onChange={(e) => {
                setSelectedProjectId(e.target.value);
                const found = projects.find((p) => p.id === e.target.value);
                if (found) setHostname(`${found.slug}.localhost`);
              }}
              className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-[#242429] text-xs text-[#F4F4F5]"
            >
              {projects.length === 0 ? (
                <option value="">Deploy a project first</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (127.0.0.1:{p.assigned_port})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#A1A1AA] mb-1.5">Local Hostname</label>
            <input
              required
              value={hostname}
              onChange={(e) => setHostname(e.target.value)}
              placeholder="myapp.localhost"
              className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-[#242429] font-mono text-xs text-[#F4F4F5]"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#A1A1AA] cursor-pointer">
              <input
                type="checkbox"
                checked={tlsEnabled}
                onChange={(e) => setTlsEnabled(e.target.checked)}
                className="accent-[#E4E4E7]"
              />
              Local HTTPS
            </label>
            <button
              type="submit"
              disabled={busy || projects.length === 0}
              className="h-9 px-4 rounded-lg bg-[#F4F4F5] text-[#09090B] text-xs font-medium hover:bg-[#E4E4E7] disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Route
            </button>
          </div>
        </div>
      </form>

      {/* Active Routes Table */}
      <div className="bg-[#111114] border border-[#242429] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#141418] border-b border-[#242429] text-[#71717A] uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4 font-medium">Local URL</th>
                <th className="py-3 px-4 font-medium">Target Port</th>
                <th className="py-3 px-4 font-medium">TLS</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E24]">
              {domains.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-[#71717A]">
                    No custom <span className="font-mono">.localhost</span> routes configured yet.
                  </td>
                </tr>
              ) : (
                domains.map((d) => (
                  <tr key={d.id} className="hover:bg-[#16161B]">
                    <td className="py-3 px-4 font-mono">
                      <a
                        href={d.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#38BDF8] hover:underline inline-flex items-center gap-1"
                      >
                        {d.url}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                    <td className="py-3 px-4 font-mono text-[#D4D4D8]">127.0.0.1:{d.target_port}</td>
                    <td className="py-3 px-4 font-mono text-[#A1A1AA]">
                      {d.tls_enabled ? "internal CA" : "HTTP"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={async () => {
                          await api.deleteDomain(d.id);
                          await loadAll();
                        }}
                        className="p-1.5 rounded bg-[#18181C] hover:bg-[#2A1517] text-[#A1A1AA] hover:text-[#FCA5A5] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Generated Caddyfile Preview */}
      {status?.caddyfile && (
        <div className="bg-[#111114] border border-[#242429] rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#242429] text-xs font-medium text-[#A1A1AA]">
            Generated Caddyfile
          </div>
          <pre className="p-4 max-h-56 overflow-y-auto font-mono text-[11px] text-[#D4D4D8] bg-[#09090B]">
            {status.caddyfile}
          </pre>
        </div>
      )}
        </>
      )}
    </div>
  );
}

