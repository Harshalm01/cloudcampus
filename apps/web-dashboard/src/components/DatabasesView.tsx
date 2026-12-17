import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Archive,
  Copy,
  Database,
  HardDrive,
  KeyRound,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { formatBytes } from "../lib/format";
import type { BackupItem, DatabaseItem, StorageOverview } from "../types/system";

export function DatabasesView() {
  const [databases, setDatabases] = useState<DatabaseItem[]>([]);
  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [storage, setStorage] = useState<StorageOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create form
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [dbName, setDbName] = useState("appdb");
  const [username, setUsername] = useState("campususer");
  const [creating, setCreating] = useState(false);

  // Revealed connection string modal
  const [connInfo, setConnInfo] = useState<{
    name: string;
    connection_string: string;
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dbRes, bkpRes, stRes] = await Promise.all([
        api.databases(),
        api.backups(),
        api.storageOverview(),
      ]);
      setDatabases(dbRes.items);
      setBackups(bkpRes.items);
      setStorage(stRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load database state.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      await api.createDatabase({
        name: name.trim(),
        db_name: dbName.trim(),
        username: username.trim(),
      });
      setName("");
      setShowCreate(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to provision PostgreSQL.");
    } finally {
      setCreating(false);
    }
  }

  async function revealConnection(dbItem: DatabaseItem) {
    setError(null);
    try {
      const res = await api.databaseConnection(dbItem.id);
      setConnInfo({ name: dbItem.name, connection_string: res.connection_string });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to read connection string.");
    }
  }

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#A1A1AA]">
          Provision local PostgreSQL 16 instances with encrypted credentials, persistent volumes, and local backups.
        </p>
        <div className="flex items-center gap-2">
          <button
            onClick={async () => {
              await api.backupPlatform();
              await loadAll();
            }}
            className="h-9 px-3 rounded-lg bg-[#111114] border border-[#242429] hover:border-[#34343C] text-xs text-[#E4E4E7] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5" />
            Backup Metadata
          </button>
          <button
            onClick={() => setShowCreate((v) => !v)}
            className="h-9 px-3.5 rounded-lg bg-[#F4F4F5] text-[#09090B] text-xs font-medium hover:bg-[#E4E4E7] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New PostgreSQL
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-[#1C1214] border border-[#4C1D24] text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {/* Create Database Form */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-[#111114] border border-[#242429] rounded-xl p-5 space-y-4 animate-view-enter"
        >
          <div className="flex items-center justify-between border-b border-[#242429] pb-3">
            <h2 className="text-sm font-medium text-[#F4F4F5]">Provision PostgreSQL 16</h2>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="p-1 text-[#71717A] hover:text-[#F4F4F5] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1.5">Instance Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="campus-db"
                className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-[#242429] text-xs text-[#F4F4F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1.5">Database Name</label>
              <input
                required
                value={dbName}
                onChange={(e) => setDbName(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-[#242429] font-mono text-xs text-[#F4F4F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1.5">Username</label>
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-[#242429] font-mono text-xs text-[#F4F4F5]"
              />
            </div>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-[#71717A]">
              A random password is generated and encrypted at rest.
            </span>
            <button
              type="submit"
              disabled={creating}
              className="h-9 px-4 rounded-lg bg-[#F4F4F5] text-[#09090B] text-xs font-medium hover:bg-[#E4E4E7] disabled:opacity-50 cursor-pointer"
            >
              {creating ? "Provisioning..." : "Create Database"}
            </button>
          </div>
        </form>
      )}

      {/* Storage Overview Strip */}
      {storage && (
        <div className="bg-[#111114] border border-[#242429] rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-xs font-medium text-[#F4F4F5] flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[#A1A1AA]" />
              Local Platform Storage ({storage.data_dir})
            </h3>
            <span className="font-mono text-xs text-[#E4E4E7]">
              Total: {formatBytes(storage.total_bytes)}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {[
              ["Projects", storage.breakdown.projects_bytes],
              ["DB Volumes", storage.breakdown.volumes_bytes],
              ["Backups", storage.breakdown.backups_bytes],
              ["Logs", storage.breakdown.logs_bytes],
              ["Metadata DB", storage.breakdown.metadata_db_bytes],
            ].map(([label, bytes]) => (
              <div
                key={String(label)}
                className="bg-[#09090B] border border-[#1E1E24] rounded-lg px-3 py-2.5"
              >
                <div className="text-[11px] text-[#71717A]">{label}</div>
                <div className="font-mono text-xs text-[#F4F4F5] mt-1 tabular-nums">
                  {formatBytes(Number(bytes))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Databases Table */}
      <div className="bg-[#111114] border border-[#242429] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#141418] border-b border-[#242429] text-[#71717A] uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4 font-medium">Database</th>
                <th className="py-3 px-4 font-medium">Engine</th>
                <th className="py-3 px-4 font-medium">Port</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E24]">
              {databases.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#71717A]">
                    <Database className="w-5 h-5 mx-auto mb-2 opacity-60" />
                    {loading ? "Loading databases..." : "No PostgreSQL instances provisioned yet."}
                  </td>
                </tr>
              ) : (
                databases.map((d) => {
                  const running = d.status === "running";
                  return (
                    <tr key={d.id} className="hover:bg-[#16161B] transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#F4F4F5]">{d.name}</div>
                        <div className="font-mono text-[10px] text-[#71717A]">
                          {d.username}@{d.db_name}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#A1A1AA]">
                        {d.engine} {d.version}
                      </td>
                      <td className="py-3 px-4 font-mono text-[#F4F4F5]">127.0.0.1:{d.port}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded font-mono text-[10px] ${
                            running
                              ? "bg-[#122619] text-[#22C55E]"
                              : "bg-[#18181C] text-[#A1A1AA]"
                          }`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                        <button
                          onClick={() => revealConnection(d)}
                          title="Connection String"
                          className="p-1.5 rounded bg-[#18181C] hover:bg-[#242429] text-[#38BDF8] cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={async () => {
                            await api.backupDatabase(d.id);
                            await loadAll();
                          }}
                          title="Backup SQL"
                          className="p-1.5 rounded bg-[#18181C] hover:bg-[#242429] text-[#E4E4E7] cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        {!running ? (
                          <button
                            onClick={async () => {
                              await api.startDatabase(d.id);
                              await loadAll();
                            }}
                            title="Start"
                            className="p-1.5 rounded bg-[#18181C] hover:bg-[#242429] text-[#22C55E] cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            onClick={async () => {
                              await api.stopDatabase(d.id);
                              await loadAll();
                            }}
                            title="Stop"
                            className="p-1.5 rounded bg-[#18181C] hover:bg-[#242429] text-[#FCA5A5] cursor-pointer"
                          >
                            <Square className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={async () => {
                            await api.deleteDatabase(d.id);
                            await loadAll();
                          }}
                          title="Delete"
                          className="p-1.5 rounded bg-[#18181C] hover:bg-[#2A1517] text-[#A1A1AA] hover:text-[#FCA5A5] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {/* Backups History */}
      <div className="bg-[#111114] border border-[#242429] rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#242429] text-xs font-medium text-[#F4F4F5]">
          Local Backup History
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#141418] border-b border-[#242429] text-[#71717A] uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Target</th>
                <th className="py-2.5 px-4 font-medium">Type</th>
                <th className="py-2.5 px-4 font-medium">Size</th>
                <th className="py-2.5 px-4 font-medium">SHA-256</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E24]">
              {backups.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#71717A]">
                    No local backups created yet.
                  </td>
                </tr>
              ) : (
                backups.map((b) => (
                  <tr key={b.id} className="hover:bg-[#16161B]">
                    <td className="py-2.5 px-4 font-mono text-[#F4F4F5]">{b.target_name}</td>
                    <td className="py-2.5 px-4 text-[#A1A1AA]">{b.target_type}</td>
                    <td className="py-2.5 px-4 font-mono text-[#D4D4D8]">
                      {formatBytes(b.size_bytes)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[10px] text-[#71717A]">
                      {b.checksum_sha256.slice(0, 16)}…
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {b.target_type === "database" && (
                        <button
                          onClick={async () => {
                            await api.restoreBackup(b.id);
                            await loadAll();
                          }}
                          className="h-7 px-2.5 rounded bg-[#18181C] hover:bg-[#242429] text-[11px] text-[#E4E4E7] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> Restore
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

      {/* Connection String Modal */}
      {connInfo && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setConnInfo(null)}
        >
          <div
            className="w-full max-w-lg bg-[#111114] border border-[#2C2C34] rounded-xl p-5 space-y-3 animate-view-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-[#F4F4F5]">
                Connection String — {connInfo.name}
              </h3>
              <button
                onClick={() => setConnInfo(null)}
                className="p-1 text-[#71717A] hover:text-[#F4F4F5] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded-lg bg-[#09090B] border border-[#242429] font-mono text-xs text-[#38BDF8] break-all">
              {connInfo.connection_string}
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => navigator.clipboard.writeText(connInfo.connection_string)}
                className="h-8 px-3 rounded bg-[#F4F4F5] text-[#09090B] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copy URI
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

