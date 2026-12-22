import type { WebProjectItem } from "./webApi";

export type SlideElementType = "heading" | "text" | "badge" | "card" | "stat" | "qr" | "line";

export interface SlideElement {
  id: string;
  type: SlideElementType;
  x: number; // % of slide width (0..100)
  y: number; // % of slide height (0..100)
  w: number; // % of slide width
  h: number; // % of slide height
  text: string;
  subtext?: string;
  fontSize?: number; // base px on 960x540 canvas
  bold?: boolean;
  align?: "left" | "center" | "right";
  accentBar?: "top" | "left" | "none";
}

export interface DeckSlide {
  id: string;
  title: string;
  layout: "title" | "content" | "cards" | "architecture" | "demo" | "closing";
  elements: SlideElement[];
}

export type DeckThemeId = "mint" | "academic" | "navy" | "ivory";

export interface DeckTheme {
  id: DeckThemeId;
  label: string;
  bg: string;
  bgGlow: string;
  gridDot: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  text: string;
  muted: string;
}

export const DECK_THEMES: Record<DeckThemeId, DeckTheme> = {
  mint: {
    id: "mint",
    label: "Mint Executive",
    bg: "#080B0D",
    bgGlow: "rgba(185, 244, 213, 0.14)",
    gridDot: "rgba(128, 221, 183, 0.13)",
    surface: "#12171A",
    surfaceAlt: "#162922",
    border: "#2B3633",
    accent: "#B9F4D5",
    accentSoft: "rgba(185, 244, 213, 0.12)",
    accentText: "#080B0D",
    text: "#F4F6F5",
    muted: "#9AA7A2",
  },
  academic: {
    id: "academic",
    label: "Clean Academic",
    bg: "#FFFFFF",
    bgGlow: "rgba(15, 118, 110, 0.08)",
    gridDot: "rgba(15, 118, 110, 0.10)",
    surface: "#F6F8F7",
    surfaceAlt: "#E6F4F1",
    border: "#D2DBD8",
    accent: "#0F766E",
    accentSoft: "rgba(15, 118, 110, 0.10)",
    accentText: "#FFFFFF",
    text: "#0F172A",
    muted: "#475569",
  },
  navy: {
    id: "navy",
    label: "Midnight Navy",
    bg: "#091120",
    bgGlow: "rgba(56, 189, 248, 0.15)",
    gridDot: "rgba(56, 189, 248, 0.12)",
    surface: "#111D33",
    surfaceAlt: "#132B47",
    border: "#243757",
    accent: "#38BDF8",
    accentSoft: "rgba(56, 189, 248, 0.12)",
    accentText: "#062033",
    text: "#F8FAFC",
    muted: "#94A3B8",
  },
  ivory: {
    id: "ivory",
    label: "Minimal Ivory",
    bg: "#FAF8F3",
    bgGlow: "rgba(17, 24, 39, 0.06)",
    gridDot: "rgba(17, 24, 39, 0.08)",
    surface: "#FFFFFF",
    surfaceAlt: "#EFECE3",
    border: "#DBD4C5",
    accent: "#18181B",
    accentSoft: "rgba(24, 24, 27, 0.07)",
    accentText: "#FAF8F3",
    text: "#111827",
    muted: "#52525B",
  },
};

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

function getStoredFiles(projectId: string): Record<string, string> {
  try {
    const raw = localStorage.getItem("cc_browser_web_files_v1");
    if (!raw) return {};
    const all = JSON.parse(raw) as Record<string, Record<string, string>>;
    return all[projectId] ?? {};
  } catch {
    return {};
  }
}

