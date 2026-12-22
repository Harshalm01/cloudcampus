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
      "Learn how CAMPUS CLOUD Online brings coding, real-time collaboration, PostgreSQL, Pitch Decks, Launch Reels, and auto-deployments into one browser workspace.",
    sections: [
      {
        id: "platform-overview",
        title: "One Browser Cloud, Everything Built In",
        paragraphs: [
          "CAMPUS CLOUD is a 100% browser-based cloud studio designed for students, indie builders, and hackathon teams. There is nothing to install on your computer.",
          "Sign in with Google to create blank projects or import repositories, code in 35+ languages with Monaco Web Studio, collaborate in real time with up to 5 members, connect real PostgreSQL databases, generate Pitch Decks, record 15s Launch Reels, and deploy straight to live HTTPS.",
        ],
      },
      {
        id: "key-modules",
        title: "Core Platform Modules",
        paragraphs: [
          "Web Studio: Monaco Editor with 35+ languages, persistent open tabs, responsive device preview, and runnable entry-file detection.",
          "Real-Time Collab: Gmail Accept/Decline invites (max 5 members), Figma-style live mouse cursors, File Lock banners, Activity Feed, Jitsi Voice Huddles, and Live Architecture Sketch.",
          "Databases & Schema ER: Real Supabase PostgreSQL console, mandatory pre-deploy DB env gate, SQL query runner, and visual ER Blueprint drawer.",
          "Launch & Pitch Suite: Keynote-grade Pitch Deck Studio (.PPTX / .PDF export), 15s Cinematic Launch Reel Studio, QR Share Pass, thermal Launch Certificate, and Developer Card Builder.",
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
      "Launch your first live workspace in under 60 seconds from any modern browser or mobile device.",
    sections: [
      {
        id: "online-quickstart",
        title: "Create Your First Project",
        paragraphs: [
          "Open /online/dashboard and sign in with Google. Your account gets an isolated cloud workspace right away.",
          "Click New Project, enter a name, and start coding immediately in a clean blank workspace—or connect GitHub to work with your repositories.",
        ],
      },
      {
        id: "invite-and-ship",
        title: "Collaborate & Deploy Publicly",
        paragraphs: [
          "Open the Members button in Web Studio to invite up to 4 teammates by email. Once they click Accept, they see the exact same code, live deployments, live cursors, and sketchboard.",
          "When you're ready to share, click Deploy Public to ship your app straight to a live HTTPS URL.",
        ],
      },
    ],
  },
  {
    slug: "online",
    path: "/docs/online",
    title: "Online Studio Overview",
    category: "Web Studio",
    summary: "Develop, collaborate, preview, and deploy web projects from any browser.",
    sections: [
      {
        id: "online-scope",
        title: "Capabilities & Workflow",
        paragraphs: [
          "Online Studio works smoothly on laptops, tablets, and phones. Mobile users get slide-over Explorer, Preview, and Tool Drawers with a scrollable Studio Dock.",
          "All project settings, environment variables, deployments, databases, and collaborative rooms are scoped strictly per project.",
        ],
      },
    ],
  },
  {
    slug: "online-studio",
    path: "/docs/online/studio",
    title: "Code Editor & Live Preview",
    category: "Web Studio",
    summary: "Edit in 35+ languages with Monaco Editor, autosave, Run preview, and persistent tabs.",
    sections: [
      {
        id: "studio-workflow",
        title: "Editing & Previewing",
        paragraphs: [
          "Web Studio debounces autosave (850ms) and keeps open tabs persisted in your session so switching tabs never hides the file you were editing.",
          "Clicking Run automatically picks the best runnable entry file (skipping README/markdown files) and renders a live preview with Laptop, Tablet, and Mobile device frames.",
        ],
      },
    ],
  },
  {
    slug: "collab",
    path: "/docs/collab",
    title: "Real-Time Collaboration",
    category: "Collaboration",
    summary: "Invite up to 5 members with live cursors, File Lock protection, Activity Feed, and Voice Huddles.",
    sections: [
      {
        id: "invites-and-roles",
        title: "Inviting Teammates (Max 5)",
        paragraphs: [
          "Only the project Admin can invite new collaborators via the Members button. Invited users receive an email with Accept and Decline buttons.",
          "Once accepted, the member gets full access to view and edit project files, deploy updates, join Huddles, and view the exact same live deployed URL.",
        ],
      },
      {
        id: "live-cursors-and-locks",
        title: "Live Cursors, File Locks & Huddles",
        paragraphs: [
          "Every active collaborator's mouse cursor glides across the studio in real time with their name badge.",
          "If two teammates open the same file, an amber File Lock banner warns both users to coordinate edits. Click Huddle in the top bar to jump into a free Jitsi audio room.",
        ],
      },
    ],
  },
  {
    slug: "sketch",
    path: "/docs/sketch",
    title: "Live Architecture Sketch",
    category: "Collaboration",
    summary: "Draw system diagrams together with zero-glitch conflict-free syncing and Retina sharpness.",
    sections: [
      {
        id: "sketch-sync",
        title: "How Live Sync Works",
        paragraphs: [
          "Open Sketch from the bottom Studio Dock. Strokes use normalized 0..1 coordinates so every diagram lines up cleanly across different screen sizes.",
          "Each stroke has a unique ID and timestamp for conflict-free merging, synced instantly across tabs via BroadcastChannel and across devices via Supabase.",
        ],
      },
    ],
  },
  {
    slug: "databases",
    path: "/docs/databases",
    title: "PostgreSQL & Schema ER",
    category: "Databases",
    summary: "Connect real Supabase PostgreSQL databases, run SQL queries, and inspect visual ER diagrams.",
    sections: [
      {
        id: "postgres-console",
        title: "Connecting & Querying Postgres",
        paragraphs: [
          "Paste your PostgreSQL connection string in Databases or add DATABASE_URL in Env Vars. Campus Cloud filters out internal system tables by default so you see only your app's public tables.",
          "Before deploying, Campus Cloud automatically scans your code for database usage and prompts you to supply required DB environment variables.",
        ],
      },
      {
        id: "schema-blueprint",
        title: "Visual Schema ER Blueprint",
        paragraphs: [
          "Click Schema ER next to Sketch in the Studio Dock to inspect a live entity-relationship diagram of your connected PostgreSQL tables and foreign keys.",
        ],
      },
    ],
  },
  {
    slug: "online-deployments",
    path: "/docs/online/deployments",
    title: "Smart Auto-Deployments",
    category: "Deploy & Launch",
    summary: "Deploy Static, React, Vite, Next.js, Node.js, Python & FastAPI apps directly to live HTTPS.",
    sections: [
      {
        id: "vercel-deploy",
        title: "How Public Deploy Works",
        paragraphs: [
          "Connect a Vercel Personal Access Token in Integrations. Clicking Deploy Public uploads your workspace files, adapts monorepo roots and routing automatically, and streams live build logs until READY.",
          "Static assets, CSS, JS, images, and API/Python entrypoints are wired cleanly so your live HTTPS site renders properly on the very first deploy.",
        ],
      },
      {
        id: "ready-gate",
        title: "Launch Rewards (READY-Only Gate)",
        paragraphs: [
          "QR Share Pass, thermal Launch Certificate, and the 15s Launch Reel Studio unlock strictly after a build reaches READY status.",
        ],
      },
    ],
  },
  {
    slug: "pitch-deck",
    path: "/docs/pitch-deck",
    title: "Pitch Deck Studio",
    category: "Deploy & Launch",
    summary: "Auto-generate editable 8-slide keynote decks from your project and export to .PPTX or .PDF.",
    sections: [
      {
        id: "deck-generation",
        title: "Auto-Scan & Live Editing",
        paragraphs: [
          "Open Pitch Deck from the sidebar to scan your README, tech stack, and live URL into a formal, creative 8-slide presentation.",
          "Click any text box, badge, stat, or QR code to edit, restyle, drag, duplicate, or delete. Export directly to real PowerPoint (.PPTX) or printable .PDF.",
        ],
      },
    ],
  },
  {
    slug: "launch-reel",
    path: "/docs/launch-reel",
    title: "15s Launch Reel Studio",
    category: "Deploy & Launch",
    summary: "Create cinematic 15-second launch videos featuring your real deployed website.",
    sections: [
      {
        id: "reel-capture",
        title: "Capture, Preview & Export",
        paragraphs: [
          "After a successful deploy, open the Launch Reel button in the Studio Dock. An animated pre-play loader captures your real landing page cleanly before playback begins.",
          "You can re-capture, upload a custom screenshot, discard screenshots, switch between 16:9 and 9:16 ratios, and export a 30fps .WEBM video ready to share.",
        ],
      },
    ],
  },
  {
    slug: "online-github",
    path: "/docs/online/github",
    title: "GitHub Actions & Heatmaps",
    category: "Integrations",
    summary: "Push code, switch repos, create branches, view commit graphs, and track contributions.",
    sections: [
      {
        id: "github-token",
        title: "Connecting GitHub",
        paragraphs: [
          "Add a GitHub Personal Access Token under Integrations with repo / Contents Read & Write permissions.",
          "Inside Web Studio, open GitHub Actions to push updates, switch repositories, create branches from the default branch, and open Commit History & Graph.",
        ],
      },
    ],
  },
  {
    slug: "troubleshooting",
    path: "/docs/troubleshooting",
    title: "Troubleshooting",
    category: "Support",
    summary: "Quick answers for collaboration syncing, deployment previews, and database connections.",
    sections: [
      {
        id: "sketch-or-cursor-sync",
        title: "Teammate sketch or cursor isn't showing",
        paragraphs: [
          "Confirm both browser windows are viewing the exact same shared project and show Members 2/5 or higher in the top bar.",
          "Wait ~1 second when testing across different browser profiles or devices so cloud sync completes.",
        ],
      },
      {
        id: "reel-login-capture",
        title: "Launch Reel captures a login screen",
        paragraphs: [
          "If your Vercel team has SSO Deployment Protection enabled, Campus Cloud clears it automatically on new deploys. Click Re-Capture or upload a custom screenshot inside the Launch Reel modal.",
        ],
      },
    ],
  },
  {
    slug: "faq",
    path: "/docs/faq",
    title: "Frequently Asked Questions",
    category: "Support",
    summary: "Common questions about pricing, collaboration limits, and mobile support.",
    sections: [
      {
        id: "is-it-free",
        title: "Is CAMPUS CLOUD free?",
        paragraphs: [
          "Yes. CAMPUS CLOUD Online is built with free-tier infrastructure and zero mandatory subscription fees.",
        ],
      },
      {
        id: "mobile-support",
        title: "Does it work on mobile phones?",
        paragraphs: [
          "Yes. The landing page, documentation portal, sidebar navigation, Web Studio Explorer/Preview/Drawers, Studio Dock, and Pitch Deck Studio are all responsive on mobile browsers.",
        ],
      },
    ],
  },
];
