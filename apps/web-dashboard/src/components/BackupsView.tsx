import { useCallback, useEffect, useState } from "react";
import { Archive, HardDrive, RotateCcw, ShieldCheck } from "lucide-react";
import { MagneticButton, StatusBadge, SurfacePanel } from "../design-system/primitives";
import { api } from "../lib/api";
import { formatBytes } from "../lib/format";
import type { BackupItem, StorageOverview } from "../types/system";

export function BackupsView() {
  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [storage, setStorage] = useState<StorageOverview | null>(null);
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    const [bRes, sRes] = await Promise.all([api.backups(), api.storageOverview()]);
    setBackups(bRes.items);
    setStorage(sRes);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#B8B2A6]">
          Local recovery snapshots for platform SQLite metadata and PostgreSQL volumes, verified with SHA-256.
        </p>
        <MagneticButton
          variant="primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await api.backupPlatform();
              await loadAll();
            } finally {
              setBusy(false);
            }
          }}
          className="h-9 px-4 rounded-xl text-xs inline-flex items-center gap-1.5"
        >
          <Archive className="w-3.5 h-3.5" />
          {busy ? "Snapshotting..." : "Create Metadata Snapshot"}
        </MagneticButton>
      </div>

      {storage && (
        <SurfacePanel className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <span className="text-xs font-medium text-[#F5F3EE] flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[#D4AF37]" />
              Local Storage Vault ({storage.data_dir})
            </span>
            <span className="font-mono text-xs text-[#34D399]">
              Total: {formatBytes(storage.total_bytes)}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              ["Projects", storage.breakdown.projects_bytes],
              ["DB Volumes", storage.breakdown.volumes_bytes],
              ["Backups", storage.breakdown.backups_bytes],
              ["Logs", storage.breakdown.logs_bytes],
              ["Metadata DB", storage.breakdown.metadata_db_bytes],
            ].map(([label, bytes]) => (
              <div key={String(label)} className="rounded-xl bg-[#09090D] border border-white/[0.06] px-3 py-2.5">
                <div className="text-[11px] text-[#71717A]">{label}</div>
                <div className="font-mono text-xs text-[#F5F3EE] mt-1 tabular-nums">
                  {formatBytes(Number(bytes))}
                </div>
              </div>
            ))}
          </div>
        </SurfacePanel>
      )}

      <SurfacePanel className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
          <span className="font-display text-sm font-semibold text-[#F5F3EE]">Recovery Timeline</span>
          <StatusBadge tone="mint" label="Local Encrypted & Verified" />
        </div>
        <div className="divide-y divide-white/[0.06]">
          {backups.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#71717A]">
              No recovery snapshots created yet.
            </div>
          ) : (
            backups.map((b) => (
              <div key={b.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.02]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#34D399]" />
                    <span className="font-mono text-xs text-[#F5F3EE]">{b.target_name}</span>
                    <StatusBadge tone="neutral" label={b.target_type} />
                  </div>
                  <div className="font-mono text-[10px] text-[#71717A]">
                    SHA-256: {b.checksum_sha256.slice(0, 24)}… • {formatBytes(b.size_bytes)} •{" "}
                    {b.created_at ? new Date(b.created_at).toLocaleString() : "—"}
                  </div>
                </div>
                {b.target_type === "database" && (
                  <MagneticButton
                    variant="secondary"
                    onClick={async () => {
                      if (window.confirm(`Restore database '${b.target_name}' from this snapshot?`)) {
                        await api.restoreBackup(b.id);
                        await loadAll();
                      }
                    }}
                    className="h-8 px-3 rounded-lg text-xs inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restore
                  </MagneticButton>
                )}
              </div>
            ))
          )}
        </div>
      </SurfacePanel>
    </div>
  );
}

