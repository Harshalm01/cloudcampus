import { useState } from "react";
import { Database, ExternalLink, Loader2, ShieldAlert, X } from "lucide-react";

interface DbEnvGateModalProps {
  projectName: string;
  missingKeys: string[];
  reasons: string[];
  onSaveAndContinue: (entries: { key: string; value: string }[]) => Promise<void>;
  onCancel: () => void;
}

export function DbEnvGateModal({
  projectName,
  missingKeys,
  reasons,
  onSaveAndContinue,
  onCancel,
}: DbEnvGateModalProps) {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    missingKeys.forEach((k) => {
      init[k] = "";
    });
    return init;
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const allFilled = missingKeys.every((k) => (values[k] ?? "").trim().length > 0);

  const handleSubmit = async () => {
    if (!allFilled) {
      setErr("Fill in all required database environment variables before deploying.");
      return;
    }
    setSaving(true);
    setErr(null);
    try {
      await onSaveAndContinue(
        missingKeys.map((k) => ({ key: k, value: (values[k] ?? "").trim() }))
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save database environment variables.");
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/80 flex items-center justify-center p-4 animate-view-enter"
      onClick={() => !saving && onCancel()}
    >
      <div
        className="w-full max-w-lg rounded-3xl border border-[#FCD34D]/50 bg-[#111416] p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#2A2210] border border-[#FCD34D]/50 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-[#FCD34D]" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#F4F5F2]">
                Database Environment Required
              </h3>
              <p className="text-xs text-[#A4AAA7] mt-0.5">
                We scanned <span className="font-mono text-[#B9F4D5]">{projectName}</span> and detected database usage. Add the missing env variable(s) — we will automatically save and sync them to Vercel before deploying.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="p-1.5 rounded-lg text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Detection Reasons */}
        {reasons.length > 0 && (
          <div className="rounded-xl border border-[#303735] bg-[#090B0C] p-3 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#FCD34D]">
              Auto-Detected In Your Code
            </div>
            {reasons.map((r, i) => (
              <div key={i} className="font-mono text-[11px] text-[#A4AAA7] truncate">
                • {r}
              </div>
            ))}
          </div>
        )}

        {/* Required Env Var Inputs */}
        <div className="space-y-3">
          {missingKeys.map((key) => (
            <div key={key} className="space-y-1">
              <label className="block font-mono text-[11px] font-semibold text-[#B9F4D5]">
                {key} <span className="text-[#FCA5A5]">*</span>
              </label>
              <input
                type="password"
                value={values[key] ?? ""}
                onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))}
                placeholder={
                  key.includes("DATABASE") || key.includes("POSTGRES")
                    ? "postgresql://postgres.xxx:PASS@aws-0-...pooler.supabase.com:5432/postgres"
                    : key.includes("SUPABASE_URL")
                    ? "https://your-project.supabase.co"
                    : `Enter ${key}`
                }
                className="w-full h-10 px-3 rounded-xl bg-[#090B0C] border border-[#303735] font-mono text-xs text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5]"
              />
            </div>
          ))}
        </div>

        {/* Quick Link */}
        <div className="flex items-center justify-between text-[11px] text-[#A4AAA7]">
          <span className="inline-flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-[#80DDB7]" /> Need a free Postgres DB?
          </span>
          <a
            href="https://supabase.com/dashboard/projects"
            target="_blank"
            rel="noreferrer"
            className="text-[#B9F4D5] hover:underline inline-flex items-center gap-1 font-mono"
          >
            Get Free Supabase URI <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {err && (
          <div className="text-xs font-mono text-[#FCA5A5]">{err}</div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="h-9 px-3.5 rounded-lg border border-[#303735] text-xs text-[#A4AAA7] hover:text-[#F4F5F2] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || !allFilled}
            onClick={handleSubmit}
            className="h-9 px-4 rounded-lg bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {saving ? "Saving & Syncing..." : "Save, Sync to Vercel & Deploy"}
          </button>
        </div>
      </div>
    </div>
  );
}

