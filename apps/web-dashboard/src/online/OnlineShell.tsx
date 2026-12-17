import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { AuthGate } from "../components/AuthGate";
import { StatusBadge } from "../design-system/primitives";
import { api, setStoredToken } from "../lib/api";
import type { AuthStatus } from "../types/system";
import type { WebSection } from "../web/WebModeShell";

const WebModeShell = lazy(() =>
  import("../web/WebModeShell").then((m) => ({ default: m.WebModeShell }))
);

const ONLINE_TO_PATH: Record<WebSection, string> = {
  overview: "/online/dashboard",
  projects: "/online/projects",
  studio: "/online/studio",
  github: "/online/github",
  deployments: "/online/deployments",
  databases: "/online/databases",
  domains: "/online/domains",
  integrations: "/online/integrations",
};

function pathToWebSection(pathname: string): WebSection {
  if (pathname.startsWith("/online/settings")) return "integrations";
  const entry = (Object.entries(ONLINE_TO_PATH) as [WebSection, string][]).find(
    ([, path]) => pathname === path || pathname.startsWith(`${path}/`)
  );
  return entry ? entry[0] : "overview";
}

export function OnlineShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const activeSection = pathToWebSection(location.pathname);

  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);

  const checkAuth = useCallback(async () => {
    try {
      const a = await api.authStatus();
      setAuthStatus(a);
      setBackendError(null);
    } catch {
      setBackendError(
        "CAMPUS CLOUD Online API is not reachable from this origin. Start the backend server or check your API configuration."
      );
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  async function handleLogout() {
    try {
      await api.logout();
    } finally {
      setStoredToken(null);
      setAuthStatus((prev) =>
        prev ? { ...prev, authenticated: false, username: null } : null
      );
    }
  }

  if (backendError) {
    return (
      <div className="min-h-screen bg-[#070709] text-[#F5F3EE] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-white/10 bg-[#0d0d12] p-6 space-y-4">
          <StatusBadge tone="danger" label="Online API Unavailable" />
          <p className="text-xs text-zinc-400 leading-relaxed">{backendError}</p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={checkAuth}
              className="h-9 px-4 rounded-xl bg-emerald-400 text-zinc-950 text-xs font-medium hover:bg-emerald-300 transition-colors cursor-pointer"
            >
              Retry
            </button>
            <Link
              to="/"
              className="h-9 px-4 rounded-xl border border-white/15 text-xs text-zinc-200 inline-flex items-center gap-1.5 hover:border-white/30"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!authStatus) {
    return (
      <div className="min-h-screen bg-[#070709] text-[#71717A] flex items-center justify-center text-xs font-mono">
        Loading CAMPUS CLOUD Online...
      </div>
    );
  }

  if (!authStatus.authenticated) {
    return (
      <AuthGate
        initialized={authStatus.initialized}
        onAuthenticated={(username) =>
          setAuthStatus({ initialized: true, authenticated: true, username })
        }
      />
    );
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#070709] flex items-center justify-center text-xs font-mono text-[#71717A]">
          Loading Online Studio...
        </div>
      }
    >
      <WebModeShell
        username={authStatus.username ?? "user"}
        externalSection={activeSection}
        onSectionChange={(next) => navigate(ONLINE_TO_PATH[next])}
        onSwitchToLocal={() => navigate("/desktop/app")}
        onLogout={handleLogout}
      />
    </Suspense>
  );
}

