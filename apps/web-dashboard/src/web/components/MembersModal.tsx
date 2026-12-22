import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Activity, CheckCircle2, Clock, Crown, Loader2, Mail, RefreshCw, Shield, Trash2, UserPlus, Users, X, XCircle } from "lucide-react";
import { webApi, type WebProjectItem } from "../services/webApi";
import { browserWebStore, isBrowserWebMode } from "../services/browserWebStore";

interface MemberRow {
  id: string;
  owner_email: string;
  member_email: string;
  member_name: string;
  role: "admin" | "member";
  status: "pending" | "accepted" | "declined";
  color: string;
  invited_at: string;
  responded_at: string | null;
}

interface MembersModalProps {
  project: WebProjectItem;
  projectId: string;
  projectName: string;
  onCountChange?: (count: number) => void;
  onClose: () => void;
}

export function MembersModal({ project, projectId, projectName, onCountChange, onClose }: MembersModalProps) {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [modalTab, setModalTab] = useState<"members" | "activity">("members");
  const [activity, setActivity] = useState<
    { id: string; actor_email: string; actor_name: string; action: string; detail: string; created_at: string }[]
  >([]);
  const [loadingAct, setLoadingAct] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [maxMembers, setMaxMembers] = useState(5);
  const [emailInput, setEmailInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await webApi.collabListMembers(projectId, projectName);
      setMembers(res.items);
      setIsAdmin(res.is_admin);
      setMaxMembers(res.max_members || 5);
      onCountChange?.(res.items.filter((m) => m.status !== "declined").length);
      // Admin auto-pushes latest files in small chunks (< 4.5MB Vercel limit) + live URL
      if (res.is_admin && isBrowserWebMode()) {
        const localFiles = browserWebStore.getRawFiles(projectId);
        const entries = Object.entries(localFiles).filter(
          ([, c]) => typeof c === "string" && c.length <= 200_000
        );
        if (entries.length > 0) {
          (async () => {
            try {
              const CHUNK = 20;
              let total = 0;
              for (let i = 0; i < entries.length; i += CHUNK) {
                const slice = Object.fromEntries(entries.slice(i, i + CHUNK));
                const sr = await webApi.collabSyncProject(project, slice);
                total += sr.synced_files;
                setMsg(`Syncing ${total}/${entries.length} files to members...`);
              }
              setMsg(`Synced ${total} file(s) & live URL to all members.`);
            } catch (se) {
              setErr(
                se instanceof Error
                  ? `Sync failed: ${se.message}`
                  : "Failed to sync files to Supabase."
              );
            }
          })();
        }
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load members. Ensure Supabase DATABASE_URL is connected.");
    } finally {
      setLoading(false);
    }
  }, [projectId, projectName, onCountChange]);

  const loadActivity = useCallback(async () => {
    setLoadingAct(true);
    try {
      const res = await webApi.collabActivity(projectId);
      setActivity(res.items);
    } catch {
      // ignore if offline
    } finally {
      setLoadingAct(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
    loadActivity();
  }, [load, loadActivity]);

  const activeCount = members.filter((m) => m.status !== "declined").length;

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    const target = emailInput.trim().toLowerCase();
    if (!target) return;
    setSending(true);
    setErr(null);
    setMsg(null);
    try {
      // Push full project snapshot + live URL before sending invite so friend immediately sees all files
      if (isBrowserWebMode()) {
        const localFiles = browserWebStore.getRawFiles(projectId);
        if (Object.keys(localFiles).length > 0) {
          await webApi.collabSyncProject(project, localFiles).catch(() => {});
        }
      }
      const res = await webApi.collabInviteMember(projectId, projectName, target);
      setEmailInput("");
      setMsg(
        res.email_sent
          ? `Invitation email with Accept / Decline buttons sent to ${res.member_email}.`
          : `Added ${res.member_email} as Pending (${res.email_error || "email delivery unavailable"}).`
      );
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to send invite.");
    } finally {
      setSending(false);
    }
  };

  const handleRemove = async (id: string) => {
    setErr(null);
    try {
      await webApi.collabRemoveMember(projectId, id);
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not remove member.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/78 flex items-center justify-center p-4 animate-view-enter"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl border border-[#303735] bg-[#111416] p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#162922] border border-[#80DDB7]/40 flex items-center justify-center">
              <Users className="w-5 h-5 text-[#B9F4D5]" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#F4F5F2] flex items-center gap-2">
                Project Members
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[#162922] border border-[#80DDB7]/40 text-[#B9F4D5]">
                  {activeCount} / {maxMembers}
                </span>
              </h3>
              <p className="text-xs text-[#A4AAA7] mt-0.5">
                Real-time collaboration for <span className="font-mono text-[#B9F4D5]">{projectName}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={load}
              className="p-1.5 rounded-lg text-[#727B77] hover:text-[#B9F4D5] cursor-pointer"
              title="Refresh statuses"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tabs: Members | Live Activity Feed */}
        <div className="flex gap-1.5 p-1 rounded-xl border border-[#303735] bg-[#090B0C]">
          <button
            type="button"
            onClick={() => setModalTab("members")}
            className={`flex-1 h-8 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              modalTab === "members"
                ? "bg-[#162922] text-[#B9F4D5] border border-[#80DDB7]/40"
                : "text-[#A4AAA7] hover:text-[#F4F5F2]"
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Members ({activeCount}/{maxMembers})
          </button>
          <button
            type="button"
            onClick={() => {
              setModalTab("activity");
              loadActivity();
            }}
            className={`flex-1 h-8 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              modalTab === "activity"
                ? "bg-[#162922] text-[#B9F4D5] border border-[#80DDB7]/40"
                : "text-[#A4AAA7] hover:text-[#F4F5F2]"
            }`}
          >
            <Activity className="w-3.5 h-3.5" /> Activity Feed ({activity.length})
          </button>
        </div>

        {modalTab === "activity" ? (
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {loadingAct && activity.length === 0 ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs font-mono text-[#80DDB7]">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading activity...
              </div>
            ) : activity.length === 0 ? (
              <div className="py-8 text-center text-xs font-mono text-[#727B77]">
                No team activity logged yet — saves, deploys, invites, and pushes will show here live.
              </div>
            ) : (
              activity.map((a) => (
                <div
                  key={a.id}
                  className="p-3 rounded-xl border border-[#303735] bg-[#090B0C] flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="text-[#F4F5F2]">
                      <span className="font-semibold text-[#B9F4D5]">{a.actor_name}</span>{" "}
                      <span className="text-[#A4AAA7]">{a.action}</span>
                    </div>
                    {a.detail && (
                      <div className="font-mono text-[10px] text-[#80DDB7] truncate mt-0.5">
                        {a.detail}
                      </div>
                    )}
                  </div>
                  <span className="font-mono text-[10px] text-[#727B77] shrink-0">
                    {new Date(a.created_at).toLocaleTimeString()}
                  </span>
                </div>
              ))
            )}
          </div>
        ) : (
        <>
        {/* Invite Form — Admin Only */}
        {isAdmin ? (
          <form onSubmit={handleInvite} className="space-y-2">
            <label className="block font-mono text-[10px] uppercase tracking-wider text-[#80DDB7]">
              Invite Friend by Gmail (Admin Only · Max {maxMembers} users)
            </label>
            <div className="flex gap-2">
              <div className="flex-1 flex items-center rounded-xl border border-[#303735] bg-[#090B0C] focus-within:border-[#B9F4D5] px-3 gap-2">
                <Mail className="w-3.5 h-3.5 text-[#727B77] shrink-0" />
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="friend@gmail.com"
                  className="flex-1 h-9 bg-transparent text-xs text-[#F4F5F2] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={sending || activeCount >= maxMembers}
                className="h-9 px-4 rounded-xl bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
              >
                {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
                Invite
              </button>
            </div>
          </form>
        ) : (
          <div className="px-3.5 py-2.5 rounded-xl border border-[#303735] bg-[#191D20] text-[11px] font-mono text-[#A4AAA7] inline-flex items-center gap-2 w-full">
            <Shield className="w-3.5 h-3.5 text-[#80DDB7] shrink-0" />
            Only the project <strong className="text-[#F4F5F2]">ADMIN</strong> can invite or remove members.
          </div>
        )}

        {msg && (
          <div className="px-3.5 py-2.5 rounded-xl border border-[#80DDB7]/40 bg-[#162922] text-xs font-mono text-[#B9F4D5]">
            {msg}
          </div>
        )}
        {err && (
          <div className="px-3.5 py-2.5 rounded-xl border border-[#FCA5A5]/40 bg-[#2A1414] text-xs font-mono text-[#FCA5A5]">
            {err}
          </div>
        )}

        {/* Members List */}
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {loading && members.length === 0 ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs font-mono text-[#80DDB7]">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading members...
            </div>
          ) : (
            members.map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-xl border border-[#303735] bg-[#090B0C] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold text-[#090B0C] shrink-0"
                    style={{ backgroundColor: m.color || "#80DDB7" }}
                  >
                    {(m.member_name || m.member_email).slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F4F5F2] flex items-center gap-1.5 truncate">
                      {m.member_name}
                      {m.role === "admin" && (
                        <span className="inline-flex items-center gap-0.5 font-mono text-[9px] px-1.5 py-0.5 rounded bg-[#2A2210] border border-[#FCD34D]/50 text-[#FCD34D]">
                          <Crown className="w-2.5 h-2.5" /> ADMIN
                        </span>
                      )}
                      {m.role === "member" && (
                        <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[#191D20] border border-[#303735] text-[#A4AAA7]">
                          MEMBER
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-[#727B77] truncate">
                      {m.member_email}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {m.status === "accepted" && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#B9F4D5]">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Accepted
                    </span>
                  )}
                  {m.status === "pending" && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#FCD34D]">
                      <Clock className="w-3.5 h-3.5" /> Pending
                    </span>
                  )}
                  {m.status === "declined" && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#FCA5A5]">
                      <XCircle className="w-3.5 h-3.5" /> Declined
                    </span>
                  )}
                  {isAdmin && m.role !== "admin" && (
                    <button
                      type="button"
                      onClick={() => handleRemove(m.id)}
                      className="p-1.5 rounded-lg text-[#727B77] hover:text-[#FCA5A5] cursor-pointer"
                      title="Remove member"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
        </>
        )}
      </div>
    </div>
  );
}

