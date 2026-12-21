import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { WebAuthGate } from "../web/WebAuthGate";
import { CloudBootLoader } from "../web/components/CloudBootLoader";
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
  deck: "/online/pitch-deck",
  github: "/online/github",
  deployments: "/online/deployments",
  databases: "/online/databases",
  domains: "/online/domains",
  integrations: "/online/integrations",
  settings: "/online/settings",
};

function pathToWebSection(pathname: string): WebSection {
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
  const [modeReady, setModeReady] = useState(false);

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
    if (!authStatus?.authenticated) {
      setModeReady(false);
      return;
    }
    let cancelled = false;
    setModeReady(false);
    fetch("/api/v1/web/templates", { credentials: "include" })
      .then((res) => {
        if (!cancelled) {
          setBrowserWebMode(res.status === 404 || res.status === 405 || res.status === 501);
          setModeReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBrowserWebMode(true);
          setModeReady(true);
        }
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
      setModeReady(false);
      setAuthStatus((prev) =>
        prev ? { ...prev, authenticated: false, username: null } : null
      );
    }
  }

  if (!authStatus) {
    return <CloudBootLoader />;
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

  if (!modeReady) {
    return <CloudBootLoader label="Loading Cloud Workspace..." />;
  }

  return (
    <Suspense fallback={<CloudBootLoader label="Launching Cloud Studio..." />}>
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
