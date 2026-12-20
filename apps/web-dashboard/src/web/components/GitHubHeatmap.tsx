import { useEffect, useMemo, useState } from "react";
import { Flame, GitCommitHorizontal, Loader2, RefreshCw } from "lucide-react";
import { browserWebStore, isBrowserWebMode } from "../services/browserWebStore";

interface ContribDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

interface GitHubHeatmapProps {
  username: string;
}

const LEVEL_COLORS: Record<number, string> = {
  0: "bg-[#191D20]",
  1: "bg-[#162922]",
  2: "bg-[#245A47]",
  3: "bg-[#4DB08B]",
  4: "bg-[#B9F4D5]",
};

export function GitHubHeatmap({ username }: GitHubHeatmapProps) {
  const [resolvedHandle, setResolvedHandle] = useState(username.trim().replace(/^@/, ""));
  const [days, setDays] = useState<ContribDay[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hoverDay, setHoverDay] = useState<ContribDay | null>(null);

  const load = async () => {
    let clean = username.trim().replace(/^@/, "");
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      // In Browser Cloud mode, "Browser Token" is a placeholder label — resolve the real GitHub login
      if ((clean.includes(" ") || clean.toLowerCase() === "browser token") && isBrowserWebMode()) {
        const login = await browserWebStore.resolveGithubLogin();
        if (login) {
          clean = login;
        } else {
          throw new Error("Could not detect your GitHub username. Re-save your GitHub token in Integrations.");
        }
      }
      setResolvedHandle(clean);
      const res = await fetch(
        `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(clean)}?y=last`
      );
      if (!res.ok) throw new Error(`Could not load contributions (${res.status})`);
      const data = (await res.json()) as {
        total?: Record<string, number>;
        contributions?: ContribDay[];
      };
      const list = Array.isArray(data.contributions) ? data.contributions : [];
      setDays(list);
      const sum =
        data.total?.lastYear ?? list.reduce((acc, d) => acc + (d.count || 0), 0);
      setTotal(sum);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load GitHub activity.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  const { weeks, currentStreak, longestStreak } = useMemo(() => {
    const wk: ContribDay[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      wk.push(days.slice(i, i + 7));
    }
    let cur = 0;
    let best = 0;
    let run = 0;
    for (const d of days) {
      if (d.count > 0) {
        run += 1;
        if (run > best) best = run;
      } else {
        run = 0;
      }
    }
    for (let i = days.length - 1; i >= 0; i--) {
      if (days[i].count > 0) cur += 1;
      else if (i < days.length - 1) break;
    }
    return { weeks: wk.slice(-26), currentStreak: cur, longestStreak: best };
  }, [days]);

  return (
    <div className="rounded-2xl border border-[#303735] bg-[#111416] p-5 space-y-4 cc-card-lift">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCommitHorizontal className="w-4 h-4 text-[#B9F4D5]" />
          <h3 className="font-display text-sm font-semibold text-[#F4F5F2]">
            GitHub Contribution Heatmap
          </h3>
          <span className="font-mono text-[10px] text-[#80DDB7]">@{resolvedHandle}</span>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono">
          <span className="px-2 py-0.5 rounded bg-[#162922] border border-[#80DDB7]/30 text-[#B9F4D5]">
            {total} total
          </span>
          <span className="px-2 py-0.5 rounded bg-[#191D20] border border-[#303735] text-[#F4F5F2] inline-flex items-center gap-1">
            <Flame className="w-3 h-3 text-[#80DDB7]" /> {currentStreak}d streak
          </span>
          <button
            type="button"
            onClick={load}
            title="Refresh heatmap"
            className="p-1 rounded text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {loading && days.length === 0 ? (
        <div className="py-8 flex items-center justify-center gap-2 text-xs font-mono text-[#80DDB7]">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading contribution graph...
        </div>
      ) : error ? (
        <div className="text-xs text-[#FCA5A5] font-mono py-3">{error}</div>
      ) : (
        <div className="space-y-2.5">
          <div className="overflow-x-auto pb-1">
            <div className="inline-flex gap-1">
              {weeks.map((week, wi) => (
                <div key={wi} className="flex flex-col gap-1">
                  {week.map((day) => (
                    <div
                      key={day.date}
                      onMouseEnter={() => setHoverDay(day)}
                      onMouseLeave={() => setHoverDay(null)}
                      title={`${day.date}: ${day.count} contribution${day.count === 1 ? "" : "s"}`}
                      className={`w-3.5 h-3.5 rounded-[3px] transition-transform duration-100 hover:scale-125 ${
                        LEVEL_COLORS[day.level] ?? LEVEL_COLORS[0]
                      }`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-[#727B77]">
            <span>
              {hoverDay
                ? `${hoverDay.date} · ${hoverDay.count} contribution${hoverDay.count === 1 ? "" : "s"}`
                : `Longest streak: ${longestStreak} days (last 6 months shown)`}
            </span>
            <div className="flex items-center gap-1">
              <span>Less</span>
              {[0, 1, 2, 3, 4].map((lv) => (
                <span key={lv} className={`w-2.5 h-2.5 rounded-[2px] ${LEVEL_COLORS[lv]}`} />
              ))}
              <span>More</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

