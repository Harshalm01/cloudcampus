import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { WebAuthGate } from "../web/WebAuthGate";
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
      // Always require explicit sign-in — never auto-create a dummy browser-user account.
      setBrowserWebMode(false);
      setAuthStatus({ initialized: true, authenticated: false, username: null });
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (!authStatus?.authenticated) return;
    let cancelled = false;
    fetch("/api/v1/web/templates", { credentials: "include" })
      .then((res) => {
        if (!cancelled) {
          setBrowserWebMode(res.status === 404);
        }
      })
      .catch(() => {
        if (!cancelled) setBrowserWebMode(true);
      });
    return () => {
      cancelled = true;
    };
  }, [authStatus?.authenticated]);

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
      <div className="min-h-screen w-full bg-[#090B0C] text-[#A4AAA7] flex items-center justify-center text-sm font-mono">
        Loading CAMPUS CLOUD Online...
      </div>
    );
  }

  if (!authStatus.authenticated) {
    return (
      <WebAuthGate
        onAuthenticated={(username) =>
          setAuthStatus({ initialized: true, authenticated: true, username })
        }
        onBackHome={() => navigate("/")}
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
