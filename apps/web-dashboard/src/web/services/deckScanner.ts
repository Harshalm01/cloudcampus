import type { WebProjectItem } from "./webApi";

export type SlideElementType = "heading" | "text" | "badge" | "card" | "stat";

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
  surface: string;
  border: string;
  accent: string;
  accentText: string;
  text: string;
  muted: string;
}

export const DECK_THEMES: Record<DeckThemeId, DeckTheme> = {
  mint: {
    id: "mint",
    label: "Mint Executive",
    bg: "#090B0C",
    surface: "#14181A",
    border: "#303735",
    accent: "#B9F4D5",
    accentText: "#090B0C",
    text: "#F4F5F2",
    muted: "#A4AAA7",
  },
  academic: {
    id: "academic",
    label: "Clean Academic",
    bg: "#FFFFFF",
    surface: "#F3F5F4",
    border: "#D4DAD7",
    accent: "#0F766E",
    accentText: "#FFFFFF",
    text: "#0F172A",
    muted: "#475569",
  },
  navy: {
    id: "navy",
    label: "Midnight Navy",
    bg: "#0B1220",
    surface: "#131E35",
    border: "#263654",
    accent: "#38BDF8",
    accentText: "#082F49",
    text: "#F8FAFC",
    muted: "#94A3B8",
  },
  ivory: {
    id: "ivory",
    label: "Minimal Ivory",
    bg: "#FAF9F6",
    surface: "#EFECE4",
    border: "#D7D1C3",
    accent: "#1F2937",
    accentText: "#FAF9F6",
    text: "#111827",
    muted: "#4B5563",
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

  // Extract first descriptive paragraph
  const paraLines: string[] = [];
  for (const line of lines) {
    if (!line || line.startsWith("#") || line.startsWith("![") || line.startsWith("---") || line.startsWith("```")) {
      if (paraLines.length > 0) break;
      continue;
    }
    paraLines.push(line.replace(/\*\*/g, "").replace(/`/g, ""));
    if (paraLines.join(" ").length > 260) break;
  }
  const summary = paraLines.join(" ").slice(0, 280);

  // Extract bullet points as features
  const features = lines
    .filter((l) => /^[-*]\s+/.test(l))
    .map((l) => l.replace(/^[-*]\s+/, "").replace(/\*\*/g, "").replace(/`/g, "").trim())
    .filter((l) => l.length > 8 && l.length < 110)
    .slice(0, 4);

  // Look for problem section
  let problem = "";
  const probIdx = lines.findIndex((l) => /^#+\s*.*(problem|motivation|why|challenge)/i.test(l));
  if (probIdx >= 0) {
    const chunk: string[] = [];
    for (let i = probIdx + 1; i < lines.length && chunk.length < 4; i++) {
      if (lines[i].startsWith("#")) break;
      if (lines[i]) chunk.push(lines[i].replace(/\*\*/g, "").replace(/`/g, ""));
    }
    problem = chunk.join(" ").slice(0, 280);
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
    : "Stateless / Client Storage";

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
  const liveUrl = project.production_url || project.preview_url || "Not deployed yet";
  const cleanUrl = liveUrl.replace(/^https?:\/\//, "");
  const hasFrontend = paths.some((p) => /index\.html$|^frontend\/|^src\/App/i.test(p));
  const hasBackend = paths.some((p) => /\.py$|^backend\/|server\.js$/i.test(p));
  const dateStr = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

  const problemText =
    readme.problem ||
    readme.summary ||
    `${project.name} addresses the need for a fast, modern, and reliably deployed web solution built on ${tech.frameworks.join(", ") || "modern web technologies"}.`;

  const featureItems =
    readme.features.length > 0
      ? readme.features
      : [
          hasFrontend ? "Responsive user interface built for desktop & mobile screens" : "Clean, modular backend service architecture",
          hasBackend ? "Dedicated server-side API endpoints deployed on Vercel Edge" : "Fast static asset delivery with global edge caching",
          tech.hasDatabase ? `Persistent data layer powered by ${tech.dbLabel}` : "Lightweight zero-latency client-side state handling",
          project.repo_full_name ? `Version-controlled workflow synced with GitHub (${project.repo_full_name})` : "One-click deployment pipeline via Campus Cloud",
        ];

  return [
    // Slide 1: Title
    {
      id: uid("sl"),
      title: "Title Slide",
      layout: "title",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 12, w: 30, h: 7, text: "CAMPUS CLOUD · PROJECT DECK", fontSize: 11, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 27, w: 86, h: 18, text: project.name, fontSize: 52, bold: true },
        {
          id: uid("el"),
          type: "text",
          x: 6,
          y: 48,
          w: 76,
          h: 16,
          text: readme.summary || `A ${tech.frameworks.join(" + ") || "web"} application built, versioned, and deployed on Campus Cloud.`,
          fontSize: 18,
        },
        {
          id: uid("el"),
          type: "stat",
          x: 6,
          y: 74,
          w: 28,
          h: 15,
          text: authorName || "Project Builder",
          subtext: "PRESENTED BY",
          fontSize: 15,
          bold: true,
        },
        {
          id: uid("el"),
          type: "stat",
          x: 37,
          y: 74,
          w: 30,
          h: 15,
          text: dateStr,
          subtext: "PRESENTATION DATE",
          fontSize: 15,
          bold: true,
        },
        {
          id: uid("el"),
          type: "stat",
          x: 70,
          y: 74,
          w: 24,
          h: 15,
          text: project.production_url ? "LIVE ON EDGE" : "IN PROGRESS",
          subtext: "DEPLOYMENT STATUS",
          fontSize: 14,
          bold: true,
        },
      ],
    },

    // Slide 2: Problem Statement
    {
      id: uid("sl"),
      title: "Problem Statement",
      layout: "content",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 8, w: 24, h: 6, text: "01 · PROBLEM", fontSize: 11, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 17, w: 88, h: 12, text: "Problem Statement", fontSize: 34, bold: true },
        { id: uid("el"), type: "card", x: 6, y: 34, w: 88, h: 28, text: problemText, subtext: "CORE CHALLENGE", fontSize: 17 },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 66,
          w: 42,
          h: 22,
          text: "Eliminate manual deployment friction and fragmented project setup for students & teams.",
          subtext: "TARGET USERS",
          fontSize: 14,
        },
        {
          id: uid("el"),
          type: "card",
          x: 52,
          y: 66,
          w: 42,
          h: 22,
          text: `Deliver a reliable, live-accessible application with ${paths.length} structured source files.`,
          subtext: "PROJECT GOAL",
          fontSize: 14,
        },
      ],
    },

    // Slide 3: Key Features & Solution
    {
      id: uid("sl"),
      title: "Key Features",
      layout: "cards",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 8, w: 24, h: 6, text: "02 · SOLUTION", fontSize: 11, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 17, w: 88, h: 12, text: "Proposed Solution & Features", fontSize: 34, bold: true },
        ...featureItems.slice(0, 4).map((feat, i) => ({
          id: uid("el"),
          type: "card" as const,
          x: i % 2 === 0 ? 6 : 52,
          y: i < 2 ? 35 : 63,
          w: 42,
          h: 23,
          text: feat,
          subtext: `FEATURE 0${i + 1}`,
          fontSize: 15,
        })),
      ],
    },

    // Slide 4: Tech Stack
    {
      id: uid("sl"),
      title: "Tech Stack",
      layout: "cards",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 8, w: 24, h: 6, text: "03 · TECH STACK", fontSize: 11, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 17, w: 88, h: 12, text: "Technology Stack", fontSize: 34, bold: true },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 35,
          w: 28,
          h: 48,
          text: tech.languages.join("\n• ") ? `• ${tech.languages.join("\n• ")}` : "• HTML / CSS / JS",
          subtext: "LANGUAGES",
          fontSize: 15,
        },
        {
          id: uid("el"),
          type: "card",
          x: 36,
          y: 35,
          w: 28,
          h: 48,
          text: tech.frameworks.join("\n• ") ? `• ${tech.frameworks.join("\n• ")}` : "• Web Standards",
          subtext: "FRAMEWORKS",
          fontSize: 15,
        },
        {
          id: uid("el"),
          type: "card",
          x: 66,
          y: 35,
          w: 28,
          h: 48,
          text: `• ${tech.dbLabel}\n• Vercel Edge Network\n• GitHub Version Control\n• Campus Cloud Studio`,
          subtext: "INFRASTRUCTURE",
          fontSize: 15,
        },
      ],
    },

    // Slide 5: System Architecture
    {
      id: uid("sl"),
      title: "Architecture",
      layout: "architecture",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 8, w: 28, h: 6, text: "04 · ARCHITECTURE", fontSize: 11, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 17, w: 88, h: 12, text: "System Architecture", fontSize: 34, bold: true },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 40,
          w: 20,
          h: 24,
          text: "Browser Client\n(Responsive UI)",
          subtext: "LAYER 1",
          fontSize: 14,
          align: "center",
        },
        {
          id: uid("el"),
          type: "card",
          x: 29,
          y: 40,
          w: 20,
          h: 24,
          text: hasBackend ? "API / Serverless\n(Backend Logic)" : "Static CDN Edge\n(HTML/CSS/JS)",
          subtext: "LAYER 2",
          fontSize: 14,
          align: "center",
        },
        {
          id: uid("el"),
          type: "card",
          x: 52,
          y: 40,
          w: 20,
          h: 24,
          text: tech.hasDatabase ? tech.dbLabel : "Browser Storage\n(Client State)",
          subtext: "LAYER 3",
          fontSize: 14,
          align: "center",
        },
        {
          id: uid("el"),
          type: "card",
          x: 75,
          y: 40,
          w: 19,
          h: 24,
          text: "Vercel Global\nProduction Host",
          subtext: "LAYER 4",
          fontSize: 14,
          align: "center",
        },
        {
          id: uid("el"),
          type: "text",
          x: 6,
          y: 72,
          w: 88,
          h: 12,
          text: `Flow: User Request  →  ${hasBackend ? "API Routes (/api/*)" : "Edge CDN"}  →  ${tech.dbLabel}  →  Live HTTPS Response`,
          fontSize: 14,
          align: "center",
        },
      ],
    },

    // Slide 6: Database & Workspace Metrics
    {
      id: uid("sl"),
      title: "Data & Metrics",
      layout: "cards",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 8, w: 30, h: 6, text: "05 · DATA & METRICS", fontSize: 11, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 17, w: 88, h: 12, text: "Database & Project Metrics", fontSize: 34, bold: true },
        { id: uid("el"), type: "stat", x: 6, y: 36, w: 28, h: 20, text: String(paths.length), subtext: "SOURCE FILES", fontSize: 32, bold: true },
        { id: uid("el"), type: "stat", x: 36, y: 36, w: 28, h: 20, text: String(tech.languages.length), subtext: "LANGUAGES", fontSize: 32, bold: true },
        { id: uid("el"), type: "stat", x: 66, y: 36, w: 28, h: 20, text: dbTables.length > 0 ? String(dbTables.length) : tech.hasDatabase ? "LINKED" : "0", subtext: "DB TABLES", fontSize: 28, bold: true },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 63,
          w: 88,
          h: 24,
          text:
            dbTables.length > 0
              ? `Active Tables: ${dbTables.join(", ")}`
              : tech.hasDatabase
              ? `Database Engine: ${tech.dbLabel} (connect in Databases tab to auto-import table names)`
              : "This project runs cleanly without an external database.",
          subtext: "DATA LAYER SUMMARY",
          fontSize: 15,
        },
      ],
    },

    // Slide 7: Live Demo
    {
      id: uid("sl"),
      title: "Live Demo",
      layout: "demo",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 8, w: 24, h: 6, text: "06 · LIVE DEMO", fontSize: 11, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 17, w: 88, h: 12, text: "Live Deployment & Demo", fontSize: 34, bold: true },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 36,
          w: 88,
          h: 22,
          text: project.production_url ? cleanUrl : "Deploy this project to populate your live .vercel.app URL",
          subtext: "PRODUCTION HTTPS URL",
          fontSize: 22,
          bold: true,
          align: "center",
        },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 64,
          w: 42,
          h: 22,
          text: project.repo_full_name || "Local Campus Cloud Workspace",
          subtext: "SOURCE REPOSITORY",
          fontSize: 14,
        },
        {
          id: uid("el"),
          type: "card",
          x: 52,
          y: 64,
          w: 42,
          h: 22,
          text: `Framework: ${tech.frameworks.join(", ") || project.framework}`,
          subtext: "RUNTIME CONFIG",
          fontSize: 14,
        },
      ],
    },

    // Slide 8: Future Scope & Conclusion
    {
      id: uid("sl"),
      title: "Conclusion",
      layout: "closing",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 10, w: 28, h: 6, text: "07 · CONCLUSION", fontSize: 11, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 22, w: 88, h: 14, text: "Conclusion & Future Scope", fontSize: 36, bold: true },
        {
          id: uid("el"),
          type: "card",
          x: 6,
          y: 41,
          w: 88,
          h: 25,
          text: "• Add automated testing & CI/CD preview deployments\n• Expand analytics, monitoring, and user feedback tools\n• Scale database schemas and add custom domain routing",
          subtext: "NEXT MILESTONES",
          fontSize: 15,
        },
        {
          id: uid("el"),
          type: "heading",
          x: 6,
          y: 74,
          w: 88,
          h: 12,
          text: "Thank You — Questions?",
          fontSize: 28,
          bold: true,
          align: "center",
        },
      ],
    },
  ];
}

