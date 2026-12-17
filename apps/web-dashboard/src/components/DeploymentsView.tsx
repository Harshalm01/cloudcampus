import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, ExternalLink, RefreshCw, Rocket, XCircle } from "lucide-react";
import { MagneticButton, StatusBadge, SurfacePanel } from "../design-system/primitives";
import { api } from "../lib/api";
import type { BuildLogItem, DeploymentItem, ProjectItem } from "../types/system";

const STAGES = ["SOURCE", "BUILD", "IMAGE", "CONTAINER", "HEALTH", "ROUTING", "LIVE"] as const;

function activeStageIndex(status: string): number {
  if (status === "queued") return 0;
  if (status === "building") return 2;
  if (status === "starting") return 4;
  if (status === "healthy") return 7;
  return 1;
}

export function DeploymentsView() {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [deployments, setDeployments] = useState<DeploymentItem[]>([]);
  const [selectedDep, setSelectedDep] = useState<DeploymentItem | null>(null);
  const [logs, setLogs] = useState<BuildLogItem[]>([]);

  const loadProjects = useCallback(async () => {
    const res = await api.projects();
    setProjects(res.items);
    if (res.items.length > 0 && !selectedId) {
      setSelectedId(res.items[0].id);
    }
  }, [selectedId]);

  const loadDeployments = useCallback(async (pid: string) => {
    if (!pid) return;
    const res = await api.projectDeployments(pid);
    setDeployments(res.items);
    if (res.items.length > 0) {
      const first = res.items[0];
      setSelectedDep(first);
      const l = await api.deploymentLogs(pid, first.id);
      setLogs(l.items);
    } else {
      setSelectedDep(null);
      setLogs([]);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (selectedId) loadDeployments(selectedId);
  }, [selectedId, loadDeployments]);

  const currentProject = projects.find((p) => p.id === selectedId) ?? null;
  const stageIdx = selectedDep ? activeStageIndex(selectedDep.status) : -1;

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="h-9 px-3 rounded-xl bg-[#0D0D10] border border-white/10 text-xs text-[#F5F3EE]"
          >
            {projects.length === 0 ? (
              <option value="">No projects imported yet</option>
            ) : (
              projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.detected_framework})
                </option>
              ))
            )}
          </select>
          {currentProject?.local_url && currentProject.status === "running" && (
            <a
              href={currentProject.local_url}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-mono text-[#38BDF8] hover:underline inline-flex items-center gap-1"
            >
              {currentProject.local_url} <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        <div className="flex items-center gap-2">
          <MagneticButton
            variant="secondary"
            onClick={() => selectedId && loadDeployments(selectedId)}
            className="h-9 px-3 rounded-xl text-xs inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </MagneticButton>
          {currentProject && (
            <MagneticButton
              variant="primary"
              onClick={async () => {
                await api.deployProject(currentProject.id);
                await loadDeployments(currentProject.id);
              }}
              className="h-9 px-4 rounded-xl text-xs inline-flex items-center gap-1.5"
            >
              <Rocket className="w-3.5 h-3.5" /> Deploy New Version
            </MagneticButton>
          )}
        </div>
      </div>

      {/* 7-Stage Visual Deployment Pipeline */}
      <SurfacePanel className="p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-display text-sm font-semibold text-[#F5F3EE]">
            Deployment Pipeline {selectedDep ? `• v${selectedDep.version}` : ""}
          </h3>
          {selectedDep && (
            <StatusBadge
              tone={
                selectedDep.status === "healthy"
                  ? "mint"
                  : selectedDep.status === "failed"
                  ? "danger"
                  : "gold"
              }
              label={selectedDep.status}
              pulse={selectedDep.status === "building" || selectedDep.status === "starting"}
            />
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {STAGES.map((stage, idx) => {
            const done = selectedDep?.status === "healthy" || idx < stageIdx;
            const active =
              selectedDep &&
              (selectedDep.status === "building" || selectedDep.status === "starting") &&
              idx === stageIdx;
            const failed = selectedDep?.status === "failed" && idx === stageIdx;
            return (
              <div
                key={stage}
                className={`rounded-xl p-3 border text-center space-y-1.5 transition-colors ${
                  failed
                    ? "bg-[#1F1215] border-[#5B212A]"
                    : done
                    ? "bg-[#34D399]/10 border-[#34D399]/30"
                    : active
                    ? "bg-[#D4AF37]/10 border-[#D4AF37]/40"
                    : "bg-[#09090D] border-white/[0.06]"
                }`}
              >
                <div className="flex justify-center">
                  {failed ? (
                    <XCircle className="w-4 h-4 text-[#FCA5A5]" />
                  ) : done ? (
                    <CheckCircle2 className="w-4 h-4 text-[#34D399]" />
                  ) : (
                    <Clock className={`w-4 h-4 ${active ? "text-[#D4AF37] animate-pulse" : "text-[#71717A]"}`} />
                  )}
                </div>
                <div className="font-mono text-[10px] tracking-wider text-[#F5F3EE]">{stage}</div>
              </div>
            );
          })}
        </div>
      </SurfacePanel>

      {/* History & Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SurfacePanel className="p-4 space-y-2">
          <div className="text-xs font-mono uppercase tracking-wider text-[#71717A] mb-2">
            History
          </div>
          {deployments.length === 0 ? (
            <div className="text-xs text-[#71717A] py-6 text-center">No deployments yet.</div>
          ) : (
            deployments.map((d) => (
              <button
                key={d.id}
                onClick={async () => {
                  setSelectedDep(d);
                  const l = await api.deploymentLogs(selectedId, d.id);
                  setLogs(l.items);
                }}
                className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                  selectedDep?.id === d.id
                    ? "bg-[#191922] border-white/20"
                    : "bg-[#09090D] border-white/[0.06] hover:border-white/15"
                }`}
              >
                <div className="flex justify-between items-center text-xs font-mono">
                  <span className="text-[#F5F3EE]">v{d.version}</span>
                  <span className={d.status === "healthy" ? "text-[#34D399]" : d.status === "failed" ? "text-[#FCA5A5]" : "text-[#D4AF37]"}>
                    {d.status}
                  </span>
                </div>
                <div className="text-[10px] font-mono text-[#71717A] mt-1 truncate">{d.image_tag}</div>
              </button>
            ))
          )}
        </SurfacePanel>

        <SurfacePanel className="lg:col-span-2 overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-white/[0.08] text-xs font-mono text-[#B8B2A6]">
            Build &amp; Deployment Logs
          </div>
          <pre className="p-4 max-h-80 overflow-y-auto font-mono text-[11px] text-[#D4D4D8] bg-[#070709] flex-1">
            {logs.length > 0
              ? logs.map((l) => `[${l.stream}] ${l.message}`).join("\n")
              : "Select a deployment to inspect BuildKit and health-check logs."}
          </pre>
        </SurfacePanel>
      </div>
    </div>
  );
}

