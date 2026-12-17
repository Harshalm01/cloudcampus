import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Box,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  HardDrive,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Terminal,
  Wrench,
} from "lucide-react";
import {
  api,
  type InstallJobState,
  type ReadinessReport,
  type SetupDependencyItem,
} from "../lib/api";

interface SetupWizardProps {
  initialReport: ReadinessReport;
  initialJob: InstallJobState;
  onUnlocked: () => void;
}

function StatusPill({ status, mandatory }: { status: string; mandatory: boolean }) {
  if (status === "ready") {
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
        Ready
      </span>
    );
  }
  if (status === "installing") {
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono border border-cyan-400/30 bg-cyan-400/10 text-cyan-300 inline-flex items-center gap-1">
        <Loader2 className="w-3 h-3 animate-spin" />
        Installing
      </span>
    );
  }
  if (status === "restart_required") {
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono border border-amber-300/30 bg-amber-300/10 text-amber-200">
        Restart Required
      </span>
    );
  }
  if (status === "skipped" || (!mandatory && status === "optional_missing")) {
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono border border-white/10 bg-white/5 text-zinc-400">
        {status === "skipped" ? "Skipped" : "Optional"}
      </span>
    );
  }
  return (
    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono border border-rose-400/30 bg-rose-400/10 text-rose-300">
      {status === "not_running" ? "Not Running" : status === "outdated" ? "Outdated" : "Missing"}
    </span>
  );
}

function categoryIcon(category: string) {
  if (category === "host") return HardDrive;
  if (category === "container") return Box;
  if (category === "runtime") return Cpu;
  return Wrench;
}

