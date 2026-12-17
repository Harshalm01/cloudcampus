import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  Archive,
  Box,
  ChevronLeft,
  ChevronRight,
  Code2,
  Cpu,
  Database,
  FolderGit2,
  Globe,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  PanelBottom,
  PanelLeft,
  Rocket,
  Search,
  Shield,
  Sliders,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { StatusBadge } from "../design-system/primitives";
import { api, setStoredToken, subscribeMetricsStream, type SetupStatusResponse } from "../lib/api";
import { formatBytes, formatUptime } from "../lib/format";
import { usePerformance } from "../lib/perfContext";
import type { AuthStatus, HardwareProfile, HealthStatus, SystemMetrics } from "../types/system";
import { AuthGate } from "../components/AuthGate";
import { CommandPalette, type NavSection } from "../components/CommandPalette";
import { OverviewView } from "../components/OverviewView";
import { SetupWizard } from "./SetupWizard";

const StudioView = lazy(() =>
  import("../studio/StudioView").then((m) => ({ default: m.StudioView }))
);
const ProjectsView = lazy(() =>
  import("../components/ProjectsView").then((m) => ({ default: m.ProjectsView }))
);
const ContainersView = lazy(() =>
  import("../components/ContainersView").then((m) => ({ default: m.ContainersView }))
);
const DeploymentsView = lazy(() =>
  import("../components/DeploymentsView").then((m) => ({ default: m.DeploymentsView }))
);
const DatabasesView = lazy(() =>
  import("../components/DatabasesView").then((m) => ({ default: m.DatabasesView }))
);
const NetworkingView = lazy(() =>
  import("../components/NetworkingView").then((m) => ({ default: m.NetworkingView }))
);
const BackupsView = lazy(() =>
  import("../components/BackupsView").then((m) => ({ default: m.BackupsView }))
);
const AuditView = lazy(() =>
  import("../components/AuditView").then((m) => ({ default: m.AuditView }))
);
const EnvironmentManagerView = lazy(() =>
  import("./EnvironmentManagerView").then((m) => ({ default: m.EnvironmentManagerView }))
);
const SettingsView = lazy(() =>
  import("../components/SettingsView").then((m) => ({ default: m.SettingsView }))
);

const MAX_HISTORY = 30;
const LAYOUT_STORAGE_KEY = "campuscloud_desktop_layout";

interface PersistedLayout {
  sidebarCollapsed: boolean;
  utilityOpen: boolean;
  utilityHeight: number;
}

function loadLayout(): PersistedLayout {
  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
        utilityOpen: Boolean(parsed.utilityOpen),
        utilityHeight:
          typeof parsed.utilityHeight === "number"
            ? Math.min(360, Math.max(140, parsed.utilityHeight))
            : 180,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { sidebarCollapsed: false, utilityOpen: false, utilityHeight: 180 };
}

const SECTION_TO_PATH: Record<NavSection, string> = {
  overview: "/desktop/app",
  projects: "/desktop/projects",
  studio: "/desktop/studio",
  containers: "/desktop/containers",
  databases: "/desktop/databases",
  deployments: "/desktop/deployments",
  networking: "/desktop/networking",
  backups: "/desktop/backups",
  audit: "/desktop/audit",
  environment: "/desktop/environment",
  settings: "/desktop/settings",
};

function pathToSection(pathname: string): NavSection {
  const entry = (Object.entries(SECTION_TO_PATH) as [NavSection, string][]).find(
    ([, path]) => pathname === path || pathname.startsWith(`${path}/`)
  );
  return entry ? entry[0] : "overview";
}

const NAV_GROUPS: {
  group: string;
  items: { id: NavSection; label: string; icon: typeof Activity }[];
}[] = [
  {
    group: "Workspace",
    items: [
      { id: "overview", label: "Overview", icon: Activity },
      { id: "projects", label: "Projects", icon: FolderGit2 },
      { id: "studio", label: "Studio", icon: Code2 },
    ],
  },
  {
    group: "Infrastructure",
    items: [
      { id: "containers", label: "Containers", icon: Box },
      { id: "databases", label: "Databases", icon: Database },
      { id: "deployments", label: "Deployments", icon: Rocket },
      { id: "networking", label: "Networking", icon: Globe },
      { id: "backups", label: "Storage & Backups", icon: Archive },
    ],
  },
  {
    group: "Operations",
    items: [{ id: "audit", label: "Activity / Logs", icon: Shield }],
  },
  {
    group: "System",
    items: [
      { id: "environment", label: "Environment", icon: Wrench },
      { id: "settings", label: "Settings", icon: Sliders },
    ],
  },
];

