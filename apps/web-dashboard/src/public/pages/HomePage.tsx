import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Box,
  CheckCircle2,
  Cloud,
  Code2,
  Cpu,
  Database,
  Globe,
  HardDrive,
  Laptop,
  Layers,
  Lock,
  Network,
  Rocket,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { EcosystemHeroVisual } from "../EcosystemHeroVisual";

const PIPELINE_STEPS = [
  {
    id: "code",
    label: "Code",
    title: "Integrated Studio IDE",
    detail: "Edit repositories or local folders with Monaco Editor, multi-tab state, Git push/pull, and an integrated PTY terminal.",
    icon: Code2,
  },
  {
    id: "build",
    label: "Build",
    title: "Automated Image Builds",
    detail: "Auto-detect Vite, React, Node.js, Python, or FastAPI projects and build hardened non-root containers via Docker BuildKit.",
    icon: Box,
  },
  {
    id: "run",
    label: "Run",
    title: "Isolated Container Runtimes",
    detail: "Start, stop, restart, and inspect live container logs on your own CPU and RAM without exposing Docker daemon sockets.",
    icon: Cpu,
  },
  {
    id: "database",
    label: "Database",
    title: "Provisioned PostgreSQL 16",
    detail: "Spin up local PostgreSQL 16 instances with encrypted credentials and persistent volumes, or link external DBs in Online Mode.",
    icon: Database,
  },
  {
    id: "deploy",
    label: "Deploy",
    title: "Local, LAN & Cloud Deploy",
    detail: "Publish locally via Caddy reverse proxy, share publicly with Cloudflare Quick Tunnels, or deploy online via Vercel.",
    icon: Rocket,
  },
  {
    id: "monitor",
    label: "Monitor",
    title: "Live System Telemetry",
    detail: "Track real CPU, RAM, disk, container health, and audit trails in real time—never fabricated metrics.",
    icon: Network,
  },
  {
    id: "recover",
    label: "Recover",
    title: "Snapshot Backups",
    detail: "Create verifiable local backups of platform metadata and PostgreSQL databases with SHA-256 checksums.",
    icon: HardDrive,
  },
];

