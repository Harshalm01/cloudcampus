# CAMPUS CLOUD — UI Redesign Implementation Roadmap

- **Phase 1 — Global Design System:** Update `index.html` fonts (`Space Grotesk`, `Inter`, `IBM Plex Mono`), `index.css` obsidian/graphite/champagne/mint/gold tokens, and create reusable `src/design-system/` primitives (`SurfacePanel`, `MagneticButton`, `StatusBadge`).
- **Phase 2 — Application Shell & Command Center:** Redesign collapsible OS icon-rail + sidebar, top status bar, **Performance Mode** toggle, and enhanced `Ctrl+K` Command Center (searching views, projects, databases, and actions).
- **Phase 3 — Overview & 3D Infrastructure Core:** Build lazy-loaded Three.js `InfrastructureCore3D` (with SVG fallback) driven by real projects/DBs/tunnels + Hero ("YOUR INFRASTRUCTURE. YOUR RULES.") + live resource telemetry.
- **Phase 4 — Studio Visual Transformation:** Refine Studio's 5-area IDE frame, welcome screen, tabs, Run/Deploy controls, and terminal chrome without touching Monaco/xterm functionality.
- **Phase 5 — Infrastructure Sections:** Redesign `ProjectsView` (grid/list + unique project visual identity), `ContainersView` (topology + controls), `DeploymentsView` (7-stage pipeline timeline), `DatabasesView`, `NetworkingView` & `PublicAccessView` (traffic flow diagram).
- **Phase 6 — Backup, Monitoring, Audit & Settings:** Dedicated `BackupsView`, `MonitoringView`, `AuditView`, and `SettingsView` (with Performance Mode).
- **Phase 7–8 — Micro-Interactions, Polish & Regression Testing:** Staggered transitions, accessibility check, `tsc -b && vite build` verification, and full `pytest` regression run.

