import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Eye, RefreshCw, Save, X } from "lucide-react";
import { FileExplorer } from "../studio/components/FileExplorer";
import type { StudioTreeNode } from "../studio/services/studioApi";
import { webApi, type WebProjectItem } from "./services/webApi";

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
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  const m: Record<string, string> = {
    html: "html",
    css: "css",
    js: "javascript",
    jsx: "javascript",
    ts: "typescript",
    tsx: "typescript",
    json: "json",
    py: "python",
    md: "markdown",
    yml: "yaml",
    yaml: "yaml",
    sql: "sql",
  };
  return m[ext] ?? "plaintext";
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
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [previewOpen, setPreviewOpen] = useState(project.framework === "static");
  const [previewDoc, setPreviewDoc] = useState<string>("");
  const autosaveTimerRef = useRef<number | null>(null);

  const activeTab = useMemo(() => tabs.find((t) => t.path === activePath) ?? null, [tabs, activePath]);

  const loadTree = useCallback(async () => {
    const res = await webApi.fileTree(project.id);
    setTree(res.items);
  }, [project.id]);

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

  // Assemble live HTML/CSS/JS preview in browser
  const refreshPreview = useCallback(async () => {
    if (!previewOpen) return;
    try {
      const htmlRes = await webApi.readFile(project.id, "index.html").catch(() => null);
      if (!htmlRes) {
        setPreviewDoc("<html><body style='background:#070709;color:#b8b2a6;font-family:sans-serif;padding:2rem;'>No index.html found for in-browser preview.</body></html>");
        return;
      }
      let html = htmlRes.content;
      const cssTab = tabs.find((t) => t.path === "style.css");
      const cssRes = cssTab ? { content: cssTab.content } : await webApi.readFile(project.id, "style.css").catch(() => null);
      if (cssRes) {
        html = html.replace("</head>", `<style>${cssRes.content}</style></head>`);
      }
      const jsTab = tabs.find((t) => t.path === "app.js");
      const jsRes = jsTab ? { content: jsTab.content } : await webApi.readFile(project.id, "app.js").catch(() => null);
      if (jsRes) {
        html = html.replace("</body>", `<script>${jsRes.content}</script></body>`);
      }
      setPreviewDoc(html);
    } catch {
      // ignore
    }
  }, [project.id, previewOpen, tabs]);

  useEffect(() => {
    refreshPreview();
  }, [refreshPreview]);

  return (
    <div className="h-[calc(100vh-3.5rem)] -mx-6 -my-6 flex flex-col bg-[#070709] text-[#F5F3EE] overflow-hidden">
      {/* Web Studio Top Bar */}
      <div className="h-10 px-4 border-b border-white/[0.08] bg-[#0D0D10] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-xs text-[#B8B2A6] hover:text-[#F5F3EE] cursor-pointer">
            ← Projects
          </button>
          <span className="font-display text-xs font-semibold text-[#F5F3EE]">{project.name}</span>
          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white/5 text-[#34D399]">
            {project.framework}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono">
          {saveState === "saving" && <span className="text-[#D4AF37]">Saving...</span>}
          {saveState === "saved" && (
            <span className="text-[#34D399] inline-flex items-center gap-1">
              <Check className="w-3 h-3" /> Saved
            </span>
          )}
          {saveState === "error" && <span className="text-[#FCA5A5]">Save conflict/error</span>}

          {activeTab?.dirty && (
            <button
              onClick={() => saveTab(activeTab)}
              className="h-7 px-2.5 rounded bg-white/10 text-[#F5F3EE] inline-flex items-center gap-1 cursor-pointer"
            >
              <Save className="w-3 h-3" /> Save
            </button>
          )}
          <button
            onClick={() => setPreviewOpen((v) => !v)}
            className={`h-7 px-2.5 rounded border inline-flex items-center gap-1 cursor-pointer ${
              previewOpen
                ? "bg-white/10 border-white/20 text-[#F5F3EE]"
                : "bg-white/5 border-transparent text-[#B8B2A6]"
            }`}
          >
            <Eye className="w-3 h-3" /> Preview
          </button>
        </div>
      </div>

      {/* Main Split: Explorer | Monaco | Browser Preview */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div className="w-60 bg-[#0D0D10] border-r border-white/[0.08] shrink-0 overflow-hidden">
          <FileExplorer
            workspace={project.name}
            nodes={tree}
            activePath={activePath}
            onSelectFile={openFile}
            onCreateEntry={async (p, type) => {
              await webApi.createEntry(project.id, p, type);
              await loadTree();
              if (type === "file") openFile(p);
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

        <div className="flex-1 flex flex-col min-w-0">
          <div className="h-9 bg-[#0D0D10] border-b border-white/[0.08] flex items-center overflow-x-auto shrink-0">
            {tabs.map((t) => (
              <div
                key={t.path}
                onClick={() => setActivePath(t.path)}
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
              <Suspense fallback={<div className="p-6 text-xs font-mono text-[#71717A]">Loading Monaco...</div>}>
                <MonacoEditor
                  height="100%"
                  theme="vs-dark"
                  path={activeTab.path}
                  language={inferLang(activeTab.path)}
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
                  options={{ fontSize: 13, minimap: { enabled: false }, automaticLayout: true }}
                />
              </Suspense>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-[#71717A] font-mono">
                Select a file from the Explorer to start coding (autosaves to your persistent workspace).
              </div>
            )}
          </div>
        </div>

        {previewOpen && (
          <div className="w-[38%] border-l border-white/[0.08] flex flex-col bg-[#070709] shrink-0">
            <div className="h-9 px-3 border-b border-white/[0.08] bg-[#0D0D10] flex items-center justify-between text-xs font-mono">
              <span className="text-[#B8B2A6]">In-Browser Live Preview</span>
              <button onClick={refreshPreview} className="text-[#71717A] hover:text-[#F5F3EE] cursor-pointer">
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            <iframe
              title="Web Mode Preview"
              sandbox="allow-scripts"
              srcDoc={previewDoc}
              className="flex-1 w-full bg-white"
            />
          </div>
        )}
      </div>
    </div>
  );
}
