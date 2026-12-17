export interface HealthStatus {
  status: "ok" | "degraded";
  service: string;
  version: string;
  uptime_seconds: number;
  database: string;
  docker: {
    installed: boolean;
    running: boolean;
    version: string | null;
  };
}

export interface AuthStatus {
  initialized: boolean;
  authenticated: boolean;
  username: string | null;
}

export interface HardwareProfile {
  hostname: string;
  os: {
    system: string;
    release: string;
    version: string;
    machine: string;
  };
  cpu: {
    model: string;
    physical_cores: number;
    logical_cores: number;
    max_freq_mhz: number | null;
  };
  memory: {
    total_bytes: number;
    total_gb: number;
    recommended_budget_gb: number;
  };
  disk: {
    mount: string;
    total_bytes: number;
    free_bytes: number;
    total_gb: number;
    free_gb: number;
  };
  prerequisites: {
    docker_installed: boolean;
    docker_running: boolean;
    docker_version: string | null;
    wsl_installed: boolean;
    git_installed: boolean;
    git_version: string | null;
    guidance: string | null;
  };
}

export interface SystemMetrics {
  timestamp: string;
  cpu: {
    percent: number;
    per_core: number[];
  };
  memory: {
    total_bytes: number;
    used_bytes: number;
    available_bytes: number;
    percent: number;
  };
  disk: {
    mount: string;
    total_bytes: number;
    used_bytes: number;
    free_bytes: number;
    percent: number;
  };
  network: {
    rx_bytes_per_sec: number;
    tx_bytes_per_sec: number;
    total_rx_bytes: number;
    total_tx_bytes: number;
  };
}

export interface PlatformSettings {
  max_cpu_percent: number;
  max_memory_percent: number;
  max_concurrent_builds: number;
  lan_access_enabled: boolean;
}

export interface AuditLogItem {
  id: string;
  action: string;
  actor: string;
  target_type: string;
  target_id: string | null;
  status: string;
  details: string | null;
  client_ip: string;
  created_at: string | null;
}

export interface ContainerItem {
  id: string;
  name: string;
  image: string;
  state: string;
  status: string;
  ports: string;
  managed: boolean;
  created_at: string;
}

export interface ContainerStatItem {
  id: string;
  name: string;
  cpu_percent: string;
  memory_usage: string;
  memory_percent: string;
  net_io: string;
  block_io: string;
  pids: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  slug: string;
  source_type: "local" | "git";
  source_path: string;
  git_url: string | null;
  detected_framework: string;
  status: string;
  assigned_port: number | null;
  local_url: string | null;
  container_id: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface DeploymentItem {
  id: string;
  version: number;
  image_tag: string;
  container_id: string | null;
  status: string;
  build_duration_ms: number | null;
  health_check_passed: boolean;
  error_summary: string | null;
  started_at: string | null;
  finished_at: string | null;
}

export interface BuildLogItem {
  stream: string;
  message: string;
  created_at: string;
}

export interface EnvVarEntry {
  key: string;
  value: string;
  is_secret: boolean;
}

export interface DatabaseItem {
  id: string;
  name: string;
  slug: string;
  engine: string;
  version: string;
  container_id: string | null;
  port: number;
  username: string;
  db_name: string;
  volume_path: string;
  status: string;
  created_at: string | null;
}

export interface BackupItem {
  id: string;
  target_type: string;
  target_id: string | null;
  target_name: string;
  file_path: string;
  size_bytes: number;
  checksum_sha256: string;
  status: string;
  created_at: string | null;
}

export interface StorageOverview {
  data_dir: string;
  total_bytes: number;
  breakdown: {
    projects_bytes: number;
    volumes_bytes: number;
    backups_bytes: number;
    logs_bytes: number;
    metadata_db_bytes: number;
  };
}

export interface DomainItem {
  id: string;
  project_id: string;
  hostname: string;
  target_port: number;
  tls_enabled: boolean;
  url: string;
  created_at: string | null;
}

export interface NetworkingStatus {
  proxy_running: boolean;
  lan_ip: string;
  lan_access_enabled: boolean;
  agent_local_url: string;
  agent_lan_url: string | null;
  caddyfile: string;
}

export interface TunnelStatusInfo {
  provider: string;
  status: string;
  public_url: string | null;
  pid: number | null;
  uptime_seconds: number;
  recovery_attempts: number;
  auto_recover: boolean;
  last_error: string | null;
  healthy: boolean;
}

export interface BinaryCheckInfo {
  installed: boolean;
  version: string | null;
  executable_path: string | null;
  install_command: string;
  guidance: string | null;
}

export interface PublicProjectItem {
  project_id: string;
  project_name: string;
  slug: string;
  local_url: string | null;
  enabled: boolean;
  is_default_root: boolean;
  route_path: string;
  public_url: string | null;
  project_status: string;
  published_at: string | null;
}

export interface PublicAccessStatus {
  tunnel: TunnelStatusInfo;
  binary: BinaryCheckInfo;
  proxy_running: boolean;
  total_published: number;
  active_tunnels: number;
  inactive_tunnels: number;
  published_projects: PublicProjectItem[];
}

