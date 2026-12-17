import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  Wrench,
} from "lucide-react";
import { StatusBadge, SurfacePanel } from "../design-system/primitives";
import {
  api,
  type InstallJobState,
  type ReadinessReport,
} from "../lib/api";

export function EnvironmentManagerView() {
  const [report, setReport] = useState<ReadinessReport | null>(null);
  const [job, setJob] = useState<InstallJobState | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await api.setupStatus();
      setReport(res.report);
      setJob(res.install_job);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load environment status.");
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (!job?.running) return;
    const t = setInterval(async () => {
      try {
        const next = await api.setupInstallStatus();
        setJob(next);
        if (!next.running) {
          const scan = await api.setupScan();
          setReport(scan.report);
        }
      } catch {
        // ignore transient poll error
      }
    }, 1500);
    return () => clearInterval(t);
  }, [job?.running]);

  async function recheck() {
    setScanning(true);
    setError(null);
    try {
      const res = await api.setupScan();
      setReport(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Environment scan failed.");
    } finally {
      setScanning(false);
    }
  }

  async function installDep(ids?: string[]) {
    setError(null);
    try {
      const next = await api.setupInstall(ids, true);
      setJob(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start installer.");
    }
  }

  if (!report) {
    return (
      <SurfacePanel className="p-6 text-xs font-mono text-[#71717A]">
        {error ?? "Scanning host environment..."}
      </SurfacePanel>
    );
  }

  return (
    <div className="space-y-4 animate-view-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#F5F3EE] flex items-center gap-2">
            <Wrench className="w-4 h-4 text-[#34D399]" />
            Environment &amp; Dependency Manager
          </h2>
          <p className="text-xs text-[#71717A] mt-0.5">
            {report.os.system} {report.os.release} ({report.os.arch}) · WinGet{" "}
            {report.winget_available ? "Available" : "Unavailable"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!report.mandatory_passed && (
            <button
              type="button"
              onClick={() => installDep()}
              disabled={Boolean(job?.running)}
              className="h-8 px-3 rounded-lg bg-[#34D399] text-[#070709] text-xs font-semibold hover:bg-[#6EE7B7] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {job?.running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              Install Missing Mandatory
            </button>
          )}
          <button
            type="button"
            onClick={recheck}
            disabled={scanning}
            className="h-8 px-3 rounded-lg border border-white/10 bg-[#131318] text-xs text-zinc-200 hover:border-white/25 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? "animate-spin" : ""}`} />
            {scanning ? "Scanning..." : "Re-scan"}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-rose-400/30 bg-rose-400/10 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <SurfacePanel className="overflow-hidden">
        <div className="grid grid-cols-12 px-4 py-2 border-b border-white/[0.08] text-[10px] font-mono uppercase tracking-wider text-[#71717A] bg-[#0B0B0E]">
          <div className="col-span-4">Component</div>
          <div className="col-span-2">Type</div>
          <div className="col-span-2">Version</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-2 text-right">Action</div>
        </div>
        <div className="divide-y divide-white/[0.06]">
          {report.dependencies.map((dep) => (
            <div
              key={dep.id}
              className="grid grid-cols-12 items-center px-4 py-2.5 text-xs hover:bg-white/[0.02]"
            >
              <div className="col-span-4 pr-3 min-w-0">
                <div className="font-medium text-[#F5F3EE] truncate">{dep.name}</div>
                <div className="text-[11px] font-mono text-[#71717A] truncate">
                  {dep.executable_path ?? dep.error ?? dep.description}
                </div>
              </div>
              <div className="col-span-2 font-mono text-[11px] text-zinc-400">
                {dep.mandatory ? "Mandatory" : "Optional"}
              </div>
              <div className="col-span-2 font-mono text-[11px] text-zinc-300">
                {dep.installed_version ? `v${dep.installed_version}` : "—"}
              </div>
              <div className="col-span-2">
                <StatusBadge
                  tone={dep.healthy ? "mint" : dep.mandatory ? "danger" : "neutral"}
                  label={dep.healthy ? "Ready" : dep.status.replace("_", " ")}
                />
              </div>
              <div className="col-span-2 flex items-center justify-end gap-1.5">
                {!dep.healthy && dep.install_method !== "manual" && dep.install_method !== "builtin" ? (
                  <button
                    type="button"
                    onClick={() => installDep([dep.id])}
                    disabled={Boolean(job?.running)}
                    className="h-7 px-2.5 rounded-md bg-white/8 hover:bg-white/15 text-[11px] text-zinc-200 cursor-pointer"
                  >
                    {dep.status === "not_running" ? "Start" : "Install"}
                  </button>
                ) : dep.healthy ? (
                  <CheckCircle2 className="w-4 h-4 text-[#34D399]" />
                ) : null}
                <a
                  href={dep.official_url}
                  target="_blank"
                  rel="noreferrer"
                  className="p-1.5 rounded-md text-zinc-400 hover:text-white"
                  title="Official documentation"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </SurfacePanel>

      {job && job.logs.length > 0 && (
        <SurfacePanel className="overflow-hidden">
          <div className="px-4 py-2 border-b border-white/[0.08] text-[11px] font-mono text-zinc-400 flex justify-between">
            <span>Installer Output</span>
            <span>{job.running ? `Step ${job.step_index}/${job.total_steps}` : "Completed"}</span>
          </div>
          <pre className="p-3 text-[11px] font-mono text-zinc-300 max-h-48 overflow-y-auto whitespace-pre-wrap">
            {job.logs.join("\n")}
          </pre>
        </SurfacePanel>
      )}
    </div>
  );
}

