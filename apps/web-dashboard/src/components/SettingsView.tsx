import { useEffect, useState } from "react";
import { Check, RefreshCw, Sliders, Sparkles, Wrench } from "lucide-react";
import { MagneticButton, StatusBadge, SurfacePanel } from "../design-system/primitives";
import { api, type ReadinessReport } from "../lib/api";
import { usePerformance } from "../lib/perfContext";
import type { PlatformSettings } from "../types/system";

export function SettingsView() {
  const { performanceMode, setPerformanceMode } = usePerformance();
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [envReport, setEnvReport] = useState<ReadinessReport | null>(null);
  const [scanningEnv, setScanningEnv] = useState(false);

  useEffect(() => {
    api.settings().then(setSettings).catch(() => setError("Failed to load settings."));
    api.setupStatus().then((res) => setEnvReport(res.report)).catch(() => {});
  }, []);

  async function recheckEnv() {
    setScanningEnv(true);
    try {
      const res = await api.setupScan();
      setEnvReport(res.report);
    } finally {
      setScanningEnv(false);
    }
  }

  async function saveChanges() {
    if (!settings) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await api.updateSettings(settings);
      setSettings(updated);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2200);
    } catch {
      setError("Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  if (!settings) {
    return (
      <div className="bg-[#111114] border border-[#242429] rounded-xl p-6 text-xs text-[#71717A]">
        {error ?? "Loading resource policies..."}
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6 animate-view-enter">
      <SurfacePanel className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#F5F3EE] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              Visual Performance Mode
            </h2>
            <p className="text-xs text-[#B8B2A6] mt-1">
              Disable 3D WebGL scenes and magnetic pointer animations for maximum battery &amp; lower-power devices.
            </p>
          </div>
          <input
            type="checkbox"
            checked={performanceMode}
            onChange={(e) => setPerformanceMode(e.target.checked)}
            className="w-4 h-4 accent-[#34D399] cursor-pointer"
          />
        </div>
      </SurfacePanel>

      <SurfacePanel className="p-6 space-y-6">
        <div className="flex items-start justify-between border-b border-[#242429] pb-4">
          <div>
            <h2 className="text-base font-medium text-[#F4F4F5] flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#A1A1AA]" />
              Resource Budgeting & Policies
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-1">
              Protect your Windows 11 host from resource exhaustion by capping container and build usage.
            </p>
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <div className="flex justify-between text-xs mb-2">
              <span className="text-[#F4F4F5] font-medium">Max CPU Allocation (%)</span>
              <span className="font-mono text-[#E4E4E7]">{settings.max_cpu_percent}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={90}
              step={5}
              value={settings.max_cpu_percent}
              onChange={(e) =>
                setSettings({ ...settings, max_cpu_percent: Number(e.target.value) })
              }
              className="w-full accent-[#E4E4E7] cursor-pointer"
            />
            <p className="text-[11px] text-[#71717A] mt-1">
              Leaves headroom for the Windows host OS, IDE, and desktop UI.
            </p>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-2">
              <span className="text-[#F4F4F5] font-medium">Max Memory Allocation (%)</span>
              <span className="font-mono text-[#E4E4E7]">{settings.max_memory_percent}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={90}
              step={5}
              value={settings.max_memory_percent}
              onChange={(e) =>
                setSettings({ ...settings, max_memory_percent: Number(e.target.value) })
              }
              className="w-full accent-[#E4E4E7] cursor-pointer"
            />
            <p className="text-[11px] text-[#71717A] mt-1">
              Prevents WSL2 and application containers from exhausting physical RAM.
            </p>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-2">
              <span className="text-[#F4F4F5] font-medium">Max Concurrent Docker Builds</span>
              <span className="font-mono text-[#E4E4E7]">{settings.max_concurrent_builds}</span>
            </div>
            <input
              type="range"
              min={1}
              max={4}
              step={1}
              value={settings.max_concurrent_builds}
              onChange={(e) =>
                setSettings({ ...settings, max_concurrent_builds: Number(e.target.value) })
              }
              className="w-full accent-[#E4E4E7] cursor-pointer"
            />
          </div>

          <label className="flex items-center justify-between pt-2 border-t border-[#242429] cursor-pointer">
            <div>
              <div className="text-xs font-medium text-[#F4F4F5]">Enable LAN Dashboard Access</div>
              <div className="text-[11px] text-[#71717A] mt-0.5">
                Allow authenticated devices on your local Wi-Fi/LAN to reach the dashboard (Phase 5).
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.lan_access_enabled}
              onChange={(e) =>
                setSettings({ ...settings, lan_access_enabled: e.target.checked })
              }
              className="w-4 h-4 accent-[#E4E4E7] cursor-pointer"
            />
          </label>
        </div>

        {error && <p className="text-xs text-[#FCA5A5]">{error}</p>}

        <div className="flex items-center justify-end gap-3 pt-2">
          {savedToast && (
            <span className="text-xs text-[#34D399] flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> Saved
            </span>
          )}
          <MagneticButton
            variant="primary"
            onClick={saveChanges}
            disabled={saving}
            className="px-4 h-9 rounded-xl text-xs"
          >
            {saving ? "Saving..." : "Save Policy"}
          </MagneticButton>
        </div>
      </SurfacePanel>

      {/* Environment & Dependencies */}
      <SurfacePanel className="p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#242429] pb-4">
          <div>
            <h2 className="text-base font-medium text-[#F4F4F5] flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#34D399]" />
              Environment &amp; Dependencies
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-1">
              Inspect installed platform runtimes, container engine health, and optional Studio tooling.
            </p>
          </div>
          <button
            type="button"
            onClick={recheckEnv}
            disabled={scanningEnv}
            className="h-8 px-3 rounded-xl border border-white/10 text-xs text-zinc-200 hover:border-white/25 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanningEnv ? "animate-spin" : ""}`} />
            {scanningEnv ? "Checking..." : "Re-check"}
          </button>
        </div>

        {envReport ? (
          <div className="divide-y divide-white/8">
            {envReport.dependencies.map((dep) => (
              <div key={dep.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#F4F4F5]">{dep.name}</span>
                    {dep.installed_version && (
                      <span className="text-[11px] font-mono text-zinc-500">
                        v{dep.installed_version}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate">
                    {dep.executable_path ?? dep.error ?? dep.description}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge
                    tone={dep.healthy ? "mint" : dep.mandatory ? "danger" : "neutral"}
                    label={dep.healthy ? "Ready" : dep.status.replace("_", " ")}
                  />
                  {!dep.healthy && dep.install_method !== "manual" && dep.install_method !== "builtin" && (
                    <button
                      type="button"
                      onClick={() => api.setupInstall([dep.id], true)}
                      className="h-7 px-2.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] text-zinc-200 cursor-pointer"
                    >
                      Install / Repair
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-zinc-500">Loading environment report...</div>
        )}
      </SurfacePanel>
    </div>
  );
}

