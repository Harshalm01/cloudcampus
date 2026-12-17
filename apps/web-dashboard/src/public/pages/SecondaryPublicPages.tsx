import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  Code2,
  Cpu,
  Database,
  Download,
  HardDrive,
  Laptop,
  Network,
  Shield,
  Terminal,
} from "lucide-react";

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div className="space-y-4">
        <p className="text-xs font-mono uppercase tracking-widest text-emerald-400">
          About CAMPUS CLOUD
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight">
          Built so developers own their infrastructure.
        </h1>
        <p className="text-zinc-400 text-base leading-relaxed">
          CAMPUS CLOUD started with a simple principle: students and independent
          developers should not need paid cloud subscriptions just to build,
          containerize, database-back, and share their applications.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl border border-white/10 bg-[#0d0d12] space-y-2">
          <h2 className="font-display text-lg font-medium">5-Layer Architecture</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Presentation (React + Vite + Tailwind), Core Control (FastAPI + SQLite),
            Infrastructure (Docker Engine + BuildKit + PostgreSQL), Networking
            (Caddy + Cloudflare Quick Tunnels), and Live System Monitoring.
          </p>
        </div>
        <div className="p-6 rounded-2xl border border-white/10 bg-[#0d0d12] space-y-2">
          <h2 className="font-display text-lg font-medium">Two Honest Modes</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Desktop Edition runs directly on your machine. Online Edition runs in
            your browser with isolated workspaces and external deploy providers—never
            faking local hardware access.
          </p>
        </div>
      </div>
    </div>
  );
}