export function SetupWizard({ initialReport, initialJob, onUnlocked }: SetupWizardProps) {
  const [report, setReport] = useState<ReadinessReport>(initialReport);
  const [job, setJob] = useState<InstallJobState>(initialJob);
  const [scanning, setScanning] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runScan = useCallback(async () => {
    setScanning(true);
    setError(null);
    try {
      const res = await api.setupScan();
      setReport(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to scan environment.");
    } finally {
      setScanning(false);
    }
  }, []);

  // Poll install job when running
  useEffect(() => {
    if (!job.running) return;
    const timer = setInterval(async () => {
      try {
        const nextJob = await api.setupInstallStatus();
        setJob(nextJob);
        if (!nextJob.running) {
          await runScan();
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [job.running, runScan]);

  async function installMissing(targetIds?: string[]) {
    setError(null);
    setShowLogs(true);
    try {
      const nextJob = await api.setupInstall(targetIds, false);
      setJob(nextJob);
      if (!nextJob.running) {
        await runScan();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start installation.");
    }
  }

  async function skipOptional(dep: SetupDependencyItem) {
    try {
      await api.setupSkipOptional(dep.id, dep.status !== "skipped");
      await runScan();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update optional dependency.");
    }
  }

  async function finishSetup() {
    setUnlocking(true);
    setError(null);
    try {
      await api.setupComplete();
      onUnlocked();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Mandatory requirements are not ready yet.");
    } finally {
      setUnlocking(false);
    }
  }

  const mandatoryDeps = report.dependencies.filter((d) => d.mandatory);
  const optionalDeps = report.dependencies.filter((d) => !d.mandatory);
  const missingMandatory = mandatoryDeps.filter((d) => !d.healthy);

  return (
    <div className="min-h-screen bg-[#070709] text-[#f5f3ee] px-4 sm:px-6 py-10 flex items-center justify-center">
      <div className="w-full max-w-4xl space-y-6 animate-view-enter">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-emerald-400">
              <Terminal className="w-3.5 h-3.5" />
              First-Launch Environment Readiness
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">
              CAMPUS CLOUD Desktop Setup
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400">
              {report.os.system} {report.os.release} ({report.os.arch}) ·{" "}
              {report.mandatory_passed
                ? "All mandatory requirements are verified and ready."
                : `${missingMandatory.length} mandatory requirement(s) need attention before unlocking the dashboard.`}
            </p>
          </div>

          <button
            type="button"
            onClick={runScan}
            disabled={scanning || job.running}
            className="h-9 px-4 rounded-xl border border-white/12 bg-[#0d0d12] text-xs font-medium text-zinc-200 hover:border-white/25 inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? "animate-spin" : ""}`} />
            {scanning ? "Scanning..." : "Re-check Environment"}
          </button>
        </div>

        {/* Restart Required Banner */}
        {(report.pending_reboot || job.restart_required) && (
          <div className="p-4 rounded-2xl border border-amber-300/30 bg-amber-300/8 flex items-start gap-3">
            <RotateCcw className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <div className="font-medium text-amber-200">Windows Restart Required</div>
              <p className="text-zinc-300 leading-relaxed">
                A recently installed component (such as WSL2 or Docker Desktop) requires a Windows restart.
                Your setup progress is saved—restart Windows, reopen CAMPUS CLOUD Desktop, and setup will resume automatically.
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-2xl border border-rose-400/30 bg-rose-400/10 flex items-start gap-3 text-xs text-rose-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
            <span>{error}</span>
          </div>
        )}

        {/* Mandatory Dependencies */}
        <div className="rounded-2xl border border-white/10 bg-[#0d0d12] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#f5f3ee]">
                Mandatory Infrastructure Requirements
              </h2>
              <p className="text-xs text-zinc-400">
                Required for local builds, container execution, and Core Agent storage.
              </p>
            </div>

            {!report.mandatory_passed && (
              <button
                type="button"
                onClick={() => installMissing()}
                disabled={job.running}
                className="h-9 px-4 rounded-xl bg-emerald-400 text-zinc-950 text-xs font-semibold hover:bg-emerald-300 transition-colors inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer shrink-0"
              >
                {job.running ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                {job.running ? "Installing..." : "Install All Missing Requirements"}
              </button>
            )}
          </div>

          <div className="divide-y divide-white/8">
            {mandatoryDeps.map((dep) => {
              const Icon = categoryIcon(dep.category);
              const effectiveStatus =
                job.running && job.current_dependency === dep.id ? "installing" : dep.status;
              return (
                <div key={dep.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-xl border border-white/10 bg-[#14141a] shrink-0">
                      <Icon className="w-4 h-4 text-zinc-300" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#f5f3ee]">{dep.name}</span>
                        <StatusPill status={effectiveStatus} mandatory={dep.mandatory} />
                        {dep.installed_version && (
                          <span className="text-[11px] font-mono text-zinc-500">
                            v{dep.installed_version}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400">{dep.description}</p>
                      {dep.error && (
                        <p className="text-xs text-rose-300 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          {dep.error}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!dep.healthy && dep.install_method !== "manual" && dep.install_method !== "builtin" && (
                      <button
                        type="button"
                        onClick={() => installMissing([dep.id])}
                        disabled={job.running}
                        className="h-8 px-3 rounded-lg border border-white/12 text-xs text-zinc-200 hover:border-white/25 cursor-pointer disabled:opacity-50"
                      >
                        {dep.status === "not_running" ? "Start" : "Install / Retry"}
                      </button>
                    )}
                    {!dep.healthy && (
                      <a
                        href={dep.official_url}
                        target="_blank"
                        rel="noreferrer"
                        className="h-8 px-2.5 rounded-lg border border-white/10 text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1"
                      >
                        Docs <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Optional Development Tooling */}
        <div className="rounded-2xl border border-white/10 bg-[#0d0d12] p-5 space-y-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#f5f3ee]">
              Optional Developer &amp; Networking Tools
            </h2>
            <p className="text-xs text-zinc-400">
              Skip any tools you do not need right now; you can install or repair them later in Settings.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {optionalDeps.map((dep) => (
              <div
                key={dep.id}
                className="p-3.5 rounded-xl border border-white/8 bg-[#121218] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#f5f3ee] truncate">{dep.name}</span>
                    <StatusPill status={dep.status} mandatory={false} />
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500 mt-0.5 truncate">
                    {dep.installed_version ? `v${dep.installed_version}` : dep.winget_id ?? "Optional"}
                  </div>
                </div>
                {!dep.healthy && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => installMissing([dep.id])}
                      disabled={job.running}
                      className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] text-zinc-200 cursor-pointer"
                    >
                      Install
                    </button>
                    <button
                      type="button"
                      onClick={() => skipOptional(dep)}
                      className="px-2 py-1 rounded-lg text-[11px] text-zinc-400 hover:text-white cursor-pointer"
                    >
                      {dep.status === "skipped" ? "Unskip" : "Skip"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Live Installation Logs */}
        {(showLogs || job.logs.length > 0) && (
          <div className="rounded-2xl border border-white/10 bg-[#0b0b0f] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/8 flex items-center justify-between text-xs font-mono text-zinc-400">
              <span>
                Installation Logs{" "}
                {job.running ? `(Step ${job.step_index}/${job.total_steps})` : ""}
              </span>
              <button
                type="button"
                onClick={() => setShowLogs((v) => !v)}
                className="text-zinc-500 hover:text-white cursor-pointer"
              >
                {showLogs ? "Hide" : "Show"}
              </button>
            </div>
            {showLogs && (
              <pre className="p-4 text-[11px] font-mono text-zinc-300 max-h-52 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                {job.logs.length > 0 ? job.logs.join("\n") : "Waiting for output..."}
              </pre>
            )}
          </div>
        )}

        {/* Footer Unlock CTA */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <div className="text-xs text-zinc-400 flex items-center gap-2">
            {report.mandatory_passed ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-300 font-medium">
                  Environment verified. Ready to launch CAMPUS CLOUD Desktop.
                </span>
              </>
            ) : (
              <span>Dashboard remains locked until all mandatory requirements are Ready.</span>
            )}
          </div>

          <button
            type="button"
            onClick={finishSetup}
            disabled={!report.mandatory_passed || unlocking || job.running}
            className="h-10 px-5 rounded-xl bg-[#f5f3ee] text-zinc-950 text-sm font-semibold hover:bg-white transition-colors inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer"
          >
            {unlocking ? "Initializing Core Agent..." : "Launch CAMPUS CLOUD Dashboard"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

