# CAMPUS CLOUD — Ecosystem Audit & Architecture (Stage 0)

**Tagline:** *Your PC. Your Cloud. Your Infrastructure.*  
**Dual-Product Architecture:** **CAMPUS CLOUD Desktop** (Local Infrastructure OS) & **CAMPUS CLOUD Online** (Browser IDE & Cloud Deployment Platform)

---

## 1. Repository Audit Summary

### 1.1 Existing Working Modules (Preserved As-Is)
| Layer | Module / File | Verified Status |
| :--- | :--- | :--- |
| **Core Backend** | `core/api/app.py` | Mounts `health_router`, `auth_router`, `system_router`, `containers_router`, `projects_router`, `databases_router`, `networking_router`, `public_access_router`, `studio_router`, `web_router`, `settings_router`. |
| **Infrastructure Engines** | `engines/` (`build-engine`, `deployment-engine`, `database-engine`, `storage-engine`, `routing-engine`, `tunnel-engine`, `deploy-providers`) | Docker Engine (WSL2) builds/runs, PostgreSQL 16 provisioning, Caddy reverse proxy, Cloudflare Quick Tunnels (`cloudflared`), Vercel `DeploymentProvider`. |
| **Local Studio** | `core/studio/` (`files/service.py`, `workspace/manager.py`, `terminal/manager.py`, `execution/runner.py`, `git/service.py`, `languages/tooling.py`) | Real PTY terminal (`pywinpty`), Monaco Editor, filesystem tree, language tooling detection, Git push/pull/commit. |
| **Web Mode Backend** | `core/web/github.py`, `core/api/routes_web.py`, `core/database/models.py` | Multi-user auth, isolated workspaces, `WebProject`, `UserIntegration`, `WebDeployment`, `WebEnvVar`, `WebDatabaseLink`. |
| **Frontend Design & Views** | `apps/web-dashboard/src/` | React 19, Vite 6, Tailwind CSS v4, `lucide-react`, `@monaco-editor/react`, `@xterm/xterm`, `three`. Includes `design-system/primitives.tsx`, `InfrastructureCore3D.tsx`, `OverviewView.tsx`, `StudioView.tsx`, `DeploymentsView.tsx`, `BackupsView.tsx`, `AuditView.tsx`, `NetworkingView.tsx`, `SettingsView.tsx`, `WebModeShell.tsx`, `WebStudioView.tsx`. |

### 1.2 Modules Needing Adaptation
1. **`apps/web-dashboard/src/App.tsx`**
   - *Current state:* Uses React state (`section`, `appMode`) with no URL router (`react-router-dom` is not installed). Immediately checks `api.health()` / `api.authStatus()` and gates on `AuthGate` or `Agent Offline` at `/`.
   - *Adaptation:* Introduce `react-router-dom` so `/` renders the Public Product Website (`PublicLayout`), `/docs/*` renders `DocsLayout`, `/desktop/*` renders `DesktopLayout` (connecting to the local Core Agent), and `/online/*` renders `OnlineLayout` (Web Mode).
2. **`core/api/app.py`**
   - *Current state:* `app.mount("/", StaticFiles(directory=str(dist_dir), html=True), name="web-dashboard")` returns 404 on deep client-side routes (e.g. `/desktop/app`, `/docs/getting-started`, `/online/dashboard`).
   - *Adaptation:* Add an SPA fallback route for non-`/api/` paths that do not match a real static asset in `dist_dir`, serving `dist_dir / "index.html"`.
3. **`apps/web-dashboard/src/web/WebModeShell.tsx`**
   - *Current state:* Manages its own internal tab state (`overview`, `projects`, `studio`, `github`, `deployments`, `databases`, `domains`, `integrations`).
   - *Adaptation:* Synchronize with `/online/*` URL routes inside `OnlineLayout` while preserving all `webApi` integrations.

### 1.3 New Modules to Implement
1. **Public Product Website (`PublicLayout`):** `/`, `/about`, `/features`, `/desktop`, `/online`, `/download`, `/changelog`, `/privacy`, `/terms`.
2. **Documentation Portal (`DocsLayout`):** `/docs`, `/docs/getting-started`, `/docs/desktop`, `/docs/online` with full-text search, keyboard shortcut (`/`), sidebar navigation, table of contents, and copyable code blocks.
3. **Desktop Edition Shell (`DesktopLayout`):** `/desktop/app` and sub-routes wrapping the existing Local Mode OS shell, with honest offline/agent-detection UX when visited without a running Core Agent.
4. **Online Edition Shell (`OnlineLayout`):** `/online/dashboard` and sub-routes wrapping `WebModeShell` with a distinct browser-cloud workspace identity.
5. **Global Fallback:** `*` 404 page with navigation back to `/`, `/docs`, `/desktop/app`, and `/online/dashboard`.

---

## 2. Complete Route Map