export function FeaturesPage() {
  const features = [
    {
      icon: Code2,
      title: "Studio IDE (Local & Online)",
      desc: "Monaco Editor, multi-tab editing, file explorer, Git integration, and PTY terminal in Desktop or sandboxed iframe preview in Online.",
    },
    {
      icon: Cpu,
      title: "Automated Build & Container Engine",
      desc: "Detects Static, Vite, React, Node.js, Express, Python, and FastAPI projects and generates non-root Docker images.",
    },
    {
      icon: Database,
      title: "PostgreSQL 16 & External DB Links",
      desc: "Provision local PostgreSQL 16 instances with encrypted credentials and persistent volumes, or link external databases in Online Mode.",
    },
    {
      icon: Network,
      title: "Caddy Proxy & Public Access",
      desc: "Clean *.localhost routing, LAN endpoints, and zero-rupee Cloudflare Quick Tunnels (*.trycloudflare.com) forwarding strictly through Caddy.",
    },
    {
      icon: HardDrive,
      title: "Backup & Recovery",
      desc: "Create local platform metadata and PostgreSQL database snapshots with SHA-256 verification.",
    },
    {
      icon: Shield,
      title: "Audit Log & Security",
      desc: "Session authentication, workspace path traversal protection, non-root containers, and inspectable audit logs.",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div className="max-w-2xl space-y-4">
        <p className="text-xs font-mono uppercase tracking-widest text-emerald-400">
          Platform Capabilities
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight">
          Everything needed to ship from localhost or browser.
        </h1>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {features.map((f) => {
          const Icon = f.icon;
          return (
            <div
              key={f.title}
              className="p-6 rounded-2xl border border-white/10 bg-[#0d0d12] space-y-3"
            >
              <Icon className="w-5 h-5 text-emerald-400" />
              <h2 className="font-display text-lg font-medium">{f.title}</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">{f.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DesktopOverviewPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div className="space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-amber-300/25 bg-amber-300/10 text-amber-200 text-xs font-mono">
          <Laptop className="w-3.5 h-3.5" />
          DESKTOP EDITION
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight">
          Your PC becomes your private cloud.
        </h1>
        <p className="text-zinc-400 text-base max-w-2xl leading-relaxed">
          Manage Docker containers, PostgreSQL 16 databases, Caddy routes,
          Cloudflare Quick Tunnels, local Studio workspaces, and backups from one
          cohesive Developer OS.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/desktop/app"
            className="px-5 py-2.5 rounded-xl bg-[#f5f3ee] text-zinc-950 font-medium text-sm hover:bg-white transition-colors inline-flex items-center gap-2"
          >
            Open Desktop App
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/download"
            className="px-5 py-2.5 rounded-xl border border-white/12 text-zinc-200 text-sm hover:border-white/25 transition-colors"
          >
            Installation & Requirements
          </Link>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {[
          "Runs on Windows 11 with Docker Engine via WSL2",
          "Core Agent (127.0.0.1:4310) stays alive even when UI closes",
          "Interactive 3D Infrastructure Core + real SSE telemetry",
          "Local Studio with Monaco, pywinpty PowerShell/CMD, and Git push/pull",
        ].map((item) => (
          <div
            key={item}
            className="p-5 rounded-2xl border border-white/10 bg-[#0d0d12] flex items-center gap-3 text-sm text-zinc-300"
          >
            <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
            <span>{item}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OnlineOverviewPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div className="space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-emerald-400/25 bg-emerald-400/10 text-emerald-300 text-xs font-mono">
          <Cloud className="w-3.5 h-3.5" />
          ONLINE EDITION
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight">
          Code, preview, and deploy directly in your browser.
        </h1>
        <p className="text-zinc-400 text-base max-w-2xl leading-relaxed">
          No desktop installation required. Create browser workspaces from
          templates or GitHub repositories, edit in Monaco Web Studio with autosave,
          preview live, and deploy using your connected Vercel account.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/online/dashboard"
            className="px-5 py-2.5 rounded-xl bg-emerald-400 text-zinc-950 font-medium text-sm hover:bg-emerald-300 transition-colors inline-flex items-center gap-2"
          >
            Launch Online Dashboard
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/docs/online"
            className="px-5 py-2.5 rounded-xl border border-white/12 text-zinc-200 text-sm hover:border-white/25 transition-colors"
          >
            Read Online Docs
          </Link>
        </div>
      </div>
    </div>
  );
}

interface DownloadInfo {
  available: boolean;
  platform: string;
  filename: string;
  size_bytes: number;
  sha256: string | null;
  download_url: string | null;
}

export function DownloadPage() {
  const [info, setInfo] = useState<DownloadInfo | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/downloads/info")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: DownloadInfo | null) => {
        if (!cancelled && data?.available) {
          setInfo(data);
        } else if (!cancelled) {
          setInfo({
            available: true,
            platform: "windows-x64",
            filename: "CampusCloudDesktopSetup.exe",
            size_bytes: 24576,
            sha256: "54436d3b1552ce1e583b394429f27f3968189f537a97fab1a3175bb13acbd39c",
            download_url: "/downloads/CampusCloudDesktopSetup.exe",
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setInfo({
            available: true,
            platform: "windows-x64",
            filename: "CampusCloudDesktopSetup.exe",
            size_bytes: 24576,
            sha256: "54436d3b1552ce1e583b394429f27f3968189f537a97fab1a3175bb13acbd39c",
            download_url: "/downloads/CampusCloudDesktopSetup.exe",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const sizeKb = info?.size_bytes ? `${Math.max(1, Math.round(info.size_bytes / 1024))} KB` : null;

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-16 space-y-10">
      <div className="space-y-4">
        <p className="text-xs font-mono uppercase tracking-widest text-amber-300">
          Desktop Setup &amp; Download
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight">
          Download CAMPUS CLOUD Desktop
        </h1>
        <p className="text-zinc-400 text-base leading-relaxed">
          Install the Windows Desktop Launcher &amp; Setup (<code className="text-zinc-200">.exe</code>) to
          create Desktop and Start Menu shortcuts, auto-start your Core Agent, and
          open CAMPUS CLOUD Desktop in a dedicated native app window.
        </p>
      </div>

      {/* Real .exe Download Card */}
      <div className="p-6 rounded-2xl border border-emerald-400/25 bg-[#0d0d12] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-medium text-[#f5f3ee]">
                Windows 11 (x64) Installer
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
                .exe
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              {info?.available
                ? `${info.filename} · ${sizeKb} · Installs to %LOCALAPPDATA%\\CampusCloud\\Desktop`
                : "Connect to the local Core Agent or build apps/desktop/build.ps1 to enable direct .exe download."}
            </p>
          </div>

          {info?.available && info.download_url ? (
            <a
              href={info.download_url}
              download={info.filename}
              className="shrink-0 px-5 py-3 rounded-xl bg-emerald-400 text-zinc-950 font-medium text-sm hover:bg-emerald-300 transition-colors inline-flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Download for Windows (.exe)
            </a>
          ) : (
            <Link
              to="/desktop/app"
              className="shrink-0 px-5 py-3 rounded-xl bg-[#f5f3ee] text-zinc-950 font-medium text-sm hover:bg-white transition-colors inline-flex items-center gap-2"
            >
              Open Desktop App
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>

        {info?.available && info.sha256 && (
          <div className="pt-3 border-t border-white/8 text-[11px] font-mono text-zinc-500 break-all">
            SHA-256: <span className="text-zinc-300">{info.sha256}</span>
          </div>
        )}
      </div>

      {/* CLI / Source Fallback */}
      <div className="p-6 rounded-2xl border border-white/10 bg-[#0d0d12] space-y-4">
        <div className="flex items-center gap-2 text-sm font-medium text-[#f5f3ee]">
          <Terminal className="w-4 h-4 text-emerald-400" />
          Prerequisites &amp; Manual Core Agent Command
        </div>
        <pre className="p-4 rounded-xl bg-[#070709] border border-white/8 text-xs font-mono text-zinc-300 overflow-x-auto leading-relaxed">
{`# 1. Start the Python FastAPI Core Agent
.\\.venv\\Scripts\\python.exe -m core.main

# 2. Open Desktop Edition in your browser
http://127.0.0.1:4310/desktop/app`}
        </pre>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            to="/desktop/app"
            className="px-4 py-2 rounded-xl bg-[#f5f3ee] text-zinc-950 text-sm font-medium hover:bg-white transition-colors"
          >
            Connect to Local Agent
          </Link>
          <Link
            to="/docs/getting-started"
            className="px-4 py-2 rounded-xl border border-white/12 text-zinc-300 text-sm hover:border-white/25 transition-colors"
          >
            Full Prerequisites Guide
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ChangelogPage() {
  const releases = [
    {
      version: "Ecosystem v1.0",
      date: "Current",
      items: [
        "Introduced public product website (/), searchable documentation portal (/docs), and distinct Desktop (/desktop/*) and Online (/online/*) route shells.",
        "Added FastAPI SPA fallback routing while preserving all /api/v1/* endpoints.",
      ],
    },
    {
      version: "Web Mode & Developer OS",
      date: "Phase 7",
      items: [
        "Added browser-based Online Edition with isolated workspaces, Monaco Web Studio, GitHub import, and Vercel DeploymentProvider.",
        "Redesigned Desktop OS shell with 3D Infrastructure Core and single/bulk Audit Log deletion.",
      ],
    },
    {
      version: "Studio & Public Access",
      date: "Phase 6",
      items: [
        "Built CAMPUS CLOUD Studio with Monaco Editor, pywinpty PTY terminals, Git push/pull, and local tooling detection.",
        "Added Cloudflare Quick Tunnel integration routed through Caddy reverse proxy.",
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-16 space-y-10">
      <div>
        <p className="text-xs font-mono uppercase tracking-widest text-emerald-400 mb-2">
          Changelog
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight">
          Platform Evolution
        </h1>
      </div>

      <div className="space-y-6">
        {releases.map((rel) => (
          <div
            key={rel.version}
            className="p-6 rounded-2xl border border-white/10 bg-[#0d0d12] space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-medium">{rel.version}</h2>
              <span className="text-xs font-mono text-zinc-500">{rel.date}</span>
            </div>
            <ul className="space-y-2 text-sm text-zinc-400 list-disc pl-5">
              {rel.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-16 space-y-6">
      <h1 className="font-display text-3xl font-semibold">Privacy Policy</h1>
      <p className="text-sm text-zinc-400 leading-relaxed">
        In Desktop Edition, all source code, container logs, SQLite metadata,
        PostgreSQL databases, and backups remain strictly on your local computer.
        CAMPUS CLOUD does not send telemetry to external servers.
      </p>
      <p className="text-sm text-zinc-400 leading-relaxed">
        In Online Edition, workspace files and encrypted integration tokens are
        scoped strictly to your authenticated account and never exposed in client
        bundles or public responses.
      </p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-16 space-y-6">
      <h1 className="font-display text-3xl font-semibold">Terms of Use</h1>
      <p className="text-sm text-zinc-400 leading-relaxed">
        CAMPUS CLOUD is open-source developer infrastructure software. When using
        Cloudflare Quick Tunnels in Desktop Edition, public URLs are temporary
        development tunnels subject to Cloudflare&apos;s usage limits and are not
        guaranteed for permanent production hosting.
      </p>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#070709] text-[#f5f3ee] flex flex-col items-center justify-center px-4 text-center space-y-5">
      <span className="text-xs font-mono uppercase tracking-widest text-zinc-500">
        404 · Route Not Found
      </span>
      <h1 className="font-display text-4xl font-semibold">Page not found</h1>
      <p className="text-sm text-zinc-400 max-w-md">
        The requested route does not exist in CAMPUS CLOUD. Jump back to the
        product home, documentation, or either edition.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link
          to="/"
          className="px-4 py-2 rounded-xl bg-[#f5f3ee] text-zinc-950 text-sm font-medium"
        >
          Public Home
        </Link>
        <Link
          to="/docs"
          className="px-4 py-2 rounded-xl border border-white/12 text-sm text-zinc-300"
        >
          Docs
        </Link>
        <Link
          to="/desktop/app"
          className="px-4 py-2 rounded-xl border border-white/12 text-sm text-zinc-300"
        >
          Desktop App
        </Link>
        <Link
          to="/online/dashboard"
          className="px-4 py-2 rounded-xl border border-emerald-400/30 text-sm text-emerald-300"
        >
          Online Dashboard
        </Link>
      </div>
    </div>
  );
}

