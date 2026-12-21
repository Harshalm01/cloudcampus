import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldCheck, Users } from "lucide-react";
import { webApi } from "../services/webApi";

interface AdminUserRow {
  email: string;
  name: string;
  auth_provider: string;
  login_count: number;
  first_seen_at: string;
  last_seen_at: string;
}

export function AdminUsersCard() {
  const [allowed, setAllowed] = useState(false);
  const [dbEnabled, setDbEnabled] = useState(true);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await webApi.adminUsers();
      setAllowed(res.is_admin);
      setDbEnabled(res.db_enabled);
      setUsers(res.users);
    } catch {
      setAllowed(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!allowed) return null;

  return (
    <div className="rounded-2xl border border-[#80DDB7]/40 bg-[#111416] p-5 space-y-4 cc-card-lift">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#162922] border border-[#80DDB7]/40 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4 text-[#B9F4D5]" />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-[#F4F5F2] flex items-center gap-2">
              Admin · Active Users
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[#162922] border border-[#80DDB7]/40 text-[#B9F4D5]">
                {users.length} total
              </span>
            </h3>
            <p className="text-[11px] text-[#727B77]">
              Synced from Supabase <code className="font-mono text-[#80DDB7]">cc_users</code> · visible only to admin emails.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          className="h-8 px-3 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-[11px] font-mono text-[#B9F4D5] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {!dbEnabled ? (
        <div className="text-xs font-mono text-[#FCD34D]">
          Add DATABASE_URL in Vercel Environment Variables to start recording users in Supabase.
        </div>
      ) : users.length === 0 ? (
        <div className="py-6 text-center text-xs text-[#727B77] inline-flex items-center justify-center gap-2 w-full">
          <Users className="w-4 h-4" /> No recorded sign-ins yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#303735] bg-[#090B0C]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#191D20] font-mono text-[10px] uppercase tracking-wider text-[#80DDB7]">
              <tr>
                <th className="px-3.5 py-2.5 border-b border-[#303735]">Name</th>
                <th className="px-3.5 py-2.5 border-b border-[#303735]">Email</th>
                <th className="px-3.5 py-2.5 border-b border-[#303735]">Auth</th>
                <th className="px-3.5 py-2.5 border-b border-[#303735]">Logins</th>
                <th className="px-3.5 py-2.5 border-b border-[#303735]">Last Seen</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.email} className="border-b border-[#303735]/40 hover:bg-[#111416]">
                  <td className="px-3.5 py-2.5 font-medium text-[#F4F5F2] whitespace-nowrap">
                    {u.name}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#B9F4D5] whitespace-nowrap">
                    {u.email}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[10px] uppercase text-[#A4AAA7]">
                    {u.auth_provider}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#F4F5F2]">
                    {u.login_count}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#727B77] whitespace-nowrap">
                    {new Date(u.last_seen_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

