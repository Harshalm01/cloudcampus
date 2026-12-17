import { getStoredToken } from "../../lib/api";

export interface StudioTreeNode {
  name: string;
  path: string;
  type: "file" | "directory";
  size?: number;
  children?: StudioTreeNode[];
}

export interface StudioProjectRef {
  id: string;
  name: string;
  slug: string;
  path: string;
  framework: string;
  status: string;
  local_url: string | null;
}

export interface StudioTemplate {
  id: string;
  label: string;
}

export interface GitChange {
  status: string;
  staged: boolean;
  path: string;
}

export interface GitStatus {
  is_repo: boolean;
  branch: string | null;
  changes: GitChange[];
  branches: string[];
  user_name?: string;
  user_email?: string;
  remote_url?: string;
  credential_helper?: string | null;
  gh_installed?: boolean;
  gh_logged_in?: boolean;
  gh_user?: string | null;
}

async function studioFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(path, { ...init, headers, credentials: "include" });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      msg = data?.detail?.message ?? data?.detail ?? msg;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export const studioApi = {
  workspaces: () =>
    studioFetch<{ templates: StudioTemplate[]; projects: StudioProjectRef[] }>(
      "/api/v1/studio/workspaces"
    ),
  pickFolder: () =>
    studioFetch<{ path: string | null }>("/api/v1/studio/workspaces/pick-folder", {
      method: "POST",
    }),
  openWorkspace: (path: string) =>
    studioFetch<{ path: string; name: string }>("/api/v1/studio/workspaces/open", {
      method: "POST",
      body: JSON.stringify({ path }),
    }),
  createTemplate: (name: string, template_id: string) =>
    studioFetch<{ path: string; name: string; slug: string }>(
      "/api/v1/studio/workspaces/create-template",
      {
        method: "POST",
        body: JSON.stringify({ name, template_id }),
      }
    ),
  fileTree: (workspace: string) =>
    studioFetch<{ root: string; items: StudioTreeNode[] }>(
      `/api/v1/studio/files/tree?workspace=${encodeURIComponent(workspace)}`
    ),
  readFile: (workspace: string, path: string) =>
    studioFetch<{ path: string; content: string; sha256: string; size: number }>(
      `/api/v1/studio/files/read?workspace=${encodeURIComponent(workspace)}&path=${encodeURIComponent(path)}`
    ),
  writeFile: (workspace: string, path: string, content: string, expected_sha256?: string) =>
    studioFetch<{ path: string; sha256: string; size: number }>("/api/v1/studio/files/write", {
      method: "POST",
      body: JSON.stringify({ workspace, path, content, expected_sha256 }),
    }),
  createEntry: (workspace: string, path: string, type: "file" | "directory") =>
    studioFetch<{ path: string; type: string }>("/api/v1/studio/files/create", {
      method: "POST",
      body: JSON.stringify({ workspace, path, type }),
    }),
  renameEntry: (workspace: string, old_path: string, new_path: string) =>
    studioFetch<{ path: string }>("/api/v1/studio/files/rename", {
      method: "POST",
      body: JSON.stringify({ workspace, old_path, new_path }),
    }),
  deleteEntry: (workspace: string, path: string) =>
    studioFetch<{ deleted: string }>(
      `/api/v1/studio/files/delete?workspace=${encodeURIComponent(workspace)}&path=${encodeURIComponent(path)}`,
      { method: "DELETE" }
    ),
  searchFiles: (workspace: string, q: string) =>
    studioFetch<{ items: { path: string; line: number; preview: string }[] }>(
      `/api/v1/studio/files/search?workspace=${encodeURIComponent(workspace)}&q=${encodeURIComponent(q)}`
    ),
  tooling: () => studioFetch<Record<string, Record<string, { installed: boolean; version?: string | null; path?: string | null }>>>("/api/v1/studio/tooling"),
  createTerminal: (workspace: string, shell: "powershell" | "cmd" | "wsl" = "powershell") =>
    studioFetch<{ id: string; shell: string; cwd: string }>("/api/v1/studio/terminal/sessions", {
      method: "POST",
      body: JSON.stringify({ workspace, shell }),
    }),
  closeTerminal: (id: string) =>
    studioFetch<{ closed: string }>(`/api/v1/studio/terminal/sessions/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  startRun: (workspace: string, file_path?: string) =>
    studioFetch<{ id: string; command: string; status: string; pid: number | null }>(
      "/api/v1/studio/run/start",
      { method: "POST", body: JSON.stringify({ workspace, file_path: file_path ?? null }) }
    ),
  stopRun: (runId: string) =>
    studioFetch<{ id: string; status: string }>(`/api/v1/studio/run/stop/${encodeURIComponent(runId)}`, {
      method: "POST",
    }),
  runStatus: (runId: string) =>
    studioFetch<{ id: string; command: string; status: string; exit_code: number | null; logs: string[] }>(
      `/api/v1/studio/run/status/${encodeURIComponent(runId)}`
    ),
  gitStatus: (workspace: string) =>
    studioFetch<GitStatus>(`/api/v1/studio/git/status?workspace=${encodeURIComponent(workspace)}`),
  gitDiff: (workspace: string, path?: string) =>
    studioFetch<{ diff: string }>(
      `/api/v1/studio/git/diff?workspace=${encodeURIComponent(workspace)}${path ? `&path=${encodeURIComponent(path)}` : ""}`
    ),
  gitStage: (workspace: string, path = ".") =>
    studioFetch<{ staged: string }>("/api/v1/studio/git/stage", {
      method: "POST",
      body: JSON.stringify({ workspace, path }),
    }),
  gitUnstage: (workspace: string, path: string) =>
    studioFetch<{ unstaged: string }>("/api/v1/studio/git/unstage", {
      method: "POST",
      body: JSON.stringify({ workspace, path }),
    }),
  gitCommit: (workspace: string, message: string) =>
    studioFetch<{ output: string }>("/api/v1/studio/git/commit", {
      method: "POST",
      body: JSON.stringify({ workspace, message }),
    }),
  gitPull: (path: string) =>
    studioFetch<{ output: string }>("/api/v1/studio/git/pull", {
      method: "POST",
      body: JSON.stringify({ path }),
    }),
  gitPush: (path: string) =>
    studioFetch<{ output: string }>("/api/v1/studio/git/push", {
      method: "POST",
      body: JSON.stringify({ path }),
    }),
  gitSetIdentity: (workspace: string, name: string, email: string) =>
    studioFetch<{ updated: boolean }>("/api/v1/studio/git/identity", {
      method: "POST",
      body: JSON.stringify({ workspace, name, email }),
    }),
  deploy: (workspace: string, project_id?: string, name?: string) =>
    studioFetch<{
      project_id: string;
      deployment_id: string;
      version: number;
      status: string;
      assigned_port: number;
      local_url: string;
    }>("/api/v1/studio/deploy", {
      method: "POST",
      body: JSON.stringify({ workspace, project_id: project_id ?? null, name: name ?? null }),
    }),
};

