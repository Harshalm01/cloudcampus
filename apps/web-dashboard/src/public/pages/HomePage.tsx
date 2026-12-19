import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Box,
  Check,
  ChevronRight,
  Database,
  Download,
  Globe,
  HardDrive,
  Laptop,
  Network,
  Rocket,
} from "lucide-react";
import { EcosystemHeroVisual } from "../EcosystemHeroVisual";
import { CampusCloudLogoMark } from "../PublicLayout";

const FEATURE_TILES = [
  {
    id: "docker",
    label: "Docker Integration",
    icon: Box,
    lines: [
      "campus-cloud engine check --docker",
      "Engine: Docker WSL2 · Connected",
      "Isolation: Non-root BuildKit containers",
    ],
  },
  {
    id: "db",
    label: "Database Management",
    icon: Database,
    lines: [
      "campus-cloud db list",
      "engine: PostgreSQL 16 (persistent volume)",
      "credentials: encrypted at rest (Fernet)",
    ],
  },
  {
    id: "deploy",
    label: "Smart Deployments",
    icon: Rocket,
    lines: [
      "campus-cloud deploy ./my-app",
      "detected: Vite / React / Node / FastAPI",
      "status: build -> health check -> live",
    ],
  },
  {
    id: "monitor",
    label: "Real-time Monitoring",
    icon: Activity,
    lines: [
      "campus-cloud telemetry --stream",
      "CPU, RAM, disk & network I/O via SSE",
      "metrics: 100% live host state",
    ],
  },
  {
    id: "backup",
    label: "Backup & Recovery",
    icon: HardDrive,
    lines: [
      "campus-cloud backup create --platform",
      "snapshot: SQLite + PostgreSQL dump",
      "integrity: SHA-256 checksum verified",
    ],
  },
  {
    id: "network",
    label: "Advanced Networking",
    icon: Network,
    lines: [
      "campus-cloud route add myapp.localhost",
      "proxy: Caddy reverse proxy + LAN access",
      "public: optional Cloudflare Quick Tunnel",
    ],
  },
];