function isEditorOrInputFocused(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
    return true;
  }
  return Boolean(target.closest(".monaco-editor, .xterm"));
}

export function DesktopShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const section = pathToSection(location.pathname);

  const navigateSection = useCallback(
    (next: NavSection) => {
      navigate(SECTION_TO_PATH[next]);
    },
    [navigate]
  );

  const { performanceMode, setPerformanceMode } = usePerformance();
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [agentError, setAgentError] = useState<string | null>(null);

  const initialLayout = useRef(loadLayout());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(initialLayout.current.sidebarCollapsed);
  const [utilityOpen, setUtilityOpen] = useState(initialLayout.current.utilityOpen);
  const [utilityHeight, setUtilityHeight] = useState(initialLayout.current.utilityHeight);
  const [isMaximized, setIsMaximized] = useState(true);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const pywebviewApi = (
    window as unknown as {
      pywebview?: {
        api?: {
          minimize?: () => void;
          toggle_maximize?: () => Promise<boolean> | boolean;
          close?: () => void;
        };
      };
    }
  ).pywebview?.api;
  const hasTauriWindow = Boolean(
    (window as unknown as { __TAURI__?: { window?: unknown } }).__TAURI__?.window
  );
  const hasNativeWindow = hasTauriWindow || Boolean(pywebviewApi);

  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [hardware, setHardware] = useState<HardwareProfile | null>(null);
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [cpuHistory, setCpuHistory] = useState<number[]>([]);
  const [memHistory, setMemHistory] = useState<number[]>([]);
  const [setupStatus, setSetupStatus] = useState<SetupStatusResponse | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        LAYOUT_STORAGE_KEY,
        JSON.stringify({ sidebarCollapsed, utilityOpen, utilityHeight })
      );
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed, utilityOpen, utilityHeight]);

  const checkAuth = useCallback(async () => {
    try {
      const [h, a] = await Promise.all([api.health(), api.authStatus()]);
      setHealth(h);
      setAuthStatus(a);
      setAgentError(null);
      api.setupStatus().then(setSetupStatus).catch(() => {});
    } catch {
      setAgentError(
        "Core Agent is not reachable on http://127.0.0.1:4310. Start the Core Agent with 'python -m core.main'."
      );
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
      } else if (!isEditorOrInputFocused(e.target) && (e.ctrlKey || e.metaKey)) {
        const key = e.key.toLowerCase();
        if (key === "b") {
          e.preventDefault();
          setSidebarCollapsed((prev) => !prev);
        } else if (key === "j") {
          e.preventDefault();
          setUtilityOpen((prev) => !prev);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!authStatus?.authenticated) return;

    let cancelled = false;
    api.hardware().then((hw) => {
      if (!cancelled) setHardware(hw);
    });
    api.metrics().then((m) => {
      if (!cancelled) {
        setMetrics(m);
        setCpuHistory([m.cpu.percent]);
        setMemHistory([m.memory.percent]);
      }
    });

    const unsubscribe = subscribeMetricsStream((m) => {
      setMetrics(m);
      setCpuHistory((prev) => [...prev.slice(-(MAX_HISTORY - 1)), m.cpu.percent]);
      setMemHistory((prev) => [...prev.slice(-(MAX_HISTORY - 1)), m.memory.percent]);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [authStatus?.authenticated]);

  async function handleLogout() {
    try {
      await api.logout();
    } finally {
      setStoredToken(null);
      setAuthStatus((prev) => (prev ? { ...prev, authenticated: false, username: null } : null));
    }
  }

  function handleWindowMinimize() {
    if (pywebviewApi?.minimize) {
      pywebviewApi.minimize();
      return;
    }
    const tauriWin = (window as unknown as { __TAURI__?: { window?: { getCurrentWindow?: () => { minimize?: () => void } } } }).__TAURI__?.window?.getCurrentWindow?.();
    if (tauriWin?.minimize) {
      tauriWin.minimize();
    } else {
      window.blur();
    }
  }

  async function handleWindowMaximize() {
    if (pywebviewApi?.toggle_maximize) {
      const next = await pywebviewApi.toggle_maximize();
      if (typeof next === "boolean") setIsMaximized(next);
      else setIsMaximized((v) => !v);
      return;
    }
    const tauriWin = (window as unknown as { __TAURI__?: { window?: { getCurrentWindow?: () => { toggleMaximize?: () => void } } } }).__TAURI__?.window?.getCurrentWindow?.();
    if (tauriWin?.toggleMaximize) {
      tauriWin.toggleMaximize();
      setIsMaximized((v) => !v);
      return;
    }
  }

  function handleWindowClose() {
    if (pywebviewApi?.close) {
      pywebviewApi.close();
      return;
    }
    const tauriWin = (window as unknown as { __TAURI__?: { window?: { getCurrentWindow?: () => { close?: () => void } } } }).__TAURI__?.window?.getCurrentWindow?.();
    if (tauriWin?.close) {
      tauriWin.close();
    } else {
      window.close();
    }
  }

  function startUtilityResize(e: React.MouseEvent) {
    e.preventDefault();
    const startY = e.clientY;
    const startH = utilityHeight;
    function onMove(ev: MouseEvent) {
      const delta = startY - ev.clientY;
      setUtilityHeight(Math.min(360, Math.max(140, startH + delta)));
    }
    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  if (agentError) {
    return (
      <div className="min-h-screen cc-os-canvas text-[#F5F3EE] flex items-center justify-center p-6">
        <div className="max-w-md w-full cc-surface rounded-xl p-6 space-y-4">
          <StatusBadge tone="danger" label="Core Agent Offline" />
          <p className="text-xs text-[#B8B2A6] leading-relaxed">{agentError}</p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={checkAuth}
              className="h-9 px-4 rounded-lg bg-[#F5F3EE] text-[#070709] text-xs font-medium hover:bg-[#E7E3D9] transition-colors cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!authStatus) {
    return (
      <div className="min-h-screen cc-os-canvas text-[#71717A] flex items-center justify-center text-xs font-mono">
        Booting CAMPUS CLOUD Desktop Workstation...
      </div>
    );
  }

  if (!authStatus.authenticated) {
    return (
      <AuthGate
        initialized={authStatus.initialized}
        onAuthenticated={(username) =>
          setAuthStatus({ initialized: true, authenticated: true, username })
        }
      />
    );
  }

  if (setupStatus && !setupStatus.can_unlock_dashboard) {
    return (
      <SetupWizard
        initialReport={setupStatus.report}
        initialJob={setupStatus.install_job}
        onUnlocked={() =>
          setSetupStatus((prev) =>
            prev ? { ...prev, can_unlock_dashboard: true } : prev
          )
        }
      />
    );
  }

  const allNav = NAV_GROUPS.flatMap((g) => g.items);
  const activeNav = allNav.find((n) => n.id === section) ?? allNav[0];
  const dockerReady = Boolean(
    hardware?.prerequisites?.docker_installed && hardware?.prerequisites?.docker_running
  );

  return (
    <div className="h-screen w-screen bg-[#070709] text-[#F5F3EE] flex flex-col overflow-hidden select-none">
      {/* Custom Desktop Application Title Bar */}
      <header
        data-tauri-drag-region
        className="pywebview-drag-region h-10 px-4 border-b border-white/[0.08] bg-[#0B0B0E] flex items-center justify-between shrink-0"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-[#16161D] border border-white/10 flex items-center justify-center shrink-0">
            <Cpu className="w-3.5 h-3.5 text-[#34D399]" />
          </div>
          <span className="font-display text-[13px] font-semibold tracking-wide text-[#F5F3EE] whitespace-nowrap">
            CAMPUS CLOUD
          </span>
          <span className="text-zinc-600 text-xs">/</span>
          <span className="text-[13px] text-zinc-400 truncate">{activeNav.label}</span>
        </div>

        {/* Centered Command Bar */}
        <button
          onClick={() => setPaletteOpen(true)}
          className="h-7 px-3.5 w-72 sm:w-96 rounded-lg bg-[#131318] border border-white/[0.08] hover:border-white/20 text-xs text-[#71717A] hover:text-[#F5F3EE] flex items-center justify-between transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-[#34D399]" />
            <span>Search projects, commands...</span>
          </span>
          <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-zinc-400">
            Ctrl+K
          </kbd>
        </button>

        {/* Right Layout & Window Controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setSidebarCollapsed((c) => !c)}
            title="Toggle Sidebar (Ctrl+B)"
            className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setUtilityOpen((u) => !u)}
            title="Toggle Utility Panel (Ctrl+J)"
            className={`p-1.5 rounded hover:bg-white/5 cursor-pointer ${
              utilityOpen ? "text-[#34D399]" : "text-zinc-400 hover:text-white"
            }`}
          >
            <PanelBottom className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setPerformanceMode(!performanceMode)}
            title="Toggle Performance Mode"
            className={`p-1.5 rounded hover:bg-white/5 cursor-pointer ${
              performanceMode ? "text-[#D4AF37]" : "text-zinc-400 hover:text-white"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
          </button>

          {hasNativeWindow && (
            <>
              <div className="w-px h-4 bg-white/10 mx-1" />

              <button
                onClick={handleWindowMinimize}
                title="Minimize"
                className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleWindowMaximize}
                title={isMaximized ? "Restore" : "Maximize"}
                className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                {isMaximized ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
              </button>
              <button
                onClick={handleWindowClose}
                title="Close Window"
                className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-rose-500/80 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Middle Area: Permanent Sidebar + Workspace + Optional Utility Drawer */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Permanent Navigation Sidebar */}
        <aside
          className={`h-full bg-[#0B0B0E] border-r border-white/[0.08] flex flex-col justify-between shrink-0 transition-[width] duration-150 ease-out ${
            sidebarCollapsed ? "w-16" : "w-60"
          }`}
        >
          <div className="flex-1 overflow-y-auto overflow-x-hidden py-3">
            <nav className="px-2.5 space-y-4" aria-label="Desktop navigation">
              {NAV_GROUPS.map((grp) => (
                <div key={grp.group} className="space-y-1">
                  {!sidebarCollapsed && (
                    <div className="px-3 pb-1 font-mono text-[10px] uppercase tracking-widest text-[#71717A]">
                      {grp.group}
                    </div>
                  )}
                  {grp.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = item.id === section;
                    return (
                      <button
                        key={item.id}
                        onClick={() => navigateSection(item.id)}
                        title={sidebarCollapsed ? item.label : undefined}
                        className={`relative w-full h-9 px-3 rounded-lg flex items-center gap-3 text-[13px] transition-colors cursor-pointer ${
                          isActive
                            ? "bg-white/[0.08] text-[#F5F3EE] font-medium"
                            : "text-[#A1A1AA] hover:text-[#F5F3EE] hover:bg-white/[0.04]"
                        }`}
                      >
                        {isActive && (
                          <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-[#34D399]" />
                        )}
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-[#34D399]" : ""}`} />
                        {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>

          <div className="p-2.5 border-t border-white/[0.08] flex items-center justify-between gap-2 bg-[#09090C]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#16161F] border border-[#34D399]/30 flex items-center justify-center text-xs font-semibold text-[#34D399] shrink-0 uppercase">
                {(authStatus.username ?? "A")[0]}
              </div>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#F5F3EE] truncate">
                    {authStatus.username}
                  </div>
                  <div className="text-[10px] font-mono text-[#71717A]">Local Owner</div>
                </div>
              )}
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                onClick={handleLogout}
                title="Sign out"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-[#FCA5A5] hover:bg-white/5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setSidebarCollapsed((c) => !c)}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/5 cursor-pointer"
                aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {sidebarCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </aside>

        {/* Workspace Column */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-[#070709]">
          <main
            className={`flex-1 min-h-0 select-text ${
              section === "studio" ? "overflow-hidden p-0" : "overflow-y-auto px-6 py-5"
            }`}
          >
            <div key={section} className={section === "studio" ? "h-full" : "max-w-7xl mx-auto pb-8"}>
              {section === "overview" && (
                <OverviewView
                  health={health}
                  hardware={hardware}
                  metrics={metrics}
                  cpuHistory={cpuHistory}
                  memHistory={memHistory}
                  onNavigate={navigateSection}
                />
              )}

              <Suspense
                fallback={
                  <div className="text-xs text-[#71717A] font-mono py-8">Loading module...</div>
                }
              >
                {section === "studio" && <StudioView />}
                {section === "projects" && <ProjectsView />}
                {section === "containers" && <ContainersView />}
                {section === "deployments" && <DeploymentsView />}
                {section === "databases" && <DatabasesView />}
                {section === "networking" && <NetworkingView />}
                {section === "backups" && <BackupsView />}
                {section === "audit" && <AuditView />}
                {section === "environment" && <EnvironmentManagerView />}
                {section === "settings" && <SettingsView />}
              </Suspense>
            </div>
          </main>

          {/* Resizable Bottom Utility Drawer */}
          {utilityOpen && (
            <div
              style={{ height: utilityHeight }}
              className="border-t border-white/[0.08] bg-[#0B0B0E] flex flex-col shrink-0"
            >
              <div
                onMouseDown={startUtilityResize}
                className="h-1.5 cursor-ns-resize hover:bg-[#34D399]/30 transition-colors"
              />
              <div className="px-4 py-1.5 border-b border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-zinc-400">
                <span>SYSTEM DIAGNOSTICS &amp; AGENT TELEMETRY</span>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => navigateSection("audit")}
                    className="hover:text-white cursor-pointer"
                  >
                    Open Full Audit Log
                  </button>
                  <button
                    onClick={() => setUtilityOpen(false)}
                    className="hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto px-4 py-2.5 font-mono text-[11px] text-zinc-300 space-y-1">
                <div>
                  Core Agent: <span className="text-[#34D399]">{health?.status ?? "unknown"}</span> (v{health?.version ?? "0.1.0"}) · Uptime {health ? formatUptime(health.uptime_seconds) : "—"}
                </div>
                <div>
                  Container Engine: <span className={dockerReady ? "text-[#34D399]" : "text-amber-300"}>{dockerReady ? "Connected (Docker WSL2)" : "Standby / Inactive"}</span>
                </div>
                <div>
                  Host Compute: CPU {metrics ? `${metrics.cpu.percent.toFixed(1)}%` : "—"} · RAM {metrics ? `${formatBytes(metrics.memory.used_bytes)} / ${formatBytes(metrics.memory.total_bytes)}` : "—"} · Disk {metrics ? `${formatBytes(metrics.disk.free_bytes)} free` : "—"}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Permanent Desktop Status Bar */}
      <footer className="h-7 px-4 border-t border-white/[0.08] bg-[#0B0B0E] text-xs font-mono text-zinc-400 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${health?.status === "ok" ? "bg-[#34D399]" : "bg-amber-300"}`} />
            Agent {health?.version ?? "0.1.0"}
          </span>
          <button
            onClick={() => navigateSection("environment")}
            className="hover:text-white cursor-pointer"
          >
            Docker: <span className={dockerReady ? "text-[#34D399]" : "text-amber-300"}>{dockerReady ? "Ready" : "Standby"}</span>
          </button>
          <span className="hidden sm:inline">
            CPU {metrics ? `${metrics.cpu.percent.toFixed(0)}%` : "—"} · RAM {metrics ? `${metrics.memory.percent.toFixed(0)}%` : "—"}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setUtilityOpen((u) => !u)}
            className="hover:text-white cursor-pointer"
          >
            Diagnostics
          </button>
          <span className="text-zinc-500">{hardware?.hostname ?? "localhost"}</span>
        </div>
      </footer>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={navigateSection}
      />
    </div>
  );
}
