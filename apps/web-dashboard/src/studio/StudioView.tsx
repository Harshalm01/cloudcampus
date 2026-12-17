import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Database,
  ExternalLink,
  Eye,
  Files,
  FolderOpen,
  GitBranch,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Search,
  Settings2,
  Square,
  Terminal as TerminalIcon,
  Wrench,
  X,
} from "lucide-react";
import { api, getStoredToken } from "../lib/api";
import type { BuildLogItem, DatabaseItem } from "../types/system";
import { FileExplorer } from "./components/FileExplorer";
import { TerminalPanel } from "./components/TerminalPanel";
import {
  studioApi,
  type GitStatus,
  type StudioProjectRef,
  type StudioTemplate,
  type StudioTreeNode,
} from "./services/studioApi";

const MonacoEditor = lazy(() => import("@monaco-editor/react"));

type ActivityTab = "explorer" | "search" | "git" | "database" | "tooling";
type BottomTab = "terminal" | "output" | "deploy";

interface EditorTab {
  path: string;
  name: string;
  content: string;
  savedContent: string;
  sha256: string;
  dirty: boolean;
  conflict: boolean;
  isImage?: boolean;
}

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "ico", "bmp"]);

function isImagePath(path: string): boolean {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  return IMAGE_EXTS.has(ext);
}

interface EditorPrefs {
  fontSize: number;
  tabSize: number;
  wordWrap: "on" | "off";
  minimap: boolean;
  autoSave: boolean;
}

const PREFS_KEY = "campuscloud_studio_prefs";

function loadPrefs(): EditorPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return { fontSize: 13, tabSize: 2, wordWrap: "off", minimap: false, autoSave: false, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return { fontSize: 13, tabSize: 2, wordWrap: "off", minimap: false, autoSave: false };
}

function inferLanguage(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    ts: "typescript",
    tsx: "typescript",
    js: "javascript",
    jsx: "javascript",
    mjs: "javascript",
    cjs: "javascript",
    py: "python",
    html: "html",
    css: "css",
    scss: "scss",
    json: "json",
    md: "markdown",
    yml: "yaml",
    yaml: "yaml",
    sql: "sql",
    java: "java",
    c: "c",
    h: "c",
    cpp: "cpp",
    cc: "cpp",
    hpp: "cpp",
    sh: "shell",
    ps1: "powershell",
  };
  return map[ext] ?? "plaintext";
}

function flattenFiles(nodes: StudioTreeNode[]): string[] {
  const out: string[] = [];
  for (const n of nodes) {
    if (n.type === "file") out.push(n.path);
    if (n.children) out.push(...flattenFiles(n.children));
  }
  return out;
}

