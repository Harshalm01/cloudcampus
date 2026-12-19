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
      "Understand how CAMPUS CLOUD unifies a local-first Desktop infrastructure OS and a browser-based Online Studio.",
    sections: [
      {
        id: "ecosystem-overview",
        title: "One Ecosystem, Two Editions",
        paragraphs: [
          "CAMPUS CLOUD separates local hardware infrastructure from browser-native development so each edition is honest about where code executes.",
          "Desktop Edition runs on your Windows 11 PC via the FastAPI Core Agent (127.0.0.1:4310) to manage Docker containers, PostgreSQL 16, Caddy reverse proxy, Cloudflare Quick Tunnels, and backups.",
          "Online Edition runs in the browser for creating projects, importing GitHub repositories, editing in Monaco Web Studio, previewing static apps, and deploying to connected external providers like Vercel.",
        ],
      },
      {
        id: "five-layers",
        title: "5-Layer System Architecture",
        paragraphs: [
          "Layer 1 (Presentation): React 19, TypeScript, Vite, and Tailwind CSS powering the public website, docs portal, Desktop Workstation, and Online Studio.",
          "Layer 2 (Core Control): Python FastAPI Core Agent, SQLAlchemy, SQLite metadata, Argon2id/session auth, and audit logging.",
          "Layer 3 (Infrastructure): Docker Engine (WSL2), BuildKit image builds, non-root containers, and PostgreSQL 16.",
          "Layer 4 (Networking): Caddy reverse proxy (*.localhost), LAN access, and Cloudflare Quick Tunnels.",
          "Layer 5 (Monitoring): Real-time SSE telemetry for CPU, RAM, disk, and network I/O.",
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
      "Start immediately in the browser or launch the local Core Agent on Windows 11.",
    sections: [
      {
        id: "online-quickstart",
        title: "Start with Online Edition",
        paragraphs: [
          "Open /online/dashboard in any modern browser. Create a project from a starter template or connect GitHub to import an existing repository.",
          "When hosted without a remote backend, Online Edition runs in Browser Cloud Mode using browser storage for files and the public GitHub REST API for importing repositories.",
        ],
      },
      {
        id: "desktop-quickstart",
        title: "Start with Desktop Edition",
        paragraphs: [
          "Install the Windows Desktop Launcher from /download, or start the Core Agent directly from the repository root.",
        ],
        code: {
          label: "PowerShell — Start Core Agent",
          content: `.\\.venv\\Scripts\\python.exe -m core.main\n# Listens on http://127.0.0.1:4310`,
        },
      },
    ],
  },
  {
    slug: "desktop",
    path: "/docs/desktop",
    title: "Desktop Edition Overview",
    category: "Desktop Edition",
    summary: "Turn your Windows 11 computer into a personal private developer cloud.",
    sections: [
      {
        id: "how-it-works",
        title: "How Desktop Edition Works",
        paragraphs: [
          "The Desktop Core Agent runs independently in the background. Closing the Desktop window does not stop your running containers, databases, Caddy routes, or Quick Tunnels.",
          "All project files, SQLite metadata, PostgreSQL volumes, logs, and backups remain stored under %LOCALAPPDATA%\\CampusCloud.",
        ],
      },
    ],
  },
  {
    slug: "desktop-installation",
    path: "/docs/desktop/installation",
    title: "Installation",
    category: "Desktop Edition",
    summary: "Install CAMPUS CLOUD Desktop, WSL2, and Docker Engine on Windows 11.",
    sections: [
      {
        id: "installer-steps",
        title: "Run the Windows Setup",
        paragraphs: [
          "Download CampusCloudDesktopSetup.exe from /download. Running it installs CampusCloudDesktop.exe into %LOCALAPPDATA%\\CampusCloud\\Desktop and creates Desktop and Start Menu shortcuts.",
          "On first launch, the Smart Setup & Environment Readiness Engine inspects your system and guides installation of missing mandatory requirements (WSL2 and Container Engine).",
        ],
        code: {
          label: "PowerShell — Manual Core Agent Run",
          content: `.\\.venv\\Scripts\\python.exe -m core.main`,
        },
      },
    ],
  },
  {
    slug: "desktop-requirements",
    path: "/docs/desktop/requirements",
    title: "System Requirements",
    category: "Desktop Edition",
    summary: "Hardware, OS, and runtime prerequisites for local infrastructure.",
    sections: [
      {
        id: "minimum-requirements",
        title: "Minimum Prerequisites",
        paragraphs: [
          "OS: Windows 10 (build 19041+) or Windows 11 (64-bit).",
          "Virtualization: WSL2 enabled (wsl --version >= 2.0) and Docker Desktop with WSL2 backend.",
          "Storage: At least 1 GB free for Core Agent metadata; additional space recommended on D:\\ for Docker images and WSL2 virtual disks.",
          "Runtimes: Python 3.11+ (Core Agent). Node.js 18+, Git, Java JDK, GCC/G++, and cloudflared are optional and detected automatically.",
        ],
      },
    ],
  },
  {
    slug: "desktop-projects",
    path: "/docs/desktop/projects",
    title: "Projects & Build Detection",
    category: "Desktop Edition",
    summary: "Import local folders or GitHub repos and auto-generate Docker builds.",
    sections: [
      {
        id: "supported-frameworks",
        title: "Supported Frameworks",
        paragraphs: [
          "The local Build Engine currently supports Static HTML/CSS/JS, React, Vite, Node.js, Express, Python, and FastAPI.",
          "Select the folder that directly contains package.json, index.html, or your Python entrypoint rather than a parent wrapper folder.",
        ],
      },
    ],
  },
  {
    slug: "desktop-containers",
    path: "/docs/desktop/containers",
    title: "Containers",
    category: "Desktop Edition",
    summary: "Inspect, start, stop, restart, and read logs from local Docker containers.",
    sections: [
      {
        id: "container-safety",
        title: "Security & Isolation",
        paragraphs: [
          "Generated Dockerfiles run as non-root users and never mount the host Docker daemon socket into application containers.",
          "All Docker CLI commands execute with shell=False argument arrays and validated container identifiers.",
        ],
      },
    ],
  },
  {
    slug: "desktop-databases",
    path: "/docs/desktop/databases",
    title: "Databases",
    category: "Desktop Edition",
    summary: "Provision local PostgreSQL 16 instances with persistent volumes.",
    sections: [
      {
        id: "postgres-provisioning",
        title: "PostgreSQL 16 Management",
        paragraphs: [
          "Databases are provisioned only when explicitly requested—no global database is required to run CAMPUS CLOUD.",
          "Generated credentials are encrypted at rest with a local Fernet master key stored in %LOCALAPPDATA%\\CampusCloud\\config\\master.key.",
        ],
      },
    ],
  },
  {
    slug: "desktop-networking",
    path: "/docs/desktop/networking",
    title: "Networking & Public Access",
    category: "Desktop Edition",
    summary: "Configure *.localhost routes, LAN access, and Cloudflare Quick Tunnels.",
    sections: [
      {
        id: "caddy-and-tunnels",
        title: "Caddy Proxy & Quick Tunnels",
        paragraphs: [
          "Caddy routes clean *.localhost hostnames and LAN requests to deployed containers.",
          "Optional Public Access uses Cloudflare Quick Tunnels (cloudflared) forwarding strictly through Caddy. Quick Tunnel URLs (*.trycloudflare.com) are temporary development URLs and never expose the Core Agent (:4310) or database ports.",
        ],
        code: {
          label: "PowerShell — Install cloudflared",
          content: `winget install --id Cloudflare.cloudflared`,
        },
      },
    ],
  },
  {
    slug: "desktop-backup-recovery",
    path: "/docs/desktop/backup-recovery",
    title: "Backup & Recovery",
    category: "Desktop Edition",
    summary: "Create verifiable SHA-256 snapshots of platform metadata and databases.",
    sections: [
      {
        id: "snapshots",
        title: "Local Snapshots",
        paragraphs: [
          "Create hot backups of campuscloud.db and PostgreSQL database dumps from Storage & Backups. Each archive records a SHA-256 checksum for integrity verification before restore.",
        ],
      },
    ],
  },
  {
    slug: "online",
    path: "/docs/online",
    title: "Online Edition Overview",
    category: "Online Edition",
    summary: "Develop and manage web projects directly from any browser.",
    sections: [
      {
        id: "online-scope",
        title: "Capabilities & Scope",
        paragraphs: [
          "Online Edition provides project creation, GitHub repository import, Monaco code editing, live static previews, and external deployment provider integrations.",
          "It never pretends a browser tab can access your local Docker daemon or computer hardware.",
        ],
      },
    ],
  },
  {
    slug: "online-studio",
    path: "/docs/online/studio",
    title: "Web Studio",
    category: "Online Edition",
    summary: "Edit files in Monaco Editor with autosave, Run preview, and live logs.",
    sections: [
      {
        id: "studio-workflow",
        title: "Editing & Previewing",
        paragraphs: [
          "Web Studio debounces autosave (850ms) and only displays Saved after persistence completes.",
          "Static HTML/CSS/JS apps render in the sandboxed in-browser preview. TypeScript/JSX projects (such as Vite/React) require a framework build via Deploy Public (Vercel) or local Docker.",
        ],
      },
    ],
  },
  {
    slug: "online-github",
    path: "/docs/online/github",
    title: "GitHub Integration",
    category: "Online Edition",
    summary: "Connect a GitHub Personal Access Token, search repos, and import.",
    sections: [
      {
        id: "github-token",
        title: "Connecting & Importing",
        paragraphs: [
          "Create a GitHub token with the repo scope (classic) or Contents Read/Write (fine-grained) and connect it under Integrations.",
          "You can filter by keyword or paste a full GitHub URL (e.g. https://github.com/owner/repo) or owner/repo slug to load and import directly.",
        ],
      },
    ],
  },
  {
    slug: "online-deployments",
    path: "/docs/online/deployments",
    title: "Vercel Deployments",
    category: "Online Edition",
    summary: "Deploy Online projects publicly using your own Vercel account.",
    sections: [
      {
        id: "vercel-deploy",
        title: "How Public Deploy Works",
        paragraphs: [
          "Connect a Vercel Personal Access Token in Integrations. Clicking Deploy Public uploads workspace files in parallel to Vercel's /v2/files API, creates a production deployment via /v13/deployments, and polls live build logs until ready or error.",
          "Initial stage support: one-click public deployments currently support Static HTML/CSS/JS, Vite, React, and Next.js. Java servers, custom Dockerfiles, and long-running backends should be deployed locally via Docker or on a Docker-capable host (such as Render).",
          "Hosting limits, build quotas, and pricing are governed by your connected Vercel account.",
        ],
      },
    ],
  },
  {
    slug: "troubleshooting",
    path: "/docs/troubleshooting",
    title: "Troubleshooting",
    category: "Support",
    summary: "Resolve common WSL2, Docker, Nginx, and Git import issues.",
    sections: [
      {
        id: "welcome-to-nginx",
        title: "Deployed app shows 'Welcome to nginx!'",
        paragraphs: [
          "This usually means the selected folder contains a nested subfolder instead of index.html or package.json at the root. Select the inner project directory directly.",
        ],
      },
      {
        id: "git-winerror-32",
        title: "Git import shows [WinError 32] file in use",
        paragraphs: [
          "A previous git clone process may still be holding .git/objects/pack/tmp_pack_*. Wait for the Importing... spinner to finish, avoid double-clicking Import, or close any stuck git.exe processes before retrying.",
        ],
      },
    ],
  },
  {
    slug: "faq",
    path: "/docs/faq",
    title: "Frequently Asked Questions",
    category: "Support",
    summary: "Answers about cost, privacy, offline usage, and Quick Tunnels.",
    sections: [
      {
        id: "is-it-free",
        title: "Is CAMPUS CLOUD free to run?",
        paragraphs: [
          "Yes. Desktop Edition uses open-source local tooling (Python, FastAPI, SQLite, Docker Engine, Caddy, and optional Cloudflare Quick Tunnels) with ₹0 mandatory cloud spend.",
        ],
      },
      {
        id: "are-quick-tunnels-permanent",
        title: "Are Cloudflare Quick Tunnel URLs permanent?",
        paragraphs: [
          "No. *.trycloudflare.com URLs are temporary development/testing URLs generated by cloudflared and change when restarted. They require your PC to stay powered on and connected.",
        ],
      },
    ],
  },
];
