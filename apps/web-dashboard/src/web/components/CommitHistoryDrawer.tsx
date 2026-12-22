import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, GitCommitHorizontal, Loader2, RefreshCw, X } from "lucide-react";
import { browserWebStore } from "../services/browserWebStore";

interface CommitItem {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: { name: string; date: string };
  };
  author?: { login?: string; avatar_url?: string } | null;
}

interface CommitHistoryDrawerProps {
  repoFullName: string | null;
  branch: string;
  onClose: () => void;
}

function relativeTime(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function CommitHistoryDrawer({ repoFullName, branch, onClose }: CommitHistoryDrawerProps) {
  const [commits, setCommits] = useState<CommitItem[]>([]);
  const [resolvedBranch, setResolvedBranch] = useState<string>(branch);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedSha, setCopiedSha] = useState<string | null>(null);

  const loadCommits = async () => {
    if (!repoFullName) return;
    setLoading(true);
    setError(null);
    try {
      const token = browserWebStore.integrations().github.token;
      const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      let targetBranch = branch || "main";
      let res = await fetch(
        `https://api.github.com/repos/${repoFullName}/commits?sha=${encodeURIComponent(targetBranch)}&per_page=20`,
        { headers }
      );
      // If active branch doesn't exist (404), fall back to the repo's default branch.
      if (res.status === 404) {
        const repoRes = await fetch(`https://api.github.com/repos/${repoFullName}`, { headers });
        if (repoRes.ok) {
          const repoInfo = (await repoRes.json()) as { default_branch?: string };
          if (repoInfo.default_branch && repoInfo.default_branch !== targetBranch) {
            targetBranch = repoInfo.default_branch;
            res = await fetch(
              `https://api.github.com/repos/${repoFullName}/commits?sha=${encodeURIComponent(targetBranch)}&per_page=20`,
              { headers }
            );
          }
        }
      }
      if (!res.ok) {
        throw new Error(`Could not load commits (${res.status}). Check your GitHub token or branch.`);
      }
      setResolvedBranch(targetBranch);
      const data = (await res.json()) as CommitItem[];
      setCommits(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch commits.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommits();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoFullName, branch]);

  const copySha = async (sha: string) => {
    try {
      await navigator.clipboard.writeText(sha);
      setCopiedSha(sha);
      window.setTimeout(() => setCopiedSha(null), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="absolute inset-0 z-30 w-full md:static md:w-80 md:border-l border-[#303735]/80 bg-[#0D1012] flex flex-col shrink-0 cc-drawer-slide pb-14 md:pb-0">
      <div className="h-10 px-3 border-b border-[#303735]/80 flex items-center justify-between text-xs font-mono shrink-0">
        <span className="inline-flex items-center gap-1.5 text-[#B9F4D5]">
          <GitCommitHorizontal className="w-3.5 h-3.5" /> Commit Graph
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={loadCommits}
            title="Refresh commits"
            className="p-1 rounded text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {repoFullName && (
        <div className="px-3 py-2 border-b border-[#303735]/60 bg-[#111416] text-[10px] font-mono text-[#A4AAA7] flex items-center justify-between">
          <span className="truncate">{repoFullName}</span>
          <span className="px-1.5 py-0.5 rounded bg-[#162922] text-[#B9F4D5] shrink-0 ml-2">
            {resolvedBranch}
          </span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3">
        {!repoFullName ? (
          <div className="text-xs text-[#727B77] text-center py-8">
            Link a GitHub repository in <span className="text-[#B9F4D5]">GitHub Actions</span> to view its commit graph.
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center gap-2 text-xs font-mono text-[#80DDB7] py-10">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading history...
          </div>
        ) : error ? (
          <div className="p-3 rounded-xl bg-[#1F1215] border border-[#5B212A] text-xs text-[#FCA5A5]">
            {error}
          </div>
        ) : commits.length === 0 ? (
          <div className="text-xs text-[#727B77] text-center py-8">No commits found on this branch.</div>
        ) : (
          <div className="relative pl-5 space-y-4">
            {/* Vertical Graph Rail */}
            <div className="absolute left-[7px] top-2 bottom-2 w-0.5 bg-[#303735]" />

            {commits.map((c, idx) => {
              const title = c.commit.message.split("\n")[0];
              const shortSha = c.sha.slice(0, 7);
              const isHead = idx === 0;
              return (
                <div key={c.sha} className="relative group">
                  {/* Graph Node */}
                  <span
                    className={`absolute -left-[18px] top-1.5 w-3 h-3 rounded-full border-2 ${
                      isHead
                        ? "bg-[#B9F4D5] border-[#0D1012] shadow-[0_0_8px_rgba(185,244,213,0.6)]"
                        : "bg-[#191D20] border-[#80DDB7]/70 group-hover:bg-[#80DDB7]"
                    }`}
                  />
                  <div className="p-2.5 rounded-xl border border-[#303735] bg-[#111416] group-hover:border-[#80DDB7]/40 transition-colors space-y-1.5">
                    <div className="text-xs font-medium text-[#F4F5F2] leading-snug break-words">
                      {title}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#727B77]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {c.author?.avatar_url && (
                          <img
                            src={c.author.avatar_url}
                            alt=""
                            className="w-4 h-4 rounded-full shrink-0"
                          />
                        )}
                        <span className="truncate">{c.author?.login ?? c.commit.author.name}</span>
                      </div>
                      <span className="shrink-0">{relativeTime(c.commit.author.date)}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-[#303735]/60 text-[10px] font-mono">
                      <button
                        type="button"
                        onClick={() => copySha(c.sha)}
                        className="inline-flex items-center gap-1 text-[#80DDB7] hover:text-[#B9F4D5] cursor-pointer"
                        title="Copy full SHA"
                      >
                        {copiedSha === c.sha ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {shortSha}
                      </button>
                      <a
                        href={c.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#A4AAA7] hover:text-[#F4F5F2]"
                      >
                        GitHub <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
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