export function StudioView() {
  const [workspace, setWorkspace] = useState<string>("");
  const [projects, setProjects] = useState<StudioProjectRef[]>([]);
  const [templates, setTemplates] = useState<StudioTemplate[]>([]);
  const [tree, setTree] = useState<StudioTreeNode[]>([]);
  const [tabs, setTabs] = useState<EditorTab[]>([]);
  const [activePath, setActivePath] = useState<string | null>(null);

  const [activity, setActivity] = useState<ActivityTab>("explorer");
  const [sidebarWidth, setSidebarWidth] = useState(240);
  const [bottomOpen, setBottomOpen] = useState(true);
  const [bottomTab, setBottomTab] = useState<BottomTab>("terminal");
  const [bottomHeight, setBottomHeight] = useState(220);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>("");

  const [prefs, setPrefs] = useState<EditorPrefs>(loadPrefs);
  const [showPrefs, setShowPrefs] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [tplName, setTplName] = useState("");
  const [tplId, setTplId] = useState("vite");
  const [showCloneModal, setShowCloneModal] = useState(false);
  const [cloneName, setCloneName] = useState("");
  const [cloneUrl, setCloneUrl] = useState("");
  const [cloning, setCloning] = useState(false);
  const [cloneError, setCloneError] = useState<string | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Search, Git, Database, Tooling states
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{ path: string; line: number; preview: string }[]>([]);
  const [gitStatus, setGitStatus] = useState<GitStatus | null>(null);
  const [gitCommitMsg, setGitCommitMsg] = useState("");
  const [gitDiffText, setGitDiffText] = useState<string | null>(null);
  const [gitFeedback, setGitFeedback] = useState<string | null>(null);
  const [gitNameInput, setGitNameInput] = useState("");
  const [gitEmailInput, setGitEmailInput] = useState("");
  const [databases, setDatabases] = useState<DatabaseItem[]>([]);
  const [dbConnUri, setDbConnUri] = useState<string | null>(null);
  const [tooling, setTooling] = useState<Record<string, Record<string, { installed: boolean; version?: string | null }>> | null>(null);

  // Run & Deploy state
  const [runId, setRunId] = useState<string | null>(null);
  const [runStatus, setRunStatus] = useState<string | null>(null);
  const [runLogs, setRunLogs] = useState<string[]>([]);
  const [deployLogs, setDeployLogs] = useState<BuildLogItem[]>([]);
  const [deployStatus, setDeployStatus] = useState<string | null>(null);
  const [deployedUrl, setDeployedUrl] = useState<string | null>(null);

  const draggingRef = useRef<"sidebar" | "bottom" | null>(null);

  const activeTab = useMemo(() => tabs.find((t) => t.path === activePath) ?? null, [tabs, activePath]);
  const allFilePaths = useMemo(() => flattenFiles(tree), [tree]);

  const refreshWorkspaces = useCallback(async () => {
    const res = await studioApi.workspaces();
    setProjects(res.projects);
    setTemplates(res.templates);
    return res;
  }, []);

  const refreshTree = useCallback(async (ws: string) => {
    if (!ws) return;
    const res = await studioApi.fileTree(ws);
    setTree(res.items);
  }, []);

  useEffect(() => {
    refreshWorkspaces().then((res) => {
      if (!workspace && res.projects.length > 0) {
        const first = res.projects[0];
        setWorkspace(first.path);
        if (first.local_url) setPreviewUrl(first.local_url);
      }
    });
    studioApi.tooling().then(setTooling).catch(() => {});
  }, [refreshWorkspaces, workspace]);

  useEffect(() => {
    if (workspace) {
      refreshTree(workspace).catch(() => {});
    }
  }, [workspace, refreshTree]);

  useEffect(() => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }, [prefs]);

  // Panel drag resizing
  useEffect(() => {
    function onMove(e: MouseEvent) {
      if (draggingRef.current === "sidebar") {
        setSidebarWidth(Math.max(170, Math.min(440, e.clientX - 48)));
      } else if (draggingRef.current === "bottom") {
        setBottomHeight(Math.max(120, Math.min(460, window.innerHeight - e.clientY)));
      }
    }
    function onUp() {
      draggingRef.current = null;
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  const openFile = useCallback(
    async (path: string) => {
      if (!workspace) return;
      const existing = tabs.find((t) => t.path === path);
      if (existing) {
        setActivePath(path);
        return;
      }
      if (isImagePath(path)) {
        const tab: EditorTab = {
          path,
          name: path.split("/").pop() ?? path,
          content: "",
          savedContent: "",
          sha256: "",
          dirty: false,
          conflict: false,
          isImage: true,
        };
        setTabs((prev) => [...prev, tab]);
        setActivePath(tab.path);
        return;
      }
      try {
        const data = await studioApi.readFile(workspace, path);
        const tab: EditorTab = {
          path: data.path,
          name: data.path.split("/").pop() ?? data.path,
          content: data.content,
          savedContent: data.content,
          sha256: data.sha256,
          dirty: false,
          conflict: false,
        };
        setTabs((prev) => [...prev, tab]);
        setActivePath(tab.path);
      } catch (err) {
        setStatusMsg(err instanceof Error ? err.message : "Failed to open file.");
      }
    },
    [workspace, tabs]
  );

  const saveTab = useCallback(
    async (tab: EditorTab, forceOverwrite = false) => {
      if (!workspace) return;
      try {
        const res = await studioApi.writeFile(
          workspace,
          tab.path,
          tab.content,
          forceOverwrite ? undefined : tab.sha256
        );
        setTabs((prev) =>
          prev.map((t) =>
            t.path === tab.path
              ? { ...t, savedContent: t.content, sha256: res.sha256, dirty: false, conflict: false }
              : t
          )
        );
        setStatusMsg(`Saved ${tab.name}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Save failed";
        if (msg.toLowerCase().includes("modified on disk")) {
          setTabs((prev) =>
            prev.map((t) => (t.path === tab.path ? { ...t, conflict: true } : t))
          );
        }
        setStatusMsg(msg);
      }
    },
    [workspace]
  );

  // Studio keyboard shortcuts (Ctrl+S, Ctrl+P, Ctrl+`)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (activeTab) saveTab(activeTab);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        setQuickOpen(true);
      } else if ((e.ctrlKey || e.metaKey) && e.key === "`") {
        e.preventDefault();
        setBottomOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeTab, saveTab]);

  // Poll active Run session
  useEffect(() => {
    if (!runId || runStatus !== "running") return;
    const t = setInterval(async () => {
      try {
        const st = await studioApi.runStatus(runId);
        setRunStatus(st.status);
        setRunLogs(st.logs);
      } catch {
        // ignore
      }
    }, 1000);
    return () => clearInterval(t);
  }, [runId, runStatus]);

  async function handleRun() {
    if (!workspace) return;
    setBottomOpen(true);
    setBottomTab("output");
    try {
      const res = await studioApi.startRun(workspace, activePath ?? undefined);
      setRunId(res.id);
      setRunStatus(res.status);
      setRunLogs([`> ${res.command}`]);
    } catch (err) {
      setRunStatus("failed");
      setRunLogs([err instanceof Error ? err.message : "Run failed"]);
    }
  }

  async function handleDeploy() {
    if (!workspace) return;
    const dirtyTabs = tabs.filter((t) => t.dirty);
    if (dirtyTabs.length > 0) {
      const ok = window.confirm(
        `You have ${dirtyTabs.length} unsaved file(s). Save all and deploy now?`
      );
      if (!ok) return;
      for (const dt of dirtyTabs) {
        await saveTab(dt);
      }
    }

    setBottomOpen(true);
    setBottomTab("deploy");
    setDeployStatus("queued");
    setDeployLogs([]);
    const matchedProj = projects.find((p) => p.path === workspace);
    try {
      const res = await studioApi.deploy(workspace, matchedProj?.id);
      setDeployedUrl(res.local_url);
      setPreviewUrl(res.local_url);

      const poll = setInterval(async () => {
        try {
          const logsRes = await api.deploymentLogs(res.project_id, res.deployment_id);
          setDeployLogs(logsRes.items);
          setDeployStatus(logsRes.status);
          if (logsRes.status === "healthy" || logsRes.status === "failed") {
            clearInterval(poll);
            refreshWorkspaces();
          }
        } catch {
          clearInterval(poll);
        }
      }, 1500);
    } catch (err) {
      setDeployStatus("failed");
      setStatusMsg(err instanceof Error ? err.message : "Deploy failed.");
    }
  }

  return (
    <div className="h-full w-full flex flex-col bg-[#09090B] text-[#F4F4F5] overflow-hidden">
      {/* Studio Top Action Bar */}
      <div className="h-11 px-3.5 border-b border-[#242429] bg-[#111114] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <select
            value={workspace}
            onChange={(e) => {
              setWorkspace(e.target.value);
              setTabs([]);
              setActivePath(null);
              const found = projects.find((p) => p.path === e.target.value);
              if (found?.local_url) setPreviewUrl(found.local_url);
            }}
            className="h-8 px-2.5 rounded-md bg-[#09090B] border border-[#242429] text-xs text-[#F4F4F5] max-w-[240px]"
          >
            <option value="">Select Project / Workspace...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.path}>
                {p.name} ({p.framework})
              </option>
            ))}
            {workspace && !projects.some((p) => p.path === workspace) && (
              <option value={workspace}>{workspace}</option>
            )}
          </select>

          <button
            onClick={async () => {
              setStatusMsg("Opening folder picker...");
              try {
                const res = await studioApi.pickFolder();
                if (res.path) {
                  setWorkspace(res.path);
                  setTabs([]);
                  setActivePath(null);
                  setStatusMsg(`Opened ${res.path}`);
                } else {
                  setStatusMsg(null);
                }
              } catch (err) {
                setStatusMsg(err instanceof Error ? err.message : "Folder picker failed.");
              }
            }}
            className="h-8 px-3 rounded-md bg-[#18181C] hover:bg-[#242429] text-xs text-[#E4E4E7] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" /> Open Folder
          </button>

          <button
            onClick={() => setShowTemplateModal(true)}
            className="h-8 px-3 rounded-md bg-[#18181C] hover:bg-[#242429] text-xs text-[#E4E4E7] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New Project
          </button>

          <button
            onClick={() => {
              setCloneError(null);
              setShowCloneModal(true);
            }}
            className="h-8 px-3 rounded-md bg-[#18181C] hover:bg-[#242429] text-xs text-[#E4E4E7] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <GitBranch className="w-3.5 h-3.5" /> Clone GitHub
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {statusMsg && (
            <span className="hidden lg:inline text-[11px] font-mono text-[#A1A1AA] mr-2 truncate max-w-[200px]">
              {statusMsg}
            </span>
          )}
          {activeTab?.dirty && (
            <button
              onClick={() => saveTab(activeTab)}
              className="h-7 px-2.5 rounded bg-[#18181C] hover:bg-[#242429] text-[11px] text-[#F59E0B] inline-flex items-center gap-1 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save
            </button>
          )}
          {runStatus === "running" && runId ? (
            <button
              onClick={() => studioApi.stopRun(runId)}
              className="h-7 px-2.5 rounded bg-[#1C1214] border border-[#4C1D24] text-[11px] text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
            >
              <Square className="w-3 h-3" /> Stop
            </button>
          ) : (
            <button
              disabled={!workspace}
              onClick={handleRun}
              className="h-7 px-2.5 rounded bg-[#18181C] hover:bg-[#242429] text-[11px] text-[#22C55E] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <Play className="w-3 h-3" /> Run
            </button>
          )}
          <button
            disabled={!workspace}
            onClick={handleDeploy}
            className="h-7 px-3 rounded bg-[#F4F4F5] text-[#09090B] text-[11px] font-medium hover:bg-[#E4E4E7] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <Rocket className="w-3 h-3" /> Deploy
          </button>
          <button
            onClick={() => setPreviewOpen((v) => !v)}
            title="Toggle Live Preview"
            className={`h-7 px-2 rounded border text-[11px] inline-flex items-center gap-1 cursor-pointer ${
              previewOpen
                ? "bg-[#1C1C22] border-[#34343C] text-[#F4F4F5]"
                : "bg-[#18181C] border-transparent text-[#A1A1AA]"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setBottomOpen((v) => !v)}
            title="Toggle Terminal (Ctrl+`)"
            className={`h-7 px-2 rounded border text-[11px] inline-flex items-center gap-1 cursor-pointer ${
              bottomOpen
                ? "bg-[#1C1C22] border-[#34343C] text-[#F4F4F5]"
                : "bg-[#18181C] border-transparent text-[#A1A1AA]"
            }`}
          >
            <TerminalIcon className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setShowPrefs(true)}
            title="Editor Settings"
            className="h-7 px-2 rounded bg-[#18181C] text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main 4-Area Workspace Row */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Activity Bar */}
        <div className="w-11 bg-[#111114] border-r border-[#242429] flex flex-col items-center py-2 gap-1.5 shrink-0">
          {(
            [
              ["explorer", Files, "Explorer"],
              ["search", Search, "Search"],
              ["git", GitBranch, "Source Control"],
              ["database", Database, "Databases"],
              ["tooling", Wrench, "Tooling & Debuggers"],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              title={label}
              onClick={() => {
                setActivity(id);
                if (id === "git" && workspace) studioApi.gitStatus(workspace).then(setGitStatus).catch(() => {});
                if (id === "database") api.databases().then((r) => setDatabases(r.items)).catch(() => {});
                if (id === "tooling") studioApi.tooling().then(setTooling).catch(() => {});
              }}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                activity === id
                  ? "bg-[#1C1C22] text-[#F4F4F5]"
                  : "text-[#71717A] hover:text-[#F4F4F5] hover:bg-[#18181C]"
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>

        {/* Resizable Sidebar (auto-hidden on Explorer welcome when no workspace is open) */}
        {(workspace || activity !== "explorer") && (
        <div
          style={{ width: sidebarWidth }}
          className="bg-[#111114] border-r border-[#242429] shrink-0 overflow-hidden flex flex-col"
        >
          {activity === "explorer" && workspace && (
            <FileExplorer
              workspace={workspace}
              nodes={tree}
              activePath={activePath}
              onSelectFile={openFile}
              onCreateEntry={async (p, type) => {
                await studioApi.createEntry(workspace, p, type);
                await refreshTree(workspace);
                if (type === "file") openFile(p);
              }}
              onRenameEntry={async (o, n) => {
                await studioApi.renameEntry(workspace, o, n);
                await refreshTree(workspace);
              }}
              onDeleteEntry={async (p) => {
                await studioApi.deleteEntry(workspace, p);
                setTabs((prev) => prev.filter((t) => t.path !== p));
                await refreshTree(workspace);
              }}
              onRefresh={() => refreshTree(workspace)}
            />
          )}

          {activity === "search" && (
            <div className="p-3 space-y-3 overflow-y-auto flex-1">
              <input
                value={searchQuery}
                onChange={async (e) => {
                  const q = e.target.value;
                  setSearchQuery(q);
                  if (workspace && q.trim().length >= 2) {
                    const res = await studioApi.searchFiles(workspace, q);
                    setSearchResults(res.items);
                  } else {
                    setSearchResults([]);
                  }
                }}
                placeholder="Search in workspace..."
                className="w-full h-8 px-2.5 rounded bg-[#09090B] border border-[#242429] text-xs text-[#F4F4F5]"
              />
              <div className="space-y-1">
                {searchResults.map((r, i) => (
                  <button
                    key={i}
                    onClick={() => openFile(r.path)}
                    className="w-full text-left p-2 rounded hover:bg-[#18181C] text-xs cursor-pointer"
                  >
                    <div className="font-mono text-[11px] text-[#E4E4E7] truncate">
                      {r.path}:{r.line}
                    </div>
                    <div className="text-[10px] text-[#71717A] truncate">{r.preview}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activity === "git" && (
            <div className="p-3 space-y-3 overflow-y-auto flex-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#A1A1AA] uppercase text-[10px]">
                  Git ({gitStatus?.branch ?? "not a repo"})
                </span>
                <button
                  onClick={() => workspace && studioApi.gitStatus(workspace).then(setGitStatus)}
                  className="p-1 text-[#71717A] hover:text-[#F4F4F5] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
              {gitStatus?.is_repo && (
                <>
                  {/* GitHub Auth & Remote Info */}
                  <div className="p-2 rounded bg-[#09090B] border border-[#1E1E24] space-y-1 text-[10px]">
                    <div className="flex justify-between gap-2">
                      <span className="text-[#71717A]">Auth</span>
                      <span className={gitStatus.gh_logged_in || gitStatus.credential_helper ? "text-[#22C55E]" : "text-[#F59E0B]"}>
                        {gitStatus.gh_logged_in
                          ? `GitHub (${gitStatus.gh_user ?? "signed in"})`
                          : gitStatus.credential_helper
                          ? `Git (${gitStatus.credential_helper})`
                          : "Not configured"}
                      </span>
                    </div>
                    {gitStatus.remote_url && (
                      <div className="text-[#71717A] font-mono truncate" title={gitStatus.remote_url}>
                        {gitStatus.remote_url}
                      </div>
                    )}
                    {(!gitStatus.user_name || !gitStatus.user_email) && (
                      <div className="pt-1.5 space-y-1 border-t border-[#1E1E24]">
                        <div className="text-[#F59E0B]">Set Git identity to commit:</div>
                        <input
                          value={gitNameInput}
                          onChange={(e) => setGitNameInput(e.target.value)}
                          placeholder="Your Name"
                          className="w-full h-6 px-1.5 rounded bg-[#111114] border border-[#242429] text-[10px]"
                        />
                        <input
                          value={gitEmailInput}
                          onChange={(e) => setGitEmailInput(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full h-6 px-1.5 rounded bg-[#111114] border border-[#242429] text-[10px]"
                        />
                        <button
                          onClick={async () => {
                            if (!workspace) return;
                            await studioApi.gitSetIdentity(workspace, gitNameInput, gitEmailInput);
                            setGitStatus(await studioApi.gitStatus(workspace));
                          }}
                          className="w-full h-6 rounded bg-[#18181C] text-[#E4E4E7] text-[10px] cursor-pointer"
                        >
                          Save Identity
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-1.5">
                    <input
                      value={gitCommitMsg}
                      onChange={(e) => setGitCommitMsg(e.target.value)}
                      placeholder="Commit message..."
                      className="flex-1 h-8 px-2 rounded bg-[#09090B] border border-[#242429] text-xs"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={async () => {
                        if (!workspace || !gitCommitMsg.trim()) return;
                        setGitFeedback(null);
                        try {
                          await studioApi.gitStage(workspace, ".");
                          const res = await studioApi.gitCommit(workspace, gitCommitMsg);
                          setGitCommitMsg("");
                          setGitFeedback(res.output || "Committed.");
                          setGitStatus(await studioApi.gitStatus(workspace));
                        } catch (err) {
                          setGitFeedback(err instanceof Error ? err.message : "Commit failed");
                        }
                      }}
                      className="flex-1 h-7 rounded bg-[#F4F4F5] text-[#09090B] text-[11px] font-medium cursor-pointer"
                    >
                      Stage &amp; Commit
                    </button>
                    <button
                      onClick={async () => {
                        if (!workspace) return;
                        setGitFeedback(null);
                        try {
                          const res = await studioApi.gitPull(workspace);
                          setGitFeedback(res.output || "Pulled.");
                          setGitStatus(await studioApi.gitStatus(workspace));
                        } catch (err) {
                          setGitFeedback(err instanceof Error ? err.message : "Pull failed");
                        }
                      }}
                      className="h-7 px-2 rounded bg-[#18181C] text-[11px] text-[#E4E4E7] cursor-pointer"
                    >
                      Pull
                    </button>
                    <button
                      onClick={async () => {
                        if (!workspace) return;
                        setGitFeedback("Pushing to origin...");
                        try {
                          const res = await studioApi.gitPush(workspace);
                          setGitFeedback(res.output || "Pushed to GitHub.");
                        } catch (err) {
                          setGitFeedback(err instanceof Error ? err.message : "Push failed");
                        }
                      }}
                      className="h-7 px-2 rounded bg-[#18181C] text-[11px] text-[#38BDF8] cursor-pointer"
                    >
                      Push
                    </button>
                  </div>
                  {gitFeedback && (
                    <div className="p-2 rounded bg-[#09090B] border border-[#242429] text-[10px] text-[#D4D4D8] break-words">
                      {gitFeedback}
                    </div>
                  )}
                  <div className="space-y-1 pt-2 border-t border-[#242429]">
                    {gitStatus.changes.map((c) => (
                      <button
                        key={c.path}
                        onClick={async () => {
                          const d = await studioApi.gitDiff(workspace, c.path);
                          setGitDiffText(d.diff || "No diff (untracked or binary)");
                        }}
                        className="w-full text-left px-2 py-1 rounded hover:bg-[#18181C] font-mono text-[11px] flex justify-between cursor-pointer"
                      >
                        <span className="truncate text-[#D4D4D8]">{c.path}</span>
                        <span className="text-[#F59E0B]">{c.status}</span>
                      </button>
                    ))}
                  </div>
                  {gitDiffText && (
                    <pre className="p-2 rounded bg-[#09090B] border border-[#242429] font-mono text-[10px] max-h-40 overflow-auto text-[#A1A1AA]">
                      {gitDiffText}
                    </pre>
                  )}
                </>
              )}
            </div>
          )}

          {activity === "database" && (
            <div className="p-3 space-y-3 overflow-y-auto flex-1 text-xs">
              <div className="font-semibold text-[#A1A1AA] uppercase text-[10px]">
                PostgreSQL Instances
              </div>
              {databases.length === 0 ? (
                <div className="text-[#71717A]">No databases provisioned yet.</div>
              ) : (
                databases.map((d) => (
                  <div
                    key={d.id}
                    className="p-2.5 rounded-lg bg-[#09090B] border border-[#242429] space-y-1.5"
                  >
                    <div className="flex justify-between font-medium">
                      <span>{d.name}</span>
                      <span className="font-mono text-[10px] text-[#22C55E]">{d.status}</span>
                    </div>
                    <button
                      onClick={async () => {
                        const c = await api.databaseConnection(d.id);
                        setDbConnUri(`DATABASE_URL=${c.connection_string}`);
                      }}
                      className="w-full h-7 rounded bg-[#18181C] hover:bg-[#242429] text-[11px] text-[#38BDF8] cursor-pointer"
                    >
                      Get DATABASE_URL
                    </button>
                  </div>
                ))
              )}
              {dbConnUri && (
                <div className="p-2 rounded bg-[#09090B] border border-[#242429] font-mono text-[10px] text-[#38BDF8] break-all">
                  {dbConnUri}
                </div>
              )}
            </div>
          )}

          {activity === "tooling" && (
            <div className="p-3 space-y-3 overflow-y-auto flex-1 text-xs">
              <div className="font-semibold text-[#A1A1AA] uppercase text-[10px]">
                Detected Local Tooling
              </div>
              {tooling &&
                Object.entries(tooling).map(([group, items]) => (
                  <div key={group} className="space-y-1">
                    <div className="text-[10px] font-mono text-[#71717A] uppercase pt-1">
                      {group.replace("_", " ")}
                    </div>
                    {Object.entries(items).map(([name, info]) => (
                      <div
                        key={name}
                        className="flex items-center justify-between px-2 py-1 rounded bg-[#09090B] border border-[#1E1E24]"
                      >
                        <span className="font-mono text-[11px]">{name}</span>
                        <span
                          className={`font-mono text-[10px] ${
                            info.installed ? "text-[#22C55E]" : "text-[#71717A]"
                          }`}
                        >
                          {info.installed ? info.version ?? "Ready" : "Missing"}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
            </div>
          )}
        </div>
        )}

        {/* Sidebar Resize Handle */}
        {(workspace || activity !== "explorer") && (
        <div
          onMouseDown={() => (draggingRef.current = "sidebar")}
          className="w-1 bg-transparent hover:bg-[#3F3F46] cursor-col-resize shrink-0"
        />
        )}

        {/* Center Editor + Bottom Panel + Optional Right Preview */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* Monaco Editor Area */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
              {activeTab && (
                <div className="h-9 bg-[#111114] border-b border-[#242429] flex items-center overflow-x-auto shrink-0">
                {tabs.map((t) => (
                  <div
                    key={t.path}
                    onClick={() => setActivePath(t.path)}
                    className={`h-full px-3 border-r border-[#242429] flex items-center gap-2 text-xs font-mono cursor-pointer shrink-0 ${
                      activePath === t.path
                        ? "bg-[#09090B] text-[#F4F4F5]"
                        : "text-[#71717A] hover:text-[#D4D4D8]"
                    }`}
                  >
                    <span>{t.name}</span>
                    {t.dirty && <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setTabs((prev) => {
                          const next = prev.filter((x) => x.path !== t.path);
                          if (activePath === t.path) setActivePath(next[0]?.path ?? null);
                          return next;
                        });
                      }}
                      className="hover:text-[#FCA5A5] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              )}

              {activeTab?.conflict && (
                <div className="px-3 py-1.5 bg-[#292011] border-b border-[#3F3117] text-xs text-[#FCD34D] flex items-center justify-between">
                  <span>File changed externally on disk.</span>
                  <button
                    onClick={() => saveTab(activeTab, true)}
                    className="px-2 py-0.5 rounded bg-[#F59E0B] text-[#09090B] font-medium cursor-pointer"
                  >
                    Overwrite Disk
                  </button>
                </div>
              )}

              <div className="flex-1 min-h-0 bg-[#09090B]">
                {activeTab ? (
                  activeTab.isImage ? (
                    <div className="h-full w-full overflow-auto flex flex-col items-center justify-center p-6 gap-3">
                      <img
                        src={`/api/v1/studio/files/raw?workspace=${encodeURIComponent(
                          workspace
                        )}&path=${encodeURIComponent(activeTab.path)}${
                          getStoredToken() ? `&token=${encodeURIComponent(getStoredToken()!)}` : ""
                        }`}
                        alt={activeTab.name}
                        className="max-w-full max-h-[80%] object-contain rounded border border-[#242429] bg-[#111114]"
                      />
                      <span className="font-mono text-[11px] text-[#71717A]">{activeTab.path}</span>
                    </div>
                  ) : (
                  <Suspense
                    fallback={
                      <div className="p-6 text-xs font-mono text-[#71717A]">
                        Loading Monaco Editor...
                      </div>
                    }
                  >
                    <MonacoEditor
                      height="100%"
                      theme="vs-dark"
                      path={activeTab.path}
                      language={inferLanguage(activeTab.path)}
                      value={activeTab.content}
                      onChange={(val) => {
                        const nextVal = val ?? "";
                        setTabs((prev) =>
                          prev.map((t) =>
                            t.path === activeTab.path
                              ? { ...t, content: nextVal, dirty: nextVal !== t.savedContent }
                              : t
                          )
                        );
                      }}
                      options={{
                        fontSize: prefs.fontSize,
                        tabSize: prefs.tabSize,
                        wordWrap: prefs.wordWrap,
                        minimap: { enabled: prefs.minimap },
                        fontFamily: '"JetBrains Mono", Consolas, monospace',
                        automaticLayout: true,
                        scrollBeyondLastLine: false,
                      }}
                    />
                  </Suspense>
                  )
                ) : (
                  <div className="h-full overflow-y-auto flex items-center justify-center p-6 sm:p-10 bg-[#09090D]">
                    <div className="max-w-4xl w-full space-y-8 animate-view-enter">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-3">
                          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#13131A] border border-white/10 font-mono text-[11px] uppercase tracking-wider text-[#38BDF8]">
                            CAMPUS CLOUD STUDIO
                          </div>
                          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F3EE]">
                            Code. <span className="text-[#38BDF8]">Build.</span>{" "}
                            <span className="text-[#34D399]">Run.</span> Deploy.
                          </h2>
                          <p className="text-sm text-[#A1A1AA] max-w-xl">
                            Open a local folder, clone a GitHub repository, or create a starter project to begin.
                          </p>
                        </div>

                        <div className="px-4 py-3 rounded-xl bg-[#111116] border border-[#34D399]/25 flex items-center gap-3 shrink-0">
                          <div className="w-8 h-8 rounded-lg bg-[#34D399]/15 flex items-center justify-center">
                            <Check className="w-4 h-4 text-[#34D399]" />
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-[#F5F3EE]">Ready to code?</div>
                            <div className="text-[11px] text-[#A1A1AA]">Local IDE &amp; Terminal ready</div>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <button
                          onClick={async () => {
                            const res = await studioApi.pickFolder();
                            if (res.path) {
                              setWorkspace(res.path);
                              setTabs([]);
                              setActivePath(null);
                            }
                          }}
                          className="group rounded-xl p-5 bg-[#10131C] border border-[#38BDF8]/35 hover:border-[#38BDF8]/70 hover:bg-[#131824] transition-colors text-left flex items-center justify-between gap-4 cursor-pointer"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/25 flex items-center justify-center shrink-0">
                              <FolderOpen className="w-5 h-5 text-[#38BDF8]" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-[#F5F3EE]">Open Folder</div>
                              <div className="text-xs text-[#A1A1AA] truncate">Any folder on C:\ or D:\</div>
                            </div>
                          </div>
                          <span className="w-7 h-7 rounded-full border border-white/10 group-hover:border-[#38BDF8]/50 flex items-center justify-center text-xs text-zinc-400 group-hover:text-[#38BDF8] shrink-0">
                            →
                          </span>
                        </button>

                        <button
                          onClick={() => setShowTemplateModal(true)}
                          className="group rounded-xl p-5 bg-[#101715] border border-[#34D399]/35 hover:border-[#34D399]/70 hover:bg-[#131D1A] transition-colors text-left flex items-center justify-between gap-4 cursor-pointer"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-[#34D399]/15 border border-[#34D399]/25 flex items-center justify-center shrink-0">
                              <Plus className="w-5 h-5 text-[#34D399]" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-[#F5F3EE]">New Project</div>
                              <div className="text-xs text-[#A1A1AA] truncate">9 starter templates</div>
                            </div>
                          </div>
                          <span className="w-7 h-7 rounded-full border border-white/10 group-hover:border-[#34D399]/50 flex items-center justify-center text-xs text-zinc-400 group-hover:text-[#34D399] shrink-0">
                            →
                          </span>
                        </button>

                        <button
                          onClick={() => {
                            setCloneError(null);
                            setShowCloneModal(true);
                          }}
                          className="group rounded-xl p-5 bg-[#161410] border border-[#D4AF37]/35 hover:border-[#D4AF37]/70 hover:bg-[#1C1913] transition-colors text-left flex items-center justify-between gap-4 cursor-pointer"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/25 flex items-center justify-center shrink-0">
                              <GitBranch className="w-5 h-5 text-[#D4AF37]" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-[#F5F3EE]">Clone GitHub</div>
                              <div className="text-xs text-[#A1A1AA] truncate">HTTPS repo into Studio</div>
                            </div>
                          </div>
                          <span className="w-7 h-7 rounded-full border border-white/10 group-hover:border-[#D4AF37]/50 flex items-center justify-center text-xs text-zinc-400 group-hover:text-[#D4AF37] shrink-0">
                            →
                          </span>
                        </button>
                      </div>

                      {projects.length > 0 && (
                        <div className="rounded-xl p-4 bg-[#111116] border border-white/[0.08] space-y-2.5">
                          <div className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                            Recent Workspaces
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                            {projects.slice(0, 4).map((p) => (
                              <button
                                key={p.id}
                                onClick={() => {
                                  setWorkspace(p.path);
                                  setTabs([]);
                                  setActivePath(null);
                                  if (p.local_url) setPreviewUrl(p.local_url);
                                }}
                                className="px-3 py-2 rounded-lg bg-[#09090D] border border-white/[0.06] hover:border-white/20 text-left flex items-center justify-between text-xs cursor-pointer"
                              >
                                <span className="font-medium text-[#F5F3EE] truncate">{p.name}</span>
                                <span className="font-mono text-[10px] text-[#34D399]">{p.framework}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap justify-center gap-4 text-[11px] font-mono text-[#71717A]">
                        <span><kbd className="px-1.5 py-0.5 rounded bg-white/5 text-[#B8B2A6]">Ctrl+P</kbd> Quick Open</span>
                        <span><kbd className="px-1.5 py-0.5 rounded bg-white/5 text-[#B8B2A6]">Ctrl+S</kbd> Save</span>
                        <span><kbd className="px-1.5 py-0.5 rounded bg-white/5 text-[#B8B2A6]">Ctrl+`</kbd> Terminal</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Optional Right Live Preview Split */}
            {previewOpen && (
              <div className="w-[38%] border-l border-[#242429] flex flex-col bg-[#09090B] shrink-0">
                <div className="h-9 px-3 border-b border-[#242429] bg-[#111114] flex items-center gap-2">
                  <input
                    value={previewUrl}
                    onChange={(e) => setPreviewUrl(e.target.value)}
                    placeholder="http://127.0.0.1:10000"
                    className="flex-1 h-6 px-2 rounded bg-[#09090B] border border-[#242429] font-mono text-[11px] text-[#F4F4F5]"
                  />
                  {previewUrl && (
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#38BDF8] hover:text-[#7DD3FC]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
                {previewUrl ? (
                  <iframe src={previewUrl} title="Live Preview" className="flex-1 w-full bg-white" />
                ) : (
                  <div className="flex-1 flex items-center justify-center text-xs text-[#71717A] p-4 text-center">
                    Deploy or start your app, then enter its local URL above to preview live.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Resizable Bottom Panel */}
          {bottomOpen && (
            <>
              <div
                onMouseDown={() => (draggingRef.current = "bottom")}
                className="h-1 bg-transparent hover:bg-[#3F3F46] cursor-row-resize shrink-0"
              />
              <div
                style={{ height: bottomHeight }}
                className="border-t border-[#242429] bg-[#09090B] flex flex-col shrink-0"
              >
                <div className="h-8 px-3 border-b border-[#242429] bg-[#111114] flex items-center justify-between">
                  <div className="flex items-center gap-3 text-xs">
                    {(
                      [
                        ["terminal", "Terminal"],
                        ["output", `Run Output${runStatus ? ` (${runStatus})` : ""}`],
                        ["deploy", `Deploy Logs${deployStatus ? ` (${deployStatus})` : ""}`],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        onClick={() => setBottomTab(id)}
                        className={`h-8 border-b-2 text-[11px] font-medium cursor-pointer ${
                          bottomTab === id
                            ? "border-[#F4F4F5] text-[#F4F4F5]"
                            : "border-transparent text-[#71717A] hover:text-[#D4D4D8]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {deployedUrl && deployStatus === "healthy" && (
                    <a
                      href={deployedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-mono text-[#22C55E] hover:underline inline-flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" /> Live at {deployedUrl}
                    </a>
                  )}
                </div>

                <div className="flex-1 min-h-0 overflow-hidden">
                  {bottomTab === "terminal" && workspace && <TerminalPanel workspace={workspace} />}
                  {bottomTab === "output" && (
                    <pre className="h-full p-3 overflow-y-auto font-mono text-[11px] text-[#D4D4D8]">
                      {runLogs.length > 0 ? runLogs.join("\n") : "Click Run to execute the active file or project."}
                    </pre>
                  )}
                  {bottomTab === "deploy" && (
                    <pre className="h-full p-3 overflow-y-auto font-mono text-[11px] text-[#D4D4D8]">
                      {deployLogs.length > 0
                        ? deployLogs.map((l) => `[${l.stream}] ${l.message}`).join("\n")
                        : "Click Deploy to build and launch through CAMPUS CLOUD."}
                    </pre>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Quick File Open Modal (Ctrl+P) */}
      {quickOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-start justify-center pt-[14vh] px-4"
          onClick={() => setQuickOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-[#111114] border border-[#2C2C34] rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              autoFocus
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Open file by name..."
              className="w-full h-11 px-4 bg-transparent border-b border-[#242429] text-xs font-mono text-[#F4F4F5] focus:outline-none"
            />
            <div className="max-h-64 overflow-y-auto p-1.5">
              {allFilePaths
                .filter((p) => p.toLowerCase().includes(quickQuery.toLowerCase()))
                .slice(0, 30)
                .map((p) => (
                  <button
                    key={p}
                    onClick={() => {
                      openFile(p);
                      setQuickOpen(false);
                      setQuickQuery("");
                    }}
                    className="w-full text-left px-3 py-2 rounded hover:bg-[#18181C] font-mono text-xs text-[#E4E4E7] cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* New Project from Template Modal */}
      {showTemplateModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setShowTemplateModal(false)}
        >
          <div
            className="w-full max-w-md bg-[#111114] border border-[#2C2C34] rounded-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-medium text-[#F4F4F5]">Create Project from Template</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#A1A1AA] mb-1">Project Name</label>
                <input
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="my-new-app"
                  className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-[#242429] text-xs text-[#F4F4F5]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A1A1AA] mb-1">Template</label>
                <select
                  value={tplId}
                  onChange={(e) => setTplId(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-[#242429] text-xs text-[#F4F4F5]"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowTemplateModal(false)}
                className="h-8 px-3 rounded bg-[#18181C] text-xs text-[#A1A1AA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!tplName.trim()) return;
                  const res = await studioApi.createTemplate(tplName.trim(), tplId);
                  setWorkspace(res.path);
                  setTabs([]);
                  setActivePath(null);
                  setTplName("");
                  setShowTemplateModal(false);
                }}
                className="h-8 px-4 rounded bg-[#F4F4F5] text-[#09090B] text-xs font-medium cursor-pointer"
              >
                Create &amp; Open
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clone GitHub Repository Modal */}
      {showCloneModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setShowCloneModal(false)}
        >
          <div
            className="w-full max-w-md bg-[#111114] border border-[#2C2C34] rounded-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-medium text-[#F4F4F5]">Clone GitHub Repository into Studio</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#A1A1AA] mb-1">Project Name</label>
                <input
                  value={cloneName}
                  onChange={(e) => setCloneName(e.target.value)}
                  placeholder="my-github-app"
                  className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-[#242429] text-xs text-[#F4F4F5]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A1A1AA] mb-1">HTTPS Repository URL</label>
                <input
                  value={cloneUrl}
                  onChange={(e) => setCloneUrl(e.target.value)}
                  placeholder="https://github.com/username/repo.git"
                  className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-[#242429] font-mono text-xs text-[#F4F4F5]"
                />
              </div>
              {cloneError && <div className="text-xs text-[#FCA5A5]">{cloneError}</div>}
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowCloneModal(false)}
                className="h-8 px-3 rounded bg-[#18181C] text-xs text-[#A1A1AA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                disabled={cloning}
                onClick={async () => {
                  if (!cloneName.trim() || !cloneUrl.trim()) return;
                  setCloning(true);
                  setCloneError(null);
                  try {
                    const created = await api.createProject({
                      name: cloneName.trim(),
                      source_type: "git",
                      git_url: cloneUrl.trim(),
                    });
                    await refreshWorkspaces();
                    setWorkspace(created.source_path);
                    setTabs([]);
                    setActivePath(null);
                    setCloneName("");
                    setCloneUrl("");
                    setShowCloneModal(false);
                  } catch (err) {
                    setCloneError(err instanceof Error ? err.message : "Clone failed.");
                  } finally {
                    setCloning(false);
                  }
                }}
                className="h-8 px-4 rounded bg-[#F4F4F5] text-[#09090B] text-xs font-medium disabled:opacity-50 cursor-pointer"
              >
                {cloning ? "Cloning..." : "Clone & Open"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Editor Preferences Modal */}
      {showPrefs && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setShowPrefs(false)}
        >
          <div
            className="w-full max-w-sm bg-[#111114] border border-[#2C2C34] rounded-xl p-5 space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-medium text-[#F4F4F5]">Editor Settings</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span>Font Size</span>
                <input
                  type="number"
                  min={10}
                  max={24}
                  value={prefs.fontSize}
                  onChange={(e) => setPrefs({ ...prefs, fontSize: Number(e.target.value) })}
                  className="w-16 h-7 px-2 rounded bg-[#09090B] border border-[#242429] font-mono"
                />
              </div>
              <div className="flex justify-between items-center">
                <span>Tab Size</span>
                <input
                  type="number"
                  min={2}
                  max={8}
                  value={prefs.tabSize}
                  onChange={(e) => setPrefs({ ...prefs, tabSize: Number(e.target.value) })}
                  className="w-16 h-7 px-2 rounded bg-[#09090B] border border-[#242429] font-mono"
                />
              </div>
              <label className="flex justify-between items-center cursor-pointer">
                <span>Word Wrap</span>
                <input
                  type="checkbox"
                  checked={prefs.wordWrap === "on"}
                  onChange={(e) => setPrefs({ ...prefs, wordWrap: e.target.checked ? "on" : "off" })}
                />
              </label>
              <label className="flex justify-between items-center cursor-pointer">
                <span>Minimap</span>
                <input
                  type="checkbox"
                  checked={prefs.minimap}
                  onChange={(e) => setPrefs({ ...prefs, minimap: e.target.checked })}
                />
              </label>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setShowPrefs(false)}
                className="h-8 px-4 rounded bg-[#F4F4F5] text-[#09090B] font-medium cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
