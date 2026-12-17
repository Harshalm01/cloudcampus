import type {
  AuditLogItem,
  AuthStatus,
  BackupItem,
  BuildLogItem,
  ContainerItem,
  ContainerStatItem,
  DatabaseItem,
  DeploymentItem,
  DomainItem,
  EnvVarEntry,
  HardwareProfile,
  HealthStatus,
  NetworkingStatus,
  PlatformSettings,
  ProjectItem,
  PublicAccessStatus,
  StorageOverview,
  SystemMetrics,
} from "../types/system";

const TOKEN_KEY = "campuscloud_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  code: string;
  hint?: string;

  constructor(status: number, code: string, message: string, hint?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.hint = hint;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    let code = "API_ERROR";
    let message = `Request failed (${res.status})`;
    let hint: string | undefined;
    try {
      const data = await res.json();
      const detail = data?.detail ?? data?.error ?? data;
      if (detail && typeof detail === "object") {
        code = detail.code ?? code;
        message = detail.message ?? message;
        hint = detail.hint;
      } else if (typeof detail === "string") {
        message = detail;
      }
    } catch {
      // ignore json parse failure
    }
    throw new ApiError(res.status, code, message, hint);
  }

  return (await res.json()) as T;
}

export const api = {
  health: () => request<HealthStatus>("/api/v1/health"),
  authStatus: () => request<AuthStatus>("/api/v1/auth/status"),
  setupOwner: (username: string, password: string) =>
    request<{ token: string; username: string; expires_at: string }>("/api/v1/auth/setup", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  login: (username: string, password: string) =>
    request<{ token: string; username: string; expires_at: string }>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request<{ status: string }>("/api/v1/auth/logout", { method: "POST" }),
  hardware: () => request<HardwareProfile>("/api/v1/system/hardware"),
  metrics: () => request<SystemMetrics>("/api/v1/system/metrics"),
  settings: () => request<PlatformSettings>("/api/v1/settings"),
  updateSettings: (payload: Partial<PlatformSettings>) =>
    request<PlatformSettings>("/api/v1/settings", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  auditLogs: (limit = 50) => request<{ items: AuditLogItem[] }>(`/api/v1/audit-logs?limit=${limit}`),
  deleteAuditLog: (id: string) =>
    request<{ deleted: string }>(`/api/v1/audit-logs/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  clearAuditLogs: () =>
    request<{ cleared: number }>("/api/v1/audit-logs", {
      method: "DELETE",
    }),
  containers: () =>
    request<{ docker_available: boolean; items: ContainerItem[]; guidance: string | null }>(
      "/api/v1/containers"
    ),
  containerStats: () =>
    request<{ docker_available: boolean; items: ContainerStatItem[]; guidance: string | null }>(
      "/api/v1/containers/stats"
    ),
  startContainer: (id: string) =>
    request<{ id: string; status: string }>(`/api/v1/containers/${encodeURIComponent(id)}/start`, {
      method: "POST",
    }),
  stopContainer: (id: string) =>
    request<{ id: string; status: string }>(`/api/v1/containers/${encodeURIComponent(id)}/stop`, {
      method: "POST",
    }),
  restartContainer: (id: string) =>
    request<{ id: string; status: string }>(`/api/v1/containers/${encodeURIComponent(id)}/restart`, {
      method: "POST",
    }),
  containerLogs: (id: string, tail = 200) =>
    request<{ id: string; lines: string[] }>(
      `/api/v1/containers/${encodeURIComponent(id)}/logs?tail=${tail}`
    ),
  stopAllManaged: () =>
    request<{ stopped_ids: string[]; count: number }>("/api/v1/containers/stop-all", {
      method: "POST",
    }),
  projects: () => request<{ items: ProjectItem[] }>("/api/v1/projects"),
  createProject: (payload: {
    name: string;
    source_type: "local" | "git";
    source_path?: string;
    git_url?: string;
  }) =>
    request<ProjectItem>("/api/v1/projects", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteProject: (id: string) =>
    request<{ deleted: string }>(`/api/v1/projects/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  projectEnv: (id: string) =>
    request<{ items: EnvVarEntry[] }>(`/api/v1/projects/${encodeURIComponent(id)}/env`),
  updateProjectEnv: (id: string, variables: EnvVarEntry[]) =>
    request<{ updated: number }>(`/api/v1/projects/${encodeURIComponent(id)}/env`, {
      method: "PUT",
      body: JSON.stringify({ variables }),
    }),
  deployProject: (id: string) =>
    request<{ deployment_id: string; version: number; status: string; assigned_port: number }>(
      `/api/v1/projects/${encodeURIComponent(id)}/deploy`,
      { method: "POST" }
    ),
  projectDeployments: (id: string) =>
    request<{ items: DeploymentItem[] }>(
      `/api/v1/projects/${encodeURIComponent(id)}/deployments`
    ),
  deploymentLogs: (projectId: string, deploymentId: string) =>
    request<{ deployment_id: string; status: string; items: BuildLogItem[] }>(
      `/api/v1/projects/${encodeURIComponent(projectId)}/deployments/${encodeURIComponent(
        deploymentId
      )}/logs`
    ),
  databases: () => request<{ items: DatabaseItem[] }>("/api/v1/databases"),
  createDatabase: (payload: { name: string; db_name: string; username: string }) =>
    request<DatabaseItem>("/api/v1/databases", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  databaseConnection: (id: string) =>
    request<{ connection_string: string; password: string; port: number; username: string; db_name: string }>(
      `/api/v1/databases/${encodeURIComponent(id)}/connection`
    ),
  startDatabase: (id: string) =>
    request<DatabaseItem>(`/api/v1/databases/${encodeURIComponent(id)}/start`, { method: "POST" }),
  stopDatabase: (id: string) =>
    request<DatabaseItem>(`/api/v1/databases/${encodeURIComponent(id)}/stop`, { method: "POST" }),
  deleteDatabase: (id: string) =>
    request<{ deleted: string }>(`/api/v1/databases/${encodeURIComponent(id)}`, { method: "DELETE" }),
  backupDatabase: (id: string) =>
    request<BackupItem>(`/api/v1/databases/${encodeURIComponent(id)}/backup`, { method: "POST" }),
  backupPlatform: () => request<BackupItem>("/api/v1/backups/platform", { method: "POST" }),
  backups: () => request<{ items: BackupItem[] }>("/api/v1/backups"),
  restoreBackup: (id: string) =>
    request<{ restored: string }>(`/api/v1/backups/${encodeURIComponent(id)}/restore`, {
      method: "POST",
    }),
  storageOverview: () => request<StorageOverview>("/api/v1/storage/overview"),
  networkingStatus: () => request<NetworkingStatus>("/api/v1/networking/status"),
  domains: () => request<{ items: DomainItem[] }>("/api/v1/domains"),
  createDomain: (payload: { project_id: string; hostname: string; tls_enabled: boolean }) =>
    request<DomainItem>("/api/v1/domains", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteDomain: (id: string) =>
    request<{ deleted: string }>(`/api/v1/domains/${encodeURIComponent(id)}`, { method: "DELETE" }),
  startProxy: () =>
    request<{ proxy_running: boolean }>("/api/v1/networking/proxy/start", { method: "POST" }),
  stopProxy: () =>
    request<{ proxy_running: boolean }>("/api/v1/networking/proxy/stop", { method: "POST" }),
  publicAccessStatus: () => request<PublicAccessStatus>("/api/v1/public-access/status"),
  enablePublicAccess: (project_id: string, make_default_root = true) =>
    request<{ enabled: boolean; public_url: string | null }>("/api/v1/public-access/enable", {
      method: "POST",
      body: JSON.stringify({ project_id, make_default_root }),
    }),
  disablePublicAccess: (project_id?: string) =>
    request<{ enabled: boolean }>("/api/v1/public-access/disable", {
      method: "POST",
      body: JSON.stringify({ project_id: project_id ?? null }),
    }),
  emergencyStopPublicAccess: () =>
    request<{ stopped: boolean }>("/api/v1/public-access/emergency-stop", { method: "POST" }),
  restartTunnel: () =>
    request<{ tunnel: PublicAccessStatus["tunnel"] }>("/api/v1/public-access/restart", {
      method: "POST",
    }),
  updatePublicAccessSettings: (auto_recover: boolean) =>
    request<{ tunnel: PublicAccessStatus["tunnel"] }>("/api/v1/public-access/settings", {
      method: "PATCH",
      body: JSON.stringify({ auto_recover }),
    }),
  tunnelLogs: (limit = 200) =>
    request<{ items: string[] }>(`/api/v1/public-access/logs?limit=${limit}`),
  setupStatus: () => request<SetupStatusResponse>("/api/v1/setup/status"),
  setupScan: () =>
    request<{ state: SetupPersistedState; report: ReadinessReport }>("/api/v1/setup/scan", {
      method: "POST",
    }),
  setupPlan: (dependency_ids?: string[], include_optional = false) =>
    request<{ plan: InstallPlanItem[]; report: ReadinessReport }>("/api/v1/setup/plan", {
      method: "POST",
      body: JSON.stringify({ dependency_ids: dependency_ids ?? null, include_optional }),
    }),
  setupInstall: (dependency_ids?: string[], include_optional = false) =>
    request<InstallJobState>("/api/v1/setup/install", {
      method: "POST",
      body: JSON.stringify({ dependency_ids: dependency_ids ?? null, include_optional }),
    }),
  setupInstallStatus: () => request<InstallJobState>("/api/v1/setup/install/status"),
  setupSkipOptional: (dependency_id: string, skip = true) =>
    request<{ state: SetupPersistedState }>("/api/v1/setup/skip-optional", {
      method: "POST",
      body: JSON.stringify({ dependency_id, skip }),
    }),
  setupComplete: () =>
    request<{ state: SetupPersistedState; report: ReadinessReport; can_unlock_dashboard: boolean }>(
      "/api/v1/setup/complete",
      { method: "POST" }
    ),
};

export interface SetupDependencyItem {
  id: string;
  name: string;
  description: string;
  category: string;
  mandatory: boolean;
  min_version: string;
  installed_version: string | null;
  status: string;
  healthy: boolean;
  executable_path: string | null;
  install_method: string;
  winget_id: string | null;
  official_url: string;
  requires_admin: boolean;
  restart_required: boolean;
  depends_on: string[];
  error: string | null;
  hint: string | null;
}

export interface ReadinessReport {
  mandatory_passed: boolean;
  can_unlock_dashboard: boolean;
  pending_reboot: boolean;
  winget_available: boolean;
  os: { system: string; release: string; version: string; arch: string };
  dependencies: SetupDependencyItem[];
}

export interface SetupPersistedState {
  completed: boolean;
  last_verified_at: string | null;
  skipped_optional: string[];
  pending_restart_ids: string[];
  incomplete_plan: string[];
  last_error: string | null;
}

export interface InstallPlanItem {
  id: string;
  name: string;
  mandatory: boolean;
  current_status: string;
  actionable: boolean;
  requires_admin: boolean;
  restart_required: boolean;
  summary: string;
  official_url: string;
}

export interface InstallJobState {
  running: boolean;
  completed: boolean;
  restart_required: boolean;
  current_dependency: string | null;
  step_index: number;
  total_steps: number;
  results: Record<string, string>;
  logs: string[];
  error: string | null;
}

export interface SetupStatusResponse {
  state: SetupPersistedState;
  report: ReadinessReport;
  can_unlock_dashboard: boolean;
  install_job: InstallJobState;
}

export function subscribeMetricsStream(
  onMetrics: (metrics: SystemMetrics) => void,
  onError?: () => void
): () => void {
  const token = getStoredToken();
  const url = token
    ? `/api/v1/system/metrics/stream?token=${encodeURIComponent(token)}`
    : "/api/v1/system/metrics/stream";

  const source = new EventSource(url);
  source.addEventListener("metrics", (event) => {
    try {
      const parsed = JSON.parse((event as MessageEvent).data) as SystemMetrics;
      onMetrics(parsed);
    } catch {
      // ignore malformed frame
    }
  });
  source.onerror = () => {
    onError?.();
  };

  return () => {
    source.close();
  };
}

