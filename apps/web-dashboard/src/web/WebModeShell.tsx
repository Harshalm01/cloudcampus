import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Cloud,
  Code2,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  FolderGit2,
  GitBranch,
  Globe,
  KeyRound,
  Loader2,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Settings,
  Trash2,
  Upload,
} from "lucide-react";
import { CampusCloudLogoMark } from "../public/PublicLayout";
import { isBrowserWebMode, browserWebStore } from "./services/browserWebStore";
import { StatusBadge } from "../design-system/primitives";
import { setStoredToken } from "../lib/api";
import { WebStudioView } from "./WebStudioView";
import { webApi, type WebProjectItem } from "./services/webApi";
import { ServerRack3D } from "./components/ServerRack3D";
import { DeploymentDeck3D } from "./components/DeploymentDeck3D";
import { LaptopLaunchOverlay } from "./components/LaptopLaunchOverlay";
import { ProjectCard3D } from "./components/ProjectCard3D";
import { GitHubHeatmap } from "./components/GitHubHeatmap";
import { DeveloperCardBuilder } from "./components/DeveloperCardBuilder";
import { CartridgeInsertOverlay } from "./components/CartridgeInsertOverlay";
import { DiscEtchOverlay } from "./components/DiscEtchOverlay";

export type WebSection =
  | "overview"
  | "projects"
  | "studio"
  | "github"
  | "deployments"
  | "databases"
  | "domains"
  | "integrations"
  | "settings";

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
  const [cartridgeEvent, setCartridgeEvent] = useState<{
    title: string;
    subtitle: string;
    badge?: string;
    project: WebProjectItem;
  } | null>(null);
  const [etchingProject, setEtchingProject] = useState<{ id: string; name: string } | null>(null);

  // Integrations
  const [integrations, setIntegrations] = useState<{
    github: { connected: boolean; account_label: string | null; masked_token?: string | null };
    vercel: { connected: boolean; account_label: string | null; masked_token?: string | null };
  } | null>(null);
  const [ghTokenInput, setGhTokenInput] = useState("");
  const [vercelTokenInput, setVercelTokenInput] = useState("");
  const [ghShowToken, setGhShowToken] = useState(false);
  const [vercelShowToken, setVercelShowToken] = useState(false);
  const [ghRevealed, setGhRevealed] = useState<string | null>(null);
  const [vercelRevealed, setVercelRevealed] = useState<string | null>(null);

  // GitHub repos
  const [ghQuery, setGhQuery] = useState("");
  const [ghRepos, setGhRepos] = useState<
    { full_name: string; name: string; private: boolean; default_branch: string; clone_url: string }[]
  >([]);
  const [ghPushMsg, setGhPushMsg] = useState("");
  const [importingRepo, setImportingRepo] = useState<string | null>(null);
  const [loadingRepos, setLoadingRepos] = useState(false);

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
    if (section === "github" && integrations?.github.connected && ghRepos.length === 0 && !loadingRepos) {
      setLoadingRepos(true);
      webApi
        .githubRepos(ghQuery)
        .then((r) => setGhRepos(r.items))
        .catch(() => {})
        .finally(() => setLoadingRepos(false));
    }
    if (!activeProject) return;
    if (section === "deployments") {
      webApi.deployments(activeProject.id).then((r) => setDeployments(r.items)).catch(() => {});
    }
    if (section === "databases") {
      webApi.databases(activeProject.id).then((r) => setDbLinks(r.items)).catch(() => {});
    }
  }, [section, activeProject, integrations?.github.connected, ghRepos.length, loadingRepos, ghQuery]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await webApi.createProject(name.trim(), templateId);
      setName("");
      setShowCreate(false);
      await loadAll();
      setActiveProject(created);
      setCartridgeEvent({
        title: created.name,
        subtitle: `template: ${templateId}`,
        badge: "NEW",
        project: created,
      });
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
      setCartridgeEvent({
        title: created.name,
        subtitle: file.name,
        badge: "ZIP",
        project: created,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "ZIP import failed.");
    }
  }

  const navGroups: {
    group: string;
    items: { id: WebSection; label: string; icon: typeof Cloud }[];
  }[] = [
    {
      group: "WORKSPACE",
      items: [
        { id: "overview", label: "Overview", icon: Cloud },
        { id: "projects", label: "My Projects", icon: FolderGit2 },
        { id: "studio", label: "Web Studio", icon: Code2 },
      ],
    },
    {
      group: "CLOUD & GIT",
      items: [
        { id: "github", label: "GitHub", icon: GitBranch },
        { id: "deployments", label: "Deployments", icon: Rocket },
      ],
    },
    {
      group: "RESOURCES",
      items: [
        { id: "databases", label: "Databases", icon: Database },
        { id: "domains", label: "Domains", icon: Globe },
        { id: "integrations", label: "Integrations", icon: KeyRound },
        { id: "settings", label: "Settings", icon: Settings },
      ],
    },
  ];
  const navItems = navGroups.flatMap((g) => g.items);

  const initials = username
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || (username[0]?.toUpperCase() ?? "U");

  const githubReposCount = projects.filter((p) => p.source_type === "github").length;
  const liveDomainsCount = projects.filter((p) => p.production_url || p.preview_url).length;
  const [quickSearch, setQuickSearch] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem("cc_sidebar_collapsed") === "1";
  });
  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("cc_sidebar_collapsed", next ? "1" : "0");
      return next;
    });
  };
  const [launchingProject, setLaunchingProject] = useState<WebProjectItem | null>(null);
  const openStudioWith3D = (p: WebProjectItem) => {
    setActiveProject(p);
    setLaunchingProject(p);
  };
  const [accentTheme, setAccentTheme] = useState<"mint" | "amber" | "cyan" | "ivory">(() => {
    const saved = localStorage.getItem("cc_online_accent_theme");
    return saved === "amber" || saved === "cyan" || saved === "ivory" ? saved : "mint";
  });
  const chooseTheme = (t: "mint" | "amber" | "cyan" | "ivory") => {
    setAccentTheme(t);
    localStorage.setItem("cc_online_accent_theme", t);
  };
  const isBrowserOnly = isBrowserWebMode();

  return (
    <div
      data-cc-theme={accentTheme}
      className="cc-theme-root h-screen w-screen bg-[#090B0C] text-[#F4F5F2] flex flex-col overflow-hidden"
    >
      {/* Top Bar */}
      <header className="h-12 px-4 border-b border-[#303735]/80 bg-[#0D1012] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={toggleSidebar}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-1.5 rounded-lg border border-[#303735] bg-[#111416] text-[#A4AAA7] hover:text-[#B9F4D5] hover:border-[#80DDB7]/50 transition-colors cursor-pointer shrink-0"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
          <div className="flex items-center gap-2.5 shrink-0">
            <CampusCloudLogoMark className="w-7 h-5" />
            <div className="leading-tight">
              <div className="font-display text-xs font-bold tracking-[0.06em] text-[#F4F5F2]">
                CAMPUS CLOUD
              </div>
              <div className="font-mono text-[9px] text-[#80DDB7] uppercase tracking-widest">
                ONLINE ECOSYSTEM
              </div>
            </div>
          </div>

          <div className="hidden md:block h-5 w-px bg-[#303735]/70" />

          {projects.length > 0 ? (
            <select
              value={activeProject?.id ?? ""}
              onChange={(e) => {
                const found = projects.find((p) => p.id === e.target.value) ?? null;
                setActiveProject(found);
              }}
              className="h-8 px-3 rounded-lg bg-[#111416] border border-[#303735] text-xs text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  Workspace: {p.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-lg bg-[#111416] border border-[#303735] text-xs text-[#A4AAA7]">
              Personal Cloud Workspace
            </span>
          )}
        </div>

        {/* Center Quick Jump */}
        <div className="hidden lg:flex relative w-80">
          <Search className="w-3.5 h-3.5 text-[#727B77] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={quickSearch}
            onChange={(e) => setQuickSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && quickSearch.trim()) {
                const q = quickSearch.trim().toLowerCase();
                const hit = navItems.find((n) => n.label.toLowerCase().includes(q));
                if (hit) setSection(hit.id);
                setQuickSearch("");
              }
            }}
            placeholder="Search tabs or projects..."
            className="w-full h-8 pl-8 pr-3 rounded-lg bg-[#111416] border border-[#303735] text-xs text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5]"
          />
        </div>

        {/* Right Mode Indicator */}
        <div className="flex items-center gap-2.5 shrink-0">
          <StatusBadge
            tone="mint"
            label={isBrowserOnly ? "Browser Cloud" : "Cloud Connected"}
            pulse
          />
        </div>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Navigation Sidebar (Collapsible Icon Rail) */}
        <aside
          className={`${
            sidebarCollapsed ? "w-16" : "w-60"
          } h-full bg-[#0D1012] border-r border-[#303735]/80 flex flex-col justify-between shrink-0 transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] relative z-20`}
        >
          <nav className={`${sidebarCollapsed ? "p-2 space-y-3" : "p-3 space-y-5"} overflow-y-auto overflow-x-visible`}>
            {navGroups.map((grp) => (
              <div key={grp.group} className="space-y-1">
                {!sidebarCollapsed && (
                  <div className="px-3 pb-1 font-mono text-[10px] uppercase tracking-widest text-[#727B77]">
                    {grp.group}
                  </div>
                )}
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setSection(item.id)}
                      title={sidebarCollapsed ? item.label : undefined}
                      className={`group relative w-full h-9 rounded-lg flex items-center ${
                        sidebarCollapsed ? "justify-center px-0" : "gap-3 px-3"
                      } text-[13px] transition-all duration-150 cursor-pointer ${
                        active
                          ? "bg-[#162922] text-[#B9F4D5] border border-[#80DDB7]/30 font-medium"
                          : "text-[#A4AAA7] hover:text-[#F4F5F2] hover:bg-[#191D20] border border-transparent"
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#B9F4D5]" : "text-[#727B77]"}`} />
                      {!sidebarCollapsed && <span>{item.label}</span>}
                      {sidebarCollapsed && (
                        <span className="pointer-events-none absolute left-full ml-3 px-2.5 py-1 rounded-lg bg-[#111416] border border-[#303735] font-mono text-[11px] text-[#F4F5F2] opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-xl z-50">
                          {item.label}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Bottom User Profile & Logout */}
          <div className={`${sidebarCollapsed ? "p-2 space-y-2" : "p-3 space-y-2.5"} border-t border-[#303735]/80`}>
            {!sidebarCollapsed && (
              <div className="px-3 py-2 rounded-xl border border-[#303735] bg-[#111416] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#80DDB7] animate-pulse" />
                  <div>
                    <div className="text-[11px] font-medium text-[#F4F5F2]">Cloud Studio</div>
                    <div className="text-[10px] text-[#80DDB7]">Online</div>
                  </div>
                </div>
                <Activity className="w-3.5 h-3.5 text-[#80DDB7]" />
              </div>
            )}

            <div
              className={`rounded-xl border border-[#303735] bg-[#111416] flex items-center ${
                sidebarCollapsed ? "flex-col gap-2 p-1.5" : "justify-between gap-2 p-2.5"
              }`}
            >
              <button
                type="button"
                onClick={() => setSection("settings")}
                className={`flex items-center cursor-pointer group ${
                  sidebarCollapsed ? "justify-center" : "gap-2.5 min-w-0 flex-1 text-left"
                }`}
                title="Open Account Settings"
              >
                <div className="w-8 h-8 rounded-full bg-[#162922] border border-[#80DDB7]/40 flex items-center justify-center text-xs font-bold text-[#B9F4D5] shrink-0">
                  {initials}
                </div>
                {!sidebarCollapsed && (
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#F4F5F2] group-hover:text-[#B9F4D5] transition-colors truncate">
                      {username}
                    </div>
                    <div className="font-mono text-[10px] text-[#727B77]">
                      {isBrowserOnly ? "Browser Cloud" : "Signed in"}
                    </div>
                  </div>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStoredToken(null);
                  onLogout();
                }}
                title={`Sign out (${username})`}
                className="p-1.5 rounded-lg border border-[#303735] bg-[#191D20] text-[#A4AAA7] hover:text-[#FCA5A5] hover:border-[#5B212A] transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Scrollable Area */}
        <main className={`flex-1 bg-[#090B0C] ${section === "studio" ? "overflow-hidden p-0" : "overflow-y-auto px-6 py-5"}`}>
          <div key={section} className={section === "studio" ? "h-full animate-view-enter" : "max-w-7xl mx-auto pb-10 animate-view-enter"}>
            {error && (
              <div className="mb-4 p-3 rounded-xl bg-[#1F1215] border border-[#5B212A] text-xs text-[#FCA5A5]">
                {error}
              </div>
            )}

            {section === "overview" && (
              <div className="space-y-4 cc-stagger">
                {/* Row 1: Hero Welcome Banner + Workspace Status */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-8 rounded-2xl border border-[#303735] bg-[#111416] p-6 flex flex-col md:flex-row items-center justify-between gap-6 cc-card-lift">
                    <div className="space-y-3.5 max-w-md">
                      <div>
                        <div className="text-sm text-[#A4AAA7]">Welcome to</div>
                        <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#B9F4D5] mt-0.5">
                          CAMPUS CLOUD
                        </h2>
                        <p className="text-xs sm:text-sm text-[#A4AAA7] mt-2">
                          Your Development Environment. Anywhere.
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2.5 pt-1">
                        <button
                          onClick={() => setSection("studio")}
                          className="h-9 px-4 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          Open Web Studio
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setSection("github")}
                          className="h-9 px-4 rounded-lg border border-[#303735] bg-[#191D20] text-[#F4F5F2] text-xs font-medium hover:border-[#B9F4D5] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[#80DDB7]" />
                          Import GitHub Repo
                        </button>
                      </div>
                    </div>

                    {/* Animated Isometric Laptop-to-Cloud SVG */}
                    <svg
                      viewBox="0 0 280 185"
                      className="w-64 h-44 shrink-0"
                      aria-hidden="true"
                    >
                      {/* Animated connection lines */}
                      <line x1="125" y1="100" x2="55" y2="140" stroke="#80DDB7" strokeWidth="1.5" className="cc-dash-flow" />
                      <line x1="145" y1="95" x2="215" y2="138" stroke="#80DDB7" strokeWidth="1.5" className="cc-dash-flow" />
                      <line x1="150" y1="75" x2="225" y2="62" stroke="#80DDB7" strokeWidth="1.5" className="cc-dash-flow" />
                      <line x1="135" y1="68" x2="180" y2="30" stroke="#80DDB7" strokeWidth="1.5" className="cc-dash-flow" />

                      {/* Central Laptop */}
                      <polygon points="105,40 165,68 165,105 105,77" fill="#191D20" stroke="#303735" strokeWidth="1.4" />
                      <polygon points="105,77 165,105 125,132 65,104" fill="#22272A" stroke="#303735" strokeWidth="1.4" />
                      <path d="M126,74 H144 C147,74 149,72 149,69 C149,66 146,64 143,64 C142,60 138,58 134,58 C129,58 126,62 126,66 C123,67 121,69 121,71 C121,73 123,74 126,74 Z" fill="none" stroke="#B9F4D5" strokeWidth="1.6" />

                      {/* Node: Studio */}
                      <g transform="translate(36, 125)">
                        <polygon points="18,0 36,9 18,18 0,9" fill="#191D20" stroke="#80DDB7" strokeWidth="1.2" />
                        <polygon points="0,9 18,18 18,32 0,23" fill="#111416" stroke="#303735" strokeWidth="1.2" />
                        <polygon points="36,9 18,18 18,32 36,23" fill="#22272A" stroke="#303735" strokeWidth="1.2" />
                      </g>

                      {/* Node: GitHub */}
                      <g transform="translate(165, 16)">
                        <polygon points="16,0 32,8 16,16 0,8" fill="#191D20" stroke="#B9F4D5" strokeWidth="1.2" />
                        <polygon points="0,8 16,16 16,28 0,20" fill="#111416" stroke="#303735" strokeWidth="1.2" />
                        <polygon points="32,8 16,16 16,28 32,20" fill="#22272A" stroke="#303735" strokeWidth="1.2" />
                      </g>

                      {/* Node: Database */}
                      <g transform="translate(212, 48)">
                        <ellipse cx="16" cy="6" rx="14" ry="6" fill="#191D20" stroke="#B9F4D5" strokeWidth="1.2" />
                        <path d="M2,6 V20 C2,24 30,24 30,20 V6" fill="#111416" stroke="#80DDB7" strokeWidth="1.2" />
                      </g>

                      {/* Node: Vercel Globe */}
                      <g transform="translate(202, 122)">
                        <circle cx="18" cy="18" r="15" fill="#111416" stroke="#B9F4D5" strokeWidth="1.3" />
                        <ellipse cx="18" cy="18" rx="7" ry="15" fill="none" stroke="#80DDB7" strokeWidth="1" />
                        <line x1="3" y1="18" x2="33" y2="18" stroke="#80DDB7" strokeWidth="1" />
                      </g>
                    </svg>
                  </div>

                  {/* 3D Stacked Server Rack Status */}
                  <div className="lg:col-span-4 flex flex-col justify-center">
                    <ServerRack3D
                      blades={[
                        {
                          id: "github",
                          label: "GitHub Integration",
                          status: integrations?.github.connected ? "ONLINE" : "OFFLINE",
                          online: Boolean(integrations?.github.connected),
                          detail: integrations?.github.connected
                            ? integrations.github.account_label ?? "Connected"
                            : "Token not set",
                        },
                        {
                          id: "vercel",
                          label: "Vercel Deploy",
                          status: integrations?.vercel.connected ? "READY" : "IDLE",
                          online: Boolean(integrations?.vercel.connected),
                          detail: integrations?.vercel.connected
                            ? integrations.vercel.account_label ?? "Connected"
                            : "Token not set",
                        },
                        {
                          id: "projects",
                          label: "Workspaces",
                          status: `${projects.length} ACTIVE`,
                          online: projects.length > 0,
                          detail: activeProject ? `Active: ${activeProject.name}` : "No project selected",
                        },
                        {
                          id: "domains",
                          label: "Live Domains",
                          status: `${liveDomainsCount} LIVE`,
                          online: liveDomainsCount > 0,
                          detail: isBrowserOnly ? "Browser Cloud Runtime" : "FastAPI Web Runtime",
                        },
                      ]}
                      onBladeClick={(id) => {
                        if (id === "github" || id === "vercel") setSection("integrations");
                        else if (id === "projects") setSection("projects");
                        else if (id === "domains") setSection("domains");
                      }}
                    />
                  </div>
                </div>

                {/* Row 2: Your Cloud Workspace + Recent Deployments */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-7 rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-5 cc-card-lift">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <h3 className="font-display text-sm font-semibold text-[#F4F5F2]">
                          Your Cloud Workspace
                        </h3>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#162922] text-[10px] font-mono text-[#B9F4D5]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#B9F4D5]" />
                          Live
                        </span>
                      </div>
                      <button
                        onClick={() => setSection("projects")}
                        className="text-xs text-[#80DDB7] hover:text-[#B9F4D5] inline-flex items-center gap-1 cursor-pointer"
                      >
                        View Details <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-xl border border-[#303735] bg-[#191D20] flex items-center gap-3">
                        <FolderGit2 className="w-5 h-5 text-[#80DDB7] shrink-0" />
                        <div>
                          <div className="text-[11px] text-[#A4AAA7]">Projects</div>
                          <div className="font-display text-xl font-bold text-[#F4F5F2] tabular-nums">
                            {projects.length}
                          </div>
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl border border-[#303735] bg-[#191D20] flex items-center gap-3">
                        <GitBranch className="w-5 h-5 text-[#38BDF8] shrink-0" />
                        <div>
                          <div className="text-[11px] text-[#A4AAA7]">GitHub Repos</div>
                          <div className="font-display text-xl font-bold text-[#F4F5F2] tabular-nums">
                            {githubReposCount}
                          </div>
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl border border-[#303735] bg-[#191D20] flex items-center gap-3">
                        <Database className="w-5 h-5 text-[#B9F4D5] shrink-0" />
                        <div>
                          <div className="text-[11px] text-[#A4AAA7]">Databases</div>
                          <div className="font-display text-xl font-bold text-[#F4F5F2] tabular-nums">
                            {dbLinks.length}
                          </div>
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl border border-[#303735] bg-[#191D20] flex items-center gap-3">
                        <Globe className="w-5 h-5 text-[#80DDB7] shrink-0" />
                        <div>
                          <div className="text-[11px] text-[#A4AAA7]">Live Domains</div>
                          <div className="font-display text-xl font-bold text-[#F4F5F2] tabular-nums">
                            {liveDomainsCount}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Readiness Progress Bars (real state) */}
                    <div className="space-y-2.5 text-xs">
                      <div className="flex items-center gap-3">
                        <span className="w-32 text-[#A4AAA7] shrink-0">GitHub Sync</span>
                        <div className="flex-1 h-2 rounded-full bg-[#191D20] overflow-hidden">
                          <div
                            className="h-full bg-[#80DDB7] transition-all duration-500"
                            style={{ width: integrations?.github.connected ? "100%" : "10%" }}
                          />
                        </div>
                        <span className="w-20 text-right font-mono text-[11px] text-[#F4F5F2]">
                          {integrations?.github.connected ? "Ready" : "Not linked"}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="w-32 text-[#A4AAA7] shrink-0">Vercel Deploy</span>
                        <div className="flex-1 h-2 rounded-full bg-[#191D20] overflow-hidden">
                          <div
                            className="h-full bg-[#B9F4D5] transition-all duration-500"
                            style={{ width: integrations?.vercel.connected ? "100%" : "10%" }}
                          />
                        </div>
                        <span className="w-20 text-right font-mono text-[11px] text-[#F4F5F2]">
                          {integrations?.vercel.connected ? "Ready" : "Not linked"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Recent Deployments */}
                  <div className="lg:col-span-5 rounded-2xl border border-[#303735] bg-[#111416] p-5 flex flex-col justify-between cc-card-lift">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-sm font-semibold text-[#F4F5F2]">
                          Recent Deployments
                        </h3>
                        <button
                          onClick={() => setSection("deployments")}
                          className="text-xs text-[#80DDB7] hover:text-[#B9F4D5] inline-flex items-center gap-1 cursor-pointer"
                        >
                          View All <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <DeploymentDeck3D
                        items={projects
                          .filter((p) => p.production_url || p.preview_url)
                          .map((p) => ({
                            id: p.id,
                            name: p.name,
                            url: p.production_url ?? p.preview_url ?? "",
                            framework: p.framework,
                          }))}
                        onOpenStudio={() => setSection("studio")}
                      />
                    </div>
                  </div>
                </div>

                {/* Row 3: Quick Actions + Integrations + Recent Projects */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Quick Actions */}
                  <div className="lg:col-span-4 rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-3 cc-card-lift">
                    <h3 className="font-display text-sm font-semibold text-[#F4F5F2]">
                      Quick Actions
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        {
                          label: "Create Project",
                          icon: Plus,
                          onClick: () => {
                            setSection("projects");
                            setShowCreate(true);
                          },
                        },
                        {
                          label: "Import GitHub",
                          icon: GitBranch,
                          onClick: () => setSection("github"),
                        },
                        {
                          label: "Open Studio",
                          icon: Code2,
                          onClick: () => setSection("studio"),
                        },
                        {
                          label: "Deploy App",
                          icon: Rocket,
                          onClick: () => setSection("deployments"),
                        },
                      ].map((act) => {
                        const Icon = act.icon;
                        return (
                          <button
                            key={act.label}
                            onClick={act.onClick}
                            className="p-3 rounded-xl border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] hover:bg-[#1E2427] transition-all flex flex-col items-center text-center gap-2 cursor-pointer"
                          >
                            <Icon className="w-4 h-4 text-[#B9F4D5]" />
                            <span className="text-[11px] text-[#F4F5F2] leading-tight">
                              {act.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Connected Integrations */}
                  <div className="lg:col-span-4 rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-3 cc-card-lift">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-sm font-semibold text-[#F4F5F2]">
                        Integrations
                      </h3>
                      <button
                        onClick={() => setSection("integrations")}
                        className="text-xs text-[#80DDB7] hover:text-[#B9F4D5] inline-flex items-center gap-1 cursor-pointer"
                      >
                        Manage <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="p-2.5 rounded-xl border border-[#303735] bg-[#191D20] flex items-center justify-between">
                        <span className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${integrations?.github.connected ? "bg-[#80DDB7]" : "bg-[#727B77]"}`} />
                          <span>GitHub</span>
                        </span>
                        <span className="font-mono text-[11px] text-[#B9F4D5]">
                          {integrations?.github.connected ? integrations.github.account_label ?? "Connected" : "Disconnected"}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl border border-[#303735] bg-[#191D20] flex items-center justify-between">
                        <span className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${integrations?.vercel.connected ? "bg-[#80DDB7]" : "bg-[#727B77]"}`} />
                          <span>Vercel</span>
                        </span>
                        <span className="font-mono text-[11px] text-[#B9F4D5]">
                          {integrations?.vercel.connected ? integrations.vercel.account_label ?? "Connected" : "Disconnected"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Recent Projects */}
                  <div className="lg:col-span-4 rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-3 cc-card-lift">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-sm font-semibold text-[#F4F5F2]">
                        Recent Projects
                      </h3>
                      <button
                        onClick={() => setSection("projects")}
                        className="text-xs text-[#80DDB7] hover:text-[#B9F4D5] inline-flex items-center gap-1 cursor-pointer"
                      >
                        View All <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {projects.length === 0 ? (
                      <div className="py-6 text-center text-xs text-[#727B77]">
                        No projects yet. Create or import one to start.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {projects.slice(0, 3).map((p) => (
                          <button
                            key={p.id}
                            onClick={() => {
                              setActiveProject(p);
                              setSection("studio");
                            }}
                            className="w-full p-2.5 rounded-xl border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] transition-colors flex items-center justify-between text-xs cursor-pointer"
                          >
                            <div className="min-w-0 text-left">
                              <div className="font-medium text-[#F4F5F2] truncate">{p.name}</div>
                              <div className="font-mono text-[10px] text-[#727B77]">
                                {p.framework} · {p.source_type}
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[#80DDB7] shrink-0" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {section === "projects" && (
              <div className="space-y-5 cc-stagger">
                <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#F4F5F2]">My Projects</h2>
                    <p className="text-xs text-[#A4AAA7] mt-0.5">
                      Create, import, and manage your persistent cloud workspaces.
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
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
                    <button
                      type="button"
                      onClick={() => zipInputRef.current?.click()}
                      className="h-9 px-3.5 rounded-lg border border-[#303735] bg-[#191D20] text-xs font-medium text-[#F4F5F2] hover:border-[#B9F4D5] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#80DDB7]" /> Import ZIP
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCreate((v) => !v)}
                      className="h-9 px-4 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Create Project
                    </button>
                  </div>
                </div>

                {showCreate && (
                  <form onSubmit={handleCreate} className="rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-4">
                    <div className="text-xs font-mono uppercase tracking-wider text-[#80DDB7]">
                      New Cloud Workspace
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-[#A4AAA7] mb-1.5">Project Name</label>
                        <input
                          required
                          minLength={2}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="my-web-site"
                          className="w-full h-9 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-xs text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#A4AAA7] mb-1.5">Template</label>
                        <select
                          value={templateId}
                          onChange={(e) => setTemplateId(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-xs text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5]"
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
                        type="button"
                        onClick={() => setShowCreate(false)}
                        className="h-9 px-3.5 rounded-lg border border-[#303735] bg-[#191D20] text-xs text-[#A4AAA7] hover:text-[#F4F5F2] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="h-9 px-4 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] transition-colors cursor-pointer"
                      >
                        Create &amp; Open in Studio
                      </button>
                    </div>
                  </form>
                )}

                {projects.length === 0 ? (
                  <div className="rounded-2xl border border-[#303735] bg-[#111416] p-10 text-center space-y-3">
                    <FolderGit2 className="w-8 h-8 text-[#80DDB7] mx-auto opacity-80" />
                    <div className="text-sm font-medium text-[#F4F5F2]">No Cloud Workspaces Yet</div>
                    <p className="text-xs text-[#727B77] max-w-md mx-auto">
                      Create a new project from a template, upload a ZIP archive, or import a repository from GitHub.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 cc-stagger">
                    {projects.map((p) => (
                      <ProjectCard3D
                        key={p.id}
                        project={p}
                        isActive={activeProject?.id === p.id}
                        exportUrl={webApi.exportZipUrl(p.id)}
                        onExport={
                          isBrowserOnly
                            ? () => setEtchingProject({ id: p.id, name: p.name })
                            : undefined
                        }
                        onOpenStudio={() => openStudioWith3D(p)}
                        onDelete={async () => {
                          if (!window.confirm(`Delete '${p.name}'?`)) return;
                          await webApi.deleteProject(p.id);
                          if (activeProject?.id === p.id) setActiveProject(null);
                          await loadAll();
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {section === "studio" &&
              (activeProject ? (
                <WebStudioView project={activeProject} onBack={() => setSection("projects")} />
              ) : (
                <div className="p-8">
                  <div className="rounded-2xl border border-[#303735] bg-[#111416] p-8 text-center space-y-3 max-w-md mx-auto">
                    <Code2 className="w-8 h-8 text-[#80DDB7] mx-auto" />
                    <div className="text-sm font-semibold text-[#F4F5F2]">No Web Project Selected</div>
                    <p className="text-xs text-[#A4AAA7]">
                      Select or create a workspace in My Projects to launch Web Studio.
                    </p>
                    <button
                      onClick={() => setSection("projects")}
                      className="h-9 px-4 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] transition-colors cursor-pointer"
                    >
                      Go to My Projects
                    </button>
                  </div>
                </div>
              ))}

            {section === "github" && (
              <div className="space-y-5 cc-stagger">
                <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#F4F5F2]">GitHub Repositories</h2>
                    <p className="text-xs text-[#A4AAA7] mt-0.5">
                      Browse your connected GitHub repositories and import them into Cloud Studio.
                    </p>
                  </div>
                  {integrations?.github.connected && (
                    <span className="font-mono text-xs px-3 py-1 rounded-full bg-[#162922] border border-[#80DDB7]/30 text-[#B9F4D5]">
                      @{integrations.github.account_label ?? "Connected"}
                    </span>
                  )}
                </div>

                {!integrations?.github.connected ? (
                  <div className="rounded-2xl border border-[#303735] bg-[#111416] p-6 max-w-lg space-y-3">
                    <div className="text-sm font-semibold text-[#F4F5F2]">Connect GitHub Account</div>
                    <p className="text-xs text-[#A4AAA7]">
                      Connect your GitHub Personal Access Token in Integrations to list, import, and push repositories.
                    </p>
                    <button
                      onClick={() => setSection("integrations")}
                      className="h-9 px-4 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] transition-colors cursor-pointer"
                    >
                      Go to Integrations
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="rounded-2xl border border-[#303735] bg-[#111416] p-4 flex flex-wrap gap-3 items-center justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={ghQuery}
                          onChange={(e) => setGhQuery(e.target.value)}
                          placeholder="owner/repo, GitHub URL, or filter..."
                          className="w-64 h-9 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-xs text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5]"
                        />
                        <button
                          disabled={loadingRepos}
                          onClick={async () => {
                            setError(null);
                            setLoadingRepos(true);
                            try {
                              const r = await webApi.githubRepos(ghQuery);
                              setGhRepos(r.items);
                            } catch (err) {
                              setError(err instanceof Error ? err.message : "Failed to load GitHub repositories.");
                            } finally {
                              setLoadingRepos(false);
                            }
                          }}
                          className="h-9 px-3.5 rounded-lg border border-[#303735] bg-[#191D20] text-xs font-medium text-[#F4F5F2] hover:border-[#B9F4D5] transition-colors inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                        >
                          {loadingRepos ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[#80DDB7]" /> : <RefreshCw className="w-3.5 h-3.5 text-[#80DDB7]" />}
                          {loadingRepos ? "Loading..." : "Refresh Repos"}
                        </button>
                      </div>
                      {activeProject?.repo_full_name && (
                        <div className="flex items-center gap-2">
                          <input
                            value={ghPushMsg}
                            onChange={(e) => setGhPushMsg(e.target.value)}
                            placeholder="Commit & push message..."
                            className="h-9 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-xs text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5]"
                          />
                          <button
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
                            className="h-9 px-3.5 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] transition-colors cursor-pointer"
                          >
                            Commit &amp; Push
                          </button>
                        </div>
                      )}
                    </div>

                    {importingRepo && (
                      <div className="p-3.5 rounded-xl bg-[#162922] border border-[#80DDB7]/35 text-xs text-[#B9F4D5] flex items-center gap-2.5">
                        <Loader2 className="w-4 h-4 animate-spin text-[#80DDB7] shrink-0" />
                        <span>
                          Importing <span className="font-mono text-[#F4F5F2]">{importingRepo}</span> into your workspace... Please wait.
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 cc-stagger">
                      {ghRepos.map((r) => {
                        const isImportingThis = importingRepo === r.full_name;
                        return (
                          <div
                            key={r.full_name}
                            className="rounded-xl border border-[#303735] bg-[#111416] p-4 flex items-center justify-between gap-3 cc-card-lift"
                          >
                            <div className="min-w-0">
                              <div className="font-mono text-xs font-medium text-[#F4F5F2] truncate">{r.full_name}</div>
                              <div className="font-mono text-[10px] text-[#727B77] mt-0.5">
                                branch: {r.default_branch} · {r.private ? "private" : "public"}
                              </div>
                            </div>
                            <button
                              disabled={Boolean(importingRepo)}
                              onClick={async () => {
                                if (importingRepo) return;
                                setError(null);
                                setImportingRepo(r.full_name);
                                try {
                                  const created = await webApi.githubImport({
                                    name: r.name,
                                    full_name: r.full_name,
                                    clone_url: r.clone_url,
                                    branch: r.default_branch,
                                  });
                                  await loadAll();
                                  setActiveProject(created);
                                  setCartridgeEvent({
                                    title: created.name,
                                    subtitle: `${r.full_name} · ${r.default_branch}`,
                                    badge: "GITHUB",
                                    project: created,
                                  });
                                } catch (err) {
                                  setError(err instanceof Error ? err.message : "Failed to import repository.");
                                } finally {
                                  setImportingRepo(null);
                                }
                              }}
                              className="h-8 px-3.5 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] transition-colors shrink-0 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                            >
                              {isImportingThis && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              {isImportingThis ? "Importing..." : "Import"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {section === "deployments" && (
              <div className="space-y-5 cc-stagger">
                <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#F4F5F2]">Deployments</h2>
                    <p className="text-xs text-[#A4AAA7] mt-0.5">
                      Publish your workspace to Vercel and monitor build status &amp; live logs.
                    </p>
                  </div>
                  {activeProject && (
                    <button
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
                      className="h-9 px-4 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Rocket className="w-3.5 h-3.5" /> Deploy to Vercel
                    </button>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-[#111416] border border-[#303735] text-xs text-[#A4AAA7] leading-relaxed">
                  <span className="font-semibold text-[#B9F4D5]">Initial Stage Support:</span>{" "}
                  One-click public deployments via Vercel currently support{" "}
                  <span className="font-mono text-[#F4F5F2]">Static HTML/CSS/JS, Vite, React, and Next.js</span>.
                  Full-stack servers, Java, and custom <span className="font-mono text-[#F4F5F2]">Dockerfile</span>{" "}
                  apps are not supported by one-click Vercel deploy yet—run them with Docker locally or on a Docker host (such as Render).
                </div>

                {!activeProject ? (
                  <div className="rounded-2xl border border-[#303735] bg-[#111416] p-6 text-xs text-[#A4AAA7]">
                    Select a project from the top workspace switcher or My Projects first.
                  </div>
                ) : (
                  <>
                    <div className="rounded-2xl border border-[#303735] bg-[#111416] divide-y divide-[#303735]/80">
                      {deployments.length === 0 ? (
                        <div className="p-8 text-center text-xs text-[#727B77]">
                          No Vercel deployments yet for <span className="font-mono text-[#F4F5F2]">{activeProject.name}</span>.
                        </div>
                      ) : (
                        deployments.map((d) => (
                          <div key={d.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <StatusBadge
                                  tone={d.status === "ready" ? "mint" : d.status === "error" ? "danger" : "gold"}
                                  label={d.status}
                                />
                                <span className="font-mono text-[#A4AAA7]">{d.provider} ({d.target})</span>
                              </div>
                              {d.url && (
                                <a href={d.url} target="_blank" rel="noreferrer" className="font-mono text-[#80DDB7] hover:underline inline-flex items-center gap-1">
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
                              className="h-8 px-3 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-xs text-[#F4F5F2] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3 text-[#80DDB7]" /> Sync Status &amp; Logs
                            </button>
                          </div>
                        ))
                      )}
                    </div>

                    {depLogs.length > 0 && (
                      <div className="rounded-2xl border border-[#303735] bg-[#111416] p-4">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#727B77] mb-2">
                          Deployment Logs
                        </div>
                        <pre className="max-h-60 overflow-y-auto font-mono text-[11px] text-[#A4AAA7]">
                          {depLogs.join("\n")}
                        </pre>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {section === "databases" && (
              <div className="space-y-5 max-w-3xl cc-stagger">
                <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5">
                  <h2 className="font-display text-xl font-bold text-[#F4F5F2]">Databases</h2>
                  <p className="text-xs text-[#A4AAA7] mt-0.5">
                    Attach external PostgreSQL or cloud database connection strings (encrypted at rest).
                  </p>
                </div>

                {!activeProject ? (
                  <div className="rounded-2xl border border-[#303735] bg-[#111416] p-6 text-xs text-[#A4AAA7]">
                    Select a project first to attach and manage external database connections.
                  </div>
                ) : (
                  <>
                    <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-3">
                      <div className="text-xs font-semibold text-[#F4F5F2]">
                        Connect External Database for <span className="font-mono text-[#B9F4D5]">{activeProject.name}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          value={dbLabel}
                          onChange={(e) => setDbLabel(e.target.value)}
                          placeholder="Label (e.g. Supabase Prod)"
                          className="h-9 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-xs text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5]"
                        />
                        <input
                          value={dbConn}
                          onChange={(e) => setDbConn(e.target.value)}
                          placeholder="postgresql://user:pass@host:5432/db"
                          className="h-9 px-3 rounded-lg bg-[#090B0C] border border-[#303735] font-mono text-xs text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5]"
                        />
                      </div>
                      <button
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
                        className="h-9 px-4 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] transition-colors cursor-pointer"
                      >
                        Save Connection
                      </button>
                    </div>

                    <div className="rounded-2xl border border-[#303735] bg-[#111416] divide-y divide-[#303735]/80">
                      {dbLinks.length === 0 ? (
                        <div className="p-6 text-center text-xs text-[#727B77]">
                          No external databases connected to this workspace yet.
                        </div>
                      ) : (
                        dbLinks.map((d) => (
                          <div key={d.id} className="p-4 flex items-center justify-between text-xs">
                            <div>
                              <div className="font-medium text-[#F4F5F2]">{d.label}</div>
                              <div className="font-mono text-[10px] text-[#80DDB7] mt-0.5">
                                {d.provider} · {d.status}
                              </div>
                            </div>
                            <button
                              onClick={async () => {
                                await webApi.deleteDatabase(activeProject.id, d.id);
                                setDbLinks((await webApi.databases(activeProject.id)).items);
                              }}
                              className="p-2 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#5B212A] hover:bg-[#2B171B] text-[#727B77] hover:text-[#FCA5A5] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {section === "domains" && (
              <div className="space-y-5 max-w-3xl cc-stagger">
                <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5">
                  <h2 className="font-display text-xl font-bold text-[#F4F5F2]">Production &amp; Preview Domains</h2>
                  <p className="text-xs text-[#A4AAA7] mt-0.5">
                    Live HTTPS endpoints assigned to your deployed cloud projects.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-3">
                  {projects.filter((p) => p.production_url || p.preview_url).length === 0 ? (
                    <p className="text-xs text-[#727B77]">
                      Deploy a project to Vercel to receive its live HTTPS <span className="font-mono text-[#A4AAA7]">*.vercel.app</span> domain.
                    </p>
                  ) : (
                    projects
                      .filter((p) => p.production_url || p.preview_url)
                      .map((p) => (
                        <div
                          key={p.id}
                          className="p-3.5 rounded-xl bg-[#191D20] border border-[#303735] flex justify-between items-center gap-3 text-xs cc-card-lift"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-2 h-2 rounded-full bg-[#80DDB7] shrink-0" />
                            <span className="font-medium text-[#F4F5F2] truncate">{p.name}</span>
                          </div>
                          <a
                            href={p.production_url ?? p.preview_url ?? "#"}
                            target="_blank"
                            rel="noreferrer"
                            className="font-mono text-[#80DDB7] hover:underline inline-flex items-center gap-1 truncate"
                          >
                            {p.production_url ?? p.preview_url} <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        </div>
                      ))
                  )}
                </div>
              </div>
            )}

            {section === "integrations" && (
              <div className="space-y-5 max-w-3xl cc-stagger">
                <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5">
                  <h2 className="font-display text-xl font-bold text-[#F4F5F2]">Account Integrations</h2>
                  <p className="text-xs text-[#A4AAA7] mt-0.5">
                    Connect your personal GitHub and Vercel tokens to import repositories, push commits, and deploy publicly.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-3 cc-card-lift">
                    <div className="flex justify-between items-center">
                      <span className="font-display text-sm font-semibold text-[#F4F5F2]">GitHub</span>
                      <StatusBadge
                        tone={integrations?.github.connected ? "mint" : "neutral"}
                        label={integrations?.github.connected ? integrations.github.account_label ?? "Connected" : "Disconnected"}
                      />
                    </div>
                    <div className="relative">
                      <input
                        type={ghShowToken ? "text" : "password"}
                        value={
                          ghTokenInput ||
                          (ghShowToken
                            ? ghRevealed ?? integrations?.github.masked_token ?? ""
                            : integrations?.github.masked_token ?? "")
                        }
                        onChange={(e) => {
                          setGhRevealed(null);
                          setGhTokenInput(e.target.value);
                        }}
                        placeholder="GitHub Fine-Grained Token"
                        className="w-full h-9 pl-3 pr-9 rounded-lg bg-[#090B0C] border border-[#303735] font-mono text-xs text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const next = !ghShowToken;
                          setGhShowToken(next);
                          if (next && !ghTokenInput && integrations?.github.connected && !ghRevealed) {
                            try {
                              const res = await webApi.revealIntegrationToken("github");
                              setGhRevealed(res.token);
                            } catch {
                              // ignore
                            }
                          }
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
                        aria-label={ghShowToken ? "Hide GitHub token" : "Show GitHub token"}
                      >
                        {ghShowToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={async () => {
                          setError(null);
                          try {
                            await webApi.connectIntegration("github", ghTokenInput);
                            setGhTokenInput("");
                            setGhRevealed(null);
                            await loadAll();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : "Failed to connect GitHub.");
                          }
                        }}
                        className="h-8 px-3.5 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] transition-colors cursor-pointer"
                      >
                        {integrations?.github.connected ? "Update Token" : "Connect"}
                      </button>
                      {integrations?.github.connected && (
                        <button
                          onClick={async () => {
                            await webApi.disconnectIntegration("github");
                            setGhTokenInput("");
                            setGhRevealed(null);
                            setGhShowToken(false);
                            await loadAll();
                          }}
                          className="h-8 px-3 rounded-lg border border-[#303735] bg-[#191D20] text-xs text-[#FCA5A5] hover:border-[#5B212A] cursor-pointer"
                        >
                          Disconnect
                        </button>
                      )}
                    </div>
                    <div className="pt-3 border-t border-[#303735]/80 space-y-2.5 text-[11px] text-[#A4AAA7]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono uppercase tracking-wider text-[10px] text-[#80DDB7]">
                          How to get your GitHub Token
                        </span>
                        <a
                          href="https://github.com/settings/tokens?type=beta"
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-[10px] text-[#B9F4D5] hover:underline inline-flex items-center gap-1 shrink-0"
                        >
                          Open Fine-Grained Tokens <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>

                      <div className="p-3 rounded-xl bg-[#162922] border border-[#80DDB7]/40 space-y-1.5">
                        <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#B9F4D5]">
                          Compulsory Permissions (Required for Push &amp; Branches)
                        </div>
                        <ul className="space-y-1 text-[11px] text-[#F4F5F2]">
                          <li>
                            • Token type: <span className="font-mono font-semibold text-[#B9F4D5]">Fine-grained token</span>{" "}
                            <span className="text-[#A4AAA7]">(compulsory)</span>
                          </li>
                          <li>
                            • Repository access: <span className="font-mono text-[#B9F4D5]">All repositories</span>{" "}
                            <span className="text-[#A4AAA7]">or select your repos</span>
                          </li>
                          <li>
                            • Contents: <span className="font-mono font-semibold text-[#B9F4D5]">Read and write</span>
                          </li>
                          <li>
                            • Metadata: <span className="font-mono font-semibold text-[#B9F4D5]">Read-only</span>
                          </li>
                        </ul>
                        <div className="text-[10px] text-[#A4AAA7] pt-0.5">
                          Without <span className="font-mono text-[#F4F5F2]">Contents: Read and write</span>, GitHub will return{" "}
                          <span className="font-mono text-[#FCA5A5]">Resource not accessible by personal access token</span> when creating branches or pushing.
                        </div>
                      </div>

                      <ol className="list-decimal list-inside space-y-1 leading-relaxed text-[#A4AAA7]">
                        <li>
                          Click <span className="text-[#F4F5F2]">Open Fine-Grained Tokens</span> above →{" "}
                          <span className="text-[#F4F5F2]">Generate new token</span>.
                        </li>
                        <li>Set the compulsory permissions highlighted above and click <span className="text-[#F4F5F2]">Generate token</span>.</li>
                        <li>Copy the token, paste it above, and click <span className="text-[#F4F5F2]">Connect / Update Token</span>.</li>
                      </ol>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-3 cc-card-lift">
                    <div className="flex justify-between items-center">
                      <span className="font-display text-sm font-semibold text-[#F4F5F2]">Vercel</span>
                      <StatusBadge
                        tone={integrations?.vercel.connected ? "mint" : "neutral"}
                        label={integrations?.vercel.connected ? integrations.vercel.account_label ?? "Connected" : "Disconnected"}
                      />
                    </div>
                    <div className="relative">
                      <input
                        type={vercelShowToken ? "text" : "password"}
                        value={
                          vercelTokenInput ||
                          (vercelShowToken
                            ? vercelRevealed ?? integrations?.vercel.masked_token ?? ""
                            : integrations?.vercel.masked_token ?? "")
                        }
                        onChange={(e) => {
                          setVercelRevealed(null);
                          setVercelTokenInput(e.target.value);
                        }}
                        placeholder="Vercel Personal Access Token"
                        className="w-full h-9 pl-3 pr-9 rounded-lg bg-[#090B0C] border border-[#303735] font-mono text-xs text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const next = !vercelShowToken;
                          setVercelShowToken(next);
                          if (next && !vercelTokenInput && integrations?.vercel.connected && !vercelRevealed) {
                            try {
                              const res = await webApi.revealIntegrationToken("vercel");
                              setVercelRevealed(res.token);
                            } catch {
                              // ignore
                            }
                          }
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
                        aria-label={vercelShowToken ? "Hide Vercel token" : "Show Vercel token"}
                      >
                        {vercelShowToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={async () => {
                          setError(null);
                          try {
                            await webApi.connectIntegration("vercel", vercelTokenInput);
                            setVercelTokenInput("");
                            setVercelRevealed(null);
                            await loadAll();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : "Failed to connect Vercel.");
                          }
                        }}
                        className="h-8 px-3.5 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] transition-colors cursor-pointer"
                      >
                        {integrations?.vercel.connected ? "Update Token" : "Connect"}
                      </button>
                      {integrations?.vercel.connected && (
                        <button
                          onClick={async () => {
                            await webApi.disconnectIntegration("vercel");
                            setVercelTokenInput("");
                            setVercelRevealed(null);
                            setVercelShowToken(false);
                            await loadAll();
                          }}
                          className="h-8 px-3 rounded-lg border border-[#303735] bg-[#191D20] text-xs text-[#FCA5A5] hover:border-[#5B212A] cursor-pointer"
                        >
                          Disconnect
                        </button>
                      )}
                    </div>
                    <div className="pt-3 border-t border-[#303735]/80 space-y-2 text-[11px] text-[#A4AAA7]">
                      <div className="flex items-center justify-between">
                        <span className="font-mono uppercase tracking-wider text-[10px] text-[#80DDB7]">
                          How to get your Vercel Token
                        </span>
                        <a
                          href="https://vercel.com/account/tokens"
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-[10px] text-[#B9F4D5] hover:underline inline-flex items-center gap-1"
                        >
                          Open Vercel Tokens <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <ol className="list-decimal list-inside space-y-1 leading-relaxed text-[#A4AAA7]">
                        <li>
                          Click <span className="text-[#F4F5F2]">Open Vercel Tokens</span> above to go to your Vercel Account Tokens page.
                        </li>
                        <li>
                          Click <span className="text-[#F4F5F2]">Create Token</span>, name it{" "}
                          <span className="font-mono text-[#F4F5F2]">Campus Cloud</span>, and choose your scope (Full Account or Team).
                        </li>
                        <li>Set an expiration and click <span className="text-[#F4F5F2]">Create</span>.</li>
                        <li>Copy the token immediately, paste it above, and click <span className="text-[#F4F5F2]">Connect</span>.</li>
                      </ol>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {section === "settings" && (
              <div className="space-y-5 max-w-3xl cc-stagger">
                <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#F4F5F2]">Account Settings</h2>
                    <p className="text-xs text-[#A4AAA7] mt-0.5">
                      Your profile details, connected services, and workspace summary.
                    </p>
                  </div>
                  <StatusBadge
                    tone="mint"
                    label={isBrowserOnly ? "Browser Cloud" : "Cloud Connected"}
                  />
                </div>

                {/* Profile Card */}
                <div className="rounded-2xl border border-[#303735] bg-[#111416] p-6 space-y-5 cc-card-lift">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-16 h-16 rounded-2xl bg-[#162922] border border-[#80DDB7]/40 flex items-center justify-center font-display text-2xl font-bold text-[#B9F4D5] shrink-0">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-lg font-bold text-[#F4F5F2] truncate">
                          {username}
                        </div>
                        <div className="font-mono text-xs text-[#80DDB7] mt-0.5">
                          CAMPUS CLOUD Online Account
                        </div>
                        <div className="text-[11px] text-[#727B77] mt-1">
                          Session mode:{" "}
                          <span className="text-[#A4AAA7]">
                            {isBrowserOnly ? "Browser Cloud (Vercel)" : "Connected Core Agent"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setStoredToken(null);
                        onLogout();
                      }}
                      className="h-9 px-4 rounded-lg border border-[#5B212A] bg-[#1F1215] text-xs font-semibold text-[#FCA5A5] hover:bg-[#2B171B] transition-colors inline-flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>

                {/* Workspace Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: "Projects", value: projects.length },
                    { label: "GitHub Imports", value: githubReposCount },
                    { label: "Live Domains", value: liveDomainsCount },
                    { label: "Linked DBs", value: dbLinks.length },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-[#303735] bg-[#111416] p-4 cc-card-lift"
                    >
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[#727B77]">
                        {stat.label}
                      </div>
                      <div className="font-display text-2xl font-bold text-[#F4F5F2] mt-1">
                        {stat.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Theme & Accent Studio */}
                <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-3 cc-card-lift">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#F4F5F2]">
                      Theme &amp; Accent Studio
                    </h3>
                    <p className="text-xs text-[#727B77] mt-0.5">
                      Pick your workspace accent palette. Saves automatically across sessions.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {([
                      { id: "mint", label: "Mint Graphite", swatch: "#B9F4D5" },
                      { id: "amber", label: "Amber Terminal", swatch: "#FCD34D" },
                      { id: "cyan", label: "Ice Cyan", swatch: "#67E8F9" },
                      { id: "ivory", label: "Mono Ivory", swatch: "#F4F5F2" },
                    ] as const).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => chooseTheme(t.id)}
                        className={`p-3 rounded-xl border flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                          accentTheme === t.id
                            ? "border-[#B9F4D5] bg-[#162922]"
                            : "border-[#303735] bg-[#191D20] hover:border-[#727B77]"
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full shrink-0 border border-white/20"
                          style={{ backgroundColor: t.swatch }}
                        />
                        <span className="text-xs font-medium text-[#F4F5F2] truncate">{t.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* GitHub Contribution Heatmap */}
                {integrations?.github.connected && integrations.github.account_label && (
                  <GitHubHeatmap username={integrations.github.account_label} />
                )}

                {/* Shareable Developer Card Builder */}
                <DeveloperCardBuilder
                  username={username}
                  githubHandle={integrations?.github.connected ? integrations.github.account_label ?? null : null}
                  projectsCount={projects.length}
                  githubImportsCount={githubReposCount}
                  liveSites={projects
                    .filter((p) => p.production_url || p.preview_url)
                    .map((p) => ({ name: p.name, url: p.production_url ?? p.preview_url ?? "" }))}
                />

                {/* Connected Integrations Summary */}
                <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-3 cc-card-lift">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-[#F4F5F2]">
                      Connected Integrations
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSection("integrations")}
                      className="text-xs text-[#80DDB7] hover:text-[#B9F4D5] inline-flex items-center gap-1 cursor-pointer"
                    >
                      Manage Tokens <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl border border-[#303735] bg-[#191D20] flex items-center justify-between">
                      <span className="font-medium text-[#F4F5F2]">GitHub</span>
                      <span className="font-mono text-[11px] text-[#B9F4D5]">
                        {integrations?.github.connected
                          ? integrations.github.account_label ?? "Connected"
                          : "Disconnected"}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl border border-[#303735] bg-[#191D20] flex items-center justify-between">
                      <span className="font-medium text-[#F4F5F2]">Vercel</span>
                      <span className="font-mono text-[11px] text-[#B9F4D5]">
                        {integrations?.vercel.connected
                          ? integrations.vercel.account_label ?? "Connected"
                          : "Disconnected"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Bottom Status Bar */}
      <footer className="h-7 px-4 border-t border-[#303735]/80 bg-[#0D1012] flex items-center justify-between text-[11px] font-mono text-[#727B77] shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-[#A4AAA7]">CAMPUS CLOUD WEB</span>
          <span>·</span>
          <span className="inline-flex items-center gap-1.5 text-[#80DDB7]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#80DDB7]" />
            {isBrowserOnly ? "Browser Cloud" : "Connected"}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span>{projects.length} {projects.length === 1 ? "project" : "projects"}</span>
          <span>{liveDomainsCount} live</span>
        </div>
      </footer>

      {launchingProject && (
        <LaptopLaunchOverlay
          projectName={launchingProject.name}
          onDone={() => {
            setLaunchingProject(null);
            setSection("studio");
          }}
        />
      )}

      {cartridgeEvent && (
        <CartridgeInsertOverlay
          title={cartridgeEvent.title}
          subtitle={cartridgeEvent.subtitle}
          badge={cartridgeEvent.badge}
          onDone={() => {
            setActiveProject(cartridgeEvent.project);
            setCartridgeEvent(null);
            setSection("studio");
          }}
        />
      )}

      {etchingProject && (
        <DiscEtchOverlay
          projectName={etchingProject.name}
          onDone={() => {
            const id = etchingProject.id;
            setEtchingProject(null);
            browserWebStore.downloadProjectZip(id);
          }}
        />
      )}
    </div>
  );
}
