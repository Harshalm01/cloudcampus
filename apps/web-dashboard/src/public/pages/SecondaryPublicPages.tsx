import { type MouseEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clapperboard,
  Code2,
  Database,
  GitBranch,
  Globe,
  Headphones,
  Network,
  PenTool,
  Presentation,
  QrCode,
  Rocket,
  Shield,
  Sparkles,
  Users,
} from "lucide-react";

function setCardGlow(e: MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-12 lp-reveal">
      <div className="space-y-4 max-w-3xl">
        <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#80DDB7]">
          About CAMPUS CLOUD
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
          Built so every student &amp; builder can ship like a{" "}
          <span className="lp-gradient-text">full cloud team.</span>
        </h1>
        <p className="text-[#A4AAA7] text-base leading-relaxed">
          CAMPUS CLOUD is a 100% browser-based cloud development and collaboration
          studio. It replaces scattered editors, paid deployment dashboards, separate
          whiteboards, SQL clients, and slide builders with one fast, cohesive,
          zero-install platform.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-6">
        <div
          onMouseMove={setCardGlow}
          className="lp-card p-6 rounded-2xl border border-[#303735] bg-[#101416] space-y-3"
        >
          <Globe className="w-5 h-5 text-[#B9F4D5]" />
          <h2 className="font-display text-xl font-bold text-[#F4F5F2]">100% Browser-Native</h2>
          <p className="text-sm text-[#A4AAA7] leading-relaxed">
            Open from any laptop, tablet, or phone browser. Sign in with Google,
            create workspaces, edit in 35+ languages, and deploy to live HTTPS with
            nothing to install.
          </p>
        </div>
        <div
          onMouseMove={setCardGlow}
          className="lp-card p-6 rounded-2xl border border-[#303735] bg-[#101416] space-y-3"
        >
          <Users className="w-5 h-5 text-[#67E8F9]" />
          <h2 className="font-display text-xl font-bold text-[#F4F5F2]">Built for Real Teams</h2>
          <p className="text-sm text-[#A4AAA7] leading-relaxed">
            Invite up to 5 teammates via email, collaborate with Figma-style live
            cursors, draw together on the live Architecture Sketchboard, and hop into
            free built-in Voice Huddles.
          </p>
        </div>
      </div>

      <div className="p-7 rounded-2xl border border-[#80DDB7]/40 bg-[#111917] flex flex-col sm:flex-row sm:items-center justify-between gap-5 lp-border-glow">
        <div className="space-y-1">
          <h3 className="font-display text-xl font-bold text-[#F4F5F2]">
            Ready to try Campus Cloud Online?
          </h3>
          <p className="text-sm text-[#A4AAA7]">
            Launch a live workspace in seconds — free forever.
          </p>
        </div>
        <Link
          to="/online/dashboard"
          className="lp-btn-shine px-6 py-3 rounded-full bg-[#B9F4D5] text-[#07090A] font-bold text-sm inline-flex items-center justify-center gap-2 shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          Launch Studio
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}

