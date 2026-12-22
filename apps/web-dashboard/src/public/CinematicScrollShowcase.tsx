import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  Check,
  Code2,
  GitBranch,
  Headphones,
  Network,
  QrCode,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { ScrollReveal } from "./ScrollMotion";

interface Chapter {
  num: string;
  id: string;
  badge: string;
  title: string;
  accent: string;
  desc: string;
  bullets: string[];
  icon: typeof Code2;
}

const CHAPTERS: Chapter[] = [
  {
    num: "01",
    id: "studio",
    badge: "CODE ENGINE",
    title: "35+ Language Web Studio",
    accent: "#B9F4D5",
    desc: "Write, run, and preview code in a blazing-fast Monaco Editor with persistent tabs, blank workspaces, and automatic entry-file detection.",
    bullets: ["Zero-template blank projects", "Smart runnable file picker", "Desktop, Tablet & Mobile frames"],
    icon: Code2,
  },
  {
    num: "02",
    id: "huddle",
    badge: "LIVE AUDIO",
    title: "Built-In Voice Huddles",
    accent: "#67E8F9",
    desc: "Hop straight into a free team voice room from the studio top bar while debugging, sketching, and pair-programming together.",
    bullets: ["One-click Jitsi audio room", "Scoped per shared project", "Zero external apps needed"],
    icon: Headphones,
  },
  {
    num: "03",
    id: "qr",
    badge: "LAUNCH REWARDS",
    title: "QR Share & Launch Certificate",
    accent: "#80DDB7",
    desc: "Celebrate every successful READY deployment with an animated QR share pass and a replayable thermal Launch Certificate.",
    bullets: ["Strict READY-only unlock gate", "Instant mobile scan preview", "Animated thermal print replay"],
    icon: QrCode,
  },
  {
    num: "04",
    id: "card",
    badge: "IDENTITY",
    title: "Developer Card Builder",
    accent: "#FCD34D",
    desc: "Design, customize, and print your own glowing developer identity card right inside Settings — ready for portfolios and LinkedIn.",
    bullets: ["Thermal printer animation", "Live badge & theme editing", "One-click exportable card"],
    icon: Award,
  },
  {
    num: "05",
    id: "github",
    badge: "GIT WORKFLOW",
    title: "GitHub Actions & Heatmap",
    accent: "#B9F4D5",
    desc: "Push updates, switch repositories, create branches from the default branch, inspect commit graphs, and view live contribution heatmaps.",
    bullets: ["Branch & repo switcher", "Visual commit history graph", "Live contribution heatmap"],
    icon: GitBranch,
  },
  {
    num: "06",
    id: "er",
    badge: "DATABASE MAP",
    title: "Schema ER Blueprint Drawer",
    accent: "#FCA5A5",
    desc: "Inspect your live PostgreSQL tables and foreign-key relationships in an interactive ER blueprint drawer right beside Sketch.",
    bullets: ["Live Supabase schema sync", "App-only table filtering", "Clean side-by-side layout"],
    icon: Network,
  },
];

