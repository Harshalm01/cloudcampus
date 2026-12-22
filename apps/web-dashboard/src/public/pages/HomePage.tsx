import { useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  Clapperboard,
  Code2,
  Database,
  GitBranch,
  Globe,
  Headphones,
  Layers,
  Network,
  PenTool,
  Presentation,
  QrCode,
  Rocket,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { EcosystemHeroVisual } from "../EcosystemHeroVisual";
import { ScrollReveal } from "../ScrollMotion";

function setCardGlow(e: MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

const MARQUEE_ITEMS = [
  "Real-Time Collaboration (5 Members)",
  "Figma-Style Live Cursors",
  "Live Architecture Sketch",
  "Voice Huddle Rooms",
  "Supabase PostgreSQL Console",
  "Auto Schema ER Blueprint",
  "Pitch Deck Studio (.PPTX / .PDF)",
  "15s Cinematic Launch Reel",
  "QR Share Pass & Certificates",
  "Monaco Web Studio (35+ Languages)",
  "Smart Auto-Adapted Deploys",
  "Developer Card Builder",
];

const HERO_FEATURES = [
  {
    icon: Users,
    badge: "REAL-TIME",
    title: "Team Collaboration & Live Cursors",
    desc: "Invite up to 5 teammates via email with Accept/Decline invites. See everyone's live mouse cursor, active file line, File Lock alerts, and Activity Feed in real time.",
    accent: "#67E8F9",
  },
  {
    icon: PenTool,
    badge: "INSTANT SYNC",
    title: "Live Collaborative Sketchboard",
    desc: "Draw system diagrams together directly inside Web Studio with normalized coordinates, conflict-free stroke merging, eraser, colors, and crisp PNG export.",
    accent: "#FCD34D",
  },
  {
    icon: Database,
    badge: "REAL POSTGRES",
    title: "PostgreSQL Console & ER Blueprint",
    desc: "Connect Supabase or any Postgres DB, auto-detect DB env vars before deploy, browse app tables, run live SQL queries, and inspect visual ER diagrams next to your code.",
    accent: "#80DDB7",
  },
  {
    icon: Presentation,
    badge: "KEYNOTE-GRADE",
    title: "Auto Pitch Deck Studio",
    desc: "Scan your project's README, tech stack, and live URL to generate an editable 8-slide deck with QR codes, themes, drag-and-drop editing, and .PPTX / .PDF export.",
    accent: "#B9F4D5",
  },
  {
    icon: Clapperboard,
    badge: "15S VIDEO",
    title: "Cinematic Launch Reel Studio",
    desc: "Generate a 15-second launch video featuring your real deployed landing page, animated pre-play capture, custom screenshot controls, and 16:9 / 9:16 .WEBM export.",
    accent: "#FCA5A5",
  },
  {
    icon: Rocket,
    badge: "ZERO CONFIG",
    title: "Smart Auto-Deploy (Any Stack)",
    desc: "Deploy Static, React, Vite, Next.js, Node.js, Python & FastAPI projects directly to live HTTPS. Monorepo layouts, routing, and entrypoints adapt automatically.",
    accent: "#B9F4D5",
  },
];

const INTERACTIVE_FLOWS = [
  {
    id: "collab",
    label: "Live Collab",
    icon: Users,
    cmd: "studio.invite('teammate@gmail.com', { role: 'member' })",
    out1: "✓ Invite email sent with Accept / Decline buttons",
    out2: "● 2/5 connected · Live cursors + File Lock + Voice Huddle active",
    out3: "→ Shared workspace files synced instantly via Supabase",
  },
  {
    id: "sketch",
    label: "Sketch Sync",
    icon: PenTool,
    cmd: "sketch.join(projectId, { mode: 'conflict-free' })",
    out1: "✓ Normalized 0..1 canvas locked to devicePixelRatio",
    out2: "● Zero-glitch single-flight sync (~450ms cross-device)",
    out3: "→ BroadcastChannel instant mirroring across browser tabs",
  },
  {
    id: "db",
    label: "Postgres + ER",
    icon: Database,
    cmd: "db.connect(DATABASE_URL) && er.generateBlueprint()",
    out1: "✓ Connected to PostgreSQL · App tables filtered cleanly",
    out2: "● Mandatory DB env gate auto-syncs secrets before deploy",
    out3: "→ Interactive Schema ER Drawer renders live relations",
  },
  {
    id: "deck",
    label: "Pitch Deck",
    icon: Presentation,
    cmd: "deck.scanProject().export(['pptx', 'pdf'])",
    out1: "✓ Auto-scanned problem statement, tech stack & live URL",
    out2: "● 8 keynote slides generated with live miniature previews",
    out3: "→ Ready to present, drag/edit elements, or download .PPTX",
  },
  {
    id: "reel",
    label: "Launch Reel",
    icon: Clapperboard,
    cmd: "reel.record({ duration: '15s', ratios: ['16:9', '9:16'] })",
    out1: "✓ Real landing page captured with cache-busting loader",
    out2: "● Strict READY-only gate · QR pass & Launch Certificate",
    out3: "→ Exporting 30fps .WEBM ready for Instagram, X & LinkedIn",
  },
  {
    id: "deploy",
    label: "Auto-Deploy",
    icon: Rocket,
    cmd: "campuscloud.deploy({ target: 'production' })",
    out1: "✓ Detected stack & auto-adapted routes/assets cleanly",
    out2: "● Static, React, Vite, Next.js, Node & Python supported",
    out3: "→ LIVE HTTPS URL ready · SSL active · SSO auto-cleared",
  },
];

const EXTRA_HIGHLIGHTS = [
  {
    icon: Code2,
    title: "35+ Language Web Studio",
    desc: "Monaco Editor with persistent tabs, blank workspaces, smart entry-file detection on Run, and live device preview.",
  },
  {
    icon: Headphones,
    title: "Built-In Voice Huddles",
    desc: "Jump into a free project voice room right beside the Members button while pair-programming.",
  },
  {
    icon: QrCode,
    title: "QR Share & Launch Certificate",
    desc: "Animated QR pass and replayable thermal Launch Certificate unlocked strictly on successful READY deploys.",
  },
  {
    icon: Award,
    title: "Developer Card Builder",
    desc: "Customize and print your animated developer profile card right from Settings.",
  },
  {
    icon: GitBranch,
    title: "GitHub Actions & Heatmap",
    desc: "Push, change repos, create branches, browse commit history graphs, and view live contribution heatmaps.",
  },
  {
    icon: Network,
    title: "Schema ER Blueprint Drawer",
    desc: "Live visual database entity-relationship drawer placed right next to Sketch inside the Studio Dock.",
  },
];

export function HomePage() {
  const [activeFlowId, setActiveFlowId] = useState(INTERACTIVE_FLOWS[0].id);
  const currentFlow =
    INTERACTIVE_FLOWS.find((f) => f.id === activeFlowId) ?? INTERACTIVE_FLOWS[0];

  return (
    <div className="bg-[#07090A] text-[#F4F5F2] overflow-hidden">
      {/* HERO SECTION */}
      <section className="relative border-b border-[#303735]/60">
        {/* Ambient Background Glows & Grid */}
        <div className="pointer-events-none absolute inset-0 cc-auth-grid opacity-25" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -top-28 -left-24 w-[440px] h-[440px] rounded-full bg-[#B9F4D5]/10 blur-[110px] lp-pulse-scale"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute top-10 -right-24 w-[380px] h-[380px] rounded-full bg-[#67E8F9]/10 blur-[100px] lp-pulse-scale"
          style={{ animationDelay: "1.4s" }}
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            <div className="lg:col-span-6 space-y-6 lp-reveal">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#80DDB7]/35 bg-[#111917]/90 text-xs font-mono text-[#B9F4D5] lp-border-glow">
                <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                <span>100% Online · Real-Time · Zero Installs · ₹0</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[58px] font-bold tracking-[-0.035em] leading-[1.03]">
                <span className="block text-[#F4F5F2]">BUILD, COLLAB</span>
                <span className="block lp-gradient-text">&amp; SHIP EVERYTHING</span>
                <span className="block text-[#F4F5F2]">IN YOUR BROWSER.</span>
              </h1>

              <p className="text-base sm:text-[17px] text-[#A4AAA7] leading-relaxed max-w-xl">
                The all-in-one online cloud studio for developers and student teams.
                Code together with <span className="text-[#F4F5F2] font-medium">live cursors</span>,{" "}
                <span className="text-[#F4F5F2] font-medium">collaborative sketching</span>,{" "}
                <span className="text-[#F4F5F2] font-medium">real PostgreSQL</span>,{" "}
                <span className="text-[#F4F5F2] font-medium">Pitch Decks</span>, and{" "}
                <span className="text-[#F4F5F2] font-medium">15s Launch Reels</span> — deploy any stack straight to live HTTPS.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/online/dashboard"
                  className="lp-btn-shine px-6 py-3.5 rounded-full bg-[#B9F4D5] text-[#07090A] font-bold text-sm inline-flex items-center gap-2 shadow-[0_0_32px_-8px_rgba(185,244,213,0.7)]"
                >
                  <Globe className="w-4 h-4" />
                  Launch Online Studio
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/features"
                  className="lp-btn-shine px-5 py-3.5 rounded-full border border-[#303735] bg-[#111416] text-[#F4F5F2] font-semibold text-sm hover:border-[#B9F4D5]/70 hover:text-[#B9F4D5] inline-flex items-center gap-2"
                >
                  <Zap className="w-4 h-4 text-[#80DDB7]" />
                  Explore Features
                </Link>
                <Link
                  to="/docs"
                  className="px-2.5 py-2 text-sm text-[#A4AAA7] hover:text-[#B9F4D5] transition-colors inline-flex items-center gap-1.5 group"
                >
                  <BookOpen className="w-4 h-4" />
                  <span className="underline underline-offset-4 decoration-[#303735] group-hover:decoration-[#B9F4D5]">
                    Docs
                  </span>
                </Link>
              </div>

              {/* Compact Animated Stats Row */}
              <div className="grid grid-cols-3 gap-3 pt-4 max-w-lg">
                {[
                  { value: "35+", label: "Languages" },
                  { value: "5/5", label: "Live Collab" },
                  { value: "₹0", label: "Forever Free" },
                ].map((stat, i) => (
                  <div
                    key={stat.label}
                    onMouseMove={setCardGlow}
                    className={`lp-card rounded-xl border border-[#303735] bg-[#0E1214]/90 p-3 text-center lp-reveal lp-delay-${i + 1}`}
                  >
                    <div className="font-display text-xl sm:text-2xl font-bold text-[#B9F4D5]">
                      {stat.value}
                    </div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#727B77]">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 lp-reveal lp-delay-2">
              <EcosystemHeroVisual />
            </div>
          </div>
        </div>
      </section>

      {/* ANIMATED FEATURE MARQUEE STRIP */}
      <div className="border-b border-[#303735]/70 bg-[#0B0E10] py-3.5 overflow-hidden select-none">
        <div className="lp-marquee-track flex items-center gap-8">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="inline-flex items-center gap-2.5 font-mono text-xs text-[#A4AAA7] whitespace-nowrap"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#B9F4D5]" />
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* FLAGSHIP KEY FEATURES — 6 ANIMATED SPOTLIGHT CARDS */}
      <section className="relative border-b border-[#303735]/60 bg-[#090B0C]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <ScrollReveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="space-y-3 max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#80DDB7]">
                FLAGSHIP CAPABILITIES
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
                Everything a modern team needs —{" "}
                <span className="lp-gradient-text">built in.</span>
              </h2>
            </div>
            <Link
              to="/online/dashboard"
              className="lp-btn-shine self-start md:self-auto px-4 py-2.5 rounded-full border border-[#303735] bg-[#111416] text-xs font-mono text-[#B9F4D5] hover:border-[#B9F4D5] inline-flex items-center gap-1.5"
            >
              Try It Live
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          </ScrollReveal>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {HERO_FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <ScrollReveal key={feat.title} variant="scale" delayMs={(idx % 3) * 90}>
                <div
                  onMouseMove={setCardGlow}
                  className="lp-card h-full group rounded-2xl border border-[#303735] bg-[#101416] p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div
                      className="w-11 h-11 rounded-xl border border-[#303735] bg-[#090B0C] flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6"
                    >
                      <Icon className="w-5 h-5" style={{ color: feat.accent }} />
                    </div>
                    <span
                      className="font-mono text-[10px] px-2.5 py-0.5 rounded-full border border-[#303735] bg-[#090B0C]"
                      style={{ color: feat.accent }}
                    >
                      {feat.badge}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-bold text-[#F4F5F2] group-hover:text-[#B9F4D5] transition-colors">
                      {feat.title}
                    </h3>
                    <p className="text-sm text-[#A4AAA7] leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>

                  <div className="pt-1 flex items-center gap-1.5 font-mono text-[11px] text-[#727B77] group-hover:text-[#B9F4D5] transition-colors">
                    <span>Available online now</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* INTERACTIVE WORKFLOW EXPLORER */}
      <section className="border-b border-[#303735]/60 bg-[#0C0F11]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-22">
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-4 space-y-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#80DDB7]">
                INTERACTIVE WORKFLOW
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight">
                From blank project to{" "}
                <span className="text-[#B9F4D5]">live demo &amp; pitch deck.</span>
              </h2>
              <p className="text-sm text-[#A4AAA7] leading-relaxed">
                Click any module to preview how Campus Cloud Online automates coding,
                collaboration, database inspection, pitching, and deployment.
              </p>
              <Link
                to="/online/pitch-deck"
                className="lp-btn-shine inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#80DDB7]/40 bg-[#162922]/70 text-xs font-mono text-[#B9F4D5]"
              >
                <Presentation className="w-3.5 h-3.5" />
                Open Pitch Deck Studio
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="lg:col-span-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
              {INTERACTIVE_FLOWS.map((flow) => {
                const Icon = flow.icon;
                const active = flow.id === activeFlowId;
                return (
                  <button
                    key={flow.id}
                    type="button"
                    onClick={() => setActiveFlowId(flow.id)}
                    onMouseEnter={() => setActiveFlowId(flow.id)}
                    onMouseMove={setCardGlow}
                    className={`lp-card p-3.5 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                      active
                        ? "bg-[#162922] border-[#B9F4D5] text-[#F4F5F2] shadow-[0_0_24px_-10px_rgba(185,244,213,0.5)]"
                        : "bg-[#111416] border-[#303735] text-[#A4AAA7]"
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#B9F4D5]" : "text-[#80DDB7]"}`} />
                    <span className="text-xs font-semibold truncate">{flow.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-4 rounded-2xl border border-[#303735] bg-[#090B0C] overflow-hidden shadow-2xl lp-border-glow">
              <div className="h-9 px-4 border-b border-[#303735] bg-[#13171A] flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FCA5A5]/70" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FCD34D]/70" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B9F4D5]/85" />
                </div>
                <span className="font-mono text-[10px] text-[#80DDB7]">
                  {currentFlow.label.toLowerCase()}.live
                </span>
              </div>
              <div className="p-5 font-mono text-xs space-y-2.5 min-h-[158px]">
                <div className="text-[#F4F5F2]">
                  <span className="text-[#B9F4D5]">&gt;</span> {currentFlow.cmd}
                </div>
                <div className="text-[#80DDB7]">{currentFlow.out1}</div>
                <div className="text-[#67E8F9]">{currentFlow.out2}</div>
                <div className="text-[#A4AAA7] pt-1 border-t border-[#303735]/60">
                  {currentFlow.out3}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MORE POWERFUL TOOLS */}
      <section className="border-b border-[#303735]/60 bg-[#090B0C]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-22">
          <ScrollReveal>
          <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#727B77]">
              MORE BUILT-IN TOOLS
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              Packed with extras you won&apos;t find anywhere else.
            </h2>
          </div>
          </ScrollReveal>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {EXTRA_HIGHLIGHTS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <ScrollReveal key={item.title} delayMs={(idx % 3) * 80}>
                <div
                  onMouseMove={setCardGlow}
                  className="lp-card h-full group p-5 rounded-2xl border border-[#303735] bg-[#111416] flex items-start gap-4"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#162922] border border-[#80DDB7]/30 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110">
                    <Icon className="w-4 h-4 text-[#B9F4D5]" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-semibold text-[#F4F5F2] group-hover:text-[#B9F4D5] transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#A4AAA7] leading-relaxed">{item.desc}</p>
                  </div>
                </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* BEFORE VS WITH */}
      <section className="border-b border-[#303735]/60 bg-[#0C0F11]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="grid md:grid-cols-2 gap-6">
            <ScrollReveal variant="left">
            <div onMouseMove={setCardGlow} className="lp-card h-full rounded-2xl border border-[#303735] bg-[#111416] p-7 space-y-5">
              <div className="font-mono text-xs uppercase tracking-[0.18em] text-[#727B77]">
                Before Campus Cloud
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  "6 Separate Subscriptions",
                  "Manual DB Setup",
                  "Broken Monorepo Deploys",
                  "No Live Sketchboard",
                  "Last-Minute Ugly PPTs",
                  "No Demo Videos",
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
            </ScrollReveal>

            <ScrollReveal variant="right" delayMs={100}>
            <div onMouseMove={setCardGlow} className="lp-card h-full rounded-2xl border border-[#80DDB7]/50 bg-[#111917] p-7 space-y-5 lp-border-glow">
              <div className="font-mono text-xs uppercase tracking-[0.18em] text-[#B9F4D5]">
                With Campus Cloud Online
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  "Real-Time Collab + Cursors",
                  "Live Sketch Sync",
                  "Supabase Postgres + ER",
                  "Any-Stack Auto Deploy",
                  "Keynote Pitch Deck (.PPTX)",
                  "15s Launch Reel + QR",
                ].map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#80DDB7]/40 bg-[#090B0C] text-xs text-[#F4F5F2]"
                  >
                    <Check className="w-3 h-3 text-[#B9F4D5]" />
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* FINAL HIGH-ENERGY CTA */}
      <section className="relative bg-[#07090A] overflow-hidden">
        <div
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[280px] rounded-full bg-[#80DDB7]/12 blur-[100px] lp-pulse-scale"
          aria-hidden="true"
        />
        <ScrollReveal variant="scale">
        <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-20 lg:py-28 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#303735] bg-[#111416] text-xs font-mono text-[#80DDB7]">
            <Layers className="w-3.5 h-3.5" />
            NO INSTALL · NO CREDIT CARD · WORKS ON MOBILE &amp; DESKTOP BROWSERS
          </div>
          <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight">
            Ship your next idea{" "}
            <span className="lp-gradient-text">in minutes.</span>
          </h2>
          <p className="text-sm sm:text-base text-[#A4AAA7] max-w-xl mx-auto leading-relaxed">
            Sign in with Google, create a blank workspace or connect a repo, invite
            your teammates, and launch with a live URL, QR pass, pitch deck, and video reel.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/online/dashboard"
              className="lp-btn-shine px-7 py-3.5 rounded-full bg-[#B9F4D5] text-[#07090A] font-bold text-sm inline-flex items-center gap-2 shadow-[0_0_36px_-8px_rgba(185,244,213,0.75)]"
            >
              <Sparkles className="w-4 h-4" />
              Launch Online Studio
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/docs"
              className="lp-btn-shine px-6 py-3.5 rounded-full border border-[#303735] bg-[#111416] text-[#F4F5F2] font-semibold text-sm hover:border-[#B9F4D5] inline-flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4 text-[#80DDB7]" />
              Read Documentation
            </Link>
          </div>
        </div>
        </ScrollReveal>
      </section>
    </div>
  );
}
