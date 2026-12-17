import type { StudioTreeNode } from "../../studio/services/studioApi";
import type { WebProjectItem } from "./webApi";

const PROJECTS_KEY = "cc_browser_web_projects_v1";
const FILES_KEY = "cc_browser_web_files_v1";
const ENVS_KEY = "cc_browser_web_envs_v1";
const DBS_KEY = "cc_browser_web_dbs_v1";
const INTEGRATIONS_KEY = "cc_browser_web_integrations_v1";

let browserModeActive = false;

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
      framework: template_id,
      language: template_id === "fastapi" ? "python" : template_id === "static" ? "html" : "typescript",
      source_type: "template",
      repo_full_name: null,
      branch: null,
      production_url: null,
      preview_url: null,
      created_at: now,
      updated_at: now,
    };
    projects.unshift(proj);
    allFiles[id] = templateFiles(template_id, name);
    writeJson(PROJECTS_KEY, projects);
    writeJson(FILES_KEY, allFiles);
    return proj;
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
    const files = allFiles[projectId] ?? {};
    return { items: buildTree(Object.keys(files)) };
  },

  readFile: (projectId: string, path: string) => {
    const allFiles = readJson<Record<string, Record<string, string>>>(FILES_KEY, {});
    const content = allFiles[projectId]?.[path] ?? "";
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
};

