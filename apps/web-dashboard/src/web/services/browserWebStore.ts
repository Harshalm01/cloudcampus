import type { StudioTreeNode } from "../../studio/services/studioApi";
import type { WebProjectItem } from "./webApi";

const PROJECTS_KEY = "cc_browser_web_projects_v1";
const FILES_KEY = "cc_browser_web_files_v1";
const ENVS_KEY = "cc_browser_web_envs_v1";
const DBS_KEY = "cc_browser_web_dbs_v1";
const INTEGRATIONS_KEY = "cc_browser_web_integrations_v1";
const DEPLOYMENTS_KEY = "cc_browser_web_deployments_v1";

interface BrowserDeployment {
  id: string;
  project_id: string;
  provider: string;
  status: string;
  url: string | null;
  target: string;
  created_at: string;
}

let browserModeActive = false;
const memoryFilesFallback = new Map<string, Record<string, string>>();

export function setBrowserWebMode(active: boolean): void {
  browserModeActive = active;
}

export function isBrowserWebMode(): boolean {
  return browserModeActive;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore quota errors
  }
}

function sha256Simple(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function templateFiles(templateId: string, name: string): Record<string, string> {
  if (templateId === "react" || templateId === "vite") {
    return {
      "index.html": `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>${name}</title>\n</head>\n<body style="background:#0b0b10;color:#f5f3ee;font-family:sans-serif;padding:2rem;">\n  <div id="root"><h1>${name}</h1><p>Running in CAMPUS CLOUD Online Studio.</p></div>\n</body>\n</html>\n`,
      "src/App.tsx": `export default function App() {\n  return (\n    <main>\n      <h1>${name}</h1>\n      <p>Edit this project in CAMPUS CLOUD Online Studio.</p>\n    </main>\n  );\n}\n`,
      "package.json": JSON.stringify(
        { name: name.toLowerCase().replace(/\s+/g, "-"), private: true, version: "0.1.0", scripts: { dev: "vite", build: "vite build" } },
        null,
        2
      ),
    };
  }
  return {
    "index.html": `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>${name}</title>\n  <link rel="stylesheet" href="styles.css" />\n</head>\n<body>\n  <main class="card">\n    <h1>${name}</h1>\n    <p>Built live in CAMPUS CLOUD Online Studio.</p>\n    <button id="btn">Click me</button>\n    <p id="out"></p>\n  </main>\n  <script src="app.js"></script>\n</body>\n</html>\n`,
    "styles.css": `body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #09090d; color: #f5f3ee; font-family: system-ui, sans-serif; }\n.card { padding: 2rem; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); background: #121218; text-align: center; }\nbutton { margin-top: 1rem; padding: 0.5rem 1rem; border-radius: 8px; border: none; background: #34d399; color: #09090d; font-weight: 600; cursor: pointer; }\n`,
    "app.js": `let count = 0;\ndocument.getElementById("btn")?.addEventListener("click", () => {\n  count += 1;\n  const out = document.getElementById("out");\n  if (out) out.textContent = \`Clicks: \${count}\`;\n});\n`,
  };
}

function buildTree(paths: string[]): StudioTreeNode[] {
  const root: StudioTreeNode[] = [];
  for (const fullPath of paths.sort()) {
    const parts = fullPath.split("/").filter(Boolean);
    let level = root;
    let acc = "";
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      acc = acc ? `${acc}/${part}` : part;
      const isFile = i === parts.length - 1;
      let existing = level.find((n) => n.name === part);
      if (!existing) {
        existing = {
          name: part,
          path: acc,
          type: isFile ? "file" : "directory",
          children: isFile ? undefined : [],
        };
        level.push(existing);
      }
      if (!isFile) {
        existing.children = existing.children ?? [];
        level = existing.children;
      }
    }
  }
  return root;
}

