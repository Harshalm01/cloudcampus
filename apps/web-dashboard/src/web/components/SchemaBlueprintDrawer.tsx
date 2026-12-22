import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Check, Copy, Database, KeyRound, LayoutGrid, Link2, Loader2, Network, RefreshCw, X } from "lucide-react";
import { webApi } from "../services/webApi";

interface SchemaCol {
  name: string;
  data_type: string;
  nullable: boolean;
  is_pk: boolean;
  is_fk: boolean;
}

interface SchemaTable {
  schema: string;
  name: string;
  columns: SchemaCol[];
}

interface SchemaRelation {
  from_schema: string;
  from_table: string;
  from_column: string;
  to_schema: string;
  to_table: string;
  to_column: string;
}

interface SchemaBlueprintDrawerProps {
  projectId: string;
  projectName: string;
  onClose: () => void;
}

const CARD_W = 228;

export function SchemaBlueprintDrawer({ projectId, projectName, onClose }: SchemaBlueprintDrawerProps) {
  const [links, setLinks] = useState<{ id: string; label: string; db_name?: string }[]>([]);
  const [activeDbId, setActiveDbId] = useState<string | null>(null);
  const [tables, setTables] = useState<SchemaTable[]>([]);
  const [relations, setRelations] = useState<SchemaRelation[]>([]);
  const [showSystem, setShowSystem] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({});
  const dragRef = useRef<{ key: string; ox: number; oy: number } | null>(null);

  const loadLinks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await webApi.pgListLinks(projectId);
      setLinks(res.items);
      if (res.items.length > 0 && !activeDbId) {
        setActiveDbId(res.items[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No PostgreSQL database connected yet.");
    } finally {
      setLoading(false);
    }
  }, [projectId, activeDbId]);

  useEffect(() => {
    loadLinks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const computeAutoLayout = useCallback((list: SchemaTable[]) => {
    const next: Record<string, { x: number; y: number }> = {};
    const cols = 2;
    list.forEach((t, i) => {
      const key = `${t.schema}.${t.name}`;
      const col = i % cols;
      const row = Math.floor(i / cols);
      next[key] = { x: 24 + col * (CARD_W + 48), y: 24 + row * 210 };
    });
    return next;
  }, []);

  const loadSchema = useCallback(async (dbId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await webApi.pgGetSchema(projectId, dbId);
      setTables(res.tables);
      setRelations(res.relations);
      const storageKey = `cc_er_pos_${dbId}`;
      const saved = (() => {
        try {
          const raw = localStorage.getItem(storageKey);
          return raw ? (JSON.parse(raw) as Record<string, { x: number; y: number }>) : null;
        } catch {
          return null;
        }
      })();
      if (saved && Object.keys(saved).length > 0) {
        setPositions({ ...computeAutoLayout(res.tables), ...saved });
      } else {
        setPositions(computeAutoLayout(res.tables));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load schema.");
    } finally {
      setLoading(false);
    }
  }, [projectId, computeAutoLayout]);

  useEffect(() => {
    if (activeDbId) loadSchema(activeDbId);
  }, [activeDbId, loadSchema]);

  const visibleTables = useMemo(
    () =>
      tables.filter((t) =>
        showSystem ? true : t.schema === "public" && !t.name.startsWith("cc_")
      ),
    [tables, showSystem]
  );

  const visibleKeys = useMemo(
    () => new Set(visibleTables.map((t) => `${t.schema}.${t.name}`)),
    [visibleTables]
  );

  const visibleRelations = useMemo(
    () =>
      relations.filter(
        (r) =>
          visibleKeys.has(`${r.from_schema}.${r.from_table}`) &&
          visibleKeys.has(`${r.to_schema}.${r.to_table}`)
      ),
    [relations, visibleKeys]
  );

  const savePositions = (next: Record<string, { x: number; y: number }>) => {
    if (!activeDbId) return;
    try {
      localStorage.setItem(`cc_er_pos_${activeDbId}`, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleCardDown = (e: MouseEvent, key: string) => {
    const pos = positions[key] ?? { x: 24, y: 24 };
    dragRef.current = { key, ox: e.clientX - pos.x, oy: e.clientY - pos.y };
  };

  const handleCanvasMove = (e: MouseEvent) => {
    if (!dragRef.current) return;
    const { key, ox, oy } = dragRef.current;
    const nx = Math.max(8, e.clientX - ox);
    const ny = Math.max(8, e.clientY - oy);
    setPositions((prev) => {
      const next = { ...prev, [key]: { x: nx, y: ny } };
      return next;
    });
  };

  const handleCanvasUp = () => {
    if (dragRef.current) {
      savePositions(positions);
      dragRef.current = null;
    }
  };

  const copyText = async (txt: string, label: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedText(label);
      window.setTimeout(() => setCopiedText(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleCopySql = () => {
    const ddl = visibleTables
      .map((t) => {
        const cols = t.columns
          .map(
            (c) =>
              `  "${c.name}" ${c.data_type.toUpperCase()}${c.is_pk ? " PRIMARY KEY" : ""}${
                !c.nullable && !c.is_pk ? " NOT NULL" : ""
              }`
          )
          .join(",\n");
        return `CREATE TABLE "${t.schema}"."${t.name}" (\n${cols}\n);`;
      })
      .join("\n\n");
    copyText(ddl, "SQL");
  };

  const canvasHeight = useMemo(() => {
    let maxY = 480;
    for (const t of visibleTables) {
      const p = positions[`${t.schema}.${t.name}`];
      const h = (p?.y ?? 24) + 56 + t.columns.length * 24;
      if (h > maxY) maxY = h;
    }
    return maxY + 40;
  }, [visibleTables, positions]);

  const canvasWidth = useMemo(() => {
    let maxX = 560;
    for (const t of visibleTables) {
      const p = positions[`${t.schema}.${t.name}`];
      if ((p?.x ?? 24) + CARD_W + 40 > maxX) maxX = (p?.x ?? 24) + CARD_W + 40;
    }
    return maxX;
  }, [visibleTables, positions]);

  return (
    <div className="absolute inset-0 z-30 w-full md:static md:w-[460px] xl:w-[540px] md:max-w-[48vw] md:border-l border-[#303735] bg-[#0B0D0E] flex flex-col shrink-0 cc-drawer-slide pb-14 md:pb-0">
      {/* Header */}
      <div className="h-11 px-3.5 border-b border-[#303735] bg-[#111416] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Network className="w-4 h-4 text-[#B9F4D5] shrink-0" />
          <span className="font-mono text-xs font-semibold text-[#F4F5F2] truncate">
            Schema Blueprint
          </span>
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#162922] text-[#B9F4D5] shrink-0">
            {visibleTables.length} tbl · {visibleRelations.length} fk
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowSystem((v) => !v)}
            className="h-6 px-2 rounded border border-[#303735] font-mono text-[9px] text-[#A4AAA7] hover:text-[#B9F4D5] cursor-pointer"
          >
            {showSystem ? "App only" : "All"}
          </button>
          <button
            type="button"
            onClick={() => {
              const auto = computeAutoLayout(visibleTables);
              setPositions((p) => {
                const next = { ...p, ...auto };
                savePositions(next);
                return next;
              });
            }}
            title="Auto-layout tables"
            className="p-1.5 rounded text-[#727B77] hover:text-[#B9F4D5] cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleCopySql}
            title="Copy SQL CREATE TABLE schema"
            className="h-6 px-2 rounded border border-[#303735] font-mono text-[9px] text-[#B9F4D5] inline-flex items-center gap-1 cursor-pointer"
          >
            {copiedText === "SQL" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copiedText === "SQL" ? "Copied" : "SQL"}
          </button>
          <button
            type="button"
            onClick={() => activeDbId && loadSchema(activeDbId)}
            title="Refresh schema"
            className="p-1.5 rounded text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* DB Picker Bar (if multiple linked DBs) */}
      {links.length > 1 && (
        <div className="px-3 py-1.5 border-b border-[#303735]/70 bg-[#111416] flex items-center gap-1.5 overflow-x-auto">
          {links.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setActiveDbId(l.id)}
              className={`px-2 py-0.5 rounded font-mono text-[10px] border cursor-pointer shrink-0 ${
                activeDbId === l.id
                  ? "border-[#B9F4D5] bg-[#162922] text-[#B9F4D5]"
                  : "border-[#303735] bg-[#191D20] text-[#727B77]"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      )}

      {/* Body — Interactive Dot-Grid PCB Canvas */}
      <div className="flex-1 overflow-auto relative">
        {loading && visibleTables.length === 0 ? (
          <div className="h-full flex items-center justify-center gap-2 text-xs font-mono text-[#80DDB7]">
            <Loader2 className="w-4 h-4 animate-spin" /> Scanning Postgres schema...
          </div>
        ) : error ? (
          <div className="p-5 text-xs font-mono text-[#FCA5A5]">{error}</div>
        ) : links.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-2">
            <Database className="w-7 h-7 text-[#727B77]" />
            <div className="text-xs font-semibold text-[#F4F5F2]">No Database Linked</div>
            <p className="text-[11px] text-[#727B77] max-w-xs">
              Connect a PostgreSQL database for <span className="font-mono text-[#80DDB7]">{projectName}</span> in the <strong>Databases</strong> tab to visualize its live ER schema blueprint here.
            </p>
          </div>
        ) : visibleTables.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-2">
            <Network className="w-7 h-7 text-[#727B77]" />
            <div className="text-xs font-semibold text-[#F4F5F2]">No App Tables Yet</div>
            <p className="text-[11px] text-[#727B77]">
              Deploy your backend or click <strong>All</strong> above to inspect system schemas.
            </p>
          </div>
        ) : (
          <div
            className="relative select-none"
            style={{
              width: canvasWidth,
              height: canvasHeight,
              backgroundImage: "radial-gradient(rgba(128,221,183,0.16) 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
            onMouseMove={handleCanvasMove}
            onMouseUp={handleCanvasUp}
            onMouseLeave={handleCanvasUp}
          >
            {/* Circuit-Board SVG Foreign Key Wires */}
            <svg
              className="absolute inset-0 pointer-events-none"
              width={canvasWidth}
              height={canvasHeight}
            >
              {visibleRelations.map((r, i) => {
                const fkKey = `${r.from_schema}.${r.from_table}`;
                const pkKey = `${r.to_schema}.${r.to_table}`;
                const fp = positions[fkKey] ?? { x: 24, y: 24 };
                const tp = positions[pkKey] ?? { x: 300, y: 24 };
                const x1 = fp.x + CARD_W;
                const y1 = fp.y + 42;
                const x2 = tp.x;
                const y2 = tp.y + 42;
                const mx = (x1 + x2) / 2;
                const active = hoveredKey === fkKey || hoveredKey === pkKey;
                return (
                  <path
                    key={i}
                    d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={active ? "#B9F4D5" : "rgba(128,221,183,0.45)"}
                    strokeWidth={active ? 2.4 : 1.5}
                    strokeDasharray={active ? "6 4" : "none"}
                  />
                );
              })}
            </svg>

            {/* Draggable Table Cards */}
            {visibleTables.map((t) => {
              const key = `${t.schema}.${t.name}`;
              const pos = positions[key] ?? { x: 24, y: 24 };
              const dimmed =
                hoveredKey &&
                hoveredKey !== key &&
                !visibleRelations.some(
                  (r) =>
                    (`${r.from_schema}.${r.from_table}` === hoveredKey && `${r.to_schema}.${r.to_table}` === key) ||
                    (`${r.to_schema}.${r.to_table}` === hoveredKey && `${r.from_schema}.${r.from_table}` === key)
                );
              return (
                <div
                  key={key}
                  onMouseEnter={() => setHoveredKey(key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  style={{ left: pos.x, top: pos.y, width: CARD_W }}
                  className={`absolute rounded-xl border bg-[#111416] shadow-xl overflow-hidden transition-opacity duration-150 ${
                    hoveredKey === key
                      ? "border-[#B9F4D5] shadow-[0_0_24px_rgba(185,244,213,0.22)] z-20"
                      : "border-[#303735] z-10"
                  } ${dimmed ? "opacity-35" : "opacity-100"}`}
                >
                  <div
                    onMouseDown={(e) => handleCardDown(e, key)}
                    className="px-3 py-2 bg-[#162922]/80 border-b border-[#303735] flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
                  >
                    <span className="font-mono text-[11px] font-bold text-[#B9F4D5] truncate">
                      {t.name}
                    </span>
                    <span className="font-mono text-[9px] text-[#80DDB7]/75 shrink-0">
                      {t.schema}
                    </span>
                  </div>
                  <div className="divide-y divide-[#303735]/35">
                    {t.columns.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => copyText(c.name, `${key}.${c.name}`)}
                        title="Click to copy column name"
                        className="w-full px-3 py-1 flex items-center justify-between gap-2 text-left hover:bg-[#191D20] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#F4F5F2] truncate">
                          {c.is_pk ? (
                            <KeyRound className="w-2.5 h-2.5 text-[#FCD34D] shrink-0" />
                          ) : c.is_fk ? (
                            <Link2 className="w-2.5 h-2.5 text-[#80DDB7] shrink-0" />
                          ) : (
                            <span className="w-2.5 h-2.5 inline-block shrink-0" />
                          )}
                          {c.name}
                        </span>
                        <span className="font-mono text-[9px] text-[#727B77] shrink-0">
                          {copiedText === `${key}.${c.name}` ? "copied" : c.data_type.replace("timestamp with time zone", "timestamptz")}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

