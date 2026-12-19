import { useEffect, useState, type MouseEvent } from "react";

type FocusNode = "core" | "terminal" | "database" | "container" | "monitor" | "analytics";

const NODE_LABELS: Record<FocusNode, { title: string; meta: string }> = {
  core: { title: "CAMPUS CLOUD Core", meta: "Unified local & online control plane" },
  terminal: { title: "Studio IDE & PTY", meta: "Monaco Editor · PowerShell / CMD / Bash" },
  database: { title: "PostgreSQL 16", meta: "Persistent local volumes · encrypted creds" },
  container: { title: "Docker BuildKit", meta: "Non-root isolated app containers" },
  monitor: { title: "Live Telemetry", meta: "Real CPU, RAM, disk & network streams" },
  analytics: { title: "Smart Deployments", meta: "Caddy proxy · Quick Tunnels · Vercel" },
};

export function EcosystemHeroVisual() {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [focus, setFocus] = useState<FocusNode>("core");
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    setReduceMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduceMotion(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reduceMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -ny * 5, y: nx * 5 });
  };

  const active = NODE_LABELS[focus];

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative w-full aspect-[4/3] max-w-[600px] mx-auto select-none"
      style={{ perspective: "1200px" }}
      aria-label="Interactive CAMPUS CLOUD isometric infrastructure visualization"
    >
      <div
        className="relative w-full h-full transition-transform duration-200 ease-out"
        style={{
          transform: reduceMotion
            ? "none"
            : `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
        }}
      >
        <svg
          viewBox="0 0 640 480"
          className="w-full h-full overflow-visible"
          role="img"
          aria-label="Stacked graphite infrastructure core with cloud emblem, database, container, terminal, and monitoring modules"
        >
          {/* Orbit Rings (solid dashed strokes, zero gradients) */}
          <ellipse
            cx="320"
            cy="265"
            rx="245"
            ry="112"
            fill="none"
            stroke="#303735"
            strokeWidth="1.2"
            strokeDasharray="4 6"
          />
          <ellipse
            cx="320"
            cy="265"
            rx="190"
            ry="82"
            fill="none"
            stroke="#303735"
            strokeWidth="1"
          />

          {/* Isometric Outer Base Platform (Layered Graphite) */}
          <g>
            {/* Bottom tier */}
            <polygon
              points="320,175 560,295 320,415 80,295"
              fill="#0D1012"
              stroke="#303735"
              strokeWidth="1.4"
            />
            <polygon
              points="80,295 320,415 320,429 80,309"
              fill="#090B0C"
              stroke="#303735"
              strokeWidth="1.2"
            />
            <polygon
              points="560,295 320,415 320,429 560,309"
              fill="#111416"
              stroke="#303735"
              strokeWidth="1.2"
            />

            {/* Mint edge accent rails */}
            <polyline
              points="100,295 320,405 540,295"
              fill="none"
              stroke="#80DDB7"
              strokeWidth="1.5"
              opacity="0.7"
            />

            {/* Inner elevated platform */}
            <polygon
              points="320,196 510,291 320,386 130,291"
              fill="#14181B"
              stroke="#303735"
              strokeWidth="1.2"
            />
            <polygon
              points="130,291 320,386 320,395 130,300"
              fill="#0D1012"
              stroke="#303735"
              strokeWidth="1"
            />
            <polygon
              points="510,291 320,386 320,395 510,300"
              fill="#191D20"
              stroke="#303735"
              strokeWidth="1"
            />
          </g>

          {/* Back-Left Server Cube */}
          <g className="cursor-pointer" onMouseEnter={() => setFocus("terminal")}>
            <polygon points="245,195 300,222 245,249 190,222" fill="#1F2427" stroke="#303735" strokeWidth="1.2" />
            <polygon points="190,222 245,249 245,305 190,278" fill="#131619" stroke="#303735" strokeWidth="1.2" />
            <polygon points="300,222 245,249 245,305 300,278" fill="#191D20" stroke="#303735" strokeWidth="1.2" />
          </g>

          {/* Back-Right Server Cube */}
          <g className="cursor-pointer" onMouseEnter={() => setFocus("analytics")}>
            <polygon points="395,195 450,222 395,249 340,222" fill="#1F2427" stroke="#303735" strokeWidth="1.2" />
            <polygon points="340,222 395,249 395,305 340,278" fill="#131619" stroke="#303735" strokeWidth="1.2" />
            <polygon points="450,222 395,249 395,305 450,278" fill="#191D20" stroke="#303735" strokeWidth="1.2" />
          </g>

          {/* Front Database Cube */}
          <g className="cursor-pointer" onMouseEnter={() => setFocus("database")}>
            <polygon
              points="270,228 320,253 270,278 220,253"
              fill="#22272A"
              stroke={focus === "database" ? "#B9F4D5" : "#303735"}
              strokeWidth="1.4"
            />
            <polygon
              points="220,253 270,278 270,348 220,323"
              fill="#111416"
              stroke={focus === "database" ? "#B9F4D5" : "#80DDB7"}
              strokeWidth="1.3"
            />
            <polygon
              points="320,253 270,278 270,348 320,323"
              fill="#191D20"
              stroke={focus === "database" ? "#B9F4D5" : "#303735"}
              strokeWidth="1.2"
            />
            {/* Database cylinder icon on front-left face */}
            <g transform="translate(245, 293) skewY(26)">
              <ellipse cx="0" cy="-10" rx="10" ry="4" fill="none" stroke="#B9F4D5" strokeWidth="1.8" />
              <path d="M-10,-10 V2 C-10,5 10,5 10,2 V-10" fill="none" stroke="#B9F4D5" strokeWidth="1.8" />
              <path d="M-10,-4 C-10,-1 10,-1 10,-4" fill="none" stroke="#80DDB7" strokeWidth="1.5" />
            </g>
          </g>

          {/* Front-Right Container Cube */}
          <g className="cursor-pointer" onMouseEnter={() => setFocus("container")}>
            <polygon
              points="370,228 420,253 370,278 320,253"
              fill="#22272A"
              stroke={focus === "container" ? "#B9F4D5" : "#303735"}
              strokeWidth="1.4"
            />
            <polygon
              points="320,253 370,278 370,348 320,323"
              fill="#131619"
              stroke="#303735"
              strokeWidth="1.2"
            />
            <polygon
              points="420,253 370,278 370,348 420,323"
              fill="#1B2023"
              stroke={focus === "container" ? "#B9F4D5" : "#80DDB7"}
              strokeWidth="1.3"
            />
            {/* Status LED ticks */}
            <line x1="335" y1="286" x2="355" y2="296" stroke="#B9F4D5" strokeWidth="2" strokeLinecap="round" />
            <line x1="335" y1="300" x2="355" y2="310" stroke="#303735" strokeWidth="2" strokeLinecap="round" />
            <line x1="335" y1="314" x2="355" y2="324" stroke="#80DDB7" strokeWidth="2" strokeLinecap="round" />
          </g>

          {/* Central Top CAMPUS CLOUD Core Cube */}
          <g className="cursor-pointer" onMouseEnter={() => setFocus("core")}>
            <polygon
              points="320,82 396,120 320,158 244,120"
              fill="#191D20"
              stroke="#B9F4D5"
              strokeWidth="2"
            />
            <polygon
              points="244,120 320,158 320,236 244,198"
              fill="#111416"
              stroke="#80DDB7"
              strokeWidth="1.6"
            />
            <polygon
              points="396,120 320,158 320,236 396,198"
              fill="#1D2226"
              stroke="#B9F4D5"
              strokeWidth="1.6"
            />
            {/* Isometric Cloud Icon on top face */}
            <g transform="translate(320, 120) scale(1.15, 0.65) rotate(-45)">
              <path
                d="M-14,10 H14 C19,10 23,6 23,1 C23,-4 19,-7 14,-8 C13,-14 7,-18 1,-18 C-7,-18 -13,-12 -13,-4 C-18,-3 -22,1 -22,6 C-22,8 -19,10 -14,10 Z"
                fill="none"
                stroke="#B9F4D5"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
            </g>
            {/* Vertical subtle data lines */}
            <line x1="274" y1="154" x2="274" y2="196" stroke="#303735" strokeWidth="1.5" />
            <line x1="296" y1="166" x2="296" y2="208" stroke="#80DDB7" strokeWidth="1.5" opacity="0.6" />
            <line x1="344" y1="166" x2="344" y2="208" stroke="#B9F4D5" strokeWidth="1.5" opacity="0.6" />
            <line x1="366" y1="154" x2="366" y2="196" stroke="#303735" strokeWidth="1.5" />
          </g>

          {/* Connection Lines to Floating Panels */}
          <line x1="172" y1="160" x2="244" y2="132" stroke="#80DDB7" strokeWidth="1" strokeDasharray="3 4" />
          <line x1="462" y1="138" x2="396" y2="120" stroke="#80DDB7" strokeWidth="1" strokeDasharray="3 4" />
          <line x1="505" y1="226" x2="420" y2="253" stroke="#80DDB7" strokeWidth="1" strokeDasharray="3 4" />
          <line x1="448" y1="336" x2="370" y2="338" stroke="#80DDB7" strokeWidth="1" strokeDasharray="3 4" />

          {/* Floating Panel 1: Terminal (Top-Left) */}
          <g
            className="cursor-pointer"
            onMouseEnter={() => setFocus("terminal")}
            transform="translate(86, 126)"
          >
            <rect
              width="86"
              height="68"
              rx="10"
              fill="#111416"
              stroke={focus === "terminal" ? "#B9F4D5" : "#303735"}
              strokeWidth="1.4"
            />
            <circle cx="14" cy="14" r="2.2" fill="#303735" />
            <circle cx="23" cy="14" r="2.2" fill="#303735" />
            <circle cx="32" cy="14" r="2.2" fill="#80DDB7" />
            <path d="M18 32 L28 40 L18 48" fill="none" stroke="#B9F4D5" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="34" y1="48" x2="48" y2="48" stroke="#80DDB7" strokeWidth="2.4" strokeLinecap="round" />
          </g>

          {/* Floating Panel 2: Analytics Bar Chart (Top-Right) */}
          <g
            className="cursor-pointer"
            onMouseEnter={() => setFocus("analytics")}
            transform="translate(462, 86)"
          >
            <rect
              width="88"
              height="64"
              rx="10"
              fill="#111416"
              stroke={focus === "analytics" ? "#B9F4D5" : "#303735"}
              strokeWidth="1.4"
            />
            <rect x="16" y="34" width="8" height="16" rx="2" fill="#303735" />
            <rect x="29" y="24" width="8" height="26" rx="2" fill="#80DDB7" />
            <rect x="42" y="29" width="8" height="21" rx="2" fill="#303735" />
            <rect x="55" y="18" width="8" height="32" rx="2" fill="#B9F4D5" />
            <rect x="68" y="26" width="8" height="24" rx="2" fill="#80DDB7" />
          </g>

          {/* Floating Panel 3: Container Cube (Mid-Right) */}
          <g
            className="cursor-pointer"
            onMouseEnter={() => setFocus("container")}
            transform="translate(505, 178)"
          >
            <rect
              width="72"
              height="68"
              rx="10"
              fill="#111416"
              stroke={focus === "container" ? "#B9F4D5" : "#303735"}
              strokeWidth="1.4"
            />
            <polygon points="36,16 54,26 36,36 18,26" fill="none" stroke="#B9F4D5" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="18,26 36,36 36,54 18,44" fill="none" stroke="#80DDB7" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="54,26 36,36 36,54 54,44" fill="none" stroke="#B9F4D5" strokeWidth="2" strokeLinejoin="round" />
          </g>

          {/* Floating Panel 4: Live Line Chart (Bottom-Right) */}
          <g
            className="cursor-pointer"
            onMouseEnter={() => setFocus("monitor")}
            transform="translate(422, 304)"
          >
            <rect
              width="124"
              height="74"
              rx="10"
              fill="#111416"
              stroke={focus === "monitor" ? "#B9F4D5" : "#303735"}
              strokeWidth="1.4"
            />
            <line x1="14" y1="22" x2="110" y2="22" stroke="#1E2422" strokeWidth="1" />
            <line x1="14" y1="38" x2="110" y2="38" stroke="#1E2422" strokeWidth="1" />
            <line x1="14" y1="54" x2="110" y2="54" stroke="#1E2422" strokeWidth="1" />
            <polyline
              points="16,52 34,42 48,47 68,30 84,36 104,20"
              fill="none"
              stroke="#B9F4D5"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="104" cy="20" r="3" fill="#B9F4D5" />
          </g>
        </svg>

        {/* Bottom subtle interactive node readout */}
        <div className="mt-1 sm:mt-0 sm:absolute sm:bottom-2 sm:left-4 px-3.5 py-2 rounded-lg border border-[#303735] bg-[#111416] flex items-center gap-2.5 text-xs">
          <span className="w-2 h-2 rounded-full bg-[#B9F4D5] shrink-0" />
          <span className="font-mono text-[#F4F5F2] font-medium">{active.title}</span>
          <span className="text-[#303735]">|</span>
          <span className="text-[#A4AAA7] hidden sm:inline">{active.meta}</span>
        </div>
      </div>
    </div>
  );
}