export const browserWebStore = {
  templates: () => ({
    items: [
      { id: "static", label: "Static HTML / CSS / JS" },
      { id: "vite", label: "Vite / React Web App" },
      { id: "node", label: "Node.js App" },
      { id: "fastapi", label: "Python FastAPI" },
    ],
  }),

  projects: () => ({
    items: readJson<WebProjectItem[]>(PROJECTS_KEY, []),
  }),

  createProject: (name: string, template_id: string, description?: string): WebProjectItem => {
    const projects = readJson<WebProjectItem[]>(PROJECTS_KEY, []);
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    const id = `web_${Date.now()}`;
    const now = new Date().toISOString();
    const proj: WebProjectItem = {
      id,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      description: description ?? null,
      framework: template_id || "blank",
      language:
        template_id === "fastapi"
          ? "python"
          : template_id === "static"
          ? "html"
          : template_id === "blank"
          ? "custom"
          : "typescript",
      source_type: template_id === "blank" ? "blank" : "template",
      repo_full_name: null,
      branch: null,
      production_url: null,
      preview_url: null,
      created_at: now,
      updated_at: now,
    };
    projects.unshift(proj);
    allFiles[id] = template_id === "blank" ? {} : templateFiles(template_id, name);
    writeJson(PROJECTS_KEY, projects);
    writeJson(FILES_KEY, allFiles);
    return proj;
  },

  getRawFiles: (projectId: string): Record<string, string> => {
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    return allFiles[projectId] ?? {};
  },

  hydrateCollabProject: (
    project: WebProjectItem,
    files: { path: string; content: string }[]
  ): number => {
    const projects = readJson<WebProjectItem[]>(PROJECTS_KEY, []);
    const idx = projects.findIndex((p) => p.id === project.id);
    if (idx >= 0) {
      projects[idx] = {
        ...projects[idx],
        ...project,
        production_url: project.production_url ?? projects[idx].production_url,
        preview_url: project.preview_url ?? projects[idx].preview_url,
      };
    } else {
      projects.unshift(project);
    }
    writeJson(PROJECTS_KEY, projects);

    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    const existing = { ...(memoryFilesFallback.get(project.id) ?? {}), ...(allFiles[project.id] ?? {}) };
    let added = 0;
    for (const f of files) {
      if (f.path && typeof f.content === "string") {
        if (existing[f.path] !== f.content) added += 1;
        existing[f.path] = f.content;
      }
    }
    memoryFilesFallback.set(project.id, existing);
    allFiles[project.id] = existing;
    writeJson(FILES_KEY, allFiles);
    return added;
  },

  deleteProject: (id: string) => {
    const projects = readJson<WebProjectItem[]>(PROJECTS_KEY, []).filter((p) => p.id !== id);
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    delete allFiles[id];
    writeJson(PROJECTS_KEY, projects);
    writeJson(FILES_KEY, allFiles);
    return { deleted: id };
  },

  fileTree: (projectId: string) => {
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    const files = { ...(memoryFilesFallback.get(projectId) ?? {}), ...(allFiles[projectId] ?? {}) };
    return { items: buildTree(Object.keys(files)) };
  },

  readFile: (projectId: string, path: string) => {
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    const content = allFiles[projectId]?.[path] ?? memoryFilesFallback.get(projectId)?.[path] ?? "";
    return { path, content, sha256: sha256Simple(content) };
  },

  writeFile: (projectId: string, path: string, content: string) => {
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    allFiles[projectId] = allFiles[projectId] ?? {};
    allFiles[projectId][path] = content;
    writeJson(FILES_KEY, allFiles);
    return { path, sha256: sha256Simple(content) };
  },

  createEntry: (projectId: string, path: string, type: "file" | "directory") => {
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    allFiles[projectId] = allFiles[projectId] ?? {};
    if (type === "file") {
      allFiles[projectId][path] = "";
    } else {
      allFiles[projectId][`${path.replace(/\/+$/, "")}/.keep`] = "";
    }
    writeJson(FILES_KEY, allFiles);
    return { path };
  },

  renameEntry: (projectId: string, old_path: string, new_path: string) => {
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    const files = allFiles[projectId] ?? {};
    if (old_path in files) {
      files[new_path] = files[old_path];
      delete files[old_path];
    }
    allFiles[projectId] = files;
    writeJson(FILES_KEY, allFiles);
    return { path: new_path };
  },

  deleteEntry: (projectId: string, path: string) => {
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    const files = allFiles[projectId] ?? {};
    for (const k of Object.keys(files)) {
      if (k === path || k.startsWith(`${path}/`)) {
        delete files[k];
      }
    }
    allFiles[projectId] = files;
    writeJson(FILES_KEY, allFiles);
    return { deleted: path };
  },

  integrations: () =>
    readJson<{
      github: { connected: boolean; account_label: string | null; token?: string };
      vercel: { connected: boolean; account_label: string | null; token?: string };
    }>(INTEGRATIONS_KEY, {
      github: { connected: false, account_label: null },
      vercel: { connected: false, account_label: null },
    }),

  connectIntegration: (provider: "github" | "vercel", token: string) => {
    const cur = browserWebStore.integrations();
    cur[provider] = { connected: true, account_label: "Browser Token", token };
    writeJson(INTEGRATIONS_KEY, cur);
    return { provider, connected: true, account_label: "Browser Token" };
  },

  resolveGithubLogin: async (): Promise<string | null> => {
    const cur = browserWebStore.integrations();
    const token = cur.github.token;
    if (!token) return null;
    try {
      const res = await fetch("https://api.github.com/user", {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) return null;
      const user = (await res.json()) as { login?: string };
      if (user.login) {
        cur.github = { ...cur.github, account_label: user.login };
        writeJson(INTEGRATIONS_KEY, cur);
        return user.login;
      }
    } catch {
      // ignore network errors
    }
    return null;
  },

  disconnectIntegration: (provider: "github" | "vercel") => {
    const cur = browserWebStore.integrations();
    cur[provider] = { connected: false, account_label: null };
    writeJson(INTEGRATIONS_KEY, cur);
    return { provider, connected: false };
  },

  envVars: (projectId: string) => {
    const map = readJson<Record<string, { key: string; value: string; is_secret: boolean }[]>>(ENVS_KEY, {});
    return { items: map[projectId] ?? [] };
  },

  saveEnvVars: (projectId: string, variables: { key: string; value: string; is_secret: boolean }[]) => {
    const map = readJson<Record<string, { key: string; value: string; is_secret: boolean }[]>>(ENVS_KEY, {});
    map[projectId] = variables;
    writeJson(ENVS_KEY, map);
    return { updated: variables.length };
  },

  detectDatabaseUsage: (projectId: string): {
    usesDb: boolean;
    detectedKeys: string[];
    missingKeys: string[];
    reasons: string[];
  } => {
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    const files = allFiles[projectId] ?? {};
    const saved = browserWebStore.envVars(projectId).items;
    const savedKeys = new Set(
      saved.filter((v) => v.value && v.value.trim().length > 0).map((v) => v.key.trim().toUpperCase())
    );

    const detected = new Set<string>();
    const reasons = new Set<string>();

    const envPatterns: { key: string; re: RegExp; label: string }[] = [
      { key: "DATABASE_URL", re: /\bDATABASE_URL\b/, label: "References DATABASE_URL" },
      { key: "POSTGRES_URL", re: /\bPOSTGRES_URL\b/, label: "References POSTGRES_URL" },
      { key: "SUPABASE_URL", re: /\b(?:NEXT_PUBLIC_|VITE_)?SUPABASE_URL\b/, label: "Uses Supabase URL" },
      { key: "SUPABASE_ANON_KEY", re: /\b(?:NEXT_PUBLIC_|VITE_)?SUPABASE_ANON_KEY\b/, label: "Uses Supabase Anon Key" },
      { key: "MONGODB_URI", re: /\b(?:MONGODB_URI|MONGO_URL)\b/, label: "References MongoDB URI" },
      { key: "REDIS_URL", re: /\bREDIS_URL\b/, label: "References Redis URL" },
    ];

    const libPatterns: { defaultKey: string; re: RegExp; label: string }[] = [
      { defaultKey: "DATABASE_URL", re: /\b(psycopg2|pg8000|asyncpg|sqlalchemy|prisma|postgresql:\/\/|postgres:\/\/)\b/i, label: "PostgreSQL / ORM dependency detected" },
      { defaultKey: "SUPABASE_URL", re: /@supabase\/supabase-js|\bsupabase_py\b|\bcreateClient\s*\(\s*.*supabase/i, label: "Supabase client detected" },
      { defaultKey: "MONGODB_URI", re: /\b(mongoose|pymongo|mongodb:\/\/|mongodb\+srv:\/\/)\b/i, label: "MongoDB driver detected" },
    ];

    const textExts = /\.(py|js|jsx|ts|tsx|mjs|cjs|json|toml|txt|yml|yaml|sql|prisma|env\.example)$/i;
    for (const [path, content] of Object.entries(files)) {
      if (!textExts.test(path) || typeof content !== "string") continue;
      for (const ep of envPatterns) {
        if (ep.re.test(content)) {
          detected.add(ep.key);
          reasons.add(`${ep.label} (${path})`);
        }
      }
      for (const lp of libPatterns) {
        if (lp.re.test(content)) {
          if (detected.size === 0 || !detected.has(lp.defaultKey)) {
            detected.add(lp.defaultKey);
          }
          reasons.add(`${lp.label} (${path})`);
        }
      }
    }

    const detectedKeys = Array.from(detected);
    const missingKeys = detectedKeys.filter((k) => !savedKeys.has(k));
    return {
      usesDb: detectedKeys.length > 0,
      detectedKeys,
      missingKeys,
      reasons: Array.from(reasons).slice(0, 5),
    };
  },

  databases: (projectId: string) => {
    const map = readJson<Record<string, { id: string; provider: string; label: string; status: string }[]>>(DBS_KEY, {});
    return { items: map[projectId] ?? [] };
  },

  addDatabase: (projectId: string, payload: { provider: string; label: string; connection_string: string }) => {
    const map = readJson<Record<string, { id: string; provider: string; label: string; status: string }[]>>(DBS_KEY, {});
    const item = { id: `db_${Date.now()}`, provider: payload.provider, label: payload.label, status: "linked" };
    map[projectId] = [item, ...(map[projectId] ?? [])];
    writeJson(DBS_KEY, map);
    return item;
  },

  deleteDatabase: (projectId: string, dbLinkId: string) => {
    const map = readJson<Record<string, { id: string; provider: string; label: string; status: string }[]>>(DBS_KEY, {});
    map[projectId] = (map[projectId] ?? []).filter((d) => d.id !== dbLinkId);
    writeJson(DBS_KEY, map);
    return { deleted: dbLinkId };
  },

  githubRepos: async (q = "") => {
    const token = browserWebStore.integrations().github.token;
    const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const trimmed = q.trim();
    const urlMatch = trimmed.match(/github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
    const slugMatch = !urlMatch && trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
    const directOwnerRepo = urlMatch
      ? `${urlMatch[1]}/${urlMatch[2].replace(/\.git$/i, "")}`
      : slugMatch
        ? `${slugMatch[1]}/${slugMatch[2].replace(/\.git$/i, "")}`
        : null;

    if (directOwnerRepo) {
      const res = await fetch(`https://api.github.com/repos/${directOwnerRepo}`, { headers });
      if (!res.ok) {
        throw new Error(`GitHub repository '${directOwnerRepo}' not found (${res.status}).`);
      }
      const r = await res.json();
      return {
        items: [
          {
            full_name: r.full_name as string,
            name: r.name as string,
            private: Boolean(r.private),
            default_branch: (r.default_branch as string) || "main",
            clone_url: (r.clone_url as string) || `https://github.com/${r.full_name}.git`,
          },
        ],
      };
    }

    if (!token) {
      throw new Error("Connect a GitHub token in Integrations, or paste a public repo URL (e.g. https://github.com/owner/repo).");
    }

    const res = await fetch("https://api.github.com/user/repos?per_page=50&sort=updated", { headers });
    if (!res.ok) {
      throw new Error(`GitHub API request failed (${res.status}). Check your token in Integrations.`);
    }
    const list = (await res.json()) as {
      full_name: string;
      name: string;
      private: boolean;
      default_branch: string;
      clone_url: string;
    }[];
    const needle = trimmed.toLowerCase();
    const items = list
      .filter((r) => !needle || r.full_name.toLowerCase().includes(needle))
      .map((r) => ({
        full_name: r.full_name,
        name: r.name,
        private: Boolean(r.private),
        default_branch: r.default_branch || "main",
        clone_url: r.clone_url,
      }));
    return { items };
  },

  githubBranches: async (repo: string) => {
    const token = browserWebStore.integrations().github.token;
    const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`https://api.github.com/repos/${repo}/branches?per_page=50`, { headers });
    if (!res.ok) {
      throw new Error(`Failed to list branches for ${repo} (${res.status}).`);
    }
    const data = (await res.json()) as { name: string }[];
    return { items: data.map((b) => b.name) };
  },

  githubImport: async (payload: { name: string; full_name: string; clone_url: string; branch: string }): Promise<WebProjectItem> => {
    const token = browserWebStore.integrations().github.token;
    const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const treeRes = await fetch(
      `https://api.github.com/repos/${payload.full_name}/git/trees/${encodeURIComponent(payload.branch)}?recursive=1`,
      { headers }
    );
    if (!treeRes.ok) {
      throw new Error(`Failed to fetch repository tree for ${payload.full_name} (${treeRes.status}).`);
    }
    const treeData = (await treeRes.json()) as {
      tree?: { path: string; type: string; size?: number; sha?: string }[];
    };

    // Guard: reject unsupported backend, Docker, or multi-service repos during initial stage
    const allEntries = treeData.tree ?? [];
    const rootFiles = new Set(
      allEntries
        .filter((e) => e.type === "blob" && !e.path.includes("/"))
        .map((e) => e.path.toLowerCase())
    );
    const hasRootIndex =
      rootFiles.has("index.html") ||
      allEntries.some((e) => e.type === "blob" && e.path.toLowerCase() === "public/index.html");
    const hasRootPkg = rootFiles.has("package.json");
    const hasPythonBackend = [
      "requirements.txt",
      "pyproject.toml",
      "app.py",
      "main.py",
      "server.py",
      "wsgi.py",
      "asgi.py",
    ].some((f) => rootFiles.has(f)) || allEntries.some((e) => /^(api|src|app|backend)\/(index|app|main|server)\.py$/i.test(e.path));
    const unsupportedMarkers = ["pom.xml", "build.gradle", "go.mod", "cargo.toml"];
    const hasUnsupported = unsupportedMarkers.some((f) => rootFiles.has(f));

    if (hasUnsupported || (!hasRootIndex && !hasRootPkg && !hasPythonBackend)) {
      throw new Error(
        `This repo (${payload.full_name}) can't be imported for now. Supported stacks: Static HTML/CSS/JS, Vite/React/Next frontend, Node.js, and Python (FastAPI/Flask) backends.`
      );
    }

    const skipDirs = ["node_modules/", ".git/", "dist/", "build/", ".next/", ".venv/", "__pycache__/"];
    const skipFiles = /(^|\/)(package-lock\.json|bun\.lockb?|yarn\.lock|pnpm-lock\.yaml|.*\.tsbuildinfo)$/i;
    const binaryExt = /\.(png|jpe?g|gif|webp|ico|exe|zip|tar|gz|pdf|woff2?|ttf|eot|mp4|mp3|pyc)$/i;
    const isPriority = (p: string) =>
      !p.includes("/") || /^(src\/|public\/)/.test(p);

    const candidates = (treeData.tree ?? [])
      .filter(
        (item) =>
          item.type === "blob" &&
          (item.size ?? 0) < 250_000 &&
          !skipDirs.some((d) => item.path.startsWith(d) || item.path.includes(`/${d}`)) &&
          !skipFiles.test(item.path) &&
          !binaryExt.test(item.path)
      )
      .sort((a, b) => {
        const ap = isPriority(a.path) ? 0 : 1;
        const bp = isPriority(b.path) ? 0 : 1;
        if (ap !== bp) return ap - bp;
        const aDepth = a.path.split("/").length;
        const bDepth = b.path.split("/").length;
        return aDepth - bDepth || a.path.localeCompare(b.path);
      })
      .slice(0, 150);

    const files: Record<string, string> = {};
    const decodeBase64Utf8 = (b64: string): string => {
      const clean = b64.replace(/\s+/g, "");
      const binary = atob(clean);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return new TextDecoder("utf-8").decode(bytes);
    };

    await Promise.all(
      candidates.map(async (item) => {
        try {
          if (item.sha) {
            const blobRes = await fetch(
              `https://api.github.com/repos/${payload.full_name}/git/blobs/${item.sha}`,
              { headers }
            );
            if (blobRes.ok) {
              const blob = (await blobRes.json()) as { content?: string; encoding?: string };
              if (blob.content && blob.encoding === "base64") {
                files[item.path] = decodeBase64Utf8(blob.content);
                return;
              }
            }
          }
          // Fallback for unauthenticated public repos (no Authorization header so CORS succeeds)
          if (!token) {
            const rawRes = await fetch(
              `https://raw.githubusercontent.com/${payload.full_name}/${encodeURIComponent(payload.branch)}/${item.path}`
            );
            if (rawRes.ok) {
              files[item.path] = await rawRes.text();
            }
          }
        } catch {
          // skip unreadable individual files
        }
      })
    );

    if (candidates.length > 0 && Object.keys(files).length === 0) {
      throw new Error(
        `Could not download files from ${payload.full_name}. Check your GitHub token permissions (Contents: Read) or rate limit.`
      );
    }

    const projects = readJson<WebProjectItem[]>(PROJECTS_KEY, []);
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    const id = `web_${Date.now()}`;
    const now = new Date().toISOString();
    const hasPkg = "package.json" in files;
    const proj: WebProjectItem = {
      id,
      name: payload.name,
      slug: payload.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      description: `Imported from ${payload.full_name}`,
      framework: hasPkg ? "vite" : "static",
      language: hasPkg ? "typescript" : "html",
      source_type: "github",
      repo_full_name: payload.full_name,
      branch: payload.branch,
      production_url: null,
      preview_url: null,
      created_at: now,
      updated_at: now,
    };
    projects.unshift(proj);
    allFiles[id] = files;
    writeJson(PROJECTS_KEY, projects);
    writeJson(FILES_KEY, allFiles);
    return proj;
  },

  deploy: async (projectId: string, target: "production" | "preview" = "production", customName?: string) => {
    const token = browserWebStore.integrations().vercel.token;
    if (!token) {
      throw new Error("Connect your Vercel Personal Access Token in Integrations first.");
    }
    const projects = readJson<WebProjectItem[]>(PROJECTS_KEY, []);
    const proj = projects.find((p) => p.id === projectId);
    if (!proj) {
      throw new Error("Project not found in browser workspace.");
    }
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    const projFiles = allFiles[projectId] ?? {};
    if (Object.keys(projFiles).length === 0) {
      throw new Error("Project has no files to deploy. Import or create files first.");
    }

    const sha1Hex = async (bytes: Uint8Array): Promise<string> => {
      const digest = await crypto.subtle.digest("SHA-1", bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    };

    const uploadToVercel = async (bytes: Uint8Array): Promise<{ sha: string; size: number }> => {
      const sha = await sha1Hex(bytes);
      const upRes = await fetch("https://api.vercel.com/v2/files", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/octet-stream",
          "x-vercel-digest": sha,
        },
        body: bytes,
      });
      // 200 = uploaded, 409 = already cached on Vercel CDN
      if (!upRes.ok && upRes.status !== 409) {
        const errText = await upRes.text().catch(() => "");
        throw new Error(`Vercel file upload failed (${upRes.status}): ${errText.slice(0, 120)}`);
      }
      return { sha, size: bytes.byteLength };
    };

    const encoder = new TextEncoder();
    const fileRefs: { file: string; sha: string; size: number }[] = [];

    // 1. Upload all Web Studio text files via /v2/files (preserves user edits)
    const textEntries = Object.entries(projFiles);
    const textBatchSize = 8;
    for (let i = 0; i < textEntries.length; i += textBatchSize) {
      const batch = textEntries.slice(i, i + textBatchSize);
      await Promise.all(
        batch.map(async ([file, data]) => {
          const bytes = encoder.encode(data);
          const ref = await uploadToVercel(bytes);
          fileRefs.push({ file, sha: ref.sha, size: ref.size });
        })
      );
    }

    // Determine up front whether this is a root static site (index.html at root, no Vite/Next build)
    const pkgText = projFiles["package.json"];
    const hasRootIndex = "index.html" in projFiles;
    let hasFrameworkBuild = false;
    if (pkgText) {
      try {
        const pkg = JSON.parse(pkgText) as { scripts?: Record<string, string>; dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
        const buildScript = pkg.scripts?.build ?? "";
        const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
        hasFrameworkBuild = Boolean(
          /vite|next|react-scripts|astro|nuxt|svelte/.test(buildScript) ||
          allDeps.vite ||
          allDeps.next ||
          allDeps["react-scripts"]
        );
      } catch {
        // ignore invalid package.json
      }
    }
    const isRootStaticSite = hasRootIndex && !hasFrameworkBuild;

    // 2. For GitHub-imported repos, also fetch & upload any missing binary/asset/remaining files
    // directly via /v2/files using raw binary download (supports videos & images > 1 MB up to 25 MB).
    if (proj.repo_full_name) {
      const ghToken = browserWebStore.integrations().github.token;
      const ghHeaders: Record<string, string> = { Accept: "application/vnd.github+json" };
      const ghRawHeaders: Record<string, string> = { Accept: "application/vnd.github.raw+json" };
      if (ghToken) {
        ghHeaders.Authorization = `Bearer ${ghToken}`;
        ghRawHeaders.Authorization = `Bearer ${ghToken}`;
      }
      let branch = proj.branch || "main";
      try {
        let treeRes = await fetch(
          `https://api.github.com/repos/${proj.repo_full_name}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
          { headers: ghHeaders }
        );
        // If active branch doesn't exist (e.g. deleted/unpushed test branch), fall back to repo default_branch.
        if (!treeRes.ok && treeRes.status === 404) {
          const repoRes = await fetch(
            `https://api.github.com/repos/${proj.repo_full_name}`,
            { headers: ghHeaders }
          );
          if (repoRes.ok) {
            const repoInfo = (await repoRes.json()) as { default_branch?: string };
            if (repoInfo.default_branch && repoInfo.default_branch !== branch) {
              branch = repoInfo.default_branch;
              treeRes = await fetch(
                `https://api.github.com/repos/${proj.repo_full_name}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
                { headers: ghHeaders }
              );
            }
          }
        }
        if (treeRes.ok) {
          const treeData = (await treeRes.json()) as {
            tree?: { path: string; type: string; size?: number; sha?: string }[];
          };
          const skipDirs = ["node_modules/", ".git/", "dist/", "build/", ".next/", ".venv/", "__pycache__/"];
          const skipFiles = /(^|\/)(bun\.lockb?|yarn\.lock|pnpm-lock\.yaml|.*\.tsbuildinfo)$/i;
          const existingSet = new Set(Object.keys(projFiles));
          const missing = (treeData.tree ?? []).filter(
            (item) =>
              item.type === "blob" &&
              Boolean(item.sha) &&
              (item.size ?? 0) < 25_000_000 &&
              !existingSet.has(item.path) &&
              !skipDirs.some((d) => item.path.startsWith(d) || item.path.includes(`/${d}`)) &&
              !skipFiles.test(item.path)
          );

          const batchSize = 6;
          for (let i = 0; i < missing.length; i += batchSize) {
            const batch = missing.slice(i, i + batchSize);
            await Promise.all(
              batch.map(async (item) => {
                try {
                  const blobRes = await fetch(
                    `https://api.github.com/repos/${proj.repo_full_name}/git/blobs/${item.sha}`,
                    { headers: ghRawHeaders }
                  );
                  if (!blobRes.ok) return;
                  const buf = await blobRes.arrayBuffer();
                  if (buf.byteLength === 0) return;
                  const ref = await uploadToVercel(new Uint8Array(buf));
                  fileRefs.push({ file: item.path, sha: ref.sha, size: ref.size });
                } catch {
                  // skip individual unreadable blob
                }
              })
            );
          }
        }
      } catch {
        // proceed with Web Studio files if GitHub asset sync fails
      }
    }

    // For root static sites, also expose public/* files at /* (reusing the same SHA — zero extra upload!)
    if (isRootStaticSite) {
      const existingPaths = new Set(fileRefs.map((r) => r.file));
      for (const ref of [...fileRefs]) {
        if (ref.file.startsWith("public/")) {
          const stripped = ref.file.slice("public/".length);
          if (stripped && !existingPaths.has(stripped)) {
            fileRefs.push({ file: stripped, sha: ref.sha, size: ref.size });
            existingPaths.add(stripped);
          }
        }
      }
    }

    const rawName = (customName && customName.trim()) ? customName.trim() : proj.name;
    const slug = rawName
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "campuscloud-app";

    // Auto-detect Python backend entrypoint and inject vercel.json if missing
    const pyEntryCandidates = [
      "api/index.py",
      "api/app.py",
      "api/main.py",
      "app.py",
      "main.py",
      "server.py",
      "index.py",
      "wsgi.py",
      "asgi.py",
      "src/main.py",
      "src/app.py",
      "backend/main.py",
      "backend/app.py",
      "backend/index.py",
      "backend/server.py",
      "backend/api/index.py",
      "backend/src/main.py",
    ];
    const allFilePaths = new Set(fileRefs.map((r) => r.file));
    const pyEntry = pyEntryCandidates.find((c) => allFilePaths.has(c));
    const hasVercelJson = allFilePaths.has("vercel.json");
    const isPythonProject = Boolean(pyEntry) && !isRootStaticSite && !allFilePaths.has("vite.config.ts") && !allFilePaths.has("vite.config.js");

    // Smart Monorepo Auto-Adaptation:
    // If no root index.html/package.json exists but frontend/ has files, promote frontend/ as output
    const frontendHtml = Array.from(allFilePaths).find((p) => /^frontend\/(public\/)?index\.html$/i.test(p));
    const hasFrontendDir = Array.from(allFilePaths).some((p) => p.startsWith("frontend/"));

    // Always promote frontend/* files to root when no root index.html/package.json exists
    // so CSS, JS, images, and multi-page HTML files resolve at /styles.css, /logo.png, etc.
    if (!isRootStaticSite && !allFilePaths.has("package.json") && hasFrontendDir) {
      for (const ref of [...fileRefs]) {
        if (ref.file.startsWith("frontend/")) {
          const stripped = ref.file.slice("frontend/".length);
          if (stripped && !allFilePaths.has(stripped)) {
            fileRefs.push({ file: stripped, sha: ref.sha, size: ref.size });
            allFilePaths.add(stripped);
          }
        }
      }
    }

    if (isPythonProject && pyEntry && !hasVercelJson) {
      const routes: Record<string, unknown>[] = [];
      const builds: { src: string; use: string }[] = [{ src: pyEntry, use: "@vercel/python" }];
      if (frontendHtml) {
        routes.push({ src: "/api/(.*)", dest: pyEntry });
        routes.push({ handle: "filesystem" });
        routes.push({ src: "/(.*)", dest: "/index.html" });
      } else {
        routes.push({ src: "/(.*)", dest: pyEntry });
      }
      const vercelCfg = JSON.stringify({ version: 2, builds, routes }, null, 2);
      const cfgBytes = new TextEncoder().encode(vercelCfg);
      const uploadedCfg = await uploadToVercel(cfgBytes);
      fileRefs.push({ file: "vercel.json", sha: uploadedCfg.sha, size: uploadedCfg.size });
      allFilePaths.add("vercel.json");

      // Also provide tool.vercel.entrypoint in pyproject.toml for Vercel CLI 69+
      if (!allFilePaths.has("pyproject.toml")) {
        const pyproj = `[project]\nname = "${slug}"\nversion = "0.1.0"\nrequires-python = ">=3.12"\n\n[tool.vercel]\nentrypoint = "${pyEntry}"\n`;
        const pBytes = new TextEncoder().encode(pyproj);
        const uploadedP = await uploadToVercel(pBytes);
        fileRefs.push({ file: "pyproject.toml", sha: uploadedP.sha, size: uploadedP.size });
        allFilePaths.add("pyproject.toml");
      }
    } else if (!isRootStaticSite && !isPythonProject && !hasVercelJson && !allFilePaths.has("package.json") && hasFrontendDir) {
      const vercelCfg = JSON.stringify(
        {
          version: 2,
          routes: [
            { handle: "filesystem" },
            { src: "/(.*)", dest: "/index.html" },
          ],
        },
        null,
        2
      );
      const cfgBytes = new TextEncoder().encode(vercelCfg);
      const uploadedCfg = await uploadToVercel(cfgBytes);
      fileRefs.push({ file: "vercel.json", sha: uploadedCfg.sha, size: uploadedCfg.size });
      allFilePaths.add("vercel.json");
    }

    // Best-effort sync of saved env vars to Vercel before triggering build
    if (browserWebStore.envVars(projectId).items.length > 0) {
      try {
        await browserWebStore.syncEnvToVercel(projectId, slug);
      } catch {
        // Project may not exist yet on first deploy — will retry right after creation
      }
    }

    const payload: Record<string, unknown> = {
      name: slug,
      files: fileRefs,
    };
    if (isRootStaticSite || (!isPythonProject && hasFrontendDir && !allFilePaths.has("package.json"))) {
      payload.projectSettings = {
        framework: null,
        buildCommand: "",
        installCommand: "",
        outputDirectory: ".",
      };
    } else if (isPythonProject) {
      payload.projectSettings = {
        framework: null,
      };
    }
    if (target === "production") {
      payload.target = "production";
    }

    const res = await fetch("https://api.vercel.com/v13/deployments?skipAutoDetectionConfirmation=1", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      readyState?: string;
      url?: string;
      alias?: string[];
      error?: { message?: string };
    };
    if (!res.ok || !data.id) {
      throw new Error(data?.error?.message || `Vercel deployment failed (${res.status}).`);
    }

    // Automatically ensure deployed site is publicly accessible (disables Vercel SSO login wall)
    try {
      await fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ssoProtection: null }),
      });
    } catch {
      // Ignore if token lacks project-settings permission
    }

    const pickBestHost = (aliases: string[] | undefined, fallback?: string): string | undefined => {
      if (target === "production" && aliases && aliases.length > 0) {
        return [...aliases].sort((a, b) => a.length - b.length)[0];
      }
      return fallback;
    };
    const statusRaw = (data.readyState ?? "queued").toLowerCase();
    const status = statusRaw === "ready" ? "ready" : statusRaw === "error" || statusRaw === "canceled" ? "error" : "building";
    const preferredHost = pickBestHost(data.alias, data.url);
    const url = preferredHost ? (preferredHost.startsWith("http") ? preferredHost : `https://${preferredHost}`) : null;

    const dep: BrowserDeployment = {
      id: data.id,
      project_id: projectId,
      provider: "vercel",
      status,
      url,
      target,
      created_at: new Date().toISOString(),
    };
    const deps = readJson<BrowserDeployment[]>(DEPLOYMENTS_KEY, []);
    deps.unshift(dep);
    writeJson(DEPLOYMENTS_KEY, deps);

    if (url) {
      proj.production_url = target === "production" ? url : proj.production_url;
      proj.preview_url = target === "preview" ? url : proj.preview_url;
      proj.updated_at = new Date().toISOString();
      writeJson(PROJECTS_KEY, projects);
    }

    return { id: dep.id, status: dep.status, url: dep.url };
  },

  deployments: (projectId: string) => {
    const deps = readJson<BrowserDeployment[]>(DEPLOYMENTS_KEY, []);
    return { items: deps.filter((d) => d.project_id === projectId) };
  },

  refreshDeployment: async (deploymentId: string) => {
    const token = browserWebStore.integrations().vercel.token;
    if (!token) {
      throw new Error("Vercel token not connected.");
    }
    const headers = { Authorization: `Bearer ${token}` };
    const [infoRes, eventsRes] = await Promise.all([
      fetch(`https://api.vercel.com/v13/deployments/${encodeURIComponent(deploymentId)}`, { headers }),
      fetch(`https://api.vercel.com/v3/deployments/${encodeURIComponent(deploymentId)}/events`, { headers }),
    ]);

    const info = (await infoRes.json().catch(() => ({}))) as { readyState?: string; url?: string; alias?: string[] };
    const events = eventsRes.ok ? ((await eventsRes.json().catch(() => [])) as { text?: string; payload?: { text?: string } }[]) : [];
    const logs = Array.isArray(events)
      ? events.map((ev) => ev.text ?? ev.payload?.text ?? "").filter(Boolean)
      : [];

    const statusRaw = (info.readyState ?? "building").toLowerCase();
    const status = statusRaw === "ready" ? "ready" : statusRaw === "error" || statusRaw === "canceled" ? "error" : "building";
    const deps = readJson<BrowserDeployment[]>(DEPLOYMENTS_KEY, []);
    const found = deps.find((d) => d.id === deploymentId);
    const preferredHost =
      found?.target === "production" && info.alias && info.alias.length > 0
        ? [...info.alias].sort((a, b) => a.length - b.length)[0]
        : info.url;
    const url = preferredHost ? (preferredHost.startsWith("http") ? preferredHost : `https://${preferredHost}`) : null;
    if (found) {
      found.status = status;
      if (url) found.url = url;
      writeJson(DEPLOYMENTS_KEY, deps);
      if (url && status === "ready") {
        const projects = readJson<WebProjectItem[]>(PROJECTS_KEY, []);
        const proj = projects.find((p) => p.id === found.project_id);
        if (proj) {
          if (found.target === "production") proj.production_url = url;
          else proj.preview_url = url;
          proj.updated_at = new Date().toISOString();
          writeJson(PROJECTS_KEY, projects);
        }
      }
    }

    return { id: deploymentId, status, url, logs };
  },

  githubSetRemote: async (projectId: string, repo: string) => {
    const cleaned = repo
      .trim()
      .replace(/^https?:\/\/github\.com\//i, "")
      .replace(/\.git$/i, "")
      .replace(/^\/+|\/+$/g, "");
    if (!/^[^/\s]+\/[^/\s]+$/.test(cleaned)) {
      throw new Error("Enter a valid GitHub repo like owner/repo or https://github.com/owner/repo.");
    }
    const projects = readJson<WebProjectItem[]>(PROJECTS_KEY, []);
    const proj = projects.find((p) => p.id === projectId);
    if (!proj) throw new Error("Project not found.");
    proj.repo_full_name = cleaned;
    proj.branch = proj.branch || "main";
    proj.source_type = "github";
    proj.updated_at = new Date().toISOString();
    writeJson(PROJECTS_KEY, projects);
    return {
      repo_full_name: cleaned,
      remote_url: `https://github.com/${cleaned}.git`,
      branch: proj.branch,
    };
  },

  githubCreateBranch: async (projectId: string, branch: string) => {
    const token = browserWebStore.integrations().github.token;
    if (!token) throw new Error("Connect your GitHub token in Integrations first.");
    const newBranch = branch.trim().replace(/[^a-zA-Z0-9._/-]/g, "-");
    if (!newBranch) throw new Error("Enter a valid branch name.");
    const projects = readJson<WebProjectItem[]>(PROJECTS_KEY, []);
    const proj = projects.find((p) => p.id === projectId);
    if (!proj || !proj.repo_full_name) {
      throw new Error("Link a GitHub repository first using Change Repo to Push.");
    }
    let baseBranch = proj.branch || "main";
    const headers = {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };

    let refRes = await fetch(
      `https://api.github.com/repos/${proj.repo_full_name}/git/ref/heads/${encodeURIComponent(baseBranch)}`,
      { headers }
    );
    if (refRes.status === 404) {
      const repoRes = await fetch(
        `https://api.github.com/repos/${proj.repo_full_name}`,
        { headers }
      );
      if (repoRes.ok) {
        const repoData = (await repoRes.json()) as { default_branch?: string };
        if (repoData.default_branch && repoData.default_branch !== baseBranch) {
          baseBranch = repoData.default_branch;
          refRes = await fetch(
            `https://api.github.com/repos/${proj.repo_full_name}/git/ref/heads/${encodeURIComponent(baseBranch)}`,
            { headers }
          );
        }
      }
    }
    if (!refRes.ok) {
      throw new Error(`Could not read base branch '${baseBranch}' (${refRes.status}).`);
    }
    const refData = (await refRes.json()) as { object?: { sha?: string } };
    const baseSha = refData.object?.sha;
    if (!baseSha) throw new Error("Could not resolve base branch SHA.");

    const createRes = await fetch(
      `https://api.github.com/repos/${proj.repo_full_name}/git/refs`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ ref: `refs/heads/${newBranch}`, sha: baseSha }),
      }
    );
    if (!createRes.ok) {
      const err = (await createRes.json().catch(() => ({}))) as { message?: string };
      throw new Error(err.message || `Failed to create branch '${newBranch}' (${createRes.status}).`);
    }

    proj.branch = newBranch;
    proj.updated_at = new Date().toISOString();
    writeJson(PROJECTS_KEY, projects);
    return { branch: newBranch, repo_full_name: proj.repo_full_name };
  },

  githubPush: async (projectId: string, message: string) => {
    const token = browserWebStore.integrations().github.token;
    if (!token) throw new Error("Connect your GitHub token in Integrations first.");
    const commitMsg = message.trim() || "Update from CAMPUS CLOUD Web Studio";
    const projects = readJson<WebProjectItem[]>(PROJECTS_KEY, []);
    const proj = projects.find((p) => p.id === projectId);
    if (!proj || !proj.repo_full_name) {
      throw new Error("Link a GitHub repository first using Change Repo to Push.");
    }
    const branch = proj.branch || "main";
    const repo = proj.repo_full_name;
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    const projFiles = allFiles[projectId] ?? {};
    const fileEntries = Object.entries(projFiles);
    if (fileEntries.length === 0) {
      throw new Error("No files in workspace to commit.");
    }

    const headers = {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };

    const refRes = await fetch(
      `https://api.github.com/repos/${repo}/git/ref/heads/${encodeURIComponent(branch)}`,
      { headers }
    );
    if (!refRes.ok) {
      throw new Error(`Could not fetch branch '${branch}' on ${repo} (${refRes.status}).`);
    }
    const refData = (await refRes.json()) as { object?: { sha?: string } };
    const parentSha = refData.object?.sha;
    if (!parentSha) throw new Error("Missing parent commit SHA.");

    const commitRes = await fetch(`https://api.github.com/repos/${repo}/git/commits/${parentSha}`, { headers });
    const commitData = (await commitRes.json().catch(() => ({}))) as { tree?: { sha?: string } };
    const baseTreeSha = commitData.tree?.sha;

    const treeItems = fileEntries.map(([path, content]) => ({
      path,
      mode: "100644" as const,
      type: "blob" as const,
      content,
    }));

    const newTreeRes = await fetch(`https://api.github.com/repos/${repo}/git/trees`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        ...(baseTreeSha ? { base_tree: baseTreeSha } : {}),
        tree: treeItems,
      }),
    });
    if (!newTreeRes.ok) {
      const err = (await newTreeRes.json().catch(() => ({}))) as { message?: string };
      throw new Error(err.message || `Failed to create Git tree (${newTreeRes.status}).`);
    }
    const newTree = (await newTreeRes.json()) as { sha: string };

    const newCommitRes = await fetch(`https://api.github.com/repos/${repo}/git/commits`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        message: commitMsg,
        tree: newTree.sha,
        parents: [parentSha],
      }),
    });
    if (!newCommitRes.ok) {
      const err = (await newCommitRes.json().catch(() => ({}))) as { message?: string };
      throw new Error(err.message || `Failed to create Git commit (${newCommitRes.status}).`);
    }
    const newCommit = (await newCommitRes.json()) as { sha: string };

    const patchRes = await fetch(
      `https://api.github.com/repos/${repo}/git/refs/heads/${encodeURIComponent(branch)}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ sha: newCommit.sha, force: false }),
      }
    );
    if (!patchRes.ok) {
      const err = (await patchRes.json().catch(() => ({}))) as { message?: string };
      throw new Error(err.message || `Failed to update branch ref (${patchRes.status}).`);
    }

    return { output: `Pushed ${fileEntries.length} files to ${repo} (${branch}) · commit ${newCommit.sha.slice(0, 7)}` };
  },

  syncEnvToVercel: async (projectId: string, projectNameOverride?: string) => {
    const token = browserWebStore.integrations().vercel.token;
    if (!token) throw new Error("Connect your Vercel token in Integrations first.");
    const projects = readJson<WebProjectItem[]>(PROJECTS_KEY, []);
    const proj = projects.find((p) => p.id === projectId);
    if (!proj) throw new Error("Project not found.");
    const vars = browserWebStore.envVars(projectId).items.filter((v) => v.key.trim());
    if (vars.length === 0) return { synced: 0 };

    const slug = (projectNameOverride?.trim() || proj.name)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);

    const res = await fetch(
      `https://api.vercel.com/v10/projects/${encodeURIComponent(slug)}/env?upsert=true`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          vars.map((v) => ({
            key: v.key.trim(),
            value: v.value,
            type: v.is_secret ? "encrypted" : "plain",
            target: ["production", "preview", "development"],
          }))
        ),
      }
    );
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new Error(err?.error?.message || `Vercel env sync failed (${res.status}). Deploy the project once first if it doesn't exist on Vercel yet.`);
    }
    return { synced: vars.length };
  },

  downloadProjectZip: (projectId: string) => {
    const projects = readJson<WebProjectItem[]>(PROJECTS_KEY, []);
    const proj = projects.find((p) => p.id === projectId);
    if (!proj) return;
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    const projFiles = allFiles[projectId] ?? {};
    const entries = Object.entries(projFiles);
    if (entries.length === 0) return;

    const enc = new TextEncoder();
    const crcTable = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[i] = c >>> 0;
    }
    const crc32 = (data: Uint8Array) => {
      let c = 0xffffffff;
      for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
      return (c ^ 0xffffffff) >>> 0;
    };

    const chunks: Uint8Array[] = [];
    const centralDir: Uint8Array[] = [];
    let offset = 0;

    for (const [name, content] of entries) {
      const nameBytes = enc.encode(name);
      const dataBytes = enc.encode(content);
      const crc = crc32(dataBytes);

      const local = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, dataBytes.length, true);
      lv.setUint32(22, dataBytes.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);

      chunks.push(local, dataBytes);

      const cd = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, dataBytes.length, true);
      cv.setUint32(24, dataBytes.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cd.set(nameBytes, 46);
      centralDir.push(cd);

      offset += local.length + dataBytes.length;
    }

    const cdSize = centralDir.reduce((s, a) => s + a.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const parts = [...chunks, ...centralDir, eocd];
    const totalLen = parts.reduce((sum, p) => sum + p.byteLength, 0);
    const merged = new Uint8Array(totalLen);
    let pos = 0;
    for (const p of parts) {
      merged.set(p, pos);
      pos += p.byteLength;
    }
    const blob = new Blob([merged], { type: "application/zip" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${proj.slug || "project"}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  },
};

