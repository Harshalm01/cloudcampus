import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ExternalLink, Eye, EyeOff, GitBranch, GitCommitHorizontal, Headphones, Loader2, Lock, Monitor, Play, Plus, RefreshCw, Rocket, Save, Smartphone, Tablet, Trash2, Upload, Users, X } from "lucide-react";
import { FileExplorer } from "../studio/components/FileExplorer";
import type { StudioTreeNode } from "../studio/services/studioApi";
import { webApi, type WebProjectItem } from "./services/webApi";
import { QrShareModal } from "./components/QrShareModal";
import { CommitHistoryDrawer } from "./components/CommitHistoryDrawer";
import { AssetsDrawer } from "./components/AssetsDrawer";
import { DeployReceiptToast } from "./components/DeployReceiptToast";
import { StudioDock } from "./components/StudioDock";
import { DeployPipelineRadar } from "./components/DeployPipelineRadar";
import { MintConfettiBurst } from "./components/MintConfettiBurst";
import { DeployCertificateModal } from "./components/DeployCertificateModal";
import { DeploySpeedometer } from "./components/DeploySpeedometer";
import { StudioContextMenu, type StudioContextMenuState } from "./components/StudioContextMenu";
import { WhiteboardDrawer } from "./components/WhiteboardDrawer";
import { SchemaBlueprintDrawer } from "./components/SchemaBlueprintDrawer";
import { MembersModal } from "./components/MembersModal";
import { PneumaticPushOverlay } from "./components/PneumaticPushOverlay";
import { LaunchBreakerModal } from "./components/LaunchBreakerModal";
import { LaunchReelModal } from "./components/LaunchReelModal";
import { DbEnvGateModal } from "./components/DbEnvGateModal";
import { browserWebStore, isBrowserWebMode } from "./services/browserWebStore";

const MonacoEditor = lazy(() => import("@monaco-editor/react"));

interface TabState {
  path: string;
  name: string;
  content: string;
  savedContent: string;
  sha256: string;
  dirty: boolean;
  conflict: boolean;
}

function inferLang(path: string): string {
  const name = path.split("/").pop()?.toLowerCase() ?? "";
  if (name === "dockerfile") return "dockerfile";
  if (name === "makefile") return "makefile";
  if (name.startsWith(".env")) return "ini";
  const ext = name.split(".").pop() ?? "";
  const m: Record<string, string> = {
    html: "html",
    htm: "html",
    css: "css",
    scss: "scss",
    sass: "scss",
    less: "less",
    js: "javascript",
    mjs: "javascript",
    cjs: "javascript",
    jsx: "javascript",
    ts: "typescript",
    mts: "typescript",
    cts: "typescript",
    tsx: "typescript",
    json: "json",
    jsonc: "json",
    py: "python",
    pyw: "python",
    java: "java",
    c: "c",
    h: "c",
    cpp: "cpp",
    cc: "cpp",
    cxx: "cpp",
    hpp: "cpp",
    cs: "csharp",
    go: "go",
    rs: "rust",
    php: "php",
    rb: "ruby",
    kt: "kotlin",
    kts: "kotlin",
    swift: "swift",
    dart: "dart",
    r: "r",
    scala: "scala",
    lua: "lua",
    pl: "perl",
    sh: "shell",
    bash: "shell",
    zsh: "shell",
    ps1: "powershell",
    bat: "bat",
    cmd: "bat",
    sql: "sql",
    graphql: "graphql",
    gql: "graphql",
    xml: "xml",
    svg: "xml",
    yml: "yaml",
    yaml: "yaml",
    toml: "ini",
    ini: "ini",
    cfg: "ini",
    md: "markdown",
    markdown: "markdown",
    prisma: "sql",
    txt: "plaintext",
  };
  return m[ext] ?? "plaintext";
}

function flattenFilePaths(nodes: StudioTreeNode[]): string[] {
  const out: string[] = [];
  for (const n of nodes) {
    if (n.type === "file") {
      out.push(n.path);
    } else if (n.children) {
      out.push(...flattenFilePaths(n.children));
    }
  }
  return out;
}

function pickEntryFile(paths: string[]): string | null {
  const preferred = [
    "src/App.tsx",
    "src/App.jsx",
    "src/main.tsx",
    "src/main.jsx",
    "index.html",
    "api/index.py",
    "app.py",
    "main.py",
    "server.py",
    "backend/main.py",
    "backend/app.py",
    "runner.py",
    "server.js",
    "index.js",
    "app.js",
  ];
  for (const p of preferred) {
    if (paths.includes(p)) return p;
  }
  const runnable = paths.find((p) =>
    /\.(html|tsx|jsx|ts|js|py|go|rs|java|cpp|c|php|rb)$/i.test(p)
  );
  return runnable ?? paths[0] ?? null;
}

