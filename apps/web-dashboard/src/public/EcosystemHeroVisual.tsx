import { useEffect, useState, type MouseEvent } from "react";
import { Clapperboard, Database, PenTool, Presentation, Rocket, Users } from "lucide-react";

type FocusNode = "core" | "collab" | "sketch" | "database" | "deploy" | "reel";

const NODE_META: Record<FocusNode, { title: string; detail: string; accent: string }> = {
  core: {
    title: "Online Cloud Studio",
    detail: "Monaco IDE · 35+ languages · zero install",
    accent: "#B9F4D5",
  },
  collab: {
    title: "Real-Time Collab",
    detail: "Up to 5 members · live cursors · Jitsi huddle",
    accent: "#67E8F9",
  },
  sketch: {
    title: "Live Sketchboard",
    detail: "Zero-glitch multi-user architecture drawing",
    accent: "#FCD34D",
  },
  database: {
    title: "Supabase PostgreSQL",
    detail: "Live SQL console + visual ER Blueprint",
    accent: "#80DDB7",
  },
  deploy: {
    title: "Smart Auto-Deploy",
    detail: "Any stack adapted & shipped to live HTTPS",
    accent: "#B9F4D5",
  },
  reel: {
    title: "Launch Studio",
    detail: "15s Reels · Pitch Decks · QR & Certificates",
    accent: "#FCA5A5",
  },
};

