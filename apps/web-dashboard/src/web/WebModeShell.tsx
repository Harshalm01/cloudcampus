import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Cloud,
  Code2,
  Database,
  Download,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Globe,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Rocket,
  Trash2,
  Upload,
} from "lucide-react";
import { MagneticButton, StatusBadge, SurfacePanel } from "../design-system/primitives";
import { setStoredToken } from "../lib/api";
import { WebStudioView } from "./WebStudioView";
import { webApi, type WebProjectItem } from "./services/webApi";

export type WebSection =
  | "overview"
  | "projects"
  | "studio"
  | "github"
  | "deployments"
  | "databases"
  | "domains"
  | "integrations";

export function WebModeShell({
  username,
  onLogout,
  externalSection,
  onSectionChange,
}: {
  username: string;
  onSwitchToLocal?: () => void;
  onLogout: () => void;
  externalSection?: WebSection;
  onSectionChange?: (next: WebSection) => void;
}) {
  const [internalSection, setInternalSection] = useState<WebSection>(externalSection ?? "overview");
  const section = externalSection ?? internalSection;
  const setSection = (next: WebSection) => {
    setInternalSection(next);
    onSectionChange?.(next);
  };
  const [projects, setProjects] = useState<WebProjectItem[]>([]);
  const [templates, setTemplates] = useState<{ id: string; label: string }[]>([]);
  const [activeProject, setActiveProject] = useState<WebProjectItem | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [templateId, setTemplateId] = useState("static");
  const [error, setError] = useState<string | null>(null);
  const zipInputRef = useRef<HTMLInputElement | null>(null);

  // Integrations
  const [integrations, setIntegrations] = useState<{
    github: { connected: boolean; account_label: string | null };
    vercel: { connected: boolean; account_label: string | null };
  } | null>(null);
  const [ghTokenInput, setGhTokenInput] = useState("");
  const [vercelTokenInput, setVercelTokenInput] = useState("");

  // GitHub repos
  const [ghQuery, setGhQuery] = useState("");
  const [ghRepos, setGhRepos] = useState<
    { full_name: string; name: string; private: boolean; default_branch: string; clone_url: string }[]
  >([]);
  const [ghPushMsg, setGhPushMsg] = useState("");

  // Deployments & Databases
  const [deployments, setDeployments] = useState<
    { id: string; provider: string; status: string; url: string | null; target: string; created_at: string | null }[]
  >([]);
  const [depLogs, setDepLogs] = useState<string[]>([]);
  const [dbLinks, setDbLinks] = useState<{ id: string; provider: string; label: string; status: string }[]>([]);
  const [dbLabel, setDbLabel] = useState("");
  const [dbConn, setDbConn] = useState("");

  const loadAll = useCallback(async () => {
    try {
      const [pRes, tRes, iRes] = await Promise.all([
        webApi.projects(),
        webApi.templates(),
        webApi.integrations(),
      ]);
      setProjects(pRes.items);
      setTemplates(tRes.items);
      setIntegrations(iRes);
      if (pRes.items.length > 0 && !activeProject) {
        setActiveProject(pRes.items[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Web Mode state.");
    }
  }, [activeProject]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!activeProject) return;
    if (section === "deployments") {
      webApi.deployments(activeProject.id).then((r) => setDeployments(r.items)).catch(() => {});
    }
    if (section === "databases") {
      webApi.databases(activeProject.id).then((r) => setDbLinks(r.items)).catch(() => {});
    }
  }, [section, activeProject]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await webApi.createProject(name.trim(), templateId);
      setName("");
      setShowCreate(false);
      await loadAll();
      setActiveProject(created);
      setSection("studio");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project.");
    }
  }

  async function handleZipUpload(file: File) {
    const baseName = file.name.replace(/\.zip$/i, "") || "imported-app";
    setError(null);
    try {
      const created = await webApi.importZip(baseName, file);
      await loadAll();
      setActiveProject(created);
      setSection("studio");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ZIP import failed.");
    }
  }

  const navItems: { id: WebSection; label: string; icon: typeof Cloud }[] = [
    { id: "overview", label: "Overview", icon: Cloud },
    { id: "projects", label: "My Projects", icon: FolderGit2 },
    { id: "studio", label: "Web Studio", icon: Code2 },
    { id: "github", label: "GitHub", icon: GitBranch },
    { id: "deployments", label: "Deployments", icon: Rocket },
    { id: "databases", label: "Databases", icon: Database },
    { id: "domains", label: "Domains", icon: Globe },
    { id: "integrations", label: "Integrations", icon: KeyRound },
  ];

  return (
    <div className="h-screen w-screen cc-os-canvas text-[#F5F3EE] flex overflow-hidden">
      <aside className="w-56 h-full bg-[#0D0D10]/95 border-r border-white/[0.08] flex flex-col justify-between shrink-0">
        <div>
          <div className="h-14 px-4 border-b border-white/[0.08] flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#191922] border border-white/10 flex items-center justify-center">
              <Cloud className="w-4 h-4 text-[#38BDF8]" />
            </div>
            <div>
              <div className="font-display text-xs font-bold tracking-wide">CAMPUS CLOUD</div>
              <div className="font-mono text-[9px] text-[#38BDF8] uppercase tracking-widest">
                Web Mode
              </div>
            </div>
          </div>

          <nav className="p-2.5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSection(item.id)}
                  className={`w-full h-8 px-2.5 rounded-xl flex items-center gap-2.5 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-white/[0.08] text-[#F5F3EE] border border-white/[0.12]"
                      : "text-[#B8B2A6] hover:text-[#F5F3EE] hover:bg-white/[0.04]"
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? "text-[#38BDF8]" : ""}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-2.5 border-t border-white/[0.08] space-y-1.5">
          <button
            onClick={() => {
              setStoredToken(null);
              onLogout();
            }}
            className="w-full h-8 px-2.5 rounded-xl flex items-center gap-2 text-xs text-[#B8B2A6] hover:text-[#F5F3EE] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span className="truncate">Sign out ({username})</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-14 px-6 border-b border-white/[0.08] bg-[#0D0D10]/80 backdrop-blur-md flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-sm font-semibold">
              {navItems.find((n) => n.id === section)?.label}
            </h1>
            <StatusBadge tone="cyan" label="Browser Cloud Mode" />
          </div>
          {projects.length > 0 && (
            <select
              value={activeProject?.id ?? ""}
              onChange={(e) => {
                const found = projects.find((p) => p.id === e.target.value) ?? null;
                setActiveProject(found);
              }}
              className="h-8 px-2.5 rounded-xl bg-[#131318] border border-white/10 text-xs text-[#F5F3EE]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  Active: {p.name}
                </option>
              ))}
            </select>
          )}
        </header>

        <main className={`flex-1 overflow-y-auto px-6 py-6 ${section === "studio" ? "overflow-hidden" : ""}`}>
          <div key={section} className={section === "studio" ? "h-full animate-view-enter" : "max-w-6xl mx-auto pb-10 animate-view-enter"}>
            {error && (
              <div className="mb-4 p-3 rounded-xl bg-[#1F1215] border border-[#5B212A] text-xs text-[#FCA5A5]">
                {error}
              </div>
            )}

            {section === "overview" && (
              <SurfacePanel className="p-7 space-y-4">
                <StatusBadge tone="cyan" label="CAMPUS CLOUD WEB" />
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F3EE]">
                  Code. Build. Deploy. <span className="text-[#38BDF8]">Anywhere.</span>
                </h2>
                <p className="text-xs sm:text-sm text-[#B8B2A6] max-w-2xl leading-relaxed">
                  Create persistent per-user projects, edit in Monaco, preview in-browser, sync with GitHub,
                  and deploy independently to your connected Vercel account.
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <MagneticButton
                    variant="primary"
                    onClick={() => {
                      setSection("projects");
                      setShowCreate(true);
                    }}
                    className="h-9 px-4 rounded-xl text-xs inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> New Web Project
                  </MagneticButton>
                  <MagneticButton
                    variant="secondary"
                    onClick={() => setSection("integrations")}
                    className="h-9 px-4 rounded-xl text-xs"
                  >
                    Connect GitHub &amp; Vercel
                  </MagneticButton>
                </div>
              </SurfacePanel>
            )}

            {section === "projects" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[#B8B2A6]">Your private Web Mode workspaces.</p>
                  <div className="flex items-center gap-2">
                    <input
                      ref={zipInputRef}
                      type="file"
                      accept=".zip"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleZipUpload(f);
                      }}
                    />
                    <MagneticButton
                      variant="secondary"
                      onClick={() => zipInputRef.current?.click()}
                      className="h-9 px-3 rounded-xl text-xs inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" /> Import ZIP
                    </MagneticButton>
                    <MagneticButton
                      variant="primary"
                      onClick={() => setShowCreate((v) => !v)}
                      className="h-9 px-4 rounded-xl text-xs inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Create Project
                    </MagneticButton>
                  </div>
                </div>

                {showCreate && (
                  <form onSubmit={handleCreate} className="cc-surface rounded-2xl p-5 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-[#B8B2A6] mb-1.5">Project Name</label>
                        <input
                          required
                          minLength={2}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="my-web-site"
                          className="w-full h-9 px-3 rounded-xl bg-[#070709] border border-white/10 text-xs text-[#F5F3EE]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#B8B2A6] mb-1.5">Template</label>
                        <select
                          value={templateId}
                          onChange={(e) => setTemplateId(e.target.value)}
                          className="w-full h-9 px-3 rounded-xl bg-[#070709] border border-white/10 text-xs text-[#F5F3EE]"
                        >
                          {templates.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <MagneticButton variant="primary" type="submit" className="h-9 px-4 rounded-xl text-xs">
                        Create &amp; Open in Studio
                      </MagneticButton>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 cc-stagger">
                  {projects.map((p) => (
                    <SurfacePanel key={p.id} hover className="p-5 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-display text-sm font-semibold text-[#F5F3EE]">{p.name}</span>
                          <StatusBadge tone="cyan" label={p.framework} />
                        </div>
                        {p.production_url && (
                          <a
                            href={p.production_url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-mono text-[11px] text-[#34D399] hover:underline inline-flex items-center gap-1 mt-1.5"
                          >
                            {p.production_url} <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                        <button
                          onClick={() => {
                            setActiveProject(p);
                            setSection("studio");
                          }}
                          className="h-7 px-3 rounded-lg bg-[#F5F3EE] text-[#070709] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Code2 className="w-3 h-3" /> Open Studio
                        </button>
                        <div className="flex items-center gap-1">
                          <a href={webApi.exportZipUrl(p.id)} title="Export ZIP" className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#B8B2A6]">
                            <Download className="w-3.5 h-3.5" />
                          </a>
                          <button
                            onClick={async () => {
                              if (!window.confirm(`Delete '${p.name}'?`)) return;
                              await webApi.deleteProject(p.id);
                              if (activeProject?.id === p.id) setActiveProject(null);
                              await loadAll();
                            }}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-[#2B171B] text-[#71717A] hover:text-[#FCA5A5] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </SurfacePanel>
                  ))}
                </div>
              </div>
            )}

            {section === "studio" &&
              (activeProject ? (
                <WebStudioView project={activeProject} onBack={() => setSection("projects")} />
              ) : (
                <SurfacePanel className="p-8 text-center space-y-3 max-w-md mx-auto">
                  <div className="text-sm font-medium text-[#F5F3EE]">No Web Project Selected</div>
                  <MagneticButton variant="primary" onClick={() => setSection("projects")} className="h-9 px-4 rounded-xl text-xs">
                    Go to My Projects
                  </MagneticButton>
                </SurfacePanel>
              ))}

            {section === "github" && (
              <div className="space-y-5">
                {!integrations?.github.connected ? (
                  <SurfacePanel className="p-6 max-w-lg space-y-3">
                    <div className="text-sm font-medium">Connect GitHub Account</div>
                    <p className="text-xs text-[#B8B2A6]">
                      Connect your GitHub Personal Access Token in Integrations to list, import, and push repositories.
                    </p>
                    <MagneticButton variant="primary" onClick={() => setSection("integrations")} className="h-9 px-4 rounded-xl text-xs">
                      Go to Integrations
                    </MagneticButton>
                  </SurfacePanel>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2 items-center justify-between">
                      <div className="flex items-center gap-2">
                        <input
                          value={ghQuery}
                          onChange={(e) => setGhQuery(e.target.value)}
                          placeholder="owner/repo, GitHub URL, or filter..."
                          className="w-64 h-9 px-3 rounded-xl bg-[#0D0D10] border border-white/10 text-xs"
                        />
                        <MagneticButton
                          variant="secondary"
                          onClick={async () => {
                            setError(null);
                            try {
                              const r = await webApi.githubRepos(ghQuery);
                              setGhRepos(r.items);
                            } catch (err) {
                              setError(err instanceof Error ? err.message : "Failed to load GitHub repositories.");
                            }
                          }}
                          className="h-9 px-3 rounded-xl text-xs"
                        >
                          Load Repositories
                        </MagneticButton>
                      </div>
                      {activeProject?.repo_full_name && (
                        <div className="flex items-center gap-2">
                          <input
                            value={ghPushMsg}
                            onChange={(e) => setGhPushMsg(e.target.value)}
                            placeholder="Commit & push message..."
                            className="h-9 px-3 rounded-xl bg-[#0D0D10] border border-white/10 text-xs"
                          />
                          <MagneticButton
                            variant="mint"
                            onClick={async () => {
                              if (!ghPushMsg.trim()) return;
                              setError(null);
                              try {
                                await webApi.githubPush(activeProject.id, ghPushMsg);
                                setGhPushMsg("");
                              } catch (err) {
                                setError(err instanceof Error ? err.message : "Failed to push to GitHub.");
                              }
                            }}
                            className="h-9 px-3 rounded-xl text-xs"
                          >
                            Commit &amp; Push
                          </MagneticButton>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {ghRepos.map((r) => (
                        <SurfacePanel key={r.full_name} className="p-4 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-mono text-xs text-[#F5F3EE] truncate">{r.full_name}</div>
                            <div className="font-mono text-[10px] text-[#71717A]">
                              branch: {r.default_branch} • {r.private ? "private" : "public"}
                            </div>
                          </div>
                          <MagneticButton
                            variant="primary"
                            onClick={async () => {
                              setError(null);
                              try {
                                const created = await webApi.githubImport({
                                  name: r.name,
                                  full_name: r.full_name,
                                  clone_url: r.clone_url,
                                  branch: r.default_branch,
                                });
                                await loadAll();
                                setActiveProject(created);
                                setSection("studio");
                              } catch (err) {
                                setError(err instanceof Error ? err.message : "Failed to import repository.");
                              }
                            }}
                            className="h-8 px-3 rounded-lg text-xs shrink-0"
                          >
                            Import
                          </MagneticButton>
                        </SurfacePanel>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {section === "deployments" && (
              <div className="space-y-5">
                {!activeProject ? (
                  <SurfacePanel className="p-6 text-xs text-[#B8B2A6]">Select a project first.</SurfacePanel>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-[#B8B2A6]">
                        Deploy <span className="font-mono text-[#F5F3EE]">{activeProject.name}</span> to your connected Vercel account.
                      </div>
                      <MagneticButton
                        variant="primary"
                        disabled={!integrations?.vercel.connected}
                        onClick={async () => {
                          setError(null);
                          try {
                            await webApi.deploy(activeProject.id, "production");
                            const r = await webApi.deployments(activeProject.id);
                            setDeployments(r.items);
                            await loadAll();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : "Deploy failed.");
                          }
                        }}
                        className="h-9 px-4 rounded-xl text-xs inline-flex items-center gap-1.5"
                      >
                        <Rocket className="w-3.5 h-3.5" /> Deploy to Vercel
                      </MagneticButton>
                    </div>

                    <SurfacePanel className="divide-y divide-white/[0.06]">
                      {deployments.length === 0 ? (
                        <div className="p-8 text-center text-xs text-[#71717A]">No Vercel deployments yet.</div>
                      ) : (
                        deployments.map((d) => (
                          <div key={d.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <StatusBadge
                                  tone={d.status === "ready" ? "mint" : d.status === "error" ? "danger" : "gold"}
                                  label={d.status}
                                />
                                <span className="font-mono text-[#B8B2A6]">{d.provider} ({d.target})</span>
                              </div>
                              {d.url && (
                                <a href={d.url} target="_blank" rel="noreferrer" className="font-mono text-[#38BDF8] hover:underline inline-flex items-center gap-1">
                                  {d.url} <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                            <button
                              onClick={async () => {
                                const r = await webApi.refreshDeployment(d.id);
                                setDepLogs(r.logs);
                                const list = await webApi.deployments(activeProject.id);
                                setDeployments(list.items);
                              }}
                              className="h-8 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" /> Sync Status &amp; Logs
                            </button>
                          </div>
                        ))
                      )}
                    </SurfacePanel>

                    {depLogs.length > 0 && (
                      <SurfacePanel className="p-4">
                        <pre className="max-h-60 overflow-y-auto font-mono text-[11px] text-[#D4D4D8]">
                          {depLogs.join("\n")}
                        </pre>
                      </SurfacePanel>
                    )}
                  </>
                )}
              </div>
            )}

            {section === "databases" && activeProject && (
              <div className="space-y-5 max-w-2xl">
                <SurfacePanel className="p-5 space-y-3">
                  <div className="text-xs font-medium">Connect External Database (Encrypted at Rest)</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      value={dbLabel}
                      onChange={(e) => setDbLabel(e.target.value)}
                      placeholder="Label (e.g. Supabase Prod)"
                      className="h-9 px-3 rounded-xl bg-[#070709] border border-white/10 text-xs"
                    />
                    <input
                      value={dbConn}
                      onChange={(e) => setDbConn(e.target.value)}
                      placeholder="postgresql://user:pass@host:5432/db"
                      className="h-9 px-3 rounded-xl bg-[#070709] border border-white/10 font-mono text-xs"
                    />
                  </div>
                  <MagneticButton
                    variant="primary"
                    onClick={async () => {
                      if (!dbLabel.trim() || !dbConn.trim()) return;
                      await webApi.addDatabase(activeProject.id, {
                        provider: "postgres",
                        label: dbLabel,
                        connection_string: dbConn,
                      });
                      setDbLabel("");
                      setDbConn("");
                      setDbLinks((await webApi.databases(activeProject.id)).items);
                    }}
                    className="h-8 px-4 rounded-xl text-xs"
                  >
                    Save Connection
                  </MagneticButton>
                </SurfacePanel>

                <SurfacePanel className="divide-y divide-white/[0.06]">
                  {dbLinks.map((d) => (
                    <div key={d.id} className="p-4 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-medium">{d.label}</div>
                        <div className="font-mono text-[10px] text-[#34D399]">{d.provider} • {d.status}</div>
                      </div>
                      <button
                        onClick={async () => {
                          await webApi.deleteDatabase(activeProject.id, d.id);
                          setDbLinks((await webApi.databases(activeProject.id)).items);
                        }}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-[#2B171B] text-[#71717A] hover:text-[#FCA5A5] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </SurfacePanel>
              </div>
            )}

            {section === "domains" && (
              <SurfacePanel className="p-6 space-y-3 max-w-2xl">
                <div className="text-sm font-medium">Production &amp; Preview Domains</div>
                {projects.filter((p) => p.production_url || p.preview_url).length === 0 ? (
                  <p className="text-xs text-[#71717A]">
                    Deploy a project to Vercel to receive its live HTTPS `*.vercel.app` domain.
                  </p>
                ) : (
                  projects
                    .filter((p) => p.production_url || p.preview_url)
                    .map((p) => (
                      <div key={p.id} className="p-3 rounded-xl bg-[#09090D] border border-white/[0.06] flex justify-between items-center text-xs">
                        <span className="font-medium">{p.name}</span>
                        <a href={p.production_url ?? p.preview_url ?? "#"} target="_blank" rel="noreferrer" className="font-mono text-[#38BDF8] hover:underline">
                          {p.production_url ?? p.preview_url}
                        </a>
                      </div>
                    ))
                )}
              </SurfacePanel>
            )}

            {section === "integrations" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
                <SurfacePanel className="p-5 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="font-display text-sm font-semibold">GitHub</span>
                    <StatusBadge
                      tone={integrations?.github.connected ? "mint" : "neutral"}
                      label={integrations?.github.connected ? integrations.github.account_label ?? "Connected" : "Disconnected"}
                    />
                  </div>
                  <input
                    type="password"
                    value={ghTokenInput}
                    onChange={(e) => setGhTokenInput(e.target.value)}
                    placeholder="GitHub Fine-Grained / Classic Token"
                    className="w-full h-9 px-3 rounded-xl bg-[#070709] border border-white/10 font-mono text-xs"
                  />
                  <div className="flex gap-2">
                    <MagneticButton
                      variant="primary"
                      onClick={async () => {
                        setError(null);
                        try {
                          await webApi.connectIntegration("github", ghTokenInput);
                          setGhTokenInput("");
                          await loadAll();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Failed to connect GitHub.");
                        }
                      }}
                      className="h-8 px-3 rounded-xl text-xs"
                    >
                      Connect
                    </MagneticButton>
                    {integrations?.github.connected && (
                      <button
                        onClick={async () => {
                          await webApi.disconnectIntegration("github");
                          await loadAll();
                        }}
                        className="h-8 px-3 rounded-xl bg-white/5 text-xs text-[#FCA5A5] cursor-pointer"
                      >
                        Disconnect
                      </button>
                    )}
                  </div>
                </SurfacePanel>

                <SurfacePanel className="p-5 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="font-display text-sm font-semibold">Vercel</span>
                    <StatusBadge
                      tone={integrations?.vercel.connected ? "mint" : "neutral"}
                      label={integrations?.vercel.connected ? integrations.vercel.account_label ?? "Connected" : "Disconnected"}
                    />
                  </div>
                  <input
                    type="password"
                    value={vercelTokenInput}
                    onChange={(e) => setVercelTokenInput(e.target.value)}
                    placeholder="Vercel Personal Access Token"
                    className="w-full h-9 px-3 rounded-xl bg-[#070709] border border-white/10 font-mono text-xs"
                  />
                  <div className="flex gap-2">
                    <MagneticButton
                      variant="primary"
                      onClick={async () => {
                        setError(null);
                        try {
                          await webApi.connectIntegration("vercel", vercelTokenInput);
                          setVercelTokenInput("");
                          await loadAll();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Failed to connect Vercel.");
                        }
                      }}
                      className="h-8 px-3 rounded-xl text-xs"
                    >
                      Connect
                    </MagneticButton>
                    {integrations?.vercel.connected && (
                      <button
                        onClick={async () => {
                          await webApi.disconnectIntegration("vercel");
                          await loadAll();
                        }}
                        className="h-8 px-3 rounded-xl bg-white/5 text-xs text-[#FCA5A5] cursor-pointer"
                      >
                        Disconnect
                      </button>
                    )}
                  </div>
                </SurfacePanel>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