export function WebStudioView({
  project,
  onBack,
}: {
  project: WebProjectItem;
  onBack: () => void;
}) {
  const [tree, setTree] = useState<StudioTreeNode[]>([]);
  const [tabs, setTabs] = useState<TabState[]>([]);
  const [activePath, setActivePath] = useState<string | null>(null);
  const restoredTabsRef = useRef<string | null>(null);

  // Save open tabs & active file per project so switching sidebar tabs never loses your open files
  useEffect(() => {
    if (tabs.length === 0 && !activePath) return;
    try {
      sessionStorage.setItem(
        `cc_studio_tabs_${project.id}`,
        JSON.stringify({
          paths: tabs.map((t) => t.path),
          activePath,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [project.id, tabs, activePath]);

  // Restore previously open tabs when returning to Web Studio
  useEffect(() => {
    if (restoredTabsRef.current === project.id) return;
    const allPaths = flattenFilePaths(tree);
    if (allPaths.length === 0) return;
    restoredTabsRef.current = project.id;
    try {
      const raw = sessionStorage.getItem(`cc_studio_tabs_${project.id}`);
      if (!raw) return;
      const saved = JSON.parse(raw) as { paths?: string[]; activePath?: string | null };
      const validPaths = (saved.paths ?? []).filter((p) => allPaths.includes(p));
      if (validPaths.length === 0) return;
      Promise.all(
        validPaths.map(async (p) => {
          try {
            const res = await webApi.readFile(project.id, p);
            return {
              path: p,
              name: p.split("/").pop() ?? p,
              content: res.content,
              savedContent: res.content,
              sha256: res.sha256,
              dirty: false,
              conflict: false,
            } as TabState;
          } catch {
            return null;
          }
        })
      ).then((loaded) => {
        const clean = loaded.filter((x): x is TabState => Boolean(x));
        if (clean.length === 0) return;
        setTabs(clean);
        const target =
          saved.activePath && clean.some((t) => t.path === saved.activePath)
            ? saved.activePath
            : clean[0].path;
        setActivePath(target);
      });
    } catch {
      // ignore malformed storage
    }
  }, [project.id, tree]);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [previewOpen, setPreviewOpen] = useState(project.framework === "static");
  const [previewDoc, setPreviewDoc] = useState<string>("");
  const [previewMode, setPreviewMode] = useState<"local" | "live">(
    project.framework !== "static" && project.production_url ? "live" : "local"
  );
  const [deploying, setDeploying] = useState(false);
  const [deployMsg, setDeployMsg] = useState<string | null>(null);
  const [deployError, setDeployError] = useState<string | null>(null);
  const [deployStatus, setDeployStatus] = useState<string | null>(null);
  const [deployLogs, setDeployLogs] = useState<string[]>([]);
  const [logsOpen, setLogsOpen] = useState(false);
  const [publicUrl, setPublicUrl] = useState<string | null>(project.production_url);
  const [repoName, setRepoName] = useState<string | null>(project.repo_full_name);
  const [branchName, setBranchName] = useState<string>(project.branch ?? "main");
  const [ghMenuOpen, setGhMenuOpen] = useState(false);
  const [ghModal, setGhModal] = useState<"push" | "change_repo" | "new_branch" | null>(null);
  const [ghInput, setGhInput] = useState("");
  const [ghBusy, setGhBusy] = useState(false);
  const [deployPromptOpen, setDeployPromptOpen] = useState(false);
  const [pushDispatch, setPushDispatch] = useState<{
    repoName: string;
    branch: string;
    message: string;
  } | null>(null);
  const [crtBootKey, setCrtBootKey] = useState(0);
  const [customSiteName, setCustomSiteName] = useState(
    project.name.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "")
  );
  const [qrOpen, setQrOpen] = useState(false);
  const [certOpen, setCertOpen] = useState(false);
  const [reelOpen, setReelOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [huddleOpen, setHuddleOpen] = useState(false);
  const [memberCount, setMemberCount] = useState(1);
  const [peers, setPeers] = useState<
    {
      user_email: string;
      user_name: string;
      active_file: string;
      cursor_line: number;
      cursor_col: number;
      color: string;
      mouse_x?: number;
      mouse_y?: number;
    }[]
  >([]);
  const cursorPosRef = useRef<{ line: number; col: number }>({ line: 1, col: 1 });
  const mousePosRef = useRef<{ x: number; y: number }>({ x: -1, y: -1 });
  const [dbGate, setDbGate] = useState<{ missingKeys: string[]; reasons: string[] } | null>(null);
  const [explorerOpen, setExplorerOpen] = useState(true);
  const [deviceMode, setDeviceMode] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [rightDrawer, setRightDrawer] = useState<"commits" | "assets" | "sketch" | "schema" | null>(null);
  const [deployReceipt, setDeployReceipt] = useState<{ url: string; durationSec: number } | null>(null);
  const [confettiActive, setConfettiActive] = useState(false);
  const [contextMenu, setContextMenu] = useState<StudioContextMenuState | null>(null);
  const deployStartRef = useRef<number>(0);
  const [envOpen, setEnvOpen] = useState(false);
  const [envVars, setEnvVars] = useState<{ key: string; value: string; is_secret: boolean }[]>([]);
  const [envReveal, setEnvReveal] = useState<Record<number, boolean>>({});
  const [envBusy, setEnvBusy] = useState(false);
  const [envMsg, setEnvMsg] = useState<string | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setRepoName(project.repo_full_name);
    setBranchName(project.branch ?? "main");
    setPublicUrl(project.production_url);
  }, [project.id, project.repo_full_name, project.branch, project.production_url]);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
    };
  }, []);

  const activeTab = useMemo(() => tabs.find((t) => t.path === activePath) ?? null, [tabs, activePath]);

  // Remove duplicate hydration effect; loadTree below handles Supabase collab hydration reliably.
  useEffect(() => {
    let cancelled = false;
    const ping = async () => {
      try {
        const res = await webApi.collabHeartbeat(project.id, {
          active_file: activePath ?? "",
          cursor_line: cursorPosRef.current.line,
          cursor_col: cursorPosRef.current.col,
          mouse_x: mousePosRef.current.x,
          mouse_y: mousePosRef.current.y,
        });
        if (!cancelled) {
          setPeers(res.peers.filter((p) => p.user_email !== res.self_email));
        }
      } catch {
        // Offline or DATABASE_URL not configured — stay quiet
      }
    };
    ping();
    const iv = window.setInterval(ping, 1500);
    return () => {
      cancelled = true;
      window.clearInterval(iv);
    };
  }, [project.id, activePath]);

  const loadTree = useCallback(async () => {
    if (isBrowserWebMode()) {
      try {
        const collabRes = await webApi.collabListFiles(project.id);
        const codeFiles = collabRes.items.filter((f) => f.path !== "__campuscloud_sketch__.json");
        if (codeFiles.length > 0) {
          browserWebStore.hydrateCollabProject(project, codeFiles);
        }
      } catch {
        // Offline or not configured — fall back to local files
      }
    }
    const res = await webApi.fileTree(project.id);
    setTree(res.items);
  }, [project]);

  useEffect(() => {
    loadTree();
  }, [loadTree]);

  const openFile = useCallback(
    async (path: string) => {
      const existing = tabs.find((t) => t.path === path);
      if (existing) {
        setActivePath(path);
        return;
      }
      const data = await webApi.readFile(project.id, path);
      setTabs((prev) => [
        ...prev,
        {
          path: data.path,
          name: data.path.split("/").pop() ?? data.path,
          content: data.content,
          savedContent: data.content,
          sha256: data.sha256,
          dirty: false,
          conflict: false,
        },
      ]);
      setActivePath(data.path);
    },
    [project.id, tabs]
  );

  const saveTab = useCallback(
    async (tab: TabState, force = false) => {
      setSaveState("saving");
      try {
        const res = await webApi.writeFile(
          project.id,
          tab.path,
          tab.content,
          force ? undefined : tab.sha256
        );
        setTabs((prev) =>
          prev.map((t) =>
            t.path === tab.path
              ? { ...t, savedContent: t.content, sha256: res.sha256, dirty: false, conflict: false }
              : t
          )
        );
        setSaveState("saved");
        // Best-effort sync to shared Supabase collab workspace
        webApi.collabSaveFile(project.id, tab.path, tab.content).catch(() => {});
        webApi.collabLogActivity(project.id, "edited & saved", tab.path).catch(() => {});
      } catch (err) {
        setSaveState("error");
        const msg = err instanceof Error ? err.message : "";
        if (msg.toLowerCase().includes("modified")) {
          setTabs((prev) => prev.map((t) => (t.path === tab.path ? { ...t, conflict: true } : t)));
        }
      }
    },
    [project.id]
  );

  // Debounced autosave (850ms) — confirms only after backend persists
  useEffect(() => {
    if (!activeTab || !activeTab.dirty || activeTab.conflict) return;
    if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = window.setTimeout(() => {
      saveTab(activeTab);
    }, 850);
    return () => {
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    };
  }, [activeTab, saveTab]);

  // Assemble live HTML/CSS/JS preview in browser (only reads files that exist in tree)
  const refreshPreview = useCallback(async (forceOpen = false) => {
    if (!previewOpen && !forceOpen) return;
    const allPaths = new Set(flattenFilePaths(tree));
    if (allPaths.size === 0) return;

    try {
      const hasIndex = allPaths.has("index.html");
      if (!hasIndex) {
        if (publicUrl) {
          setPreviewMode("live");
        } else {
          setPreviewOpen(false);
        }
        setPreviewDoc("");
        return;
      }

      const htmlTab = tabs.find((t) => t.path === "index.html");
      const htmlRes = htmlTab
        ? { content: htmlTab.content }
        : await webApi.readFile(project.id, "index.html").catch(() => null);
      if (!htmlRes) return;

      let html = htmlRes.content;

      // Detect Vite/React/TS module entrypoints that cannot run raw inside about:srcdoc
      if (/src\s*=\s*["']\/?src\/[^"']+\.(tsx|ts|jsx)["']/i.test(html)) {
        const liveHint = publicUrl
          ? `<p style='margin:0.75rem 0 0;font-size:12px;color:#80ddb7;'>A live Vercel deployment is available — switch the preview toggle above to <strong>Live URL</strong> or <a href='${publicUrl}' target='_blank' rel='noreferrer' style='color:#b9f4d5;'>open it in a new tab</a>.</p>`
          : `<p style='margin:0.75rem 0 0;font-size:12px;color:#80ddb7;'>Click <strong>Deploy Public</strong> above to build and publish it live on Vercel, then preview it right here.</p>`;
        setPreviewDoc(
          "<html><body style='margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#090b0c;color:#a4aaa7;font-family:Inter,system-ui,sans-serif;padding:1.5rem;line-height:1.6;box-sizing:border-box;'>" +
            "<div style='max-width:400px;border:1px solid #303735;border-radius:14px;padding:1.25rem;background:#111416;'>" +
            "<div style='color:#80ddb7;font-size:10px;font-family:monospace;text-transform:uppercase;letter-spacing:0.12em;margin-bottom:0.5rem;'>Framework Build Required</div>" +
            `<h3 style='color:#f4f5f2;margin:0 0 0.5rem;font-size:16px;'>${project.name}</h3>` +
            "<p style='margin:0;font-size:12px;'>This project uses TypeScript/JSX modules (e.g. <code style='color:#b9f4d5;'>/src/main.tsx</code>) which require a Vite build step before running in a browser iframe.</p>" +
            liveHint +
            "</div></body></html>"
        );
        return;
      }

      // Inline any local stylesheets referenced by <link href="...">
      const readText = async (p: string): Promise<string | null> => {
        const clean = p.replace(/^\.?\//, "");
        if (!allPaths.has(clean)) return null;
        const openTab = tabs.find((t) => t.path === clean);
        if (openTab) return openTab.content;
        const res = await webApi.readFile(project.id, clean).catch(() => null);
        return res?.content ?? null;
      };

      const cssLinks = Array.from(
        html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi)
      );
      for (const m of cssLinks) {
        const href = m[1];
        if (/^https?:\/\//i.test(href)) continue;
        const css = await readText(href);
        if (css !== null) {
          html = html.replace(m[0], `<style>${css}</style>`);
        }
      }

      // Inline any local scripts referenced by <script src="...">
      const scriptTags = Array.from(
        html.matchAll(/<script[^>]+src=["']([^"']+)["'][^>]*>\s*<\/script>/gi)
      );
      for (const m of scriptTags) {
        const src = m[1];
        if (/^https?:\/\//i.test(src)) continue;
        const js = await readText(src);
        if (js !== null) {
          html = html.replace(m[0], `<script>${js}</script>`);
        }
      }

      setPreviewDoc(html);
    } catch {
      // ignore
    }
  }, [project.id, project.name, previewOpen, tabs, tree, publicUrl]);

  const handleGhSubmit = useCallback(async () => {
    const val = ghInput.trim();
    if (!val || !ghModal) return;
    setGhBusy(true);
    setDeployError(null);
    try {
      if (ghModal === "push") {
        if (activeTab?.dirty) await saveTab(activeTab);
        const res = await webApi.githubPush(project.id, val);
        setDeployMsg(`${res.output} (${repoName ?? "origin"} @ ${branchName})`);
        setPushDispatch({
          repoName: repoName ?? "origin",
          branch: branchName,
          message: val,
        });
      } else if (ghModal === "change_repo") {
        const res = await webApi.githubSetRemote(project.id, val);
        setRepoName(res.repo_full_name);
        setBranchName(res.branch);
        setDeployMsg(`Connected repo changed to ${res.repo_full_name}`);
      } else if (ghModal === "new_branch") {
        const res = await webApi.githubCreateBranch(project.id, val);
        setBranchName(res.branch);
        setDeployMsg(`Created & pushed branch '${res.branch}' in ${res.repo_full_name ?? repoName ?? "repo"}`);
      }
      setGhInput("");
      setGhModal(null);
    } catch (err) {
      setDeployError(err instanceof Error ? err.message : "GitHub action failed.");
    } finally {
      setGhBusy(false);
    }
  }, [ghInput, ghModal, activeTab, saveTab, project.id, repoName, branchName]);

  const handleRun = useCallback(async () => {
    if (activeTab?.dirty) {
      await saveTab(activeTab);
    }
    const isNonRunnable =
      !activeTab || /\.(md|txt|gitignore|dockerignore|env|example)$/i.test(activeTab.path);
    if (isNonRunnable) {
      const entry = pickEntryFile(flattenFilePaths(tree));
      if (entry) {
        await openFile(entry).catch(() => {});
      }
    }
    setPreviewOpen(true);
    await refreshPreview(true);
  }, [activeTab, saveTab, refreshPreview, tree, openFile]);

  const handleDeployPublic = useCallback(async (siteNameOverride?: string) => {
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setDeployPromptOpen(false);
    const chosenName = (siteNameOverride ?? customSiteName).trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
    const stamp = () => new Date().toLocaleTimeString();
    setDeploying(true);
    setDeployError(null);
    setDeployReceipt(null);
    deployStartRef.current = Date.now();
    setDeployStatus("uploading");
    setLogsOpen(true);
    setDeployMsg("Uploading files to Vercel...");
    setDeployLogs([`[${stamp()}] Starting public production deployment for ${chosenName || project.name}...`]);
    try {
      if (activeTab?.dirty) {
        await saveTab(activeTab);
        setDeployLogs((prev) => [...prev, `[${stamp()}] Saved active file ${activeTab.path}`]);
      }
      setDeployLogs((prev) => [...prev, `[${stamp()}] Uploading workspace files to Vercel API...`]);
      const dep = await webApi.deploy(project.id, "production", chosenName || undefined);
      setDeployStatus(dep.status);
      if (dep.status === "ready" && dep.url) {
        setPublicUrl(dep.url);
      } else if (dep.status === "error" || dep.status === "canceled") {
        setPublicUrl(null);
      }
      setDeployMsg(`Vercel status: ${dep.status}`);
      setDeployLogs((prev) => [
        ...prev,
        `[${stamp()}] Deployment created (id=${dep.id}, status=${dep.status})`,
        ...(dep.url ? [`[${stamp()}] Preview/Production URL: ${dep.url}`] : []),
      ]);

      // Continuously poll Vercel until ready or error
      pollTimerRef.current = window.setInterval(async () => {
        try {
          const ref = await webApi.refreshDeployment(dep.id);
          setDeployStatus(ref.status);
          if (ref.status === "ready" && ref.url) {
            setPublicUrl(ref.url);
          }
          setDeployMsg(`Vercel status: ${ref.status}`);
          if (ref.logs && ref.logs.length > 0) {
            setDeployLogs(ref.logs);
          }
          if (ref.status === "ready" || ref.status === "error") {
            if (pollTimerRef.current) {
              window.clearInterval(pollTimerRef.current);
              pollTimerRef.current = null;
            }
            if (ref.status === "ready") {
              setDeployMsg("Public deployment ready");
              setConfettiActive(true);
              const finalUrl = ref.url || dep.url;
              if (finalUrl) {
                setPublicUrl(finalUrl);
                setDeployReceipt({
                  url: finalUrl,
                  durationSec: Math.max(1, Math.round((Date.now() - deployStartRef.current) / 1000)),
                });
                // Sync latest deployed URL & workspace files so all collaborators see the live version
                if (isBrowserWebMode()) {
                  webApi
                    .collabSyncProject(
                      { ...project, production_url: finalUrl },
                      browserWebStore.getRawFiles(project.id)
                    )
                    .catch(() => {});
                }
                webApi.collabLogActivity(project.id, "deployed live", finalUrl).catch(() => {});
              }
            } else {
              setPublicUrl(null);
              setQrOpen(false);
              setCertOpen(false);
              setReelOpen(false);
              setDeployError("Vercel build failed. See Deployment Logs below.");
            }
          }
        } catch {
          // keep polling on transient errors
        }
      }, 3000);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Public deploy failed. Connect your Vercel token in Integrations.";
      setDeployMsg(null);
      setDeployStatus("error");
      setPublicUrl(null);
      setQrOpen(false);
      setCertOpen(false);
      setReelOpen(false);
      setDeployError(msg);
      setDeployLogs((prev) => [...prev, `[${stamp()}] ERROR: ${msg}`]);
    } finally {
      setDeploying(false);
    }
  }, [activeTab, saveTab, project.id, project.name, customSiteName]);

  useEffect(() => {
    refreshPreview();
  }, [refreshPreview]);

  return (
    <div
      className="relative h-full w-full flex flex-col bg-[#090B0C] text-[#F4F5F2] overflow-hidden"
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          mousePosRef.current = {
            x: Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10,
            y: Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10,
          };
        }
      }}
    >
      {/* Real-Time Figma-Style Floating Live Cursors (Admin & All Members) */}
      <div className="hidden sm:block pointer-events-none absolute inset-0 z-[55] overflow-hidden">
        {peers
          .filter((p) => typeof p.mouse_x === "number" && typeof p.mouse_y === "number" && p.mouse_x >= 0 && p.mouse_y >= 0)
          .map((p) => (
            <div
              key={`cur_${p.user_email}`}
              style={{
                left: `${p.mouse_x}%`,
                top: `${p.mouse_y}%`,
                transition: "left 300ms linear, top 300ms linear",
              }}
              className="absolute -translate-x-0.5 -translate-y-0.5 flex items-start gap-1"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="drop-shadow-md shrink-0">
                <path
                  d="M1 1L6.2 14L8.4 8.4L14 6.2L1 1Z"
                  fill={p.color || "#B9F4D5"}
                  stroke="#090B0C"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
              </svg>
              <span
                className="mt-2 px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold text-[#090B0C] shadow-lg whitespace-nowrap"
                style={{ backgroundColor: p.color || "#B9F4D5" }}
              >
                {p.user_name}
              </span>
            </div>
          ))}
      </div>
      {/* Web Studio Top Bar */}
      <div className="min-h-[3rem] py-2 px-2.5 sm:px-4 border-b border-[#303735]/80 bg-[#0D1012] flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 sm:gap-3 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={onBack}
            className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl border border-[#303735] bg-[#111416] text-[11px] sm:text-xs font-medium text-[#A4AAA7] hover:text-[#F4F5F2] hover:border-[#80DDB7]/50 cc-studio-btn cursor-pointer shrink-0"
          >
            ← Projects
          </button>
          <span className="font-display text-sm font-bold text-[#F4F5F2] truncate">{project.name}</span>
          <span className="font-mono text-[10px] sm:text-[11px] px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg bg-[#162922] border border-[#80DDB7]/30 text-[#B9F4D5] shrink-0">
            {project.framework}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          {saveState === "saving" && <span className="text-[#D4AF37] px-1">Saving...</span>}
          {saveState === "saved" && (
            <span className="text-[#80DDB7] inline-flex items-center gap-1 px-1">
              <Check className="w-3.5 h-3.5" /> Saved
            </span>
          )}
          {saveState === "error" && <span className="text-[#FCA5A5] px-1">Save error</span>}

          {activeTab?.dirty && (
            <button
              onClick={() => saveTab(activeTab)}
              className="h-9 px-3.5 rounded-xl border border-[#303735] bg-[#191D20] text-[#F4F5F2] hover:border-[#B9F4D5] font-semibold cc-studio-btn inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-[#80DDB7]" /> Save
            </button>
          )}
          {/* Huddle Voice Room Button (#5 · Free Jitsi Audio) */}
          <button
            type="button"
            onClick={() => setHuddleOpen((v) => !v)}
            className={`h-9 px-3 rounded-xl border font-semibold cc-studio-btn inline-flex items-center gap-1.5 cursor-pointer ${
              huddleOpen
                ? "border-[#B9F4D5] bg-[#162922] text-[#B9F4D5]"
                : "border-[#303735] bg-[#191D20] text-[#F4F5F2] hover:border-[#B9F4D5]"
            }`}
            title="Start or join live project voice huddle"
          >
            <Headphones className="w-4 h-4 text-[#80DDB7]" />
            <span>Huddle</span>
          </button>

          {/* Members Button (Real-Time Collaboration · Max 5) */}
          <button
            type="button"
            onClick={() => setMembersOpen(true)}
            className="h-9 px-3.5 rounded-xl border border-[#303735] bg-[#191D20] text-[#F4F5F2] hover:border-[#B9F4D5] font-semibold cc-studio-btn inline-flex items-center gap-2 cursor-pointer"
            title="Manage project members & live collaboration"
          >
            <Users className="w-4 h-4 text-[#80DDB7]" />
            <span>Members</span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-[#162922] text-[#B9F4D5]">
              {Math.max(memberCount, peers.length + 1)}/5
            </span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setGhMenuOpen((v) => !v)}
              className="h-9 px-3.5 rounded-xl border border-[#303735] bg-[#191D20] text-[#F4F5F2] hover:border-[#B9F4D5] font-semibold cc-studio-btn inline-flex items-center gap-2 cursor-pointer"
            >
              <GitBranch className="w-4 h-4 text-[#80DDB7]" />
              <span>GitHub Actions</span>
              <ChevronDown className={`w-3.5 h-3.5 text-[#A4AAA7] transition-transform duration-200 ${ghMenuOpen ? "rotate-180" : ""}`} />
            </button>

            {ghMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-64 rounded-xl border border-[#303735] bg-[#111416] shadow-2xl z-50 overflow-hidden text-xs font-sans cc-menu-pop">
                <div className="px-3 py-2.5 border-b border-[#303735] bg-[#090B0C]">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#727B77]">
                    Current Repository
                  </div>
                  <div className="font-mono text-[11px] text-[#B9F4D5] truncate mt-0.5">
                    {repoName ? `${repoName} (${branchName})` : "Not linked to GitHub"}
                  </div>
                </div>
                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setGhMenuOpen(false);
                      setGhInput("");
                      setGhModal("push");
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-[#F4F5F2] hover:bg-[#191D20] flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#B9F4D5] shrink-0" />
                    <span className="truncate">
                      Push to {repoName ? repoName.split("/").pop() : "repo"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGhMenuOpen(false);
                      setGhInput(repoName ?? "");
                      setGhModal("change_repo");
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-[#F4F5F2] hover:bg-[#191D20] flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#80DDB7] shrink-0" />
                    <span>Change Repo to Push</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGhMenuOpen(false);
                      setGhInput("");
                      setGhModal("new_branch");
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-[#F4F5F2] hover:bg-[#191D20] flex items-center gap-2 cursor-pointer"
                  >
                    <GitBranch className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                    <span className="truncate">
                      New Branch in {repoName ? repoName.split("/").pop() : "repo"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGhMenuOpen(false);
                      setRightDrawer("commits");
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-[#F4F5F2] hover:bg-[#191D20] flex items-center gap-2 cursor-pointer"
                  >
                    <GitCommitHorizontal className="w-3.5 h-3.5 text-[#B9F4D5] shrink-0" />
                    <span className="truncate">Commit History &amp; Graph</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={handleRun}
            className="h-9 px-3.5 rounded-xl bg-[#162922] border border-[#80DDB7]/50 text-[#B9F4D5] hover:bg-[#1D352C] font-semibold cc-studio-btn inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" /> Run
          </button>
          <button
            onClick={() => {
              setCustomSiteName(
                project.name.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "")
              );
              if (isBrowserWebMode()) {
                const scan = browserWebStore.detectDatabaseUsage(project.id);
                if (scan.usesDb && scan.missingKeys.length > 0) {
                  setDbGate({ missingKeys: scan.missingKeys, reasons: scan.reasons });
                  return;
                }
              }
              setDeployPromptOpen((v) => !v);
            }}
            disabled={deploying}
            className="h-9 px-4 rounded-xl bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] font-bold cc-studio-btn cc-deploy-btn inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {deploying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
            {deploying ? "Deploying..." : "Deploy Public"}
          </button>
        </div>
      </div>

      {envOpen && (
        <div className="px-4 py-3 border-b border-[#303735] bg-[#111416] space-y-2.5 shrink-0 cc-panel-expand">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono text-[#B9F4D5] uppercase tracking-wider text-[11px]">
              Environment Variables · {project.name}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEnvVars((prev) => [...prev, { key: "", value: "", is_secret: true }])}
                className="h-7 px-2.5 rounded-lg border border-[#303735] bg-[#191D20] text-[#F4F5F2] hover:border-[#B9F4D5] text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Variable
              </button>
              <button
                type="button"
                disabled={envBusy}
                onClick={async () => {
                  setEnvBusy(true);
                  setEnvMsg(null);
                  try {
                    const clean = envVars.filter((v) => v.key.trim());
                    await webApi.saveEnvVars(project.id, clean);
                    const sync = await webApi.syncEnvToVercel(project.id, customSiteName || undefined);
                    setEnvMsg(`Saved ${clean.length} variable(s) & synced ${sync.synced} to Vercel.`);
                  } catch (err) {
                    setEnvMsg(err instanceof Error ? err.message : "Saved locally (Vercel sync failed).");
                  } finally {
                    setEnvBusy(false);
                  }
                }}
                className="h-7 px-3 rounded-lg bg-[#B9F4D5] text-[#090B0C] font-semibold hover:bg-[#80DDB7] text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {envBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                Save &amp; Sync to Vercel
              </button>
              <button
                type="button"
                onClick={() => setEnvOpen(false)}
                className="p-1 rounded text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {envMsg && (
            <div className="text-[11px] font-mono text-[#80DDB7]">{envMsg}</div>
          )}

          {envVars.length === 0 ? (
            <div className="text-xs text-[#727B77] font-mono py-1">
              No environment variables yet. Click &quot;Add Variable&quot; to add API keys (e.g. VITE_API_URL).
            </div>
          ) : (
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {envVars.map((v, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    value={v.key}
                    onChange={(e) => {
                      const next = [...envVars];
                      next[idx] = { ...next[idx], key: e.target.value };
                      setEnvVars(next);
                    }}
                    placeholder="KEY"
                    className="w-48 h-8 px-2.5 rounded-lg bg-[#090B0C] border border-[#303735] font-mono text-xs text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5]"
                  />
                  <div className="relative flex-1">
                    <input
                      type={envReveal[idx] ? "text" : "password"}
                      value={v.value}
                      onChange={(e) => {
                        const next = [...envVars];
                        next[idx] = { ...next[idx], value: e.target.value };
                        setEnvVars(next);
                      }}
                      placeholder="value"
                      className="w-full h-8 pl-2.5 pr-8 rounded-lg bg-[#090B0C] border border-[#303735] font-mono text-xs text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5]"
                    />
                    <button
                      type="button"
                      onClick={() => setEnvReveal((p) => ({ ...p, [idx]: !p[idx] }))}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
                    >
                      {envReveal[idx] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEnvVars((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 rounded-lg border border-[#303735] bg-[#191D20] text-[#727B77] hover:text-[#FCA5A5] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {dbGate && (
        <DbEnvGateModal
          projectName={project.name}
          missingKeys={dbGate.missingKeys}
          reasons={dbGate.reasons}
          onSaveAndContinue={async (entries) => {
            const existing = (await webApi.envVars(project.id).catch(() => ({ items: [] }))).items;
            const merged = [...existing];
            for (const entry of entries) {
              const idx = merged.findIndex((e) => e.key.toUpperCase() === entry.key.toUpperCase());
              if (idx >= 0) {
                merged[idx] = { key: entry.key, value: entry.value, is_secret: true };
              } else {
                merged.push({ key: entry.key, value: entry.value, is_secret: true });
              }
            }
            await webApi.saveEnvVars(project.id, merged);
            setEnvVars(merged);
            // Auto-register any PostgreSQL connection string into the Databases tab
            for (const entry of entries) {
              const v = entry.value.trim();
              if (/^postgres(ql)?:\/\//i.test(v)) {
                try {
                  await webApi.pgAddLink(project.id, {
                    provider: "postgres",
                    label: entry.key,
                    connection_string: v,
                  });
                } catch {
                  // Ignore if already exists or DB link endpoint unavailable
                }
              }
            }
            try {
              await webApi.syncEnvToVercel(project.id, customSiteName || project.name);
            } catch {
              // If project does not exist on Vercel yet, deploy() will retry syncing
            }
            setDbGate(null);
            setDeployPromptOpen(true);
          }}
          onCancel={() => setDbGate(null)}
        />
      )}

      {deployPromptOpen && (
        <LaunchBreakerModal
          projectName={project.name}
          siteName={customSiteName}
          onSiteNameChange={(v) =>
            setCustomSiteName(v.toLowerCase().replace(/[^a-z0-9-]/g, ""))
          }
          onConfirmLaunch={() => handleDeployPublic(customSiteName)}
          onCancel={() => setDeployPromptOpen(false)}
        />
      )}

      {ghModal && (
        <div className="px-4 py-2.5 border-b border-[#303735] bg-[#111416] flex flex-wrap items-center gap-2 shrink-0 cc-panel-expand">
          <span className="text-xs font-mono text-[#B9F4D5]">
            {ghModal === "push"
              ? `Push to ${repoName ?? "repo"} (${branchName}):`
              : ghModal === "change_repo"
                ? "Change GitHub Repo:"
                : `New Branch in ${repoName ?? "repo"}:`}
          </span>
          <input
            value={ghInput}
            onChange={(e) => setGhInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleGhSubmit();
              if (e.key === "Escape") setGhModal(null);
            }}
            autoFocus
            placeholder={
              ghModal === "push"
                ? "Commit message..."
                : ghModal === "change_repo"
                  ? "https://github.com/owner/repo or owner/repo"
                  : "feature/my-branch"
            }
            className="flex-1 min-w-[220px] h-8 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-xs text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5]"
          />
          <button
            type="button"
            disabled={ghBusy || !ghInput.trim()}
            onClick={handleGhSubmit}
            className="h-8 px-3.5 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {ghBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {ghModal === "push" ? "Commit & Push" : ghModal === "change_repo" ? "Save Repo" : "Create & Push"}
          </button>
          <button
            type="button"
            onClick={() => setGhModal(null)}
            className="h-8 px-2.5 rounded-lg border border-[#303735] text-xs text-[#A4AAA7] hover:text-white cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {(deployMsg || deployError || publicUrl || deployLogs.length > 0) && (
        <div
          className={`px-4 py-1.5 border-b text-[11px] font-mono flex flex-wrap items-center justify-between gap-2 shrink-0 ${
            deployError
              ? "bg-[#1F1215] border-[#5B212A] text-[#FCA5A5]"
              : "bg-[#0D1412] border-[#34D399]/25 text-[#A7F3D0]"
          }`}
        >
          <div className="flex items-center gap-3">
            <span>{deployError ?? deployMsg ?? "Public URL ready"}</span>
            {deployLogs.length > 0 && (
              <button
                type="button"
                onClick={() => setLogsOpen((v) => !v)}
                className="underline text-[#F5F3EE] hover:text-[#38BDF8] cursor-pointer"
              >
                {logsOpen ? "Hide Logs" : "Show Logs"}
              </button>
            )}
          </div>
          {publicUrl && (
            <a
              href={publicUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[#38BDF8] hover:underline inline-flex items-center gap-1"
            >
              {publicUrl} <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {/* Main Split: Explorer | Monaco | Browser Preview */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {explorerOpen && (
        <>
          <div
            className="absolute inset-0 bg-black/55 z-20 md:hidden"
            onClick={() => setExplorerOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 z-30 w-72 max-w-[85vw] md:static md:w-60 md:max-w-none bg-[#0D0D10] border-r border-white/[0.08] shrink-0 overflow-hidden shadow-2xl md:shadow-none">
            <FileExplorer
              workspace={project.name}
              nodes={tree}
              activePath={activePath}
              onSelectFile={(p) => {
                openFile(p);
                if (typeof window !== "undefined" && window.innerWidth < 768) {
                  setExplorerOpen(false);
                }
              }}
              onCreateEntry={async (p, type) => {
                await webApi.createEntry(project.id, p, type);
                await loadTree();
                if (type === "file") {
                  openFile(p);
                  if (typeof window !== "undefined" && window.innerWidth < 768) {
                    setExplorerOpen(false);
                  }
                }
              }}
              onRenameEntry={async (o, n) => {
                await webApi.renameEntry(project.id, o, n);
                await loadTree();
              }}
              onDeleteEntry={async (p) => {
                await webApi.deleteEntry(project.id, p);
                setTabs((prev) => prev.filter((t) => t.path !== p));
                await loadTree();
              }}
              onRefresh={loadTree}
            />
          </div>
        </>
        )}

        <div
          className="flex-1 flex flex-col min-w-0"
          onContextMenu={(e) => {
            e.preventDefault();
            setContextMenu({ x: e.clientX, y: e.clientY, tabPath: activePath });
          }}
        >
          <div className="h-9 bg-[#0D0D10] border-b border-white/[0.08] flex items-center overflow-x-auto shrink-0">
            {tabs.map((t) => (
              <div
                key={t.path}
                onClick={() => setActivePath(t.path)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setContextMenu({ x: e.clientX, y: e.clientY, tabPath: t.path });
                }}
                className={`h-full px-3 border-r border-white/[0.08] flex items-center gap-2 text-xs font-mono cursor-pointer shrink-0 ${
                  activePath === t.path ? "bg-[#070709] text-[#F5F3EE]" : "text-[#71717A] hover:text-[#F5F3EE]"
                }`}
              >
                <span>{t.name}</span>
                {t.dirty && <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]" />}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setTabs((prev) => {
                      const next = prev.filter((x) => x.path !== t.path);
                      if (activePath === t.path) setActivePath(next[0]?.path ?? null);
                      return next;
                    });
                  }}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex-1 min-h-0">
            {activeTab ? (
              <div className="relative flex-1 h-full flex flex-col">
                {/* Live Collaborator Cursor Badges */}
                {peers.length > 0 && (
                  <div className="h-7 px-3 bg-[#111416] border-b border-[#303735] flex items-center gap-2 overflow-x-auto shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#B9F4D5] animate-pulse shrink-0" />
                    <span className="font-mono text-[9px] uppercase tracking-wider text-[#727B77] shrink-0">
                      Live:
                    </span>
                    {peers.map((p) => (
                      <span
                        key={p.user_email}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold text-[#090B0C] shrink-0"
                        style={{ backgroundColor: p.color || "#80DDB7" }}
                        title={`${p.user_email} (${p.active_file || "idle"})`}
                      >
                        {p.user_name}
                        {p.active_file && (
                          <span className="opacity-75">
                            · {p.active_file.split("/").pop()}:{p.cursor_line}:{p.cursor_col}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                )}
                {/* #4 File Lock Protection Banner */}
                {(() => {
                  const conflictPeers = peers.filter(
                    (p) => p.active_file && p.active_file === activeTab.path
                  );
                  if (conflictPeers.length === 0) return null;
                  return (
                    <div className="px-3 py-1.5 bg-[#2A2210] border-b border-[#FCD34D]/40 flex items-center gap-2 text-[11px] font-mono text-[#FCD34D] shrink-0">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Editing Now:{" "}
                        <strong>{conflictPeers.map((p) => p.user_name).join(", ")}</strong>{" "}
                        {conflictPeers.length === 1 ? "is" : "are"} also inside{" "}
                        <span className="underline">{activeTab.path}</span> (line{" "}
                        {conflictPeers[0].cursor_line}) — coordinate to avoid overwriting.
                      </span>
                    </div>
                  );
                })()}
                <div className="flex-1 min-h-0">
                  <Suspense fallback={<div className="p-6 text-xs font-mono text-[#71717A]">Loading Monaco...</div>}>
                    <MonacoEditor
                      height="100%"
                      theme="vs-dark"
                      path={activeTab.path}
                      language={inferLang(activeTab.path)}
                      value={activeTab.content}
                      onMount={(editor) => {
                        editor.onDidChangeCursorPosition((ev) => {
                          cursorPosRef.current = {
                            line: ev.position.lineNumber,
                            col: ev.position.column,
                          };
                        });
                      }}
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
                  options={{ fontSize: 13, minimap: { enabled: false }, automaticLayout: true }}
                />
                  </Suspense>
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-[#71717A] font-mono">
                Select a file from the Explorer to start coding (autosaves to your persistent workspace).
              </div>
            )}
          </div>
        </div>

        {previewOpen && (
          <div className="absolute inset-0 z-25 md:static md:w-[40%] md:border-l border-[#303735]/80 flex flex-col bg-[#090B0C] shrink-0">
            <div className="h-9 px-3 border-b border-[#303735]/80 bg-[#0D1012] flex items-center justify-between gap-2 text-xs font-mono">
              <div className="flex items-center gap-1 rounded border border-[#303735] p-0.5">
                {([
                  { id: "desktop", icon: Monitor, title: "Desktop View" },
                  { id: "tablet", icon: Tablet, title: "Tablet View" },
                  { id: "mobile", icon: Smartphone, title: "Mobile View" },
                ] as const).map((dv) => {
                  const Icon = dv.icon;
                  return (
                    <button
                      key={dv.id}
                      type="button"
                      title={dv.title}
                      onClick={() => setDeviceMode(dv.id)}
                      className={`p-1 rounded cursor-pointer transition-colors ${
                        deviceMode === dv.id
                          ? "bg-[#162922] text-[#B9F4D5]"
                          : "text-[#727B77] hover:text-[#F4F5F2]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {publicUrl && (
                  <div className="flex items-center rounded border border-[#303735] overflow-hidden text-[10px]">
                    <button
                      type="button"
                      onClick={() => setPreviewMode("local")}
                      className={`px-2 py-0.5 cursor-pointer ${
                        previewMode === "local"
                          ? "bg-[#162922] text-[#B9F4D5]"
                          : "text-[#727B77] hover:text-[#F4F5F2]"
                      }`}
                    >
                      Local
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode("live")}
                      className={`px-2 py-0.5 cursor-pointer ${
                        previewMode === "live"
                          ? "bg-[#162922] text-[#B9F4D5]"
                          : "text-[#727B77] hover:text-[#F4F5F2]"
                      }`}
                    >
                      Live URL
                    </button>
                  </div>
                )}
                {publicUrl && (
                  <a
                    href={publicUrl}
                    target="_blank"
                    rel="noreferrer"
                    title="Open live site"
                    className="text-[#727B77] hover:text-[#B9F4D5]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  onClick={() => {
                    setCrtBootKey((k) => k + 1);
                    refreshPreview(true);
                  }}
                  title="Refresh preview"
                  className="text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  title="Close preview"
                  className="md:hidden p-0.5 text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Animated Morphing Device Bezel Frame */}
            <div className="flex-1 flex items-center justify-center bg-[#090B0C] overflow-hidden p-2">
              <div
                className={`flex flex-col overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  deviceMode === "mobile"
                    ? "w-[290px] h-[94%] rounded-[36px] border-[8px] border-[#22272A] shadow-2xl bg-[#090B0C]"
                    : deviceMode === "tablet"
                      ? "w-[88%] max-w-[440px] h-[92%] rounded-[24px] border-[6px] border-[#22272A] shadow-2xl bg-[#090B0C]"
                      : "w-full h-full rounded-none border-0"
                }`}
              >
                {deviceMode === "mobile" && (
                  <div className="h-6 bg-[#090B0C] flex items-center justify-center shrink-0">
                    <div className="w-20 h-3.5 rounded-full bg-[#191D20] border border-[#303735]" />
                  </div>
                )}

                <div
                  key={crtBootKey}
                  className="relative flex-1 w-full flex flex-col overflow-hidden bg-[#090B0C] cc-crt-boot"
                >
                  {previewMode === "live" && publicUrl ? (
                    <iframe
                      key={publicUrl}
                      title="Live Deployed Preview"
                      src={publicUrl}
                      className="flex-1 w-full bg-[#090B0C]"
                    />
                  ) : (
                    <iframe
                      title="Web Mode Preview"
                      sandbox="allow-scripts"
                      srcDoc={
                        previewDoc ||
                        "<html><body style='margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#090b0c;color:#727b77;font-family:monospace;font-size:12px;'>Loading preview...</body></html>"
                      }
                      className="flex-1 w-full bg-[#090B0C]"
                    />
                  )}
                  <div className="pointer-events-none absolute inset-x-0 h-0.5 bg-[#B9F4D5] shadow-[0_0_16px_#B9F4D5] cc-crt-sweep" />
                </div>

                {deviceMode === "mobile" && (
                  <div className="h-4 bg-[#090B0C] flex items-center justify-center shrink-0">
                    <div className="w-20 h-1 rounded-full bg-[#303735]" />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {rightDrawer === "commits" && (
          <CommitHistoryDrawer
            repoFullName={repoName}
            branch={branchName}
            onClose={() => setRightDrawer(null)}
          />
        )}

        {rightDrawer === "assets" && (
          <AssetsDrawer
            existingPaths={flattenFilePaths(tree)}
            onUploadFile={async (path, content) => {
              await webApi.writeFile(project.id, path, content);
              await loadTree();
            }}
            onClose={() => setRightDrawer(null)}
          />
        )}

        {rightDrawer === "sketch" && (
          <WhiteboardDrawer
            projectId={project.id}
            projectName={project.name}
            onClose={() => setRightDrawer(null)}
          />
        )}
        {rightDrawer === "schema" && (
          <SchemaBlueprintDrawer
            projectId={project.id}
            projectName={project.name}
            onClose={() => setRightDrawer(null)}
          />
        )}
        <StudioDock
          explorerOpen={explorerOpen}
          previewOpen={previewOpen}
          envOpen={envOpen}
          rightDrawer={rightDrawer}
          hasPublicUrl={Boolean(
            publicUrl &&
            deployStatus !== "error" &&
            deployStatus !== "canceled" &&
            deployStatus !== "uploading" &&
            deployStatus !== "queued" &&
            deployStatus !== "building"
          )}
          onToggleExplorer={() => setExplorerOpen((v) => !v)}
          onTogglePreview={() => setPreviewOpen((v) => !v)}
          onToggleEnv={async () => {
            const next = !envOpen;
            setEnvOpen(next);
            if (next) {
              setEnvMsg(null);
              const res = await webApi.envVars(project.id).catch(() => ({ items: [] }));
              setEnvVars(res.items);
            }
          }}
          onToggleDrawer={(d) => setRightDrawer((cur) => (cur === d ? null : d))}
          onOpenQr={() => setQrOpen(true)}
          onOpenReel={() => setReelOpen(true)}
        />
      </div>

      {logsOpen && (
        <div className="h-64 border-t border-[#303735]/80 bg-[#0B0B0F] flex flex-col shrink-0 cc-panel-expand">
          <div className="h-8 px-3 border-b border-[#303735]/80 flex items-center justify-between text-[11px] font-mono text-[#A4AAA7]">
            <span>
              Deployment Logs {deployStatus ? `· ${deployStatus.toUpperCase()}` : ""}
            </span>
            <button
              type="button"
              onClick={() => setLogsOpen(false)}
              className="text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <DeploySpeedometer
            projectId={project.id}
            status={deployStatus}
            startedAt={deployStartRef.current}
            fileCount={flattenFilePaths(tree).length}
          />
          <DeployPipelineRadar status={deployStatus} />
          <pre className="flex-1 overflow-y-auto p-3 text-[11px] font-mono text-zinc-300 whitespace-pre-wrap leading-relaxed">
            {deployLogs.length > 0 ? deployLogs.join("\n") : "Waiting for deployment logs..."}
          </pre>
        </div>
      )}

      {qrOpen && publicUrl && deployStatus !== "error" && deployStatus !== "canceled" && (
        <QrShareModal
          url={publicUrl}
          projectName={project.name}
          onOpenCertificate={() => {
            setQrOpen(false);
            setCertOpen(true);
          }}
          onOpenReel={() => {
            setQrOpen(false);
            setReelOpen(true);
          }}
          onClose={() => setQrOpen(false)}
        />
      )}

      {deployReceipt && (
        <DeployReceiptToast
          projectName={project.name}
          url={deployReceipt.url}
          durationSec={deployReceipt.durationSec}
          onPrintQr={() => {
            setPublicUrl(deployReceipt.url);
            setDeployReceipt(null);
            setQrOpen(true);
          }}
          onOpenCertificate={() => {
            setPublicUrl(deployReceipt.url);
            setDeployReceipt(null);
            setCertOpen(true);
          }}
          onClose={() => setDeployReceipt(null)}
        />
      )}

      {certOpen && publicUrl && deployStatus !== "error" && deployStatus !== "canceled" && (
        <DeployCertificateModal
          projectName={project.name}
          url={publicUrl}
          framework={project.framework}
          onClose={() => setCertOpen(false)}
        />
      )}

      {reelOpen && publicUrl && deployStatus !== "error" && deployStatus !== "canceled" && (
        <LaunchReelModal
          projectName={project.name}
          url={publicUrl}
          framework={project.framework}
          filesCount={flattenFilePaths(tree).length}
          authorName={repoName?.split("/")[0] || "Builder"}
          onClose={() => setReelOpen(false)}
        />
      )}

      {confettiActive && (
        <MintConfettiBurst onDone={() => setConfettiActive(false)} />
      )}

      {contextMenu && (
        <StudioContextMenu
          menu={contextMenu}
          hasDirtyTab={Boolean(tabs.find((t) => t.path === contextMenu.tabPath)?.dirty)}
          onSave={
            contextMenu.tabPath
              ? () => {
                  const target = tabs.find((t) => t.path === contextMenu.tabPath);
                  if (target) saveTab(target);
                }
              : undefined
          }
          onCopyPath={
            contextMenu.tabPath
              ? () => {
                  navigator.clipboard.writeText(contextMenu.tabPath ?? "").catch(() => {});
                }
              : undefined
          }
          onCloseTab={
            contextMenu.tabPath
              ? () => {
                  const p = contextMenu.tabPath!;
                  setTabs((prev) => {
                    const next = prev.filter((x) => x.path !== p);
                    if (activePath === p) setActivePath(next[0]?.path ?? null);
                    return next;
                  });
                }
              : undefined
          }
          onCloseOthers={
            contextMenu.tabPath
              ? () => {
                  const p = contextMenu.tabPath!;
                  setTabs((prev) => prev.filter((x) => x.path === p));
                  setActivePath(p);
                }
              : undefined
          }
          onTogglePreview={() => setPreviewOpen((v) => !v)}
          onDeployPublic={() => {
            setCustomSiteName(
              project.name.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "")
            );
            if (isBrowserWebMode()) {
              const scan = browserWebStore.detectDatabaseUsage(project.id);
              if (scan.usesDb && scan.missingKeys.length > 0) {
                setDbGate({ missingKeys: scan.missingKeys, reasons: scan.reasons });
                return;
              }
            }
            setDeployPromptOpen(true);
          }}
          onClose={() => setContextMenu(null)}
        />
      )}
      {pushDispatch && (
        <PneumaticPushOverlay
          repoName={pushDispatch.repoName}
          branch={pushDispatch.branch}
          message={pushDispatch.message}
          onDone={() => setPushDispatch(null)}
        />
      )}

      {membersOpen && (
        <MembersModal
          project={project}
          projectId={project.id}
          projectName={project.name}
          onCountChange={setMemberCount}
          onClose={() => setMembersOpen(false)}
        />
      )}

      {/* #5 Floating Live Voice Huddle Room (Jitsi Meet · ₹0, Zero Signup) */}
      {huddleOpen && (() => {
        const roomSlug = `campuscloud-${project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${project.id.slice(-6)}`;
        const roomUrl = `https://meet.jit.si/${roomSlug}#config.startWithAudioMuted=false&config.startWithVideoMuted=true&config.prejoinPageEnabled=false`;
        return (
          <div className="fixed bottom-16 right-5 z-[60] w-[360px] max-w-[92vw] rounded-2xl border border-[#80DDB7]/50 bg-[#111416] shadow-2xl overflow-hidden cc-drawer-slide">
            <div className="h-10 px-3 bg-[#162922] border-b border-[#303735] flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-mono font-semibold text-[#B9F4D5]">
                <Headphones className="w-3.5 h-3.5" /> Live Huddle · {project.name}
              </span>
              <div className="flex items-center gap-1">
                <a
                  href={`https://meet.jit.si/${roomSlug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="p-1 text-[#80DDB7] hover:text-white"
                  title="Pop out voice room"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setHuddleOpen(false)}
                  className="p-1 text-[#FCA5A5] hover:text-white cursor-pointer"
                  title="Leave huddle"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <iframe
              title="Campus Cloud Voice Huddle"
              src={roomUrl}
              allow="camera; microphone; fullscreen; display-capture; autoplay"
              className="w-full h-64 bg-[#090B0C] border-0"
            />
          </div>
        );
      })()}
    </div>
  );
}