function extractReadmeSections(md: string): {
  summary: string;
  features: string[];
  problem: string;
} {
  const clean = md.replace(/\r\n/g, "\n");
  const lines = clean.split("\n").map((l) => l.trim());

  const paraLines: string[] = [];
  for (const line of lines) {
    if (!line || line.startsWith("#") || line.startsWith("![") || line.startsWith("---") || line.startsWith("```")) {
      if (paraLines.length > 0) break;
      continue;
    }
    paraLines.push(line.replace(/\*\*/g, "").replace(/`/g, ""));
    if (paraLines.join(" ").length > 240) break;
  }
  const summary = paraLines.join(" ").slice(0, 260);

  const features = lines
    .filter((l) => /^[-*]\s+/.test(l))
    .map((l) => l.replace(/^[-*]\s+/, "").replace(/\*\*/g, "").replace(/`/g, "").trim())
    .filter((l) => l.length > 8 && l.length < 105)
    .slice(0, 4);

  let problem = "";
  const probIdx = lines.findIndex((l) => /^#+\s*.*(problem|motivation|why|challenge)/i.test(l));
  if (probIdx >= 0) {
    const chunk: string[] = [];
    for (let i = probIdx + 1; i < lines.length && chunk.length < 4; i++) {
      if (lines[i].startsWith("#")) break;
      if (lines[i]) chunk.push(lines[i].replace(/\*\*/g, "").replace(/`/g, ""));
    }
    problem = chunk.join(" ").slice(0, 260);
  }

  return { summary, features, problem };
}

function detectTechStack(files: Record<string, string>, project: WebProjectItem): {
  languages: string[];
  frameworks: string[];
  hasDatabase: boolean;
  dbLabel: string;
  deps: string[];
} {
  const paths = Object.keys(files);
  const langSet = new Set<string>();
  const fwSet = new Set<string>();
  const depSet = new Set<string>();

  for (const p of paths) {
    const ext = p.split(".").pop()?.toLowerCase() ?? "";
    if (ext === "html" || ext === "htm") langSet.add("HTML5");
    if (ext === "css" || ext === "scss") langSet.add("CSS3");
    if (ext === "js" || ext === "jsx" || ext === "mjs") langSet.add("JavaScript");
    if (ext === "ts" || ext === "tsx") langSet.add("TypeScript");
    if (ext === "py") langSet.add("Python");
    if (ext === "sql") langSet.add("SQL");
    if (ext === "java") langSet.add("Java");
    if (ext === "go") langSet.add("Go");
    if (ext === "rs") langSet.add("Rust");
  }

  const pkgRaw = files["package.json"];
  if (pkgRaw) {
    try {
      const pkg = JSON.parse(pkgRaw) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const allDeps = Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) });
      for (const d of allDeps) {
        if (/^react$/i.test(d)) fwSet.add("React");
        if (/^next$/i.test(d)) fwSet.add("Next.js");
        if (/^vite$/i.test(d)) fwSet.add("Vite");
        if (/^tailwindcss$/i.test(d)) fwSet.add("Tailwind CSS");
        if (/^express$/i.test(d)) fwSet.add("Express");
        if (/^@supabase/i.test(d)) fwSet.add("Supabase");
        if (/^three$/i.test(d)) fwSet.add("Three.js");
        if (/^gsap$/i.test(d)) fwSet.add("GSAP");
        if (/^prisma$/i.test(d)) fwSet.add("Prisma");
        if (/^mongoose$/i.test(d)) fwSet.add("MongoDB");
        depSet.add(d);
      }
    } catch {
      // ignore invalid package.json
    }
  }

  const reqRaw = (files["requirements.txt"] ?? "") + "\n" + (files["pyproject.toml"] ?? "");
  if (/fastapi/i.test(reqRaw)) fwSet.add("FastAPI");
  if (/flask/i.test(reqRaw)) fwSet.add("Flask");
  if (/django/i.test(reqRaw)) fwSet.add("Django");
  if (/pg8000|psycopg2|asyncpg|sqlalchemy/i.test(reqRaw)) fwSet.add("PostgreSQL");
  if (/supabase/i.test(reqRaw)) fwSet.add("Supabase");

  const combinedText = Object.values(files).join("\n").slice(0, 120_000);
  const hasPg = /DATABASE_URL|POSTGRES_URL|pg8000|psycopg2|sqlalchemy|postgresql:\/\//i.test(combinedText);
  const hasSupa = /supabase/i.test(combinedText);
  const hasMongo = /mongodb|mongoose|pymongo/i.test(combinedText);
  const hasDatabase = hasPg || hasSupa || hasMongo;
  const dbLabel = hasSupa
    ? "Supabase PostgreSQL"
    : hasPg
    ? "PostgreSQL"
    : hasMongo
    ? "MongoDB"
    : "Stateless / Client State";

  if (fwSet.size === 0 && project.framework) fwSet.add(project.framework.toUpperCase());
  if (langSet.size === 0 && project.language) langSet.add(project.language.toUpperCase());

  return {
    languages: Array.from(langSet).slice(0, 6),
    frameworks: Array.from(fwSet).slice(0, 6),
    hasDatabase,
    dbLabel,
    deps: Array.from(depSet).slice(0, 8),
  };
}

export function generateProjectDeck(
  project: WebProjectItem,
  authorName: string,
  dbTables: string[] = []
): DeckSlide[] {
  const files = getStoredFiles(project.id);
  const paths = Object.keys(files);
  const readmeKey = paths.find((p) => /^readme\.md$/i.test(p)) ?? "";
  const readme = readmeKey ? extractReadmeSections(files[readmeKey]) : { summary: "", features: [], problem: "" };
  const tech = detectTechStack(files, project);
  const liveUrl = project.production_url || project.preview_url || "";
  const cleanUrl = liveUrl ? liveUrl.replace(/^https?:\/\//, "") : "Deploy to generate live URL";
  const hasFrontend = paths.some((p) => /index\.html$|^frontend\/|^src\/App/i.test(p));
  const hasBackend = paths.some((p) => /\.py$|^backend\/|server\.js$/i.test(p));
  const dateStr = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

  const problemText =
    readme.problem ||
    readme.summary ||
    `${project.name} delivers a fast, cohesive, and production-deployed experience powered by ${tech.frameworks.join(", ") || "modern web standards"}.`;

  const featureItems =
    readme.features.length > 0
      ? readme.features
      : [
          hasFrontend
            ? "Responsive, high-contrast interface tuned for desktop & mobile viewports"
            : "Clean, modular backend service architecture ready to scale",
          hasBackend
            ? "Dedicated server-side API endpoints deployed on Vercel Edge runtime"
            : "Global CDN asset delivery with instant edge caching & HTTPS",
          tech.hasDatabase
            ? `Encrypted persistent data layer powered by ${tech.dbLabel}`
            : "Zero-latency client-side state & interactive visual feedback",
          project.repo_full_name
            ? `Version-controlled GitHub workflow synced with ${project.repo_full_name}`
            : "One-click automated deployment pipeline via Campus Cloud",
        ];

  return [
    // Slide 1: Executive Keynote Title Slide
    {
      id: uid("sl"),
      title: "Title Slide",
      layout: "title",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 12, w: 31, h: 6.5, text: "CAMPUS CLOUD · PROJECT DECK", fontSize: 10, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 24, w: 62, h: 20, text: project.name, fontSize: 54, bold: true },
        { id: uid("el"), type: "line", x: 6, y: 46, w: 12, h: 0.9, text: "" },
        {
          id: uid("el"),
          type: "text",
          x: 6,
          y: 50,
          w: 56,
          h: 18,
          text: readme.summary || `A production-grade ${tech.frameworks.join(" + ") || "web"} application built, versioned, and launched on Campus Cloud.`,
          fontSize: 16,
        },
        // Right Spotlight Card
        {
          id: uid("el"),
          type: "card",
          x: 68,
          y: 19,
          w: 26,
          h: 46,
          text: `${tech.frameworks.slice(0, 3).join(" · ") || "Modern Web"}\n\n${paths.length} Source Files\n${tech.languages.length} Languages\n${tech.hasDatabase ? tech.dbLabel : "Static Edge"}`,
          subtext: "PROJECT SNAPSHOT",
          fontSize: 13,
          accentBar: "top",
        },
        // Bottom 3-Column Metadata Strip
        {
          id: uid("el"),
          type: "stat",
          x: 6,
          y: 74,
          w: 27,
          h: 16,
          text: authorName || "Project Builder",
          subtext: "PRESENTED BY",
          fontSize: 15,
          bold: true,
          accentBar: "top",
        },
        {
          id: uid("el"),
          type: "stat",
          x: 36,
          y: 74,
          w: 28,
          h: 16,
          text: dateStr,
          subtext: "DATE",
          fontSize: 15,
          bold: true,
          accentBar: "top",
        },
        {
          id: uid("el"),
          type: "stat",
          x: 67,
          y: 74,
          w: 27,
          h: 16,
          text: project.production_url ? "LIVE ON EDGE" : "IN PROGRESS",
          subtext: "STATUS",
          fontSize: 14,
          bold: true,
          accentBar: "top",
        },
      ],
    },

    // Slide 2: Problem Statement
    {
      id: uid("sl"),
      title: "Problem Statement",
      layout: "content",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 10, w: 22, h: 5.8, text: "01 · PROBLEM", fontSize: 10, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 18, w: 86, h: 11, text: "The Problem We Solve", fontSize: 36, bold: true },
        { id: uid("el"), type: "line", x: 6, y: 30, w: 10, h: 0.8, text: "" },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 35,
          w: 88,
          h: 26,
          text: problemText,
          subtext: "CORE CHALLENGE",
          fontSize: 17,
          accentBar: "left",
        },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 66,
          w: 42,
          h: 22,
          text: "Replace fragmented tooling & manual setup with a unified, reliable user experience.",
          subtext: "TARGET AUDIENCE",
          fontSize: 14,
          accentBar: "top",
        },
        {
          id: uid("el"),
          type: "card",
          x: 52,
          y: 66,
          w: 42,
          h: 22,
          text: `Ship a live, accessible production app structured cleanly across ${paths.length} source files.`,
          subtext: "OBJECTIVE",
          fontSize: 14,
          accentBar: "top",
        },
      ],
    },

    // Slide 3: Key Features (2x2 Bento Grid)
    {
      id: uid("sl"),
      title: "Key Features",
      layout: "cards",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 10, w: 22, h: 5.8, text: "02 · SOLUTION", fontSize: 10, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 18, w: 88, h: 11, text: "Proposed Solution & Highlights", fontSize: 36, bold: true },
        { id: uid("el"), type: "line", x: 6, y: 30, w: 10, h: 0.8, text: "" },
        ...featureItems.slice(0, 4).map((feat, i) => ({
          id: uid("el"),
          type: "card" as const,
          x: i % 2 === 0 ? 6 : 52,
          y: i < 2 ? 36 : 64,
          w: 42,
          h: 23,
          text: feat,
          subtext: `0${i + 1} · KEY CAPABILITY`,
          fontSize: 14,
          accentBar: "left" as const,
        })),
      ],
    },

    // Slide 4: Tech Stack (3 Pillars)
    {
      id: uid("sl"),
      title: "Tech Stack",
      layout: "cards",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 10, w: 24, h: 5.8, text: "03 · TECH STACK", fontSize: 10, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 18, w: 88, h: 11, text: "Technology Stack", fontSize: 36, bold: true },
        { id: uid("el"), type: "line", x: 6, y: 30, w: 10, h: 0.8, text: "" },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 36,
          w: 28,
          h: 49,
          text: tech.languages.length > 0 ? tech.languages.map((l) => `▸  ${l}`).join("\n\n") : "▸  HTML5\n\n▸  CSS3\n\n▸  JavaScript",
          subtext: "LANGUAGES",
          fontSize: 15,
          accentBar: "top",
        },
        {
          id: uid("el"),
          type: "card",
          x: 36,
          y: 36,
          w: 28,
          h: 49,
          text: tech.frameworks.length > 0 ? tech.frameworks.map((f) => `▸  ${f}`).join("\n\n") : "▸  Modern Web",
          subtext: "FRAMEWORKS & LIBS",
          fontSize: 15,
          accentBar: "top",
        },
        {
          id: uid("el"),
          type: "card",
          x: 66,
          y: 36,
          w: 28,
          h: 49,
          text: `▸  ${tech.dbLabel}\n\n▸  Vercel Edge CDN\n\n▸  GitHub Sync\n\n▸  Campus Cloud`,
          subtext: "INFRASTRUCTURE",
          fontSize: 15,
          accentBar: "top",
        },
      ],
    },

    // Slide 5: System Architecture (Visual Layered Pipeline)
    {
      id: uid("sl"),
      title: "Architecture",
      layout: "architecture",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 10, w: 26, h: 5.8, text: "04 · ARCHITECTURE", fontSize: 10, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 18, w: 88, h: 11, text: "System Architecture", fontSize: 36, bold: true },
        { id: uid("el"), type: "line", x: 6, y: 30, w: 10, h: 0.8, text: "" },
        { id: uid("el"), type: "card", x: 6, y: 40, w: 19.5, h: 25, text: "Browser Client\n\nResponsive UI\n& Interactions", subtext: "01 · CLIENT", fontSize: 13, align: "center", accentBar: "top" },
        { id: uid("el"), type: "heading", x: 25.8, y: 49, w: 3, h: 8, text: "→", fontSize: 22, align: "center", bold: true },
        { id: uid("el"), type: "card", x: 29, y: 40, w: 19.5, h: 25, text: hasBackend ? "API / Serverless\n\nBusiness Logic\n& Routing" : "Edge CDN\n\nHTML, CSS, JS\n& Media Assets", subtext: "02 · RUNTIME", fontSize: 13, align: "center", accentBar: "top" },
        { id: uid("el"), type: "heading", x: 48.8, y: 49, w: 3, h: 8, text: "→", fontSize: 22, align: "center", bold: true },
        { id: uid("el"), type: "card", x: 52, y: 40, w: 19.5, h: 25, text: tech.hasDatabase ? `${tech.dbLabel}\n\nEncrypted Storage\n& Queries` : "Client State\n\nLocal Storage\n& Fast Cache", subtext: "03 · DATA", fontSize: 13, align: "center", accentBar: "top" },
        { id: uid("el"), type: "heading", x: 71.8, y: 49, w: 3, h: 8, text: "→", fontSize: 22, align: "center", bold: true },
        { id: uid("el"), type: "card", x: 75, y: 40, w: 19, h: 25, text: "Vercel Global\n\nSSL Production\nEdge Network", subtext: "04 · HOSTING", fontSize: 13, align: "center", accentBar: "top" },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 72,
          w: 88,
          h: 13,
          text: `HTTPS Request   →   ${hasBackend ? "Serverless API (/api/*)" : "Global Edge Cache"}   →   ${tech.dbLabel}   →   Live Response`,
          fontSize: 13,
          align: "center",
          accentBar: "left",
        },
      ],
    },

    // Slide 6: Data & Workspace Metrics
    {
      id: uid("sl"),
      title: "Data & Metrics",
      layout: "cards",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 10, w: 28, h: 5.8, text: "05 · DATA & METRICS", fontSize: 10, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 18, w: 88, h: 11, text: "Project & Database Metrics", fontSize: 36, bold: true },
        { id: uid("el"), type: "line", x: 6, y: 30, w: 10, h: 0.8, text: "" },
        { id: uid("el"), type: "stat", x: 6, y: 37, w: 28, h: 22, text: String(paths.length), subtext: "SOURCE FILES", fontSize: 38, bold: true, accentBar: "top" },
        { id: uid("el"), type: "stat", x: 36, y: 37, w: 28, h: 22, text: String(tech.languages.length), subtext: "LANGUAGES", fontSize: 38, bold: true, accentBar: "top" },
        { id: uid("el"), type: "stat", x: 66, y: 37, w: 28, h: 22, text: dbTables.length > 0 ? String(dbTables.length) : tech.hasDatabase ? "ACTIVE" : "0", subtext: "DB TABLES", fontSize: dbTables.length > 0 ? 38 : 26, bold: true, accentBar: "top" },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 65,
          w: 88,
          h: 22,
          text:
            dbTables.length > 0
              ? `Connected Tables:  ${dbTables.join("   ·   ")}`
              : tech.hasDatabase
              ? `Engine: ${tech.dbLabel}  —  Connect this project's DB in the Databases tab to auto-import table names.`
              : "Stateless frontend architecture — zero external database overhead for ultra-fast load times.",
          subtext: "DATA LAYER SUMMARY",
          fontSize: 14,
          accentBar: "left",
        },
      ],
    },

    // Slide 7: Live Demo + Real Scannable QR Code!
    {
      id: uid("sl"),
      title: "Live Demo",
      layout: "demo",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 10, w: 24, h: 5.8, text: "06 · LIVE DEMO", fontSize: 10, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 18, w: 58, h: 11, text: "Try It Live Now", fontSize: 36, bold: true },
        { id: uid("el"), type: "line", x: 6, y: 30, w: 10, h: 0.8, text: "" },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 36,
          w: 56,
          h: 20,
          text: cleanUrl,
          subtext: "PRODUCTION HTTPS URL",
          fontSize: 19,
          bold: true,
          accentBar: "left",
        },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 60,
          w: 27,
          h: 24,
          text: project.repo_full_name || "Campus Cloud Workspace",
          subtext: "REPOSITORY",
          fontSize: 13,
          accentBar: "top",
        },
        {
          id: uid("el"),
          type: "card",
          x: 35,
          y: 60,
          w: 27,
          h: 24,
          text: tech.frameworks.join(", ") || project.framework,
          subtext: "RUNTIME",
          fontSize: 13,
          accentBar: "top",
        },
        // Scannable QR Card
        {
          id: uid("el"),
          type: "qr",
          x: 66,
          y: 26,
          w: 28,
          h: 58,
          text: liveUrl || "https://cloudcampuss.vercel.app",
          subtext: "SCAN TO OPEN LIVE",
          fontSize: 11,
        },
      ],
    },

    // Slide 8: Executive Closing Slide
    {
      id: uid("sl"),
      title: "Conclusion",
      layout: "closing",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 10, w: 26, h: 5.8, text: "07 · CONCLUSION", fontSize: 10, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 19, w: 88, h: 12, text: "Roadmap & Key Takeaways", fontSize: 36, bold: true },
        { id: uid("el"), type: "line", x: 6, y: 32, w: 10, h: 0.8, text: "" },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 38,
          w: 28,
          h: 24,
          text: "Expand automated testing & real-time telemetry across deployments.",
          subtext: "NEXT · PHASE 1",
          fontSize: 13,
          accentBar: "top",
        },
        {
          id: uid("el"),
          type: "card",
          x: 36,
          y: 38,
          w: 28,
          h: 24,
          text: "Gather user feedback and iterate rapidly on UI & performance.",
          subtext: "NEXT · PHASE 2",
          fontSize: 13,
          accentBar: "top",
        },
        {
          id: uid("el"),
          type: "card",
          x: 66,
          y: 38,
          w: 28,
          h: 24,
          text: "Scale database capacity and connect custom production domains.",
          subtext: "NEXT · PHASE 3",
          fontSize: 13,
          accentBar: "top",
        },
        {
          id: uid("el"),
          type: "heading",
          x: 6,
          y: 72,
          w: 88,
          h: 11,
          text: "Thank You — Questions?",
          fontSize: 32,
          bold: true,
          align: "center",
        },
        {
          id: uid("el"),
          type: "text",
          x: 6,
          y: 83,
          w: 88,
          h: 7,
          text: `${authorName || "Builder"}  ·  ${cleanUrl}`,
          fontSize: 13,
          align: "center",
        },
      ],
    },
  ];
}