function MiniDesktopMockup() {
  return (
    <div
      className="hidden sm:flex w-40 h-28 rounded-lg border border-[#303735] bg-[#090B0C] overflow-hidden flex-col shrink-0"
      aria-hidden="true"
    >
      <div className="h-4 px-2 border-b border-[#303735] bg-[#111416] flex items-center gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-[#303735]" />
        <span className="w-1.5 h-1.5 rounded-full bg-[#303735]" />
        <span className="w-1.5 h-1.5 rounded-full bg-[#80DDB7]" />
      </div>
      <div className="flex-1 flex">
        <div className="w-9 border-r border-[#303735]/70 bg-[#111416] p-1.5 space-y-1.5">
          <div className="h-1.5 rounded bg-[#B9F4D5]/70" />
          <div className="h-1.5 rounded bg-[#303735]" />
          <div className="h-1.5 rounded bg-[#303735]" />
          <div className="h-1.5 rounded bg-[#303735]" />
        </div>
        <div className="flex-1 p-2 space-y-2">
          <div className="grid grid-cols-3 gap-1">
            <div className="h-5 rounded border border-[#303735] bg-[#191D20]" />
            <div className="h-5 rounded border border-[#303735] bg-[#191D20]" />
            <div className="h-5 rounded border border-[#80DDB7]/50 bg-[#191D20]" />
          </div>
          <div className="h-9 rounded border border-[#303735] bg-[#111416] p-1.5 flex items-end gap-1">
            <div className="w-2 h-2 bg-[#303735] rounded-sm" />
            <div className="w-2 h-4 bg-[#80DDB7] rounded-sm" />
            <div className="w-2 h-3 bg-[#303735] rounded-sm" />
            <div className="w-2 h-5 bg-[#B9F4D5] rounded-sm" />
            <div className="w-2 h-4 bg-[#80DDB7] rounded-sm" />
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniOnlineMockup() {
  return (
    <div
      className="hidden sm:flex w-40 h-28 rounded-lg border border-[#303735] bg-[#090B0C] overflow-hidden flex-col shrink-0"
      aria-hidden="true"
    >
      <div className="h-4 px-2 border-b border-[#303735] bg-[#111416] flex items-center justify-between">
        <div className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#303735]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#303735]" />
        </div>
        <div className="h-2 w-16 rounded-full bg-[#191D20]" />
      </div>
      <div className="flex-1 flex items-center justify-center bg-[#0D1012]">
        <CampusCloudLogoMark className="w-11 h-9" />
      </div>
    </div>
  );
}

export function HomePage() {
  const [activeFeature, setActiveFeature] = useState(FEATURE_TILES[0].id);
  const currentFeature =
    FEATURE_TILES.find((f) => f.id === activeFeature) ?? FEATURE_TILES[0];

  return (
    <div className="bg-[#090B0C] text-[#F4F5F2]">
      {/* HERO SECTION */}
      <section className="border-b border-[#303735]/60 overflow-hidden">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#303735] bg-[#111416] text-xs font-medium text-[#A4AAA7]">
                <span className="w-2 h-2 rounded-full bg-[#B9F4D5]" />
                Local. Powerful. Free.
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-[-0.03em] leading-[1.04]">
                <span className="block text-[#F4F5F2]">CAMPUS CLOUD</span>
                <span className="block text-[#B9F4D5]">YOUR PC. YOUR CLOUD.</span>
                <span className="block text-[#F4F5F2]">YOUR INFRASTRUCTURE.</span>
              </h1>

              <p className="text-base sm:text-[17px] text-[#A4AAA7] leading-relaxed max-w-lg">
                Build, run, manage and deploy applications with complete
                infrastructure control — locally or online.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/online/dashboard"
                  className="px-5 py-3 rounded-full bg-[#B9F4D5] text-[#090B0C] font-semibold text-sm hover:bg-[#80DDB7] transition-colors inline-flex items-center gap-2"
                >
                  <Globe className="w-4 h-4" />
                  Use Online Edition
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/download"
                  className="px-5 py-3 rounded-full border border-[#303735] bg-[#111416] text-[#A4AAA7] font-medium text-sm hover:border-[#80DDB7]/50 hover:text-[#F4F5F2] transition-colors inline-flex items-center gap-2"
                >
                  <Download className="w-4 h-4 text-[#727B77]" />
                  Desktop Edition
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[#162922] border border-[#80DDB7]/30 text-[#B9F4D5]">
                    Coming Soon
                  </span>
                </Link>
                <Link
                  to="/docs"
                  className="px-2 py-2 text-sm text-[#A4AAA7] hover:text-[#B9F4D5] transition-colors inline-flex items-center gap-1.5"
                >
                  <BookOpen className="w-4 h-4" />
                  <span className="underline underline-offset-4 decoration-[#303735] hover:decoration-[#B9F4D5]">
                    Read Documentation
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <EcosystemHeroVisual />
            </div>
          </div>
        </div>
      </section>

      {/* CHOOSE YOUR EXPERIENCE — SIDE-BY-SIDE STRIP */}
      <section className="border-b border-[#303735]/60 bg-[#0D1012]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid lg:grid-cols-12 gap-5 items-stretch">
            {/* Desktop Edition Panel */}
            <div className="lg:col-span-7 rounded-2xl border border-[#303735] bg-[#111416] p-6 flex flex-col md:flex-row items-start md:items-center gap-6">
              <div className="md:w-40 shrink-0 space-y-2">
                <h2 className="font-display text-lg font-semibold leading-snug text-[#F4F5F2]">
                  Choose Your Experience
                </h2>
                <p className="text-xs text-[#727B77] leading-relaxed">
                  Two ways to power your development journey.
                </p>
              </div>

              <div className="hidden md:block w-px self-stretch bg-[#303735]/70" />

              <MiniDesktopMockup />

              <div className="flex-1 min-w-0 space-y-3">
                <div className="flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-[#B9F4D5]" />
                  <h3 className="font-display text-base font-semibold text-[#F4F5F2]">
                    CAMPUS CLOUD Desktop
                  </h3>
                </div>
                <p className="text-xs text-[#A4AAA7] leading-relaxed">
                  Turn your Windows PC into a local development &amp; Docker-powered
                  infrastructure environment.
                </p>
                <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
                  <ul className="space-y-1.5 text-xs text-[#A4AAA7]">
                    {[
                      "Full Docker Integration",
                      "Complete Local Environment",
                      "Advanced Developer Tools",
                    ].map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#B9F4D5] shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/download"
                    className="px-4 py-2 rounded-lg border border-[#303735] bg-[#191D20] text-[#B9F4D5] text-xs font-mono hover:border-[#80DDB7]/50 transition-colors inline-flex items-center gap-1.5 shrink-0"
                  >
                    Coming Soon
                  </Link>
                </div>
              </div>
            </div>

            {/* Online Edition Panel */}
            <div className="lg:col-span-5 rounded-2xl border border-[#303735] bg-[#111416] p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <MiniOnlineMockup />

              <div className="flex-1 min-w-0 space-y-3">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#80DDB7]" />
                  <h3 className="font-display text-base font-semibold text-[#F4F5F2]">
                    CAMPUS CLOUD Online
                  </h3>
                </div>
                <p className="text-xs text-[#A4AAA7] leading-relaxed">
                  Access a browser-based workspace from anywhere without installing
                  the Desktop app.
                </p>
                <ul className="space-y-1.5 text-xs text-[#A4AAA7]">
                  {[
                    "No Installation Required",
                    "GitHub & Live Preview",
                    "Static, React, Vite & Next.js deploys (initial stage)",
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#80DDB7] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-[#727B77] leading-relaxed">
                  Desktop Edition supports Static, React, Vite, Node.js, Express, Python &amp; FastAPI locally via Docker.
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <Link
                    to="/online/dashboard"
                    className="px-4 py-2 rounded-lg border border-[#303735] bg-[#191D20] text-[#F4F5F2] text-xs font-medium hover:border-[#B9F4D5] hover:text-[#B9F4D5] transition-colors inline-flex items-center gap-1.5"
                  >
                    Start Online
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    to="/online"
                    className="text-xs text-[#727B77] hover:text-[#A4AAA7] transition-colors"
                  >
                    Learn more
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* POWERFUL FEATURES STRIP */}
      <section className="border-b border-[#303735]/60 bg-[#090B0C]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-3 space-y-3">
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#727B77]">
                POWERFUL FEATURES
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-[#F4F5F2]">
                Everything you need, all in one place.
              </h2>
              <p className="text-xs sm:text-sm text-[#A4AAA7] leading-relaxed">
                From development to deployment — CAMPUS CLOUD brings your entire
                workflow under one roof.
              </p>
              <Link
                to="/features"
                className="pt-1 inline-flex items-center gap-1.5 text-sm font-medium text-[#B9F4D5] hover:text-[#80DDB7] transition-colors"
              >
                Explore Features
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="lg:col-span-5 grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 gap-2.5">
              {FEATURE_TILES.map((tile) => {
                const Icon = tile.icon;
                const active = tile.id === activeFeature;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => setActiveFeature(tile.id)}
                    onMouseEnter={() => setActiveFeature(tile.id)}
                    className={`p-3.5 rounded-xl border text-center flex flex-col items-center gap-2 transition-colors cursor-pointer ${
                      active
                        ? "bg-[#191D20] border-[#B9F4D5] text-[#F4F5F2]"
                        : "bg-[#111416] border-[#303735] text-[#A4AAA7] hover:border-[#80DDB7]/60 hover:text-[#F4F5F2]"
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${active ? "text-[#B9F4D5]" : "text-[#80DDB7]"}`} />
                    <span className="text-[11px] font-medium leading-tight">
                      {tile.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Interactive Terminal Preview */}
            <div className="lg:col-span-4 rounded-xl border border-[#303735] bg-[#111416] overflow-hidden">
              <div className="h-8 px-3.5 border-b border-[#303735] bg-[#191D20] flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#303735]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#727B77]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#80DDB7]" />
                </div>
                <span className="text-[10px] font-mono text-[#727B77]">
                  campus-cloud cli
                </span>
              </div>
              <div className="p-4 font-mono text-xs space-y-1.5 min-h-[126px]">
                <div className="text-[#B9F4D5]">&gt; Welcome to CAMPUS CLOUD!</div>
                <div className="text-[#A4AAA7]">&gt; Build. Deploy. Scale.</div>
                <div className="pt-1.5 text-[#F4F5F2]">
                  $ {currentFeature.lines[0]}
                </div>
                <div className="text-[#80DDB7]">{currentFeature.lines[1]}</div>
                <div className="text-[#727B77]">{currentFeature.lines[2]}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PRODUCT STORYTELLING */}
      <section className="border-b border-[#303735]/60 bg-[#0D1012]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20">
          <div className="max-w-3xl space-y-4 mb-12">
            <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#80DDB7]">
              THE PHILOSOPHY
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              Development shouldn&apos;t begin with infrastructure complexity.
            </h2>
            <p className="text-sm sm:text-base text-[#A4AAA7] leading-relaxed">
              Students and indie developers routinely juggle separate tools for
              editors, containers, databases, reverse proxies, and deployments.
              CAMPUS CLOUD unifies all of them into one coherent ecosystem.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-[#303735] bg-[#111416] p-7 space-y-4">
              <div className="text-xs font-mono uppercase tracking-wider text-[#727B77]">
                Before CAMPUS CLOUD
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  "Separate Docker GUI",
                  "Manual DB Setup",
                  "Paid Hosting Bills",
                  "Disconnected Logs",
                  "No Local Proxy",
                  "Scattered Env Files",
                ].map((tag) => (
                  <span
                    key={tag}
                    className="px-3 py-1.5 rounded-lg border border-[#303735] bg-[#090B0C] text-xs text-[#727B77]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#80DDB7]/50 bg-[#111416] p-7 space-y-4">
              <div className="text-xs font-mono uppercase tracking-wider text-[#B9F4D5]">
                With CAMPUS CLOUD
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  "Unified Studio IDE",
                  "Non-root Containers",
                  "PostgreSQL 16",
                  "Caddy Reverse Proxy",
                  "Cloudflare Quick Tunnels",
                  "SHA-256 Backups",
                ].map((tag) => (
                  <span
                    key={tag}
                    className="px-3 py-1.5 rounded-lg border border-[#303735] bg-[#191D20] text-xs text-[#F4F5F2]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* DOCUMENTATION & GETTING STARTED */}
      <section className="border-b border-[#303735]/60 bg-[#090B0C]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="space-y-2">
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#727B77]">
                DOCUMENTATION
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                Start building in minutes.
              </h2>
            </div>
            <Link
              to="/docs"
              className="text-sm font-medium text-[#B9F4D5] hover:text-[#80DDB7] inline-flex items-center gap-1.5"
            >
              Browse full documentation
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                to: "/docs/getting-started",
                title: "Getting Started",
                desc: "Quickstart for Desktop Edition and Online Studio.",
              },
              {
                to: "/docs/desktop/installation",
                title: "Desktop Installation",
                desc: "Windows 11, WSL2, Docker Engine, and Core Agent setup.",
              },
              {
                to: "/docs/online/studio",
                title: "Online Studio & GitHub",
                desc: "Browser workspaces, live preview, and GitHub imports.",
              },
              {
                to: "/docs/troubleshooting",
                title: "Troubleshooting & FAQ",
                desc: "Solutions for WSL2, Docker, ports, and tunnel errors.",
              },
            ].map((card) => (
              <Link
                key={card.to}
                to={card.to}
                className="group p-6 rounded-2xl border border-[#303735] bg-[#111416] hover:border-[#B9F4D5] hover:bg-[#191D20] transition-colors space-y-2"
              >
                <div className="font-display text-base font-semibold text-[#F4F5F2] flex items-center justify-between">
                  <span>{card.title}</span>
                  <ArrowRight className="w-4 h-4 text-[#727B77] group-hover:text-[#B9F4D5] transition-colors" />
                </div>
                <p className="text-xs text-[#A4AAA7] leading-relaxed">{card.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="bg-[#090B0C]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-24 text-center space-y-6">
          <h2 className="font-display text-4xl sm:text-5xl font-bold tracking-tight">
            Your infrastructure.{" "}
            <span className="text-[#B9F4D5]">Your control.</span>
          </h2>
          <p className="text-sm sm:text-base text-[#A4AAA7] max-w-xl mx-auto leading-relaxed">
            Run your entire stack locally on your own hardware, or jump straight
            into a browser-based workspace from anywhere.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/online/dashboard"
              className="px-6 py-3 rounded-full bg-[#B9F4D5] text-[#090B0C] font-semibold text-sm hover:bg-[#80DDB7] transition-colors inline-flex items-center gap-2"
            >
              Use Online Edition
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/download"
              className="px-6 py-3 rounded-full border border-[#303735] bg-[#111416] text-[#A4AAA7] font-medium text-sm hover:border-[#B9F4D5] transition-colors inline-flex items-center gap-2"
            >
              Desktop Edition
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[#162922] border border-[#80DDB7]/30 text-[#B9F4D5]">
                Coming Soon
              </span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
