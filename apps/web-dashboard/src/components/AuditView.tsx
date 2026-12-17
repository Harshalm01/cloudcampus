import { useEffect, useState } from "react";
import { RefreshCw, Shield, Trash2 } from "lucide-react";
import { MagneticButton, StatusBadge, SurfacePanel } from "../design-system/primitives";
import { api } from "../lib/api";
import type { AuditLogItem } from "../types/system";

export function AuditView() {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await api.auditLogs(100);
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleDeleteOne(id: string) {
    await api.deleteAuditLog(id);
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleClearAll() {
    if (!window.confirm("Clear all audit log entries? This action cannot be undone.")) return;
    await api.clearAuditLogs();
    await load();
  }

  const filtered = items.filter(
    (item) =>
      item.action.toLowerCase().includes(query.toLowerCase()) ||
      item.actor.toLowerCase().includes(query.toLowerCase()) ||
      (item.details ?? "").toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="space-y-4 animate-view-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter audit events..."
          className="w-full sm:w-72 h-9 px-3 rounded-xl bg-[#0D0D10] border border-white/10 text-xs text-[#F5F3EE] placeholder-[#71717A] focus:outline-none focus:border-white/25"
        />
        <div className="flex items-center gap-2 self-start">
          <MagneticButton
            variant="danger"
            disabled={items.length === 0}
            onClick={handleClearAll}
            className="h-9 px-3 rounded-xl text-xs inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All
          </MagneticButton>
          <MagneticButton
            variant="secondary"
            onClick={load}
            className="h-9 px-3 rounded-xl text-xs inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </MagneticButton>
        </div>
      </div>

      <SurfacePanel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#111116] border-b border-white/[0.08] text-[#71717A] uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-4 font-medium">Actor</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Details</th>
                <th className="py-3 px-4 font-medium">Timestamp</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#71717A]">
                    <Shield className="w-5 h-5 mx-auto mb-2 opacity-60" />
                    {loading ? "Loading audit trail..." : "No audit events recorded."}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3 px-4 font-mono text-[#F5F3EE]">{item.action}</td>
                    <td className="py-3 px-4 text-[#B8B2A6]">{item.actor}</td>
                    <td className="py-3 px-4">
                      <StatusBadge
                        tone={item.status === "success" ? "mint" : "danger"}
                        label={item.status}
                      />
                    </td>
                    <td className="py-3 px-4 text-[#B8B2A6] max-w-xs truncate">
                      {item.details ?? "—"}
                    </td>
                    <td className="py-3 px-4 font-mono text-[#71717A] whitespace-nowrap">
                      {item.created_at ? new Date(item.created_at).toLocaleString() : "—"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleDeleteOne(item.id)}
                        title="Delete log entry"
                        className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-[#2B171B] text-[#71717A] hover:text-[#FCA5A5] transition-colors cursor-pointer"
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
      </SurfacePanel>
    </div>
  );
}
