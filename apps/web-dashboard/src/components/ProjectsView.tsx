import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Copy,
  ExternalLink,
  FolderGit2,
  FolderOpen,
  GitBranch,
  KeyRound,
  Plus,
  Rocket,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import type {
  BuildLogItem,
  DeploymentItem,
  EnvVarEntry,
  ProjectItem,
} from "../types/system";

export function ProjectsView() {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Import form state
  const [showImport, setShowImport] = useState(false);
  const [name, setName] = useState("");
  const [sourceType, setSourceType] = useState<"local" | "git">("local");
  const [sourcePath, setSourcePath] = useState("");
  const [gitUrl, setGitUrl] = useState("");
  const [importing, setImporting] = useState(false);

  // Active project detail (Deployments/Logs or Env Vars)
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const [deployments, setDeployments] = useState<DeploymentItem[]>([]);
  const [selectedDepId, setSelectedDepId] = useState<string | null>(null);
  const [buildLogs, setBuildLogs] = useState<BuildLogItem[]>([]);
  const [depStatus, setDepStatus] = useState<string | null>(null);

  // Env editor modal
  const [envProject, setEnvProject] = useState<ProjectItem | null>(null);
  const [envVars, setEnvVars] = useState<EnvVarEntry[]>([]);
  const [savingEnv, setSavingEnv] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.projects();
      setProjects(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load projects.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  // Poll build logs while deployment is in progress
  useEffect(() => {
    if (!activeProject || !selectedDepId) return;
    const isBuilding =
      depStatus === "queued" || depStatus === "building" || depStatus === "starting";
    if (!isBuilding) return;

    const timer = setInterval(async () => {
      try {
        const res = await api.deploymentLogs(activeProject.id, selectedDepId);
        setBuildLogs(res.items);
        setDepStatus(res.status);
        if (res.status === "healthy" || res.status === "failed") {
          loadProjects();
          const deps = await api.projectDeployments(activeProject.id);
          setDeployments(deps.items);
        }
      } catch {
        // ignore transient poll errors
      }
    }, 1500);

    return () => clearInterval(timer);
  }, [activeProject, selectedDepId, depStatus, loadProjects]);

  async function handleImport(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setImporting(true);
    try {
      await api.createProject({
        name: name.trim(),
        source_type: sourceType,
        source_path: sourceType === "local" ? sourcePath.trim() : undefined,
        git_url: sourceType === "git" ? gitUrl.trim() : undefined,
      });
      setName("");
      setSourcePath("");
      setGitUrl("");
      setShowImport(false);
      await loadProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to import project.");
    } finally {
      setImporting(false);
    }
  }

  async function handleDeploy(p: ProjectItem) {
    setError(null);
    try {
      const res = await api.deployProject(p.id);
      setActiveProject(p);
      setSelectedDepId(res.deployment_id);
      setDepStatus(res.status);
      setBuildLogs([]);
      const deps = await api.projectDeployments(p.id);
      setDeployments(deps.items);
      await loadProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start deployment.");
    }
  }

  async function openProjectLogs(p: ProjectItem) {
    setActiveProject(p);
    const deps = await api.projectDeployments(p.id);
    setDeployments(deps.items);
    if (deps.items.length > 0) {
      const latest = deps.items[0];
      setSelectedDepId(latest.id);
      setDepStatus(latest.status);
      const logsRes = await api.deploymentLogs(p.id, latest.id);
      setBuildLogs(logsRes.items);
    } else {
      setSelectedDepId(null);
      setBuildLogs([]);
    }
  }

  async function openEnvEditor(p: ProjectItem) {
    setEnvProject(p);
    const res = await api.projectEnv(p.id);
    setEnvVars(res.items);
  }

  async function saveEnv() {
    if (!envProject) return;
    setSavingEnv(true);
    try {
      const cleaned = envVars.filter((v) => v.key.trim().length > 0);
      await api.updateProjectEnv(envProject.id, cleaned);
      setEnvProject(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save environment variables.");
    } finally {
      setSavingEnv(false);
    }
  }

  async function handleDelete(p: ProjectItem) {
    setError(null);
    try {
      await api.deleteProject(p.id);
      if (activeProject?.id === p.id) setActiveProject(null);
      await loadProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete project.");
    }
  }

  return (
    <div className="space-y-5 animate-view-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#A1A1AA]">
          Import local folders or GitHub repos. CAMPUS CLOUD auto-detects your stack and deploys it in an isolated container.
        </p>
        <button
          onClick={() => setShowImport((v) => !v)}
          className="h-9 px-3.5 rounded-lg bg-[#F4F4F5] text-[#09090B] text-xs font-medium hover:bg-[#E4E4E7] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Import Project
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-[#1C1214] border border-[#4C1D24] text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {/* Import Form */}
      {showImport && (
        <form
          onSubmit={handleImport}
          className="bg-[#111114] border border-[#242429] rounded-xl p-5 space-y-4 animate-view-enter"
        >
          <div className="flex items-center justify-between border-b border-[#242429] pb-3">
            <h2 className="text-sm font-medium text-[#F4F4F5]">Import Application</h2>
            <button
              type="button"
              onClick={() => setShowImport(false)}
              className="p-1 text-[#71717A] hover:text-[#F4F4F5] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1.5">Project Name</label>
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="my-portfolio-app"
                className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-[#242429] text-xs text-[#F4F4F5] focus:outline-none focus:border-[#34343C]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1.5">Source Type</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSourceType("local")}
                  className={`h-9 rounded-lg border text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                    sourceType === "local"
                      ? "bg-[#1C1C22] border-[#3F3F46] text-[#F4F4F5]"
                      : "bg-[#09090B] border-[#242429] text-[#A1A1AA]"
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5" /> Local Folder
                </button>
                <button
                  type="button"
                  onClick={() => setSourceType("git")}
                  className={`h-9 rounded-lg border text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                    sourceType === "git"
                      ? "bg-[#1C1C22] border-[#3F3F46] text-[#F4F4F5]"
                      : "bg-[#09090B] border-[#242429] text-[#A1A1AA]"
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5" /> GitHub URL
                </button>
              </div>
            </div>
          </div>

          {sourceType === "local" ? (
            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1.5">Local Folder Path</label>
              <input
                required
                value={sourcePath}
                onChange={(e) => setSourcePath(e.target.value)}
                placeholder="D:\Projects\my-react-app"
                className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-[#242429] font-mono text-xs text-[#F4F4F5] focus:outline-none focus:border-[#34343C]"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1.5">HTTPS Repository URL</label>
              <input
                required
                value={gitUrl}
                onChange={(e) => setGitUrl(e.target.value)}
                placeholder="https://github.com/username/repo.git"
                className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-[#242429] font-mono text-xs text-[#F4F4F5] focus:outline-none focus:border-[#34343C]"
              />
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={importing}
              className="h-9 px-4 rounded-lg bg-[#F4F4F5] text-[#09090B] text-xs font-medium hover:bg-[#E4E4E7] disabled:opacity-50 cursor-pointer"
            >
              {importing ? "Importing & Scanning..." : "Import & Detect Stack"}
            </button>
          </div>
        </form>
      )}

      {/* Projects Table */}
      <div className="bg-[#111114] border border-[#242429] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#141418] border-b border-[#242429] text-[#71717A] uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4 font-medium">Project</th>
                <th className="py-3 px-4 font-medium">Framework</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Local URL</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E24]">
              {projects.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#71717A]">
                    <FolderGit2 className="w-5 h-5 mx-auto mb-2 opacity-60" />
                    {loading ? "Loading projects..." : "No projects imported yet. Click 'Import Project' to deploy your first app."}
                  </td>
                </tr>
              ) : (
                projects.map((p) => (
                  <tr key={p.id} className="hover:bg-[#16161B] transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#F4F4F5]">{p.name}</div>
                      <div className="font-mono text-[10px] text-[#71717A]">{p.slug}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-[#18181C] border border-[#2C2C34] font-mono text-[10px] text-[#E4E4E7]">
                        {p.detected_framework}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded font-mono text-[10px] ${
                          p.status === "running"
                            ? "bg-[#122619] text-[#22C55E]"
                            : p.status === "failed"
                            ? "bg-[#2A1517] text-[#EF4444]"
                            : p.status === "building"
                            ? "bg-[#292011] text-[#F59E0B]"
                            : "bg-[#18181C] text-[#A1A1AA]"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      {p.local_url && p.status === "running" ? (
                        <a
                          href={p.local_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#38BDF8] hover:underline inline-flex items-center gap-1"
                        >
                          {p.local_url}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-[#71717A]">{p.local_url ?? "Not assigned"}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        onClick={() => handleDeploy(p)}
                        className="h-7 px-2.5 rounded bg-[#F4F4F5] text-[#09090B] text-[11px] font-medium hover:bg-[#E4E4E7] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Rocket className="w-3 h-3" />
                        {p.status === "running" ? "Redeploy" : "Deploy"}
                      </button>
                      <button
                        onClick={() => openEnvEditor(p)}
                        title="Environment Variables"
                        className="p-1.5 rounded bg-[#18181C] hover:bg-[#242429] text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => openProjectLogs(p)}
                        title="Deployments & Build Logs"
                        className="p-1.5 rounded bg-[#18181C] hover:bg-[#242429] text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                      >
                        <Terminal className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(p)}
                        title="Delete Project"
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

      {/* Deployment History & Build Logs */}
      {activeProject && (
        <div className="bg-[#111114] border border-[#242429] rounded-xl overflow-hidden animate-view-enter">
          <div className="h-11 px-4 border-b border-[#242429] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-[#F4F4F5]">
                Deployments — {activeProject.name}
              </span>
              {depStatus && (
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#18181C] text-[#A1A1AA]">
                  {depStatus}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {buildLogs.length > 0 && (
                <button
                  onClick={() =>
                    navigator.clipboard.writeText(buildLogs.map((l) => l.message).join("\n"))
                  }
                  className="h-7 px-2.5 rounded bg-[#18181C] hover:bg-[#242429] text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Copy Logs
                </button>
              )}
              <button
                onClick={() => setActiveProject(null)}
                className="p-1 text-[#71717A] hover:text-[#F4F4F5] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {deployments.length > 0 && (
            <div className="px-4 py-2 border-b border-[#1E1E24] flex gap-2 overflow-x-auto bg-[#0D0D10]">
              {deployments.map((d) => (
                <button
                  key={d.id}
                  onClick={async () => {
                    setSelectedDepId(d.id);
                    setDepStatus(d.status);
                    const res = await api.deploymentLogs(activeProject.id, d.id);
                    setBuildLogs(res.items);
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono whitespace-nowrap cursor-pointer ${
                    selectedDepId === d.id
                      ? "bg-[#1C1C22] text-[#F4F4F5] border border-[#34343C]"
                      : "text-[#71717A] hover:text-[#A1A1AA]"
                  }`}
                >
                  v{d.version} ({d.status})
                </button>
              ))}
            </div>
          )}

          <pre className="p-4 max-h-72 overflow-y-auto font-mono text-[11px] text-[#D4D4D8] leading-relaxed bg-[#09090B]">
            {buildLogs.length > 0
              ? buildLogs.map((l) => `[${l.stream}] ${l.message}`).join("\n")
              : "No build logs yet. Click Deploy to build and launch this project."}
          </pre>
        </div>
      )}

      {/* Environment Variables Modal */}
      {envProject && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setEnvProject(null)}
        >
          <div
            className="w-full max-w-lg bg-[#111114] border border-[#2C2C34] rounded-xl p-5 space-y-4 animate-view-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#242429] pb-3">
              <div>
                <h3 className="text-sm font-medium text-[#F4F4F5]">
                  Environment Variables — {envProject.name}
                </h3>
                <p className="text-[11px] text-[#71717A] mt-0.5">
                  Values are encrypted at rest with your local Fernet master key.
                </p>
              </div>
              <button
                onClick={() => setEnvProject(null)}
                className="p-1 text-[#71717A] hover:text-[#F4F4F5] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-2">
              {envVars.map((v, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    value={v.key}
                    onChange={(e) => {
                      const next = [...envVars];
                      next[idx] = { ...v, key: e.target.value.toUpperCase() };
                      setEnvVars(next);
                    }}
                    placeholder="KEY_NAME"
                    className="w-40 h-8 px-2.5 rounded bg-[#09090B] border border-[#242429] font-mono text-xs text-[#F4F4F5]"
                  />
                  <input
                    value={v.value}
                    onChange={(e) => {
                      const next = [...envVars];
                      next[idx] = { ...v, value: e.target.value };
                      setEnvVars(next);
                    }}
                    placeholder="value"
                    className="flex-1 h-8 px-2.5 rounded bg-[#09090B] border border-[#242429] font-mono text-xs text-[#F4F4F5]"
                  />
                  <button
                    onClick={() => setEnvVars(envVars.filter((_, i) => i !== idx))}
                    className="p-1.5 text-[#71717A] hover:text-[#FCA5A5] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#242429]">
              <button
                onClick={() => setEnvVars([...envVars, { key: "", value: "", is_secret: true }])}
                className="h-8 px-3 rounded bg-[#18181C] text-xs text-[#E4E4E7] hover:bg-[#242429] cursor-pointer"
              >
                + Add Variable
              </button>
              <button
                onClick={saveEnv}
                disabled={savingEnv}
                className="h-8 px-4 rounded bg-[#F4F4F5] text-[#09090B] text-xs font-medium hover:bg-[#E4E4E7] cursor-pointer"
              >
                {savingEnv ? "Saving..." : "Save & Encrypt"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