export function EcosystemHeroVisual() {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [focus, setFocus] = useState<FocusNode>("core");

  useEffect(() => {
    const nodes: FocusNode[] = ["core", "collab", "sketch", "database", "deploy", "reel"];
    let idx = 0;
    const iv = window.setInterval(() => {
      idx = (idx + 1) % nodes.length;
      setFocus(nodes[idx]);
    }, 3200);
    return () => window.clearInterval(iv);
  }, []);

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -ny * 7, y: nx * 7 });
  };

  const active = NODE_META[focus];

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative w-full max-w-[590px] mx-auto select-none"
      style={{ perspective: "1200px" }}
      aria-label="Interactive animated CAMPUS CLOUD Online Workspace preview"
    >
      {/* Ambient pulsing glow behind visual */}
      <div
        className="pointer-events-none absolute -inset-6 rounded-full bg-[#80DDB7]/12 blur-[70px] lp-pulse-scale"
        aria-hidden="true"
      />

      <div
        className="relative transition-transform duration-200 ease-out"
        style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
      >
        {/* Main Live Studio Window Card */}
        <div className="rounded-2xl border border-[#303735] bg-[#0E1214]/95 backdrop-blur-xl shadow-[0_30px_80px_-20px_rgba(0,0,0,0.85)] overflow-hidden lp-border-glow">
          {/* Top Window Bar */}
          <div className="h-10 px-4 border-b border-[#303735]/80 bg-[#121619] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FCA5A5]/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#FCD34D]/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#B9F4D5]/90" />
              <span className="ml-2 font-mono text-[10px] text-[#727B77] hidden sm:inline">
                cloudcampuss.vercel.app/online/studio
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#162922] border border-[#80DDB7]/40 font-mono text-[9px] text-[#B9F4D5]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#B9F4D5] animate-pulse" />
                3 LIVE
              </span>
            </div>
          </div>

          {/* Interactive Code + Cursors Stage */}
          <div className="relative p-4 sm:p-5 h-[280px] sm:h-[310px] overflow-hidden bg-[#090B0C]">
            {/* Moving scanline shimmer */}
            <div
              className="pointer-events-none absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-[#B9F4D5]/6 to-transparent lp-scanline"
              aria-hidden="true"
            />

            {/* Subtle grid background */}
            <div className="absolute inset-0 cc-auth-grid opacity-30 pointer-events-none" />

            {/* Live animated code lines */}
            <div className="relative font-mono text-[11px] sm:text-xs space-y-2 leading-relaxed">
              <div className="flex gap-3">
                <span className="text-[#4E5754] select-none w-4">1</span>
                <span>
                  <span className="text-[#67E8F9]">import</span>{" "}
                  <span className="text-[#F4F5F2]">{"{ CampusCloud }"}</span>{" "}
                  <span className="text-[#67E8F9]">from</span>{" "}
                  <span className="text-[#B9F4D5]">&quot;@campuscloud/studio&quot;</span>
                </span>
              </div>
              <div className="flex gap-3">
                <span className="text-[#4E5754] select-none w-4">2</span>
                <span className="text-[#727B77]">// Collaborate · Sketch · Query · Ship</span>
              </div>
              <div className="flex gap-3">
                <span className="text-[#4E5754] select-none w-4">3</span>
                <span>
                  <span className="text-[#67E8F9]">const</span>{" "}
                  <span className="text-[#FCD34D]">app</span>{" "}
                  <span className="text-[#A4AAA7]">=</span>{" "}
                  <span className="text-[#B9F4D5]">CampusCloud.create</span>
                  <span className="text-[#F4F5F2]">({"{"}</span>
                </span>
              </div>
              <div className="flex gap-3">
                <span className="text-[#4E5754] select-none w-4">4</span>
                <span className="pl-4">
                  <span className="text-[#A4AAA7]">collab:</span>{" "}
                  <span className="text-[#B9F4D5]">&quot;5 members · live cursors&quot;</span>,
                </span>
              </div>
              <div className="flex gap-3">
                <span className="text-[#4E5754] select-none w-4">5</span>
                <span className="pl-4">
                  <span className="text-[#A4AAA7]">database:</span>{" "}
                  <span className="text-[#80DDB7]">&quot;PostgreSQL + ER Blueprint&quot;</span>,
                </span>
              </div>
              <div className="flex gap-3">
                <span className="text-[#4E5754] select-none w-4">6</span>
                <span className="pl-4">
                  <span className="text-[#A4AAA7]">pitchDeck:</span>{" "}
                  <span className="text-[#FCA5A5]">&quot;Auto PPTX &amp; PDF export&quot;</span>,
                </span>
              </div>
              <div className="flex gap-3">
                <span className="text-[#4E5754] select-none w-4">7</span>
                <span className="pl-4">
                  <span className="text-[#A4AAA7]">deploy:</span>{" "}
                  <span className="text-[#67E8F9]">&quot;any stack → live HTTPS&quot;</span>,
                </span>
              </div>
              <div className="flex gap-3">
                <span className="text-[#4E5754] select-none w-4">8</span>
                <span className="text-[#F4F5F2]">{"})"}</span>
              </div>
            </div>

            {/* Animated SVG mini architecture sketch inside preview */}
            <svg
              viewBox="0 0 220 90"
              className="absolute bottom-3 right-3 w-36 sm:w-44 h-16 sm:h-20 rounded-xl border border-[#303735]/80 bg-[#0D1012]/90 p-1.5 opacity-95"
              onMouseEnter={() => setFocus("sketch")}
            >
              <path
                d="M18 60 Q55 18, 95 45 T195 28"
                fill="none"
                stroke="#B9F4D5"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray="6 6"
                className="lp-orbit-dash"
              />
              <circle cx="18" cy="60" r="4" fill="#67E8F9" />
              <circle cx="95" cy="45" r="4" fill="#FCD34D" />
              <circle cx="195" cy="28" r="4" fill="#B9F4D5" />
            </svg>

            {/* Animated Live Collaborator Cursor A */}
            <div className="pointer-events-none absolute top-[44%] left-[48%] lp-cursor-a flex items-start gap-1">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                <path
                  d="M1 1L6.2 14L8.4 8.4L14 6.2L1 1Z"
                  fill="#B9F4D5"
                  stroke="#090B0C"
                  strokeWidth="1.2"
                />
              </svg>
              <span className="mt-2 px-1.5 py-0.5 rounded bg-[#B9F4D5] text-[#090B0C] font-mono text-[9px] font-bold shadow-lg">
                Aarav
              </span>
            </div>

            {/* Animated Live Collaborator Cursor B */}
            <div className="pointer-events-none absolute top-[62%] left-[24%] lp-cursor-b flex items-start gap-1">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                <path
                  d="M1 1L6.2 14L8.4 8.4L14 6.2L1 1Z"
                  fill="#67E8F9"
                  stroke="#090B0C"
                  strokeWidth="1.2"
                />
              </svg>
              <span className="mt-2 px-1.5 py-0.5 rounded bg-[#67E8F9] text-[#090B0C] font-mono text-[9px] font-bold shadow-lg">
                Diya
              </span>
            </div>
          </div>

          {/* Bottom Interactive Dock Bar */}
          <div className="px-4 py-2.5 border-t border-[#303735]/80 bg-[#0D1012] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0 animate-pulse"
                style={{ backgroundColor: active.accent }}
              />
              <span className="font-mono font-semibold text-[#F4F5F2] truncate">{active.title}</span>
              <span className="text-[#303735] hidden sm:inline">·</span>
              <span className="text-[#A4AAA7] text-[11px] truncate hidden sm:inline">{active.detail}</span>
            </div>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[#162922] border border-[#80DDB7]/30 text-[#B9F4D5]">
              READY
            </span>
          </div>
        </div>

        {/* Floating Satellite Chips */}
        <button
          type="button"
          onMouseEnter={() => setFocus("collab")}
          onClick={() => setFocus("collab")}
          className="hidden sm:flex absolute -top-5 -right-4 lp-float-slow items-center gap-2 px-3 py-2 rounded-xl border border-[#303735] bg-[#111416]/95 backdrop-blur-md shadow-xl text-xs hover:border-[#67E8F9]/60 transition-colors cursor-pointer"
        >
          <Users className="w-3.5 h-3.5 text-[#67E8F9]" />
          <span className="font-mono text-[11px] text-[#F4F5F2]">Members 5/5</span>
        </button>

        <button
          type="button"
          onMouseEnter={() => setFocus("database")}
          onClick={() => setFocus("database")}
          className="hidden sm:flex absolute -left-5 top-1/2 -translate-y-1/2 lp-float-med items-center gap-2 px-3 py-2 rounded-xl border border-[#303735] bg-[#111416]/95 backdrop-blur-md shadow-xl text-xs hover:border-[#80DDB7]/60 transition-colors cursor-pointer"
        >
          <Database className="w-3.5 h-3.5 text-[#80DDB7]" />
          <span className="font-mono text-[11px] text-[#F4F5F2]">Postgres ER</span>
        </button>

        <button
          type="button"
          onMouseEnter={() => setFocus("reel")}
          onClick={() => setFocus("reel")}
          className="hidden sm:flex absolute -bottom-4 -left-3 lp-float-fast items-center gap-2 px-3 py-2 rounded-xl border border-[#303735] bg-[#111416]/95 backdrop-blur-md shadow-xl text-xs hover:border-[#FCA5A5]/60 transition-colors cursor-pointer"
        >
          <Clapperboard className="w-3.5 h-3.5 text-[#FCA5A5]" />
          <span className="font-mono text-[11px] text-[#F4F5F2]">15s Launch Reel</span>
        </button>

        <button
          type="button"
          onMouseEnter={() => setFocus("deploy")}
          onClick={() => setFocus("deploy")}
          className="hidden sm:flex absolute -bottom-5 right-6 lp-float-slow items-center gap-2 px-3 py-2 rounded-xl border border-[#80DDB7]/40 bg-[#162922]/95 backdrop-blur-md shadow-xl text-xs hover:border-[#B9F4D5] transition-colors cursor-pointer"
        >
          <Rocket className="w-3.5 h-3.5 text-[#B9F4D5]" />
          <span className="font-mono text-[11px] text-[#B9F4D5]">Live Deployed</span>
        </button>

        {/* Compact mobile quick-select row */}
        <div className="sm:hidden mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {[
            { id: "collab" as const, icon: Users, label: "Collab" },
            { id: "sketch" as const, icon: PenTool, label: "Sketch" },
            { id: "database" as const, icon: Database, label: "Postgres" },
            { id: "reel" as const, icon: Clapperboard, label: "Reel" },
            { id: "deploy" as const, icon: Presentation, label: "Pitch" },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = focus === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFocus(item.id)}
                className={`px-3 py-1.5 rounded-full border text-[11px] font-mono inline-flex items-center gap-1.5 shrink-0 transition-all ${
                  isActive
                    ? "border-[#B9F4D5] bg-[#162922] text-[#B9F4D5]"
                    : "border-[#303735] bg-[#111416] text-[#A4AAA7]"
                }`}
              >
                <Icon className="w-3 h-3" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
