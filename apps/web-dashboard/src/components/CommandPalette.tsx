import { useEffect, useState } from "react";
import { Archive, Code2, Database, FolderGit2, Search, Sparkles, Terminal, X } from "lucide-react";
import { api } from "../lib/api";
import { usePerformance } from "../lib/perfContext";
import type { DatabaseItem, ProjectItem } from "../types/system";

export type NavSection =
  | "overview"
  | "studio"
  | "projects"
  | "containers"
  | "deployments"
  | "databases"
  | "networking"
  | "backups"
  | "audit"
  | "environment"
  | "settings";

interface CommandItem {
  id: string;
  group: string;
  label: string;
  description: string;
  onRun: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (section: NavSection) => void;
}

export function CommandPalette({ open, onClose, onNavigate }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [databases, setDatabases] = useState<DatabaseItem[]>([]);
  const { performanceMode, setPerformanceMode } = usePerformance();

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    api.projects().then((r) => setProjects(r.items)).catch(() => {});
    api.databases().then((r) => setDatabases(r.items)).catch(() => {});
  }, [open]);

  if (!open) return null;

  const navCommands: CommandItem[] = [
    { id: "nav-overview", group: "Navigate", label: "Overview", description: "3D Infrastructure Core & live OS telemetry", onRun: () => onNavigate("overview") },
    { id: "nav-studio", group: "Navigate", label: "CAMPUS CLOUD Studio", description: "IDE, Monaco Editor, Terminal & Deploy", onRun: () => onNavigate("studio") },
    { id: "nav-projects", group: "Navigate", label: "Projects", description: "Workspaces, imports & framework detection", onRun: () => onNavigate("projects") },
    { id: "nav-containers", group: "Navigate", label: "Containers", description: "Docker topology, stats, logs & lifecycle", onRun: () => onNavigate("containers") },
    { id: "nav-deployments", group: "Navigate", label: "Deployments", description: "7-stage deployment pipeline & build logs", onRun: () => onNavigate("deployments") },
    { id: "nav-databases", group: "Navigate", label: "Databases", description: "PostgreSQL instances & encrypted credentials", onRun: () => onNavigate("databases") },
    { id: "nav-networking", group: "Navigate", label: "Networking & Public Access", description: "Localhost, LAN, Caddy & Cloudflare Quick Tunnels", onRun: () => onNavigate("networking") },
    { id: "nav-backups", group: "Navigate", label: "Backup & Recovery", description: "Snapshots, SQLite metadata & DB restore", onRun: () => onNavigate("backups") },
    { id: "nav-audit", group: "Navigate", label: "Activity & Audit Log", description: "Security & operational activity trail", onRun: () => onNavigate("audit") },
    { id: "nav-environment", group: "Navigate", label: "Environment Manager", description: "WSL2, Container Engine, runtimes & diagnostics", onRun: () => onNavigate("environment") },
    { id: "nav-settings", group: "Navigate", label: "Settings", description: "Resource limits, LAN access & Performance Mode", onRun: () => onNavigate("settings") },
  ];

  const actionCommands: CommandItem[] = [
    {
      id: "act-studio",
      group: "Quick Actions",
      label: "Open Studio IDE",
      description: "Launch Monaco code editor and ConPTY terminal",
      onRun: () => onNavigate("studio"),
    },
    {
      id: "act-backup",
      group: "Quick Actions",
      label: "Backup Platform Metadata",
      description: "Create a hot SQLite snapshot of campuscloud.db",
      onRun: async () => {
        await api.backupPlatform().catch(() => {});
        onNavigate("backups");
      },
    },
    {
      id: "act-perf",
      group: "Quick Actions",
      label: performanceMode ? "Disable Performance Mode" : "Enable Performance Mode",
      description: "Toggle 3D WebGL & magnetic micro-interactions",
      onRun: () => setPerformanceMode(!performanceMode),
    },
  ];

  const projectCommands: CommandItem[] = projects.map((p) => ({
    id: `proj-${p.id}`,
    group: "Projects",
    label: p.name,
    description: `${p.detected_framework} • ${p.status}${p.local_url ? ` • ${p.local_url}` : ""}`,
    onRun: () => onNavigate("projects"),
  }));

  const dbCommands: CommandItem[] = databases.map((d) => ({
    id: `db-${d.id}`,
    group: "Databases",
    label: d.name,
    description: `${d.engine} ${d.version} • 127.0.0.1:${d.port} • ${d.status}`,
    onRun: () => onNavigate("databases"),
  }));

  const all = [...actionCommands, ...projectCommands, ...dbCommands, ...navCommands];
  const q = query.toLowerCase();
  const filtered = all.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.group.toLowerCase().includes(q)
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl cc-surface rounded-2xl overflow-hidden animate-view-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 h-13 border-b border-white/[0.08]">
          <Search className="w-4 h-4 text-[#D4AF37]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search views, projects, databases, or actions..."
            className="flex-1 bg-transparent text-sm text-[#F5F3EE] placeholder-[#71717A] focus:outline-none"
          />
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/5 text-[#71717A] hover:text-[#F5F3EE] cursor-pointer"
            aria-label="Close command center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#71717A]">
              No matching commands or resources.
            </div>
          ) : (
            filtered.slice(0, 20).map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  item.onRun();
                  onClose();
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/[0.06] transition-colors flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.group === "Projects" ? (
                    <FolderGit2 className="w-4 h-4 text-[#34D399] shrink-0" />
                  ) : item.group === "Databases" ? (
                    <Database className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  ) : item.group === "Quick Actions" ? (
                    item.id === "act-backup" ? (
                      <Archive className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    ) : item.id === "act-studio" ? (
                      <Code2 className="w-4 h-4 text-[#34D399] shrink-0" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    )
                  ) : (
                    <Terminal className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#F5F3EE] truncate">{item.label}</div>
                    <div className="text-[11px] text-[#71717A] truncate">{item.description}</div>
                  </div>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A] shrink-0">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
