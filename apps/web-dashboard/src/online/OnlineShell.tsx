import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AuthGate } from "../components/AuthGate";
import { api, setStoredToken } from "../lib/api";
import type { AuthStatus } from "../types/system";
import type { WebSection } from "../web/WebModeShell";
import { setBrowserWebMode } from "../web/services/browserWebStore";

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

  const checkAuth = useCallback(async () => {
    try {
      const a = await api.authStatus();
      setBrowserWebMode(false);
      setAuthStatus(a);
    } catch {
      // On static hosting (e.g. Vercel without a remote Python backend),
      // run Online Edition directly in Browser Workspace Mode.
      setBrowserWebMode(true);
      setAuthStatus({ initialized: true, authenticated: true, username: "browser-user" });
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // ignore in browser workspace mode
    } finally {
      setStoredToken(null);
      setAuthStatus((prev) =>
        prev ? { ...prev, authenticated: false, username: null } : null
      );
    }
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