function ChapterVisual({ id, accent }: { id: string; accent: string }) {
  if (id === "studio") {
    return (
      <div className="w-full max-w-md rounded-2xl border border-[#303735] bg-[#090B0C] overflow-hidden shadow-2xl">
        <div className="h-9 px-3.5 border-b border-[#303735] bg-[#13171A] flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FCA5A5]/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FCD34D]/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#B9F4D5]" />
          </div>
          <span className="font-mono text-[10px] text-[#B9F4D5]">app.py · runner</span>
        </div>
        <div className="p-5 font-mono text-xs space-y-2.5 relative overflow-hidden">
          <div className="lp-scanline absolute inset-x-0 h-12 bg-gradient-to-b from-transparent via-[#B9F4D5]/10 to-transparent pointer-events-none" />
          <div><span className="text-[#67E8F9]">from</span> fastapi <span className="text-[#67E8F9]">import</span> FastAPI</div>
          <div><span className="text-[#FCD34D]">app</span> = FastAPI()</div>
          <div className="pt-1 text-[#727B77]"># 35+ languages detected automatically</div>
          <div><span className="text-[#B9F4D5]">@app.get</span>(<span className="text-[#FCA5A5]">&quot;/api/health&quot;</span>)</div>
          <div><span className="text-[#67E8F9]">def</span> status(): <span className="text-[#67E8F9]">return</span> {"{"}<span className="text-[#B9F4D5]">&quot;live&quot;</span>: True{"}"}</div>
          <div className="pt-3 flex flex-wrap gap-1.5">
            {["TS", "PY", "JS", "SQL", "HTML", "GO", "JAVA"].map((lang, i) => (
              <span
                key={lang}
                className="px-2 py-0.5 rounded-md border border-[#303735] bg-[#13171A] text-[10px] text-[#B9F4D5] animate-pulse"
                style={{ animationDelay: `${i * 180}ms` }}
              >
                {lang}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (id === "huddle") {
    return (
      <div className="w-full max-w-md rounded-2xl border border-[#67E8F9]/35 bg-[#090C0F] p-6 space-y-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-2 font-mono text-xs text-[#67E8F9]">
            <span className="w-2 h-2 rounded-full bg-[#67E8F9] animate-pulse" />
            HUDDLE LIVE · 3 SPEAKING
          </div>
          <span className="px-2 py-0.5 rounded-full bg-[#12252C] border border-[#67E8F9]/40 font-mono text-[10px] text-[#67E8F9]">
            FREE AUDIO
          </span>
        </div>
        <div className="flex items-center justify-center gap-5 py-2">
          {[
            { name: "HM", color: "#B9F4D5" },
            { name: "AR", color: "#67E8F9" },
            { name: "DP", color: "#FCD34D" },
          ].map((u, idx) => (
            <div key={u.name} className="relative flex flex-col items-center gap-2">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center font-display font-bold text-lg text-[#090B0C] lp-float-fast"
                style={{
                  backgroundColor: u.color,
                  boxShadow: `0 0 28px -4px ${u.color}`,
                  animationDelay: `${idx * 240}ms`,
                }}
              >
                {u.name}
              </div>
              <span className="font-mono text-[10px] text-[#A4AAA7]">Active</span>
            </div>
          ))}
        </div>
        <div className="h-12 flex items-end justify-center gap-1.5">
          {[18, 34, 24, 44, 28, 38, 16, 42, 30, 22, 36, 20].map((h, i) => (
            <span
              key={i}
              className="w-2 rounded-full bg-gradient-to-t from-[#67E8F9] to-[#B9F4D5] animate-pulse"
              style={{ height: `${h}px`, animationDelay: `${i * 90}ms` }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (id === "qr") {
    return (
      <div className="w-full max-w-md rounded-2xl border border-[#80DDB7]/40 bg-[#0A0E0D] p-6 shadow-2xl flex flex-col sm:flex-row items-center gap-5">
        <div className="relative w-32 h-32 rounded-xl bg-[#F4F5F2] p-2.5 shrink-0 overflow-hidden shadow-lg">
          <div className="grid grid-cols-7 gap-1 w-full h-full">
            {Array.from({ length: 49 }).map((_, i) => (
              <span
                key={i}
                className={`rounded-[1px] ${(i * 7 + 3) % 3 === 0 || i < 7 || i % 7 === 0 ? "bg-[#090B0C]" : "bg-transparent"}`}
              />
            ))}
          </div>
          <div className="lp-scanline absolute inset-x-0 h-3 bg-[#10B981]/50 shadow-[0_0_12px_#10B981]" />
        </div>
        <div className="space-y-2.5 text-center sm:text-left">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#162922] border border-[#80DDB7]/40 font-mono text-[10px] text-[#B9F4D5]">
            <Sparkles className="w-3 h-3" /> BUILD READY
          </div>
          <div className="font-display text-lg font-bold text-[#F4F5F2]">
            Launch Certificate
          </div>
          <p className="font-mono text-[11px] text-[#A4AAA7]">
            Verified deployment badge + instant scannable QR pass.
          </p>
        </div>
      </div>
    );
  }

  if (id === "card") {
    return (
      <div className="w-full max-w-md flex items-center justify-center">
        <div
          className="relative w-full max-w-[340px] rounded-2xl border border-[#FCD34D]/45 bg-gradient-to-br from-[#14171A] via-[#0D1012] to-[#19160E] p-6 shadow-[0_24px_60px_-15px_rgba(252,211,77,0.3)] lp-float-med overflow-hidden"
        >
          <div className="lp-scanline absolute inset-x-0 h-14 bg-gradient-to-b from-transparent via-[#FCD34D]/12 to-transparent pointer-events-none" />
          <div className="flex items-center justify-between mb-5">
            <span className="font-mono text-[10px] tracking-[0.2em] text-[#FCD34D]">DEV PASS · 2026</span>
            <Award className="w-5 h-5 text-[#FCD34D]" />
          </div>
          <div className="font-display text-2xl font-bold text-[#F4F5F2]">Harshal Mehta</div>
          <div className="font-mono text-xs text-[#A4AAA7] mt-0.5">Full-Stack Cloud Builder</div>
          <div className="mt-5 pt-4 border-t border-[#303735] flex items-center justify-between font-mono text-[10px]">
            <span className="text-[#80DDB7]">● VERIFIED</span>
            <span className="text-[#FCD34D]">THERMAL PRINT READY</span>
          </div>
        </div>
      </div>
    );
  }

  if (id === "github") {
    return (
      <div className="w-full max-w-md rounded-2xl border border-[#303735] bg-[#0A0D0E] p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between font-mono text-xs">
          <span className="inline-flex items-center gap-1.5 text-[#B9F4D5]">
            <GitBranch className="w-3.5 h-3.5" /> main · synced
          </span>
          <span className="text-[#727B77]">Live Heatmap</span>
        </div>
        <div className="grid grid-cols-12 gap-1.5">
          {Array.from({ length: 60 }).map((_, i) => {
            const level = (i * 13 + 7) % 5;
            const bg =
              level === 0
                ? "#14191B"
                : level === 1
                  ? "#163529"
                  : level === 2
                    ? "#1E523D"
                    : level === 3
                      ? "#4BA682"
                      : "#B9F4D5";
            return (
              <span
                key={i}
                className="aspect-square rounded-[3px] animate-pulse"
                style={{ backgroundColor: bg, animationDelay: `${(i % 12) * 110}ms` }}
              />
            );
          })}
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono text-[#A4AAA7]">
          <span>Push · Branch · Graph</span>
          <span className="text-[#B9F4D5]">↗ Connected</span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-[#FCA5A5]/35 bg-[#0A0B0C] p-5 shadow-2xl">
      <svg viewBox="0 0 380 180" className="w-full h-auto">
        <line
          x1="115"
          y1="52"
          x2="190"
          y2="92"
          stroke={accent}
          strokeWidth="2"
          strokeDasharray="5 5"
          className="lp-orbit-dash"
        />
        <line
          x1="190"
          y1="92"
          x2="265"
          y2="52"
          stroke="#B9F4D5"
          strokeWidth="2"
          strokeDasharray="5 5"
          className="lp-orbit-dash"
        />
        <line
          x1="190"
          y1="92"
          x2="265"
          y2="142"
          stroke="#67E8F9"
          strokeWidth="2"
          strokeDasharray="5 5"
          className="lp-orbit-dash"
        />
        {/* Table Nodes */}
        {[
          { x: 18, y: 20, w: 98, h: 62, title: "users", cols: ["id (PK)", "email"] },
          { x: 142, y: 60, w: 98, h: 62, title: "projects", cols: ["id (PK)", "owner_id"] },
          { x: 264, y: 18, w: 98, h: 62, title: "deploys", cols: ["id (PK)", "status"] },
          { x: 264, y: 108, w: 98, h: 62, title: "members", cols: ["user_id", "role"] },
        ].map((t) => (
          <g key={t.title}>
            <rect x={t.x} y={t.y} width={t.w} height={t.h} rx="8" fill="#121619" stroke="#303735" strokeWidth="1.4" />
            <rect x={t.x} y={t.y} width={t.w} height="22" rx="8" fill="#182520" />
            <text x={t.x + 10} y={t.y + 15} fill="#B9F4D5" fontSize="10" fontFamily="monospace" fontWeight="bold">
              {t.title}
            </text>
            <text x={t.x + 10} y={t.y + 39} fill="#A4AAA7" fontSize="9" fontFamily="monospace">
              {t.cols[0]}
            </text>
            <text x={t.x + 10} y={t.y + 53} fill="#727B77" fontSize="9" fontFamily="monospace">
              {t.cols[1]}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function CinematicScrollShowcase() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = el.offsetHeight - window.innerHeight;
      if (total <= 0) return;
      const raw = Math.min(1, Math.max(0, -rect.top / total));
      setProgress(raw);
      const next = Math.min(CHAPTERS.length - 1, Math.floor(raw * CHAPTERS.length));
      setActiveIdx(next);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const current = CHAPTERS[activeIdx];
  const Icon = current.icon;

  const jumpToChapter = (idx: number) => {
    const el = trackRef.current;
    if (!el) {
      setActiveIdx(idx);
      return;
    }
    const total = el.offsetHeight - window.innerHeight;
    const targetTop = el.offsetTop + (idx / CHAPTERS.length) * total + 8;
    window.scrollTo({ top: targetTop, behavior: "smooth" });
  };

  return (
    <section className="relative border-b border-[#303735]/60 bg-[#07090A]">
      {/* Section Header */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 lg:pt-24 pb-8 text-center">
        <ScrollReveal>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#80DDB7] mb-3">
            CINEMATIC FEATURE WALKTHROUGH
          </p>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
            Scroll to reveal what&apos;s{" "}
            <span className="lp-gradient-text">built inside.</span>
          </h2>
          <p className="mt-3 text-sm text-[#A4AAA7] max-w-xl mx-auto">
            Six signature tools engineered into one unified online cloud workspace.
          </p>
        </ScrollReveal>
      </div>

      {/* Desktop Scroll-Pinned Cinematic Stage */}
      <div ref={trackRef} className="hidden lg:block relative h-[420vh]">
        <div className="sticky top-16 h-[calc(100vh-4rem)] flex items-center overflow-hidden">
          {/* Dynamic ambient glow matching active chapter */}
          <div
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[780px] h-[440px] rounded-full blur-[140px] opacity-18 transition-colors duration-700"
            style={{ backgroundColor: current.accent }}
            aria-hidden="true"
          />

          <div className="relative mx-auto max-w-7xl w-full px-8 grid grid-cols-12 gap-10 items-center">
            {/* Left Vertical Progress Rail */}
            <div className="col-span-1 flex flex-col items-center gap-3">
              <div className="relative h-64 w-[2px] rounded-full bg-[#1E2422] overflow-hidden">
                <div
                  className="absolute top-0 inset-x-0 rounded-full transition-all duration-150"
                  style={{
                    height: `${Math.max(12, progress * 100)}%`,
                    backgroundColor: current.accent,
                    boxShadow: `0 0 14px ${current.accent}`,
                  }}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                {CHAPTERS.map((ch, idx) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => jumpToChapter(idx)}
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded transition-all cursor-pointer ${
                      idx === activeIdx
                        ? "text-[#07090A] font-bold scale-110"
                        : "text-[#727B77] hover:text-[#F4F5F2]"
                    }`}
                    style={idx === activeIdx ? { backgroundColor: ch.accent } : undefined}
                  >
                    {ch.num}
                  </button>
                ))}
              </div>
            </div>

            {/* Center Feature Narrative */}
            <div key={current.id} className="col-span-5 space-y-5 lp-reveal">
              <div className="flex items-center gap-3">
                <span
                  className="font-display text-5xl font-bold leading-none opacity-90"
                  style={{ color: current.accent }}
                >
                  {current.num}
                </span>
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#303735] bg-[#111416] font-mono text-[10px] tracking-[0.16em]"
                  style={{ color: current.accent }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {current.badge}
                </span>
              </div>

              <h3 className="font-display text-4xl font-bold tracking-tight text-[#F4F5F2] leading-[1.08]">
                {current.title}
              </h3>

              <p className="text-base text-[#A4AAA7] leading-relaxed">
                {current.desc}
              </p>

              <ul className="space-y-2 pt-1">
                {current.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-2.5 text-sm text-[#F4F5F2]">
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${current.accent}22`, color: current.accent }}
                    >
                      <Check className="w-3 h-3" />
                    </span>
                    {b}
                  </li>
                ))}
              </ul>

              <div className="pt-2 flex items-center gap-3">
                <Link
                  to="/online/dashboard"
                  className="lp-btn-shine px-5 py-2.5 rounded-full font-bold text-xs text-[#07090A] inline-flex items-center gap-1.5"
                  style={{ backgroundColor: current.accent }}
                >
                  Try in Studio <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <span className="font-mono text-[11px] text-[#727B77]">
                  {activeIdx + 1} / {CHAPTERS.length} · keep scrolling
                </span>
              </div>
            </div>

            {/* Right Live Animated Visual Stage */}
            <div key={`vis-${current.id}`} className="col-span-6 flex items-center justify-center lp-reveal">
              <div className="relative w-full flex items-center justify-center p-8 rounded-3xl border border-[#303735]/80 bg-[#0D1012]/90 backdrop-blur-xl shadow-[0_30px_90px_-24px_rgba(0,0,0,0.9)]">
                <ChapterVisual id={current.id} accent={current.accent} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Smooth Vertical Scroll Story */}
      <div className="lg:hidden mx-auto max-w-2xl px-4 sm:px-6 pb-16 space-y-6">
        {CHAPTERS.map((ch, idx) => {
          const ChIcon = ch.icon;
          return (
            <ScrollReveal key={ch.id} variant="up" delayMs={idx * 40}>
              <div className="rounded-2xl border border-[#303735] bg-[#0E1214] p-5 space-y-5 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="font-display text-3xl font-bold" style={{ color: ch.accent }}>
                    {ch.num}
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#303735] bg-[#111416] font-mono text-[10px]"
                    style={{ color: ch.accent }}
                  >
                    <ChIcon className="w-3 h-3" />
                    {ch.badge}
                  </span>
                </div>
                <div className="space-y-2">
                  <h3 className="font-display text-2xl font-bold text-[#F4F5F2]">{ch.title}</h3>
                  <p className="text-sm text-[#A4AAA7] leading-relaxed">{ch.desc}</p>
                </div>
                <div className="flex justify-center">
                  <ChapterVisual id={ch.id} accent={ch.accent} />
                </div>
                <ul className="space-y-1.5 pt-1">
                  {ch.bullets.map((b) => (
                    <li key={b} className="flex items-center gap-2 text-xs text-[#F4F5F2]">
                      <Check className="w-3.5 h-3.5 shrink-0" style={{ color: ch.accent }} />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
            </ScrollReveal>
          );
        })}
      </div>
    </section>
  );
}

