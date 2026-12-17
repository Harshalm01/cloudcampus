import { getStoredToken } from "../../lib/api";
import type { StudioTreeNode } from "../../studio/services/studioApi";

export interface WebProjectItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  framework: string;
  language: string;
  source_type: string;
  repo_full_name: string | null;
  branch: string | null;
  production_url: string | null;
  preview_url: string | null;
  created_at: string | null;
  updated_at: string | null;
}

async function webFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body && !(init.body instanceof ArrayBuffer)) {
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

export const webApi = {
  register: (username: string, password: string) =>
    webFetch<{ token: string; username: string }>("/api/v1/web/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  login: (username: string, password: string) =>
    webFetch<{ token: string; username: string }>("/api/v1/web/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  templates: () => webFetch<{ items: { id: string; label: string }[] }>("/api/v1/web/templates"),
  projects: () => webFetch<{ items: WebProjectItem[] }>("/api/v1/web/projects"),
  createProject: (name: string, template_id: string, description?: string) =>
    webFetch<WebProjectItem>("/api/v1/web/projects", {
      method: "POST",
      body: JSON.stringify({ name, template_id, description: description ?? null }),
    }),
  deleteProject: (id: string) =>
    webFetch<{ deleted: string }>(`/api/v1/web/projects/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  importZip: async (name: string, file: File): Promise<WebProjectItem> => {
    const buf = await file.arrayBuffer();
    return webFetch<WebProjectItem>(`/api/v1/web/projects/import-zip?name=${encodeURIComponent(name)}`, {
      method: "POST",
      headers: { "Content-Type": "application/zip" },
      body: buf,
    });
  },
  exportZipUrl: (id: string) => {
    const token = getStoredToken();
    return `/api/v1/web/projects/${encodeURIComponent(id)}/export${token ? `?token=${encodeURIComponent(token)}` : ""}`;
  },
  fileTree: (projectId: string) =>
    webFetch<{ items: StudioTreeNode[] }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/files/tree`),
  readFile: (projectId: string, path: string) =>
    webFetch<{ path: string; content: string; sha256: string }>(
      `/api/v1/web/projects/${encodeURIComponent(projectId)}/files/read?path=${encodeURIComponent(path)}`
    ),
  writeFile: (projectId: string, path: string, content: string, expected_sha256?: string) =>
    webFetch<{ path: string; sha256: string }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/files/write`, {
      method: "POST",
      body: JSON.stringify({ path, content, expected_sha256 }),
    }),
  createEntry: (projectId: string, path: string, type: "file" | "directory") =>
    webFetch<{ path: string }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/files/create`, {
      method: "POST",
      body: JSON.stringify({ path, type }),
    }),
  renameEntry: (projectId: string, old_path: string, new_path: string) =>
    webFetch<{ path: string }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/files/rename`, {
      method: "POST",
      body: JSON.stringify({ old_path, new_path }),
    }),
  deleteEntry: (projectId: string, path: string) =>
    webFetch<{ deleted: string }>(
      `/api/v1/web/projects/${encodeURIComponent(projectId)}/files/delete?path=${encodeURIComponent(path)}`,
      { method: "DELETE" }
    ),
  integrations: () =>
    webFetch<{
      github: { connected: boolean; account_label: string | null };
      vercel: { connected: boolean; account_label: string | null };
    }>("/api/v1/web/integrations"),
  connectIntegration: (provider: "github" | "vercel", token: string) =>
    webFetch<{ provider: string; connected: boolean; account_label: string }>(
      "/api/v1/web/integrations/connect",
      { method: "POST", body: JSON.stringify({ provider, token }) }
    ),
  disconnectIntegration: (provider: "github" | "vercel") =>
    webFetch<{ provider: string; connected: boolean }>(
      `/api/v1/web/integrations/${provider}`,
      { method: "DELETE" }
    ),
  githubRepos: (q = "") =>
    webFetch<{
      items: { full_name: string; name: string; private: boolean; default_branch: string; clone_url: string }[];
    }>(`/api/v1/web/github/repos?q=${encodeURIComponent(q)}`),
  githubBranches: (repo: string) =>
    webFetch<{ items: string[] }>(`/api/v1/web/github/branches?repo=${encodeURIComponent(repo)}`),
  githubImport: (payload: { name: string; full_name: string; clone_url: string; branch: string }) =>
    webFetch<WebProjectItem>("/api/v1/web/github/import", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  githubPush: (projectId: string, message: string) =>
    webFetch<{ output: string }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/git/push`, {
      method: "POST",
      body: JSON.stringify({ message }),
    }),
  deploy: (projectId: string, target: "production" | "preview" = "production") =>
    webFetch<{ id: string; status: string; url: string | null }>(
      `/api/v1/web/projects/${encodeURIComponent(projectId)}/deploy`,
      { method: "POST", body: JSON.stringify({ provider: "vercel", target }) }
    ),
  deployments: (projectId: string) =>
    webFetch<{
      items: { id: string; provider: string; status: string; url: string | null; target: string; created_at: string | null }[];
    }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/deployments`),
  refreshDeployment: (deploymentId: string) =>
    webFetch<{ id: string; status: string; url: string | null; logs: string[] }>(
      `/api/v1/web/deployments/${encodeURIComponent(deploymentId)}/refresh`
    ),
  envVars: (projectId: string) =>
    webFetch<{ items: { key: string; value: string; is_secret: boolean }[] }>(
      `/api/v1/web/projects/${encodeURIComponent(projectId)}/env`
    ),
  saveEnvVars: (projectId: string, variables: { key: string; value: string; is_secret: boolean }[]) =>
    webFetch<{ updated: number }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/env`, {
      method: "PUT",
      body: JSON.stringify({ variables }),
    }),
  databases: (projectId: string) =>
    webFetch<{ items: { id: string; provider: string; label: string; status: string }[] }>(
      `/api/v1/web/projects/${encodeURIComponent(projectId)}/databases`
    ),
  addDatabase: (projectId: string, payload: { provider: string; label: string; connection_string: string }) =>
    webFetch<{ id: string; provider: string; label: string; status: string }>(
      `/api/v1/web/projects/${encodeURIComponent(projectId)}/databases`,
      { method: "POST", body: JSON.stringify(payload) }
    ),
  deleteDatabase: (projectId: string, dbLinkId: string) =>
    webFetch<{ deleted: string }>(
      `/api/v1/web/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbLinkId)}`,
      { method: "DELETE" }
    ),
};