export function FeaturesPage() {
  const features = [
    {
      icon: Users,
      accent: "#67E8F9",
      title: "Real-Time Collaboration (5 Members)",
      desc: "Email invites with Accept/Decline controls, Figma-style floating live cursors, File Lock protection banners, and live Activity Feed.",
    },
    {
      icon: PenTool,
      accent: "#FCD34D",
      title: "Live Architecture Sketch",
      desc: "Conflict-free multi-user drawing board synced across devices with normalized coordinates, crisp Retina rendering, eraser, and PNG export.",
    },
    {
      icon: Code2,
      accent: "#B9F4D5",
      title: "Monaco Web Studio (35+ Languages)",
      desc: "Persistent open tabs, smart blank projects, runnable entry-file auto-selection, and live responsive desktop/tablet/mobile preview.",
    },
    {
      icon: Database,
      accent: "#80DDB7",
      title: "Real PostgreSQL & Schema ER",
      desc: "Connect Supabase or any Postgres DB, auto-detect DB env vars before deploy, browse app tables, run SQL queries, and view live ER diagrams.",
    },
    {
      icon: Presentation,
      accent: "#B9F4D5",
      title: "Pitch Deck Studio (.PPTX / .PDF)",
      desc: "Auto-scans your project to generate keynote-grade 8-slide decks with themes, QR codes, drag-to-edit controls, and real PowerPoint/PDF export.",
    },
    {
      icon: Clapperboard,
      accent: "#FCA5A5",
      title: "15s Cinematic Launch Reel",
      desc: "Captures your real deployed landing page with animated pre-play loading, screenshot upload/discard controls, and 16:9 / 9:16 .WEBM export.",
    },
    {
      icon: Rocket,
      accent: "#B9F4D5",
      title: "Smart Auto-Adapted Deploys",
      desc: "Ship Static, React, Vite, Next.js, Node.js, Python & FastAPI apps directly to live HTTPS with automatic monorepo and routing adaptation.",
    },
    {
      icon: Headphones,
      accent: "#67E8F9",
      title: "Built-In Voice Huddles",
      desc: "Start or join free team voice rooms right inside Web Studio while pair-programming and debugging together.",
    },
    {
      icon: QrCode,
      accent: "#80DDB7",
      title: "QR Pass & Launch Certificates",
      desc: "Strict READY-only gate unlocks animated QR share passes and replayable thermal Launch Certificates after successful deploys.",
    },
    {
      icon: GitBranch,
      accent: "#FCD34D",
      title: "GitHub Actions & Heatmaps",
      desc: "Push updates, switch repos, create branches, browse commit graphs, and track live contribution heatmaps.",
    },
    {
      icon: Award,
      accent: "#FCA5A5",
      title: "Developer Card Builder",
      desc: "Design and print your own animated thermal Developer Card straight from the Settings panel.",
    },
    {
      icon: Shield,
      accent: "#80DDB7",
      title: "Secure Auth & Role Control",
      desc: "Clean Google Sign-In, strict project-owner invite permissions, per-project isolation, and admin user visibility.",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-12 lp-reveal">
      <div className="max-w-3xl space-y-4">
        <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#80DDB7]">
          Platform Capabilities
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
          Every tool needed to build, collab &amp;{" "}
          <span className="lp-gradient-text">launch online.</span>
        </h1>
        <p className="text-base text-[#A4AAA7] leading-relaxed">
          From first line of code to live HTTPS URL, database schema, pitch deck, and
          launch video — all inside your browser.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {features.map((f) => {
          const Icon = f.icon;
          return (
            <div
              key={f.title}
              onMouseMove={setCardGlow}
              className="lp-card group p-6 rounded-2xl border border-[#303735] bg-[#101416] space-y-3"
            >
              <div className="w-11 h-11 rounded-xl border border-[#303735] bg-[#090B0C] flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                <Icon className="w-5 h-5" style={{ color: f.accent }} />
              </div>
              <h2 className="font-display text-lg font-bold text-[#F4F5F2] group-hover:text-[#B9F4D5] transition-colors">
                {f.title}
              </h2>
              <p className="text-sm text-[#A4AAA7] leading-relaxed">{f.desc}</p>
            </div>
          );
        })}
      </div>

      <div className="text-center pt-4">
        <Link
          to="/online/dashboard"
          className="lp-btn-shine px-7 py-3.5 rounded-full bg-[#B9F4D5] text-[#07090A] font-bold text-sm inline-flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          Open Online Studio
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}

export function DesktopOverviewPage() {
  return <Navigate to="/online" replace />;
}

export function DownloadPage() {
  return <Navigate to="/online/dashboard" replace />;
}

export function OnlineOverviewPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-12 lp-reveal">
      <div className="space-y-5">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#80DDB7]/35 bg-[#162922]/80 text-[#B9F4D5] text-xs font-mono">
          <Globe className="w-3.5 h-3.5 animate-pulse" />
          ONLINE STUDIO · ZERO INSTALLS
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
          Code, collaborate, sketch &amp;{" "}
          <span className="lp-gradient-text">deploy in your browser.</span>
        </h1>
        <p className="text-[#A4AAA7] text-base max-w-2xl leading-relaxed">
          Everything runs cleanly in your browser — desktop or mobile. Create blank
          workspaces, invite up to 5 teammates, connect real PostgreSQL databases,
          generate keynote Pitch Decks, record 15s Launch Reels, and deploy any stack
          to live HTTPS.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            to="/online/dashboard"
            className="lp-btn-shine px-6 py-3 rounded-full bg-[#B9F4D5] text-[#07090A] font-bold text-sm inline-flex items-center gap-2"
          >
            Launch Online Dashboard
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/features"
            className="lp-btn-shine px-6 py-3 rounded-full border border-[#303735] bg-[#111416] text-[#F4F5F2] text-sm font-semibold hover:border-[#B9F4D5]"
          >
            Explore All Features
          </Link>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {[
          "Works smoothly on mobile & desktop browsers",
          "Real-time collaboration with live cursors & Voice Huddles",
          "Live conflict-free Architecture Sketchboard synced across devices",
          "Auto-adapted deploys for Static, React, Vite, Next.js, Node & Python",
          "Real Supabase PostgreSQL Console + Visual ER Blueprint Drawer",
          "Auto Pitch Deck Studio (.PPTX / .PDF) & 15s Launch Reel Studio",
        ].map((item) => (
          <div
            key={item}
            onMouseMove={setCardGlow}
            className="lp-card p-5 rounded-2xl border border-[#303735] bg-[#101416] flex items-center gap-3 text-sm text-[#F4F5F2]"
          >
            <CheckCircle2 className="w-4 h-4 text-[#B9F4D5] shrink-0" />
            <span>{item}</span>
          </div>
        ))}
      </div>

      <div className="p-6 rounded-2xl border border-[#303735] bg-[#101416] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Network className="w-5 h-5 text-[#80DDB7]" />
          <span className="text-sm text-[#A4AAA7]">
            Want a step-by-step walkthrough?
          </span>
        </div>
        <Link
          to="/docs/online/studio"
          className="font-mono text-xs text-[#B9F4D5] hover:underline inline-flex items-center gap-1"
        >
          Read Web Studio Guide <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}

export function ChangelogPage() {
  const releases = [
    {
      version: "Online Studio v2.0",
      date: "Latest",
      items: [
        "Launched full responsive mobile view with slide-over navigation, overlay drawers, and scrollable studio dock.",
        "Upgraded Architecture Sketch to conflict-free normalized strokes with single-row fast sync and crisp Retina rendering.",
        "Redesigned public landing experience to be 100% online-focused with rich interactive animations.",
      ],
    },
    {
      version: "Real-Time Collab & Pitch Deck",
      date: "Major Update",
      items: [
        "Added 5-member real-time collaboration with Gmail Accept/Decline invites, Figma-style live cursors, File Lock banners, and Jitsi Voice Huddles.",
        "Shipped keynote-grade Pitch Deck Studio with live miniature slide thumbnails, QR elements, and real .PPTX / .PDF export.",
        "Built 15s Cinematic Launch Reel Studio with animated pre-play capture and 16:9 / 9:16 .WEBM export.",
      ],
    },
    {
      version: "Real PostgreSQL & Smart Deploy",
      date: "Core Update",
      items: [
        "Integrated real Supabase PostgreSQL console with table filtering, SQL runner, DB env pre-deploy gate, and live Schema ER Blueprint drawer.",
        "Added smart monorepo and multi-stack auto-adaptation for Static, React, Vite, Next.js, Node.js, Python & FastAPI deploys.",
        "Added Thermal Developer Card Builder, QR Share Pass, and strict READY-only Launch Certificate gates.",
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-10 lp-reveal">
      <div className="space-y-2">
        <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#80DDB7]">
          Changelog
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight">
          Platform Evolution
        </h1>
      </div>

      <div className="space-y-5">
        {releases.map((rel) => (
          <div
            key={rel.version}
            onMouseMove={setCardGlow}
            className="lp-card p-6 rounded-2xl border border-[#303735] bg-[#101416] space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-[#F4F5F2]">{rel.version}</h2>
              <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full border border-[#80DDB7]/35 bg-[#162922] text-[#B9F4D5]">
                {rel.date}
              </span>
            </div>
            <ul className="space-y-2 text-sm text-[#A4AAA7] list-disc pl-5">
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
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-6 lp-reveal">
      <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#80DDB7]">Legal</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">Privacy Policy</h1>
      <p className="text-sm text-[#A4AAA7] leading-relaxed">
        In CAMPUS CLOUD Online, your workspace files, collaboration membership, and
        integration tokens are scoped strictly to your authenticated account and the
        shared projects you explicitly accept.
      </p>
      <p className="text-sm text-[#A4AAA7] leading-relaxed">
        Database connection strings and deployment tokens are used solely to connect
        your workspace, run your requested queries, and ship deployments to your
        linked provider.
      </p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-6 lp-reveal">
      <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#80DDB7]">Legal</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">Terms of Use</h1>
      <p className="text-sm text-[#A4AAA7] leading-relaxed">
        CAMPUS CLOUD Online is provided as a browser-based developer studio and
        collaboration platform. You remain responsible for the code, credentials, and
        deployments created inside your workspaces.
      </p>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#07090A] text-[#F4F5F2] flex flex-col items-center justify-center px-4 text-center space-y-5 lp-reveal">
      <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#80DDB7]">
        404 · Route Not Found
      </span>
      <h1 className="font-display text-4xl sm:text-5xl font-bold">Page not found</h1>
      <p className="text-sm text-[#A4AAA7] max-w-md">
        The requested route does not exist in CAMPUS CLOUD. Jump back to the home
        page, documentation, or Online Studio.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link
          to="/"
          className="lp-btn-shine px-5 py-2.5 rounded-full bg-[#B9F4D5] text-[#07090A] text-sm font-bold"
        >
          Home
        </Link>
        <Link
          to="/docs"
          className="lp-btn-shine px-5 py-2.5 rounded-full border border-[#303735] bg-[#111416] text-sm text-[#F4F5F2]"
        >
          Docs
        </Link>
        <Link
          to="/online/dashboard"
          className="lp-btn-shine px-5 py-2.5 rounded-full border border-[#80DDB7]/40 bg-[#162922] text-sm text-[#B9F4D5]"
        >
          Online Studio
        </Link>
      </div>
    </div>
  );
}