export function HomePage() {
  const [activePipe, setActivePipe] = useState(PIPELINE_STEPS[0].id);
  const currentStep =
    PIPELINE_STEPS.find((s) => s.id === activePipe) ?? PIPELINE_STEPS[0];

  return (
    <div>
      {/* HERO SECTION */}
      <section className="relative border-b border-white/8 overflow-hidden">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-7">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-emerald-400/25 bg-emerald-400/8 text-emerald-300 text-xs font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                LOCAL-FIRST OS · BROWSER IDE
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.05] text-[#f5f3ee]">
                YOUR PC. YOUR CLOUD. YOUR INFRASTRUCTURE.
              </h1>

              <p className="text-base sm:text-lg text-zinc-400 leading-relaxed max-w-xl">
                Build, run, manage, and deploy your applications with infrastructure
                that works the way you want—on your own computer with{" "}
                <span className="text-zinc-200">Desktop Edition</span>, or entirely
                in your browser with{" "}
                <span className="text-zinc-200">Online Edition</span>.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/desktop"
                  className="px-5 py-3 rounded-xl bg-[#f5f3ee] text-zinc-950 font-medium text-sm hover:bg-white transition-colors inline-flex items-center gap-2"
                >
                  Explore Desktop Edition
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/online/dashboard"
                  className="px-5 py-3 rounded-xl bg-emerald-400 text-zinc-950 font-medium text-sm hover:bg-emerald-300 transition-colors inline-flex items-center gap-2"
                >
                  Start Building Online
                </Link>
                <Link
                  to="/docs"
                  className="px-4 py-3 rounded-xl border border-white/12 text-zinc-300 text-sm hover:border-white/25 hover:text-white transition-colors inline-flex items-center gap-2"
                >
                  <BookOpen className="w-4 h-4" />
                  Read Documentation
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <EcosystemHeroVisual />
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1 — THE DEVELOPER'S PROBLEM */}
      <section className="border-b border-white/8 bg-[#09090d]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-mono uppercase tracking-widest text-zinc-500 mb-3">
              01 · The Problem
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
              Development infrastructure shouldn&apos;t require five subscriptions.
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                title: "Fragmented Tooling",
                body: "Your editor, container dashboard, database GUI, reverse proxy, and deployment logs live in separate tools that never share state.",
              },
              {
                title: "Recurring Cloud Bills",
                body: "Students and indie developers pay monthly fees just to host prototypes, test APIs, or run a PostgreSQL database.",
              },
              {
                title: "Zero Infrastructure Ownership",
                body: "When everything lives on someone else's server, you lose control over your runtime, logs, data residency, and network.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="p-6 rounded-2xl border border-white/8 bg-[#0d0d12]"
              >
                <h3 className="font-display text-lg font-medium mb-2.5 text-[#f5f3ee]">
                  {item.title}
                </h3>
                <p className="text-sm text-zinc-400 leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2 — ONE ECOSYSTEM. TWO WAYS. */}
      <section className="border-b border-white/8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-mono uppercase tracking-widest text-emerald-400 mb-3">
              02 · One Ecosystem. Two Ways.
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
              Two distinct editions built for how you actually work.
            </h2>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Desktop Card */}
            <div className="p-8 rounded-2xl border border-white/10 bg-[#0d0d12] flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="inline-flex items-center gap-2.5">
                    <div className="p-2.5 rounded-xl border border-white/10 bg-[#14141a]">
                      <Laptop className="w-5 h-5 text-amber-300" />
                    </div>
                    <div>
                      <h3 className="font-display text-xl font-semibold">
                        CAMPUS CLOUD Desktop
                      </h3>
                      <p className="text-xs font-mono text-zinc-500">
                        LOCAL INFRASTRUCTURE OS
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono px-2.5 py-1 rounded-full border border-amber-300/25 text-amber-200 bg-amber-300/8">
                    Your PC = Server
                  </span>
                </div>

                <p className="text-sm text-zinc-300 leading-relaxed mb-6">
                  Turns your Windows 11 PC (with Docker Engine via WSL2) into a
                  complete private developer cloud. Your CPU, RAM, disk, and
                  databases stay strictly on your hardware.
                </p>

                <ul className="space-y-2.5 text-sm text-zinc-400 mb-8">
                  {[
                    "Docker container builds & lifecycle management",
                    "Local PostgreSQL 16 provisioning & encrypted backups",
                    "Caddy reverse proxy + LAN access + Cloudflare Quick Tunnels",
                    "Local Studio IDE with Monaco Editor & native PTY terminal",
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-3 pt-4 border-t border-white/8">
                <Link
                  to="/desktop"
                  className="px-4 py-2.5 rounded-xl bg-[#f5f3ee] text-zinc-950 text-sm font-medium hover:bg-white transition-colors"
                >
                  Desktop Overview
                </Link>
                <Link
                  to="/desktop/app"
                  className="px-4 py-2.5 rounded-xl border border-white/12 text-zinc-200 text-sm hover:border-white/25 transition-colors"
                >
                  Launch Local App
                </Link>
              </div>
            </div>

            {/* Online Card */}
            <div className="p-8 rounded-2xl border border-emerald-400/20 bg-[#0d0d12] flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="inline-flex items-center gap-2.5">
                    <div className="p-2.5 rounded-xl border border-emerald-400/25 bg-emerald-400/10">
                      <Cloud className="w-5 h-5 text-emerald-400" />
                    </div>
                    <div>
                      <h3 className="font-display text-xl font-semibold">
                        CAMPUS CLOUD Online
                      </h3>
                      <p className="text-xs font-mono text-zinc-500">
                        BROWSER IDE & CLOUD DEPLOY
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono px-2.5 py-1 rounded-full border border-emerald-400/25 text-emerald-300 bg-emerald-400/8">
                    Zero Install
                  </span>
                </div>

                <p className="text-sm text-zinc-300 leading-relaxed mb-6">
                  Open CAMPUS CLOUD in any browser without installing the desktop
                  agent. Import GitHub repositories, code in Monaco Web Studio,
                  preview live, and deploy to connected hosting providers.
                </p>

                <ul className="space-y-2.5 text-sm text-zinc-400 mb-8">
                  {[
                    "Isolated multi-user workspaces with persistent autosave",
                    "Browser-based Monaco Studio with live HTML/JS/CSS preview",
                    "GitHub repository import, branch sync & ZIP export",
                    "Vercel DeploymentProvider, custom domains & env management",
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-3 pt-4 border-t border-white/8">
                <Link
                  to="/online/dashboard"
                  className="px-4 py-2.5 rounded-xl bg-emerald-400 text-zinc-950 text-sm font-medium hover:bg-emerald-300 transition-colors"
                >
                  Open Online Dashboard
                </Link>
                <Link
                  to="/online"
                  className="px-4 py-2.5 rounded-xl border border-white/12 text-zinc-200 text-sm hover:border-white/25 transition-colors"
                >
                  Online Overview
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3 & 4 — DESKTOP & ONLINE DEEP DIVE HIGHLIGHTS */}
      <section className="border-b border-white/8 bg-[#09090d]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 space-y-16">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-4">
              <p className="text-xs font-mono uppercase tracking-widest text-amber-300">
                03 · Desktop Edition
              </p>
              <h2 className="font-display text-3xl font-semibold tracking-tight">
                Your computer becomes a self-hosted cloud.
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                The Core Agent runs independently in the background on FastAPI and
                SQLite. Even if you close the UI, your deployed containers,
                databases, Caddy routes, and Quick Tunnels keep serving.
              </p>
              <div className="pt-2">
                <Link
                  to="/download"
                  className="text-sm font-medium text-amber-300 hover:text-amber-200 inline-flex items-center gap-1.5"
                >
                  See Desktop setup & requirements
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-2xl border border-white/10 bg-[#0d0d12] font-mono text-xs text-zinc-300 space-y-2.5">
              <div className="flex items-center justify-between text-zinc-500 pb-2 border-b border-white/8">
                <span>LOCAL ARCHITECTURE</span>
                <span>127.0.0.1:4310</span>
              </div>
              <div>Visitor -&gt; *.trycloudflare.com (Quick Tunnel)</div>
              <div className="pl-4 text-zinc-400">-&gt; Caddy Reverse Proxy (:80 / :443 / :8088)</div>
              <div className="pl-8 text-emerald-400">-&gt; Non-root Docker Container (:10000+)</div>
              <div className="pl-8 text-amber-300">-&gt; PostgreSQL 16 (Private Volume, Never Public)</div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1 p-6 rounded-2xl border border-white/10 bg-[#0d0d12] font-mono text-xs text-zinc-300 space-y-2.5">
              <div className="flex items-center justify-between text-zinc-500 pb-2 border-b border-white/8">
                <span>ONLINE WORKFLOW</span>
                <span>/online/studio</span>
              </div>
              <div>1. Sign in to isolated browser workspace</div>
              <div className="text-zinc-400">2. Create from template or import GitHub repo</div>
              <div className="text-emerald-400">3. Edit in Monaco + Preview live in sandboxed iframe</div>
              <div className="text-cyan-300">4. Deploy via Vercel DeploymentProvider + custom domain</div>
            </div>
            <div className="lg:col-span-6 order-1 lg:order-2 space-y-4">
              <p className="text-xs font-mono uppercase tracking-widest text-emerald-400">
                04 · Online Edition
              </p>
              <h2 className="font-display text-3xl font-semibold tracking-tight">
                Code and deploy from any browser, honestly scoped.
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                Online Edition never pretends a browser tab can access your local
                Docker daemon. It gives you real browser-native previews, persistent
                server-backed workspaces, and direct Vercel + GitHub integrations.
              </p>
              <div className="pt-2">
                <Link
                  to="/online/dashboard"
                  className="text-sm font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1.5"
                >
                  Open Online Studio
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5 — EVERYTHING CONNECTED */}
      <section className="border-b border-white/8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-mono uppercase tracking-widest text-cyan-400 mb-3">
              05 · Everything Connected
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
              From first line of code to recovery snapshot.
            </h2>
          </div>

          <div className="flex flex-wrap gap-2 mb-6">
            {PIPELINE_STEPS.map((step) => {
              const Icon = step.icon;
              const active = step.id === activePipe;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActivePipe(step.id)}
                  className={`px-4 py-2.5 rounded-xl border text-sm inline-flex items-center gap-2 transition-colors cursor-pointer ${
                    active
                      ? "border-emerald-400/50 bg-emerald-400/10 text-emerald-300 font-medium"
                      : "border-white/10 bg-[#0d0d12] text-zinc-400 hover:text-white hover:border-white/20"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {step.label}
                </button>
              );
            })}
          </div>

          <div className="p-7 rounded-2xl border border-white/10 bg-[#0d0d12] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                STAGE · {currentStep.label}
              </div>
              <h3 className="font-display text-2xl font-medium">
                {currentStep.title}
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {currentStep.detail}
              </p>
            </div>
            <Link
              to="/features"
              className="shrink-0 px-4 py-2.5 rounded-xl border border-white/12 text-sm text-zinc-200 hover:border-white/25 transition-colors inline-flex items-center gap-2"
            >
              Explore all capabilities
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 6 — WHY CAMPUS CLOUD */}
      <section className="border-b border-white/8 bg-[#09090d]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-mono uppercase tracking-widest text-zinc-500 mb-3">
              06 · Why CAMPUS CLOUD
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
              Built on open standards, zero mandatory spend.
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: ShieldCheck,
                title: "₹0 Mandatory Cost",
                desc: "Runs on open-source Python, FastAPI, SQLite, Docker, Caddy, and Cloudflare Quick Tunnels.",
              },
              {
                icon: Lock,
                title: "Security by Design",
                desc: "Containers run non-root without Docker socket access; Core Agent & DB ports stay private.",
              },
              {
                icon: Layers,
                title: "5-Layer Architecture",
                desc: "Clean separation across Presentation, Core Control, Infrastructure, Networking, and Monitoring.",
              },
              {
                icon: Globe,
                title: "Real Metrics Only",
                desc: "Every CPU, RAM, container, and deployment readout comes directly from live system state.",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="p-6 rounded-2xl border border-white/8 bg-[#0d0d12] space-y-3"
                >
                  <Icon className="w-5 h-5 text-emerald-400" />
                  <h3 className="font-display text-base font-medium">{card.title}</h3>
                  <p className="text-sm text-zinc-400 leading-relaxed">{card.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 7 & 8 — GETTING STARTED & DOCUMENTATION */}
      <section className="border-b border-white/8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20">
          <div className="grid lg:grid-cols-2 gap-8">
            <div className="p-8 rounded-2xl border border-white/10 bg-[#0d0d12] space-y-5">
              <p className="text-xs font-mono uppercase tracking-widest text-zinc-500">
                07 · Getting Started
              </p>
              <h3 className="font-display text-2xl font-semibold">
                Choose your starting path.
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Start immediately in your browser with Online Edition, or follow the
                Desktop Core Agent guide to turn your Windows 11 machine into a local
                container & database cloud.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/docs/getting-started"
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-medium transition-colors"
                >
                  Read Quickstart Guide
                </Link>
                <Link
                  to="/download"
                  className="px-4 py-2.5 rounded-xl border border-white/12 hover:border-white/25 text-sm text-zinc-300 transition-colors"
                >
                  Desktop Setup
                </Link>
              </div>
            </div>

            <div className="p-8 rounded-2xl border border-white/10 bg-[#0d0d12] space-y-5">
              <p className="text-xs font-mono uppercase tracking-widest text-zinc-500">
                08 · Documentation & Resources
              </p>
              <h3 className="font-display text-2xl font-semibold">
                Architecture guides & references.
              </h3>
              <div className="grid sm:grid-cols-2 gap-3 text-sm">
                {[
                  { to: "/docs", label: "Documentation Hub" },
                  { to: "/docs/desktop", label: "Desktop & Core Agent" },
                  { to: "/docs/online", label: "Online IDE & Vercel" },
                  { to: "/changelog", label: "Release Changelog" },
                ].map((doc) => (
                  <Link
                    key={doc.to}
                    to={doc.to}
                    className="px-4 py-3 rounded-xl border border-white/8 bg-[#121218] hover:border-emerald-400/35 text-zinc-300 hover:text-white transition-colors flex items-center justify-between"
                  >
                    <span>{doc.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-zinc-500" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 9 — FINAL CTA */}
      <section>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-24 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/10 bg-[#0d0d12] text-xs font-mono text-zinc-400 mb-6">
            <Terminal className="w-3.5 h-3.5 text-emerald-400" />
            READY WHEN YOU ARE
          </div>
          <h2 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight mb-5">
            YOUR INFRASTRUCTURE. YOUR CHOICE.
          </h2>
          <p className="text-zinc-400 max-w-xl mx-auto mb-8 text-sm sm:text-base">
            Run everything locally on your own hardware or code and deploy straight
            from your browser.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/download"
              className="px-6 py-3 rounded-xl bg-[#f5f3ee] text-zinc-950 font-medium text-sm hover:bg-white transition-colors"
            >
              Download Desktop
            </Link>
            <Link
              to="/online/dashboard"
              className="px-6 py-3 rounded-xl bg-emerald-400 text-zinc-950 font-medium text-sm hover:bg-emerald-300 transition-colors"
            >
              Start Online
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