| Layout Shell | Route | Purpose |
| :--- | :--- | :--- |
| **`PublicLayout`** | `/` | Public landing page: Hero + 3D/interactive ecosystem centerpiece, 9-section product narrative, Desktop vs Online comparison, CTAs. |
| `PublicLayout` | `/about` | Product philosophy, user-owned infrastructure, zero-rupee architecture, 5-layer system overview. |
| `PublicLayout` | `/features` | Interactive breakdown of Studio, Deployments, Containers, Databases, Networking, Public Access, Backups, and Online IDE. |
| `PublicLayout` | `/desktop` | Deep dive into CAMPUS CLOUD Desktop Edition (local Docker/WSL2, Caddy, Cloudflare Quick Tunnels, Local Studio). |
| `PublicLayout` | `/online` | Deep dive into CAMPUS CLOUD Online Edition (browser IDE, GitHub import, Vercel deploy provider, no install required). |
| `PublicLayout` | `/download` | Honest Desktop setup & Core Agent installation guide (Windows 11 + WSL2 + Python/Node source run; notes Tauri binary build status transparently without fake `.exe` links). |
| `PublicLayout` | `/changelog` | Chronological release notes across Phases 1–6, Studio, Public Access, Web Mode, and Ecosystem Transformation. |
| `PublicLayout` | `/privacy` | Local-first privacy guarantees & Online Mode token/workspace handling. |
| `PublicLayout` | `/terms` | Open-source & self-hosted usage terms and Quick Tunnel disclaimers. |
| **`DocsLayout`** | `/docs` | Documentation hub & architecture overview. |
| `DocsLayout` | `/docs/getting-started` | Quickstart for both Desktop (Core Agent) and Online Edition. |
| `DocsLayout` | `/docs/desktop` | Desktop & Core Agent docs: Docker WSL2, Studio, PostgreSQL, Caddy, Cloudflare Quick Tunnels, Backups. |
| `DocsLayout` | `/docs/online` | Online Edition docs: Browser Studio, GitHub integration, Vercel deployments, environment variables, domains. |
| **`DesktopLayout`** | `/desktop/app` | Local Infrastructure OS entry (connects to Core Agent `127.0.0.1:4310`, shows `AuthGate` or OS shell). |
| `DesktopLayout` | `/desktop/projects`, `/desktop/studio`, `/desktop/containers`, `/desktop/databases`, `/desktop/deployments`, `/desktop/networking`, `/desktop/backups`, `/desktop/audit`, `/desktop/settings` | Deep-linked Local Mode OS sections (preserving existing views without rewriting engines). |
| **`OnlineLayout`** | `/online/dashboard` | Online Edition entry (multi-user Web Mode auth & workspace overview). |
| `OnlineLayout` | `/online/projects`, `/online/studio`, `/online/github`, `/online/deployments`, `/online/databases`, `/online/domains`, `/online/integrations`, `/online/settings` | Deep-linked Online Edition sections. |
| **Fallback** | `*` | Branded 404 Not Found page. |

---

## 3. Distinct Design Identities

1. **Public Website (`PublicLayout`):**
   - *Aesthetic:* Editorial developer infrastructure launch site. Deep graphite (`#09090b` / `#0d0f12`), warm ivory typography (`#f4f4f5`), restrained electric mint (`#34d399`) and crisp cyan (`#22d3ee`) accents, generous whitespace, hairline borders (`border-white/10`), no generic SaaS purple-blue gradients.
2. **Documentation Portal (`DocsLayout`):**
   - *Aesthetic:* Clean technical reference manual. Sticky top bar with instant search (`/`), left collapsible section tree, readable 68ch prose column with syntax-styled code blocks + copy button, and right-hand "On this page" TOC.
3. **Desktop Edition (`DesktopLayout`):**
   - *Aesthetic:* Futuristic Personal Cloud Operating System. Compact icon-rail + collapsible OS sidebar, `Ctrl+K` Command Palette, 3D Infrastructure Core (`InfrastructureCore3D`), live SSE telemetry, and local Core Agent status bar.
4. **Online Edition (`OnlineLayout`):**
   - *Aesthetic:* Cloud IDE & Deployment Workspace. Top workspace bar with mode badge, GitHub/Vercel integration status, browser-scoped Monaco Studio + live iframe preview, clearly distinguished from Local Mode (never claiming access to visitor's local Docker or CPU/RAM).

---

## 4. Staged Implementation Plan

- **Stage 0 (Current):** Repository audit, route map, design direction, and `ECOSYSTEM_AUDIT_AND_ARCHITECTURE.md`.
- **Stage 1:** Install `react-router-dom`, add FastAPI SPA fallback in `core/api/app.py`, build `PublicLayout` and all 9 public pages (`/`, `/about`, `/features`, `/desktop`, `/online`, `/download`, `/changelog`, `/privacy`, `/terms`).
- **Stage 2:** Build `DocsLayout`, searchable docs registry, and `/docs`, `/docs/getting-started`, `/docs/desktop`, `/docs/online` + `*` 404 page.
- **Stage 3:** Build `DesktopLayout` wrapping the existing Local Mode OS shell with deep-link URL sync (`/desktop/app`, `/desktop/studio`, etc.) and clean agent-offline guidance.
- **Stage 4:** Build `OnlineLayout` wrapping `WebModeShell` with deep-link URL sync (`/online/dashboard`, `/online/studio`, etc.) and distinct Online Edition navigation/settings.
- **Stage 5–6:** Verify Online Studio autosave, preview, GitHub import, and Vercel deployment flow integration inside `/online/*`.
- **Stage 7–9:** Cross-edition navigation & interoperability, motion/responsiveness polish, full `npm run build` (`tsc -b && vite build`) + `pytest` regression suite.

