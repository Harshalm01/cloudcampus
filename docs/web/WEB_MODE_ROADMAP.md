# CAMPUS CLOUD WEB — Implementation Roadmap

- **Phase 0 — Repository Audit (Complete):** Inspected Local Mode modules, identified multi-user & storage boundaries.
- **Phase 1 — Web Mode Foundation:** Multi-user registration/login (`/api/v1/web/auth/*`), per-user isolated `WebProject` CRUD, project templates, and Web Mode dashboard shell (`Overview`, `My Projects`, `Settings`).
- **Phase 2 — Web Studio:** Browser Monaco Editor + File Explorer + multi-tab + debounced autosave + manual save + conflict detection + ZIP import/export.
- **Phase 3 — GitHub Integration:** Encrypted per-user GitHub token/OAuth connection, repo listing/search, branch import, commit & push.
- **Phase 4 — Preview & Execution:** Instant HTML/CSS/JS live preview + responsive viewport switcher + console/runtime error capture + extensible remote execution adapter.
- **Phase 5 — Deployment Providers (Vercel):** `DeploymentProvider` ABC + `VercelDeploymentProvider` (real Vercel REST API: link/create project, deploy files/repo, poll build status & logs, real `*.vercel.app` URL).
- **Phase 6 — Database & Env Integration:** Encrypted per-project environment variables + external database connection links.
- **Phase 7–9 — Domains, Local/Web Interop & Security Audit:** Shared `campuscloud.json` manifest, cross-user isolation tests (`Scenario E`), Local Mode regression (`Scenario F`).

