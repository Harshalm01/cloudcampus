import { getStoredToken } from "../../lib/api";
import type { StudioTreeNode } from "../../studio/services/studioApi";
import { browserWebStore, isBrowserWebMode } from "./browserWebStore";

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
  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error("Backend API is not available on this host.");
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
  authConfig: () =>
    webFetch<{ google_enabled: boolean; google_client_id: string | null; smtp_enabled: boolean }>(
      "/api/v1/web/auth/config"
    ),
  requestOtp: (email: string) =>
    webFetch<{ sent: boolean; email: string; delivery: "smtp" | "local_dev"; dev_otp?: string; challenge?: string }>(
      "/api/v1/web/auth/otp/request",
      {
        method: "POST",
        body: JSON.stringify({ email }),
      }
    ),
  verifyOtp: (email: string, code: string, challenge?: string | null) =>
    webFetch<{ token: string; username: string; email: string }>("/api/v1/web/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({ email, code, ...(challenge ? { challenge } : {}) }),
    }),
  googleSignIn: (id_token: string, access_token?: string) =>
    webFetch<{ token: string; username: string; email: string }>("/api/v1/web/auth/google", {
      method: "POST",
      body: JSON.stringify(access_token ? { access_token } : { id_token }),
    }),
  templates: async () =>
    isBrowserWebMode()
      ? browserWebStore.templates()
      : webFetch<{ items: { id: string; label: string }[] }>("/api/v1/web/templates"),
  projects: async () =>
    isBrowserWebMode()
      ? browserWebStore.projects()
      : webFetch<{ items: WebProjectItem[] }>("/api/v1/web/projects"),
  createProject: async (name: string, template_id: string, description?: string) =>
    isBrowserWebMode()
      ? browserWebStore.createProject(name, template_id, description)
      : webFetch<WebProjectItem>("/api/v1/web/projects", {
          method: "POST",
          body: JSON.stringify({ name, template_id, description: description ?? null }),
        }),
  deleteProject: async (id: string) =>
    isBrowserWebMode()
      ? browserWebStore.deleteProject(id)
      : webFetch<{ deleted: string }>(`/api/v1/web/projects/${encodeURIComponent(id)}`, {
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
  fileTree: async (projectId: string) =>
    isBrowserWebMode()
      ? browserWebStore.fileTree(projectId)
      : webFetch<{ items: StudioTreeNode[] }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/files/tree`),
  readFile: async (projectId: string, path: string) =>
    isBrowserWebMode()
      ? browserWebStore.readFile(projectId, path)
      : webFetch<{ path: string; content: string; sha256: string }>(
          `/api/v1/web/projects/${encodeURIComponent(projectId)}/files/read?path=${encodeURIComponent(path)}`
        ),
  writeFile: async (projectId: string, path: string, content: string, expected_sha256?: string) =>
    isBrowserWebMode()
      ? browserWebStore.writeFile(projectId, path, content)
      : webFetch<{ path: string; sha256: string }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/files/write`, {
          method: "POST",
          body: JSON.stringify({ path, content, expected_sha256 }),
        }),
  createEntry: async (projectId: string, path: string, type: "file" | "directory") =>
    isBrowserWebMode()
      ? browserWebStore.createEntry(projectId, path, type)
      : webFetch<{ path: string }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/files/create`, {
          method: "POST",
          body: JSON.stringify({ path, type }),
        }),
  renameEntry: async (projectId: string, old_path: string, new_path: string) =>
    isBrowserWebMode()
      ? browserWebStore.renameEntry(projectId, old_path, new_path)
      : webFetch<{ path: string }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/files/rename`, {
          method: "POST",
          body: JSON.stringify({ old_path, new_path }),
        }),
  deleteEntry: async (projectId: string, path: string) =>
    isBrowserWebMode()
      ? browserWebStore.deleteEntry(projectId, path)
      : webFetch<{ deleted: string }>(
          `/api/v1/web/projects/${encodeURIComponent(projectId)}/files/delete?path=${encodeURIComponent(path)}`,
          { method: "DELETE" }
        ),
  integrations: async () =>
    isBrowserWebMode()
      ? browserWebStore.integrations()
      : webFetch<{
          github: { connected: boolean; account_label: string | null; masked_token?: string | null };
          vercel: { connected: boolean; account_label: string | null; masked_token?: string | null };
        }>("/api/v1/web/integrations"),
  revealIntegrationToken: async (provider: "github" | "vercel") =>
    isBrowserWebMode()
      ? { provider, token: browserWebStore.integrations()[provider].token ?? "" }
      : webFetch<{ provider: string; token: string }>(`/api/v1/web/integrations/${provider}/reveal`),
  connectIntegration: async (provider: "github" | "vercel", token: string) =>
    isBrowserWebMode()
      ? browserWebStore.connectIntegration(provider, token)
      : webFetch<{ provider: string; connected: boolean; account_label: string }>(
          "/api/v1/web/integrations/connect",
          { method: "POST", body: JSON.stringify({ provider, token }) }
        ),
  disconnectIntegration: async (provider: "github" | "vercel") =>
    isBrowserWebMode()
      ? browserWebStore.disconnectIntegration(provider)
      : webFetch<{ provider: string; connected: boolean }>(
          `/api/v1/web/integrations/${provider}`,
          { method: "DELETE" }
        ),
  githubRepos: async (q = "") =>
    isBrowserWebMode()
      ? browserWebStore.githubRepos(q)
      : webFetch<{
          items: { full_name: string; name: string; private: boolean; default_branch: string; clone_url: string }[];
        }>(`/api/v1/web/github/repos?q=${encodeURIComponent(q)}`),
  githubBranches: async (repo: string) =>
    isBrowserWebMode()
      ? browserWebStore.githubBranches(repo)
      : webFetch<{ items: string[] }>(`/api/v1/web/github/branches?repo=${encodeURIComponent(repo)}`),
  githubImport: async (payload: { name: string; full_name: string; clone_url: string; branch: string }) =>
    isBrowserWebMode()
      ? browserWebStore.githubImport(payload)
      : webFetch<WebProjectItem>("/api/v1/web/github/import", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
  githubPush: async (projectId: string, message: string) =>
    isBrowserWebMode()
      ? browserWebStore.githubPush(projectId, message)
      : webFetch<{ output: string }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/git/push`, {
          method: "POST",
          body: JSON.stringify({ message }),
        }),
  githubSetRemote: async (projectId: string, repo: string) =>
    isBrowserWebMode()
      ? browserWebStore.githubSetRemote(projectId, repo)
      : webFetch<{ repo_full_name: string; remote_url: string; branch: string }>(
          `/api/v1/web/projects/${encodeURIComponent(projectId)}/git/remote`,
          { method: "POST", body: JSON.stringify({ repo }) }
        ),
  githubCreateBranch: async (projectId: string, branch: string) =>
    isBrowserWebMode()
      ? browserWebStore.githubCreateBranch(projectId, branch)
      : webFetch<{ branch: string; repo_full_name: string | null }>(
          `/api/v1/web/projects/${encodeURIComponent(projectId)}/git/branch`,
          { method: "POST", body: JSON.stringify({ branch }) }
        ),
  syncEnvToVercel: async (projectId: string, projectNameOverride?: string) =>
    browserWebStore.syncEnvToVercel(projectId, projectNameOverride),
  pgStatus: async () =>
    webFetch<{ configured: boolean }>("/api/v1/web/db/status"),
  adminUsers: async () =>
    webFetch<{
      is_admin: boolean;
      db_enabled: boolean;
      total_users: number;
      users: {
        email: string;
        name: string;
        auth_provider: string;
        login_count: number;
        first_seen_at: string;
        last_seen_at: string;
      }[];
    }>("/api/v1/web/admin/users"),
  pgCloudState: async () =>
    webFetch<{
      db_enabled: boolean;
      projects: WebProjectItem[];
      integrations: {
        github: { connected: boolean; account_label: string | null; token?: string };
        vercel: { connected: boolean; account_label: string | null; token?: string };
      } | null;
    }>("/api/v1/web/cloud/state"),
  pgCloudSync: async (payload: {
    projects: WebProjectItem[];
    integrations: {
      github: { connected: boolean; account_label: string | null; token?: string };
      vercel: { connected: boolean; account_label: string | null; token?: string };
    };
  }) =>
    webFetch<{ ok: boolean; synced_projects?: number; db_enabled?: boolean }>(
      "/api/v1/web/cloud/sync",
      { method: "POST", body: JSON.stringify(payload) }
    ),
  pgListLinks: async (projectId: string) =>
    webFetch<{
      items: {
        id: string;
        provider: string;
        label: string;
        host_preview?: string;
        db_name?: string;
        status: string;
      }[];
    }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/databases`),
  pgAddLink: async (projectId: string, payload: { provider: string; label: string; connection_string: string }) =>
    webFetch<{
      id: string;
      provider: string;
      label: string;
      host_preview?: string;
      db_name?: string;
      status: string;
      version?: string;
      latency_ms?: number;
    }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/databases`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  pgDeleteLink: async (projectId: string, dbLinkId: string) =>
    webFetch<{ deleted: string }>(
      `/api/v1/web/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbLinkId)}`,
      { method: "DELETE" }
    ),
  pgTestLink: async (projectId: string, dbLinkId: string) =>
    webFetch<{ ok: boolean; version: string; latency_ms: number; host: string; database: string }>(
      `/api/v1/web/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbLinkId)}/test`,
      { method: "POST", body: JSON.stringify({}) }
    ),
  pgListTables: async (projectId: string, dbLinkId: string) =>
    webFetch<{ tables: { schema: string; name: string; type: string }[] }>(
      `/api/v1/web/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbLinkId)}/tables`
    ),
  pgGetSchema: async (projectId: string, dbLinkId: string) =>
    webFetch<{
      tables: {
        schema: string;
        name: string;
        columns: {
          name: string;
          data_type: string;
          nullable: boolean;
          is_pk: boolean;
          is_fk: boolean;
        }[];
      }[];
      relations: {
        from_schema: string;
        from_table: string;
        from_column: string;
        to_schema: string;
        to_table: string;
        to_column: string;
      }[];
    }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbLinkId)}/schema`),
  pgRunQuery: async (projectId: string, dbLinkId: string, sql: string) =>
    webFetch<{
      columns: string[];
      rows: unknown[][];
      row_count: number;
      truncated?: boolean;
      duration_ms: number;
    }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbLinkId)}/query`, {
      method: "POST",
      body: JSON.stringify({ sql }),
    }),
  collabSharedProjects: async () =>
    webFetch<{ items: (WebProjectItem & { shared?: boolean; owner_email?: string })[] }>(
      "/api/v1/web/collab/shared-projects"
    ),
  collabListMembers: async (projectId: string, projectName: string) =>
    webFetch<{
      items: {
        id: string;
        owner_email: string;
        member_email: string;
        member_name: string;
        role: "admin" | "member";
        status: "pending" | "accepted" | "declined";
        color: string;
        invited_at: string;
        responded_at: string | null;
      }[];
      is_admin: boolean;
      admin_email: string;
      max_members: number;
    }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/members?project_name=${encodeURIComponent(projectName)}`),
  collabInviteMember: async (projectId: string, projectName: string, email: string) =>
    webFetch<{
      id: string;
      member_email: string;
      member_name: string;
      role: string;
      status: string;
      color: string;
      email_sent: boolean;
      email_error: string | null;
    }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/members`, {
      method: "POST",
      body: JSON.stringify({ email, project_name: projectName }),
    }),
  collabRemoveMember: async (projectId: string, memberId: string) =>
    webFetch<{ deleted: string }>(
      `/api/v1/web/projects/${encodeURIComponent(projectId)}/members/${encodeURIComponent(memberId)}`,
      { method: "DELETE" }
    ),
  collabHeartbeat: async (
    projectId: string,
    payload: {
      active_file: string;
      cursor_line: number;
      cursor_col: number;
      color?: string;
      mouse_x?: number;
      mouse_y?: number;
    }
  ) =>
    webFetch<{
      peers: {
        user_email: string;
        user_name: string;
        active_file: string;
        cursor_line: number;
        cursor_col: number;
        color: string;
        mouse_x?: number;
        mouse_y?: number;
        last_seen_at: string;
      }[];
      self_email: string;
    }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/collab/presence`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  collabSaveFile: async (projectId: string, path: string, content: string) =>
    webFetch<{ ok: boolean; path: string }>(
      `/api/v1/web/projects/${encodeURIComponent(projectId)}/collab/file`,
      { method: "PUT", body: JSON.stringify({ path, content }) }
    ),
  collabGetFile: async (projectId: string, path: string) =>
    webFetch<{
      item: { path: string; content: string; updated_by: string; updated_at: string } | null;
    }>(
      `/api/v1/web/projects/${encodeURIComponent(projectId)}/collab/file?path=${encodeURIComponent(path)}`
    ),
  collabListFiles: async (projectId: string) =>
    webFetch<{
      items: { path: string; content: string; updated_by: string; updated_at: string }[];
    }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/collab/files`),
  collabSyncProject: async (project: WebProjectItem, files: Record<string, string>) =>
    webFetch<{ ok: boolean; synced_files: number }>(
      `/api/v1/web/projects/${encodeURIComponent(project.id)}/collab/sync`,
      { method: "POST", body: JSON.stringify({ project, files }) }
    ),
  collabActivity: async (projectId: string) =>
    webFetch<{
      items: {
        id: string;
        actor_email: string;
        actor_name: string;
        action: string;
        detail: string;
        created_at: string;
      }[];
    }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/collab/activity`),
  collabLogActivity: async (projectId: string, action: string, detail = "") =>
    webFetch<{ id: string; ok: boolean }>(
      `/api/v1/web/projects/${encodeURIComponent(projectId)}/collab/activity`,
      { method: "POST", body: JSON.stringify({ action, detail }) }
    ),
  deploy: async (projectId: string, target: "production" | "preview" = "production", customName?: string) =>
    isBrowserWebMode()
      ? browserWebStore.deploy(projectId, target, customName)
      : webFetch<{ id: string; status: string; url: string | null }>(
          `/api/v1/web/projects/${encodeURIComponent(projectId)}/deploy`,
          { method: "POST", body: JSON.stringify({ provider: "vercel", target, ...(customName ? { custom_name: customName } : {}) }) }
        ),
  deployments: async (projectId: string) =>
    isBrowserWebMode()
      ? browserWebStore.deployments(projectId)
      : webFetch<{
          items: { id: string; provider: string; status: string; url: string | null; target: string; created_at: string | null }[];
        }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/deployments`),
  refreshDeployment: async (deploymentId: string) =>
    isBrowserWebMode()
      ? browserWebStore.refreshDeployment(deploymentId)
      : webFetch<{ id: string; status: string; url: string | null; logs: string[] }>(
          `/api/v1/web/deployments/${encodeURIComponent(deploymentId)}/refresh`
        ),
  envVars: async (projectId: string) =>
    isBrowserWebMode()
      ? browserWebStore.envVars(projectId)
      : webFetch<{ items: { key: string; value: string; is_secret: boolean }[] }>(
          `/api/v1/web/projects/${encodeURIComponent(projectId)}/env`
        ),
  saveEnvVars: async (projectId: string, variables: { key: string; value: string; is_secret: boolean }[]) =>
    isBrowserWebMode()
      ? browserWebStore.saveEnvVars(projectId, variables)
      : webFetch<{ updated: number }>(`/api/v1/web/projects/${encodeURIComponent(projectId)}/env`, {
          method: "PUT",
          body: JSON.stringify({ variables }),
        }),
  databases: async (projectId: string) =>
    isBrowserWebMode()
      ? browserWebStore.databases(projectId)
      : webFetch<{ items: { id: string; provider: string; label: string; status: string }[] }>(
          `/api/v1/web/projects/${encodeURIComponent(projectId)}/databases`
        ),
  addDatabase: async (projectId: string, payload: { provider: string; label: string; connection_string: string }) =>
    isBrowserWebMode()
      ? browserWebStore.addDatabase(projectId, payload)
      : webFetch<{ id: string; provider: string; label: string; status: string }>(
          `/api/v1/web/projects/${encodeURIComponent(projectId)}/databases`,
          { method: "POST", body: JSON.stringify(payload) }
        ),
  deleteDatabase: async (projectId: string, dbLinkId: string) =>
    isBrowserWebMode()
      ? browserWebStore.deleteDatabase(projectId, dbLinkId)
      : webFetch<{ deleted: string }>(
          `/api/v1/web/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbLinkId)}`,
          { method: "DELETE" }
        ),
};

