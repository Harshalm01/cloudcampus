export interface DocSection {
  id: string;
  title: string;
  paragraphs: string[];
  code?: {
    label: string;
    content: string;
  };
}

export interface DocPage {
  slug: string;
  path: string;
  title: string;
  category: string;
  summary: string;
  sections: DocSection[];
}

export const DOC_PAGES: DocPage[] = [
  {
    slug: "index",
    path: "/docs",
    title: "Documentation Overview",
    category: "Core Concepts",
    summary:
      "Understand how CAMPUS CLOUD unifies a local-first Developer OS and a browser-based Online IDE.",
    sections: [
      {
        id: "ecosystem-overview",
        title: "One Brand, Two Editions",
        paragraphs: [
          "CAMPUS CLOUD separates local hardware infrastructure from browser-native development so each mode is honest about where code executes.",
          "Desktop Edition (/desktop/app) connects to the FastAPI Core Agent running on your computer (127.0.0.1:4310) to manage Docker containers, PostgreSQL 16, Caddy routes, and Cloudflare Quick Tunnels.",
          "Online Edition (/online/dashboard) runs completely in the browser with isolated multi-user workspaces, Monaco Web Studio, live sandboxed previews, GitHub import, and Vercel deployments.",
        ],
      },
      {
        id: "five-layers",
        title: "5-Layer System Architecture",
        paragraphs: [
          "Layer 1 (Presentation): React 19 + TypeScript + Vite + Tailwind CSS UI shared across Public Website, Docs, Desktop OS, and Online IDE.",
          "Layer 2 (Core Control): Python FastAPI Core Agent, SQLAlchemy + SQLite metadata, session auth, and audit logging.",
          "Layer 3 (Infrastructure): Docker Engine (WSL2), BuildKit image builds, non-root containers, and PostgreSQL 16.",
          "Layer 4 (Networking): Caddy reverse proxy (*.localhost), LAN access, and Cloudflare Quick Tunnels.",
          "Layer 5 (Monitoring): Real-time SSE telemetry for CPU, RAM, disk, container health, and deployment logs.",
        ],
      },
    ],
  },
  {
    slug: "getting-started",
    path: "/docs/getting-started",
    title: "Getting Started",
    category: "Quickstart",
    summary:
      "Launch CAMPUS CLOUD Online immediately or start the local Core Agent for Desktop Edition.",
    sections: [
      {
        id: "online-quickstart",
        title: "Start in Browser (Online Edition)",
        paragraphs: [
          "Visit /online/dashboard and create an account or sign in. You can start from a template (Static HTML/CSS/JS, Vite, React, Node.js, FastAPI) or import a GitHub repository.",
          "Files autosave to your isolated workspace, preview live in the browser, and can be exported as a ZIP archive or deployed via Vercel.",
        ],
      },
      {
        id: "desktop-quickstart",
        title: "Run Core Agent Locally (Desktop Edition)",
        paragraphs: [
          "On Windows 11, ensure Python 3.11+, Node.js 20+, Git, and Docker Desktop (WSL2 backend) are installed.",
          "Start the Core Agent from the repository root and open /desktop/app in your browser.",
        ],
        code: {
          label: "PowerShell — Start Core Agent",
          content: `.\\.venv\\Scripts\\python.exe -m core.main\n# Core Agent listens on http://127.0.0.1:4310`,
        },
      },
    ],
  },
  {
    slug: "desktop",
    path: "/docs/desktop",
    title: "Desktop Edition & Core Agent",
    category: "Editions",
    summary:
      "Deep dive into local Docker builds, PostgreSQL 16, Caddy proxy, Cloudflare Quick Tunnels, and Local Studio.",
    sections: [
      {
        id: "container-deployments",
        title: "Automated Builds & Containers",
        paragraphs: [
          "When you import a GitHub repository or local folder, the Build Engine detects Static, React, Vite, Node.js, Express, Python, or FastAPI projects and generates a non-root Dockerfile.",
          "Deployed containers never receive access to the host Docker daemon socket.",
        ],
      },
      {
        id: "networking-public-access",
        title: "Caddy Proxy & Cloudflare Quick Tunnels",
        paragraphs: [
          "Caddy routes *.localhost hostnames and LAN requests to running containers. Enabling Public Access starts cloudflared and routes the temporary *.trycloudflare.com HTTPS URL strictly through Caddy—keeping the Core Agent (:4310) and PostgreSQL ports private.",
        ],
        code: {
          label: "PowerShell — Install cloudflared on Windows",
          content: `winget install --id Cloudflare.cloudflared`,
        },
      },
      {
        id: "local-studio",
        title: "CAMPUS CLOUD Studio (Local)",
        paragraphs: [
          "Local Studio provides Monaco Editor, native folder picking, pywinpty PowerShell/CMD terminals, language tooling detection (Python, Node, JDK, GCC/G++), and Git commit/push/pull.",
        ],
      },
    ],
  },
  {
    slug: "online",
    path: "/docs/online",
    title: "Online Edition & Web Studio",
    category: "Editions",
    summary:
      "Use Monaco Web Studio, GitHub repository import, live browser preview, and Vercel deployments.",
    sections: [
      {
        id: "web-studio",
        title: "Browser-Based Web Studio",
        paragraphs: [
          "Web Studio provides a multi-tab Monaco Editor backed by persistent server workspaces, debounced autosave, file/folder creation, search, and ZIP import/export.",
          "Static HTML/CSS/JS projects render in a live sandboxed iframe preview right inside Studio.",
        ],
      },
      {
        id: "github-and-vercel",
        title: "GitHub & Vercel Integrations",
        paragraphs: [
          "Connect your GitHub integration in /online/integrations to import repositories and branches directly into your workspace.",
          "Connect a Vercel token to deploy Online projects through the modular Vercel DeploymentProvider and track deployment status and URLs in /online/deployments.",
        ],
      },
    ],
  },
];

