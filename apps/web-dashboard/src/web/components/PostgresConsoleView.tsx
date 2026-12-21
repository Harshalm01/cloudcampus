import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CloudUpload,
  Database,
  ExternalLink,
  Loader2,
  Play,
  RefreshCw,
  Table2,
  Trash2,
  Zap,
} from "lucide-react";
import { webApi, type WebProjectItem } from "../services/webApi";
import { browserWebStore } from "../services/browserWebStore";

interface DbLinkItem {
  id: string;
  provider: string;
  label: string;
  host_preview?: string;
  db_name?: string;
  status: string;
}

interface PostgresConsoleViewProps {
  activeProject: WebProjectItem | null;
  projects: WebProjectItem[];
  onLinksChanged?: (count: number) => void;
}

export function PostgresConsoleView({
  activeProject,
  projects,
  onLinksChanged,
}: PostgresConsoleViewProps) {
  const [pgConfigured, setPgConfigured] = useState<boolean | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const [links, setLinks] = useState<DbLinkItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [connStr, setConnStr] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [tables, setTables] = useState<{ schema: string; name: string; type: string }[]>([]);
  const [showSystemTables, setShowSystemTables] = useState(false);
  const [activeTable, setActiveTable] = useState<{ schema: string; name: string } | null>(null);
  const [loadingTables, setLoadingTables] = useState(false);
  const [envPgCandidates, setEnvPgCandidates] = useState<{ key: string; value: string }[]>([]);
  const [connDetails, setConnDetails] = useState<{
    version?: string;
    latency_ms?: number;
    host?: string;
    database?: string;
    ssl?: string;
  } | null>(null);
  const [sql, setSql] = useState("SELECT version(), current_database(), NOW();");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{
    columns: string[];
    rows: unknown[][];
    row_count: number;
    truncated?: boolean;
    duration_ms: number;
  } | null>(null);

  const loadLinks = useCallback(async () => {
    if (!activeProject || !pgConfigured) return;
    try {
      const res = await webApi.pgListLinks(activeProject.id);
      setLinks(res.items);
      onLinksChanged?.(res.items.length);
      if (res.items.length > 0 && !selectedId) {
        setSelectedId(res.items[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load database links.");
    }
  }, [activeProject, pgConfigured, selectedId, onLinksChanged]);

  useEffect(() => {
    webApi
      .pgStatus()
      .then((s) => setPgConfigured(s.configured))
      .catch(() => setPgConfigured(false));
  }, []);

  useEffect(() => {
    if (!activeProject) {
      setEnvPgCandidates([]);
      return;
    }
    const items = browserWebStore.envVars(activeProject.id).items;
    const found = items
      .filter((e) => /^postgres(ql)?:\/\//i.test((e.value || "").trim()))
      .map((e) => ({ key: e.key, value: e.value.trim() }));
    setEnvPgCandidates(found);
  }, [activeProject, links.length]);

  useEffect(() => {
    loadLinks();
  }, [loadLinks]);

  const handleSyncWorkspace = async () => {
    setSyncing(true);
    setSyncMsg(null);
    setError(null);
    try {
      const ints = browserWebStore.integrations();
      const res = await webApi.pgCloudSync({
        projects,
        integrations: ints,
      });
      setSyncMsg(
        res.ok
          ? `Synced ${res.synced_projects ?? projects.length} project(s) & encrypted tokens to Supabase Postgres.`
          : "Configure DATABASE_URL in Vercel Environment Variables to enable cloud sync."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sync failed.");
    } finally {
      setSyncing(false);
    }
  };

  const handleConnect = async () => {
    if (!activeProject || !label.trim() || !connStr.trim()) return;
    setConnecting(true);
    setError(null);
    setStatusMsg(null);
    try {
      const created = await webApi.pgAddLink(activeProject.id, {
        provider: "postgres",
        label: label.trim(),
        connection_string: connStr.trim(),
      });
      setLabel("");
      setConnStr("");
      setStatusMsg(
        `Connected to ${created.db_name ?? "postgres"} (${created.latency_ms ?? 0}ms) · ${created.version ?? "PostgreSQL"}`
      );
      setConnDetails({
        version: created.version,
        latency_ms: created.latency_ms,
        host: created.host_preview,
        database: created.db_name,
        ssl: "TLS / SSL Required",
      });
      await loadLinks();
      setSelectedId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect to PostgreSQL.");
    } finally {
      setConnecting(false);
    }
  };

  const handleTest = async (dbId: string) => {
    if (!activeProject) return;
    setError(null);
    setStatusMsg("Testing PostgreSQL connection...");
    try {
      const res = await webApi.pgTestLink(activeProject.id, dbId);
      setStatusMsg(`Ping OK · ${res.latency_ms}ms · ${res.version} (${res.database})`);
      setConnDetails({
        version: res.version,
        latency_ms: res.latency_ms,
        host: res.host,
        database: res.database,
        ssl: "TLS / SSL Required",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ping failed.");
      setStatusMsg(null);
    }
  };

  const handleRunSql = useCallback(
    async (sqlOverride?: string, dbIdOverride?: string) => {
      const targetDb = dbIdOverride ?? selectedId;
      if (!activeProject || !targetDb) return;
      const queryToRun = (sqlOverride ?? sql).trim();
      if (!queryToRun) return;
      setRunning(true);
      setError(null);
      try {
        const res = await webApi.pgRunQuery(activeProject.id, targetDb, queryToRun);
        setResult(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Query failed.");
      } finally {
        setRunning(false);
      }
    },
    [activeProject, selectedId, sql]
  );

  // Filter out Supabase internal schemas (auth, storage, realtime, vault, etc.) and internal cc_* tables
  const visibleTables = tables.filter((t) =>
    showSystemTables
      ? true
      : t.schema === "public" && !t.name.startsWith("cc_")
  );

  const handleLoadTables = useCallback(
    async (dbId: string, autoPickFirst = true) => {
      if (!activeProject) return;
      setLoadingTables(true);
      setError(null);
      try {
        const res = await webApi.pgListTables(activeProject.id, dbId);
        setTables(res.tables);
        if (autoPickFirst && res.tables.length > 0) {
          const userTables = res.tables.filter(
            (t) => t.schema === "public" && !t.name.startsWith("cc_")
          );
          const preferred = userTables[0] ?? res.tables.find((t) => t.schema === "public") ?? res.tables[0];
          const q = `SELECT * FROM "${preferred.schema}"."${preferred.name}" ORDER BY 1 DESC LIMIT 100;`;
          setActiveTable({ schema: preferred.schema, name: preferred.name });
          setSql(q);
          try {
            const qr = await webApi.pgRunQuery(activeProject.id, dbId, q);
            setResult(qr);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Query failed.");
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load tables.");
      } finally {
        setLoadingTables(false);
      }
    },
    [activeProject]
  );

  // Only load tables when the selected database changes (never re-run on SQL edits!)
  useEffect(() => {
    if (selectedId && pgConfigured) {
      handleLoadTables(selectedId, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, pgConfigured]);

  return (
    <div className="space-y-5 max-w-5xl cc-stagger">
      {/* Header + Cloud Postgres Persistence Status */}
      <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-[#B9F4D5]" />
            <h2 className="font-display text-xl font-bold text-[#F4F5F2]">
              PostgreSQL Databases
            </h2>
            <span
              className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
                pgConfigured
                  ? "border-[#80DDB7]/50 bg-[#162922] text-[#B9F4D5]"
                  : "border-[#FCD34D]/40 bg-[#2A2210] text-[#FCD34D]"
              }`}
            >
              {pgConfigured === null
                ? "CHECKING..."
                : pgConfigured
                ? "SUPABASE CONNECTED"
                : "NEEDS DATABASE_URL"}
            </span>
          </div>
          <p className="text-xs text-[#A4AAA7]">
            Real SSL PostgreSQL powered by Supabase &amp; serverless <code className="font-mono text-[#80DDB7]">pg8000</code> — test connections, browse tables, run live SQL, and persist your workspace across devices.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!pgConfigured || syncing}
            onClick={handleSyncWorkspace}
            className="h-9 px-3.5 rounded-lg bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudUpload className="w-3.5 h-3.5" />}
            Sync Workspace
          </button>
        </div>
      </div>

      {/* Setup Guide when DATABASE_URL is not yet added in Vercel */}
      {pgConfigured === false && (
        <div className="rounded-2xl border border-[#FCD34D]/40 bg-[#19160E] p-5 space-y-3 text-xs">
          <div className="font-display text-sm font-semibold text-[#FCD34D]">
            Connect Supabase PostgreSQL (Free · 2 Minutes)
          </div>
          <ol className="list-decimal list-inside space-y-1.5 text-[#D8D4C5] leading-relaxed">
            <li>
              Open{" "}
              <a
                href="https://supabase.com/dashboard/projects"
                target="_blank"
                rel="noreferrer"
                className="text-[#B9F4D5] underline inline-flex items-center gap-1"
              >
                Supabase Dashboard <ExternalLink className="w-3 h-3" />
              </a>{" "}
              and create a free project (or open your existing one).
            </li>
            <li>
              Click <strong>Connect</strong> → copy the <strong>Session pooler</strong> URI (starts with{" "}
              <code className="font-mono text-[#B9F4D5]">postgresql://postgres.xxx:PASSWORD@aws-0-...pooler.supabase.com:5432/postgres</code>).
            </li>
            <li>
              In Vercel → <strong>Settings → Environment Variables</strong>, add{" "}
              <code className="font-mono text-[#B9F4D5]">DATABASE_URL</code> with that URI and redeploy.
            </li>
            <li>Tables auto-create on first connect (or run <code className="font-mono text-[#80DDB7]">api/schema.sql</code> in Supabase SQL Editor).</li>
          </ol>
        </div>
      )}

      {syncMsg && (
        <div className="px-4 py-2.5 rounded-xl border border-[#80DDB7]/40 bg-[#162922] text-xs font-mono text-[#B9F4D5] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {syncMsg}
        </div>
      )}
      {statusMsg && (
        <div className="px-4 py-2.5 rounded-xl border border-[#80DDB7]/40 bg-[#162922] text-xs font-mono text-[#B9F4D5] flex items-center gap-2">
          <Zap className="w-4 h-4 shrink-0" /> {statusMsg}
        </div>
      )}
      {error && (
        <div className="px-4 py-2.5 rounded-xl border border-[#FCA5A5]/40 bg-[#2A1414] text-xs font-mono text-[#FCA5A5]">
          {error}
        </div>
      )}

      {!activeProject ? (
        <div className="rounded-2xl border border-[#303735] bg-[#111416] p-6 text-xs text-[#A4AAA7]">
          Select a project first to attach and query real PostgreSQL databases.
        </div>
      ) : (
        <>
          {/* One-Click Auto-Link from Project Env Vars */}
          {pgConfigured && links.length === 0 && envPgCandidates.length > 0 && (
            <div className="rounded-2xl border border-[#80DDB7]/40 bg-[#162922]/50 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 text-xs">
                <div className="font-semibold text-[#B9F4D5]">
                  Found PostgreSQL URL in <span className="font-mono">{activeProject.name}</span> Env Vars
                </div>
                <div className="font-mono text-[11px] text-[#A4AAA7]">
                  {envPgCandidates.map((c) => c.key).join(", ")} is already saved — link it here to inspect tables &amp; run SQL.
                </div>
              </div>
              <button
                type="button"
                disabled={connecting}
                onClick={async () => {
                  const first = envPgCandidates[0];
                  if (!first) return;
                  setConnecting(true);
                  setError(null);
                  try {
                    const created = await webApi.pgAddLink(activeProject.id, {
                      provider: "postgres",
                      label: first.key,
                      connection_string: first.value,
                    });
                    setStatusMsg(
                      `Connected to ${created.db_name ?? "postgres"} (${created.latency_ms ?? 0}ms) · ${created.version ?? "PostgreSQL"}`
                    );
                    setConnDetails({
                      version: created.version,
                      latency_ms: created.latency_ms,
                      host: created.host_preview,
                      database: created.db_name,
                      ssl: "TLS / SSL Required",
                    });
                    await loadLinks();
                    setSelectedId(created.id);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Could not connect to PostgreSQL.");
                  } finally {
                    setConnecting(false);
                  }
                }}
                className="h-8 px-3.5 rounded-lg bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {connecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                Auto-Connect {envPgCandidates[0].key}
              </button>
            </div>
          )}

          {/* Add Real Connection */}
          <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-3">
            <div className="text-xs font-semibold text-[#F4F5F2]">
              Connect External PostgreSQL for{" "}
              <span className="font-mono text-[#B9F4D5]">{activeProject.name}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Label (e.g. Supabase Prod)"
                className="h-9 px-3 rounded-lg bg-[#090B0C] border border-[#303735] text-xs text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5]"
              />
              <input
                value={connStr}
                onChange={(e) => setConnStr(e.target.value)}
                placeholder="postgresql://user:pass@host:5432/postgres"
                className="h-9 px-3 rounded-lg bg-[#090B0C] border border-[#303735] font-mono text-xs text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5]"
              />
            </div>
            <button
              type="button"
              disabled={!pgConfigured || connecting || !label.trim() || !connStr.trim()}
              onClick={handleConnect}
              className="h-9 px-4 rounded-lg bg-[#B9F4D5] text-[#090B0C] text-xs font-bold hover:bg-[#80DDB7] transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-45"
            >
              {connecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
              {connecting ? "Testing & Saving..." : "Test & Connect Postgres"}
            </button>
          </div>

          {/* Linked Databases */}
          {links.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {links.map((db) => {
                const active = selectedId === db.id;
                return (
                  <div
                    key={db.id}
                    onClick={() => setSelectedId(db.id)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      active
                        ? "border-[#B9F4D5] bg-[#162922]/60"
                        : "border-[#303735] bg-[#111416] hover:border-[#80DDB7]/40"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F4F5F2] truncate">{db.label}</div>
                      <div className="font-mono text-[10px] text-[#80DDB7] truncate mt-0.5">
                        {db.host_preview || "postgres"} / {db.db_name || "postgres"}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleTest(db.id)}
                        className="h-7 px-2.5 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] font-mono text-[10px] text-[#B9F4D5] cursor-pointer"
                      >
                        Ping
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await webApi.pgDeleteLink(activeProject.id, db.id);
                          if (selectedId === db.id) setSelectedId(null);
                          await loadLinks();
                        }}
                        className="p-1.5 rounded-lg border border-[#303735] bg-[#191D20] text-[#727B77] hover:text-[#FCA5A5] cursor-pointer"
                        title="Remove database"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Connected Database Full Details Card */}
          {selectedId && (() => {
            const activeLink = links.find((l) => l.id === selectedId);
            if (!activeLink) return null;
            return (
              <div className="rounded-2xl border border-[#80DDB7]/40 bg-[#111416] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#B9F4D5] animate-pulse" />
                    <span className="font-display text-sm font-bold text-[#F4F5F2]">
                      {activeLink.label} — Connection Details
                    </span>
                  </div>
                  <span className="font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-[#162922] border border-[#80DDB7]/40 text-[#B9F4D5]">
                    {activeLink.status.toUpperCase()}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                  {[
                    { k: "ENGINE", v: connDetails?.version || "PostgreSQL" },
                    { k: "HOST:PORT", v: connDetails?.host || activeLink.host_preview || "—" },
                    { k: "DATABASE", v: connDetails?.database || activeLink.db_name || "postgres" },
                    { k: "LATENCY", v: connDetails?.latency_ms != null ? `${connDetails.latency_ms} ms` : "Click Ping" },
                    { k: "SECURITY", v: connDetails?.ssl || "TLS / SSL" },
                    { k: "TABLES", v: `${visibleTables.length} app table${visibleTables.length === 1 ? "" : "s"}` },
                  ].map((item) => (
                    <div
                      key={item.k}
                      className="p-3 rounded-xl border border-[#303735] bg-[#090B0C] min-w-0"
                    >
                      <div className="font-mono text-[9px] uppercase tracking-wider text-[#727B77]">
                        {item.k}
                      </div>
                      <div className="font-mono text-[11px] font-semibold text-[#B9F4D5] truncate mt-1" title={item.v}>
                        {item.v}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Live SQL Console + Table Browser */}
          {selectedId && (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
              {/* Tables Sidebar */}
              <div className="rounded-2xl border border-[#303735] bg-[#111416] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#B9F4D5] inline-flex items-center gap-1.5">
                    <Table2 className="w-3.5 h-3.5" /> Tables
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowSystemTables((v) => !v)}
                      className="text-[9px] font-mono px-1.5 py-0.5 rounded border border-[#303735] text-[#727B77] hover:text-[#B9F4D5] cursor-pointer"
                      title="Toggle Supabase internal schemas"
                    >
                      {showSystemTables ? "App only" : "All"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadTables(selectedId, false)}
                      className="p-1 text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
                      title="Refresh tables"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingTables ? "animate-spin" : ""}`} />
                    </button>
                  </div>
                </div>
                {visibleTables.length === 0 ? (
                  <div className="text-[11px] font-mono text-[#727B77] py-2">
                    {loadingTables ? "Loading..." : "No app tables in public schema."}
                  </div>
                ) : (
                  <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
                    {visibleTables.map((t) => {
                      const q = `SELECT * FROM "${t.schema}"."${t.name}" ORDER BY 1 DESC LIMIT 100;`;
                      const isSel = activeTable?.schema === t.schema && activeTable?.name === t.name;
                      return (
                        <button
                          key={`${t.schema}.${t.name}`}
                          type="button"
                          onClick={() => {
                            setActiveTable({ schema: t.schema, name: t.name });
                            setSql(q);
                            handleRunSql(q);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg border font-mono text-[11px] truncate cursor-pointer transition-colors ${
                            isSel
                              ? "bg-[#162922] border-[#B9F4D5]/60 text-[#B9F4D5]"
                              : "bg-[#191D20] border-transparent hover:bg-[#162922] hover:border-[#80DDB7]/40 text-[#F4F5F2]"
                          }`}
                          title={`${t.schema}.${t.name}`}
                        >
                          <span className="text-[#727B77]">{t.schema}.</span>
                          {t.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* SQL Editor & Live Results */}
              <div className="lg:col-span-3 rounded-2xl border border-[#303735] bg-[#111416] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#80DDB7]">
                    {activeTable
                      ? `Table Editor · ${activeTable.schema}.${activeTable.name}`
                      : "Live SQL Console"}
                  </span>
                  <div className="flex items-center gap-2">
                    {activeTable && (
                      <button
                        type="button"
                        disabled={running}
                        onClick={() => handleRunSql(`SELECT * FROM "${activeTable.schema}"."${activeTable.name}" ORDER BY 1 DESC LIMIT 100;`)}
                        className="h-8 px-2.5 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-[11px] font-mono text-[#F4F5F2] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3 h-3 ${running ? "animate-spin" : ""}`} /> Refresh Rows
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={running}
                      onClick={() => handleRunSql()}
                      className="h-8 px-3.5 rounded-lg bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                      Run SQL
                    </button>
                  </div>
                </div>

                <textarea
                  value={sql}
                  onChange={(e) => setSql(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                      e.preventDefault();
                      handleRunSql();
                    }
                  }}
                  rows={4}
                  className="w-full p-3 rounded-xl bg-[#090B0C] border border-[#303735] font-mono text-xs text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5] resize-y"
                  placeholder="SELECT * FROM cc_projects LIMIT 20;"
                />

                {result && (
                  <div className="space-y-2">
                    <div className="font-mono text-[10px] text-[#80DDB7]">
                      {result.row_count} row{result.row_count === 1 ? "" : "s"} · {result.duration_ms}ms
                      {result.truncated ? " (showing first 250)" : ""}
                    </div>
                    {result.columns.length > 0 && (
                      <div className="overflow-x-auto max-h-72 rounded-xl border border-[#303735] bg-[#090B0C]">
                        <table className="w-full text-left border-collapse text-[11px] font-mono">
                          <thead className="bg-[#191D20] sticky top-0">
                            <tr>
                              {result.columns.map((c) => (
                                <th
                                  key={c}
                                  className="px-3 py-2 border-b border-[#303735] text-[#B9F4D5] whitespace-nowrap"
                                >
                                  {c}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {result.rows.map((row, ri) => (
                              <tr key={ri} className="border-b border-[#303735]/40 hover:bg-[#111416]">
                                {row.map((cell, ci) => (
                                  <td
                                    key={ci}
                                    className="px-3 py-1.5 text-[#F4F5F2] whitespace-nowrap max-w-[260px] truncate"
                                    title={cell === null ? "NULL" : String(cell)}
                                  >
                                    {cell === null ? (
                                      <span className="text-[#727B77] italic">null</span>
                                    ) : (
                                      String(cell)
                                    )}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

