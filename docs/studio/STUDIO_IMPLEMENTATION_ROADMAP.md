# CAMPUS CLOUD STUDIO — Implementation Roadmap

- **Phase 1 — Studio Foundation:** Add `STUDIO` nav item, 5-area resizable IDE shell, Monaco Editor (`@monaco-editor/react`), File Explorer, backend `core/studio/workspace/` & `core/studio/files/` with path confinement + conflict detection, and open registered projects or local folders.
- **Phase 2 — Terminal & Execution:** Integrate `xterm.js` + Windows ConPTY (`pywinpty` / PowerShell / CMD), multi-tab terminal, and background Run Engine (`python`, `node`, `uvicorn`, `npm run dev`, `javac`/`java`).
- **Phase 3 — Language Intelligence:** Detect installed LSPs (Pyright, TypeScript/JS, HTML/CSS), start on demand, wire diagnostics/completions to Monaco.
- **Phase 4 — Debugging:** Integrate real DAP adapters (`debugpy`, Node Inspector) with breakpoints, call stack, variables, and step controls.
- **Phase 5 — Preview & Database:** Split-screen web preview with port detection, Database panel reusing `/api/v1/databases/*`, and authorized SQL runner.
- **Phase 6 — Deployment Integration:** One-click **Deploy** from Studio toolbar reusing `routes_projects.py` + `deployer.py`, unsaved-buffer guard, rollback, and Public Access status.
- **Phase 7 — Git & Templates:** Local `git` source control panel (status, diff, stage, commit, branches, pull/push) and starter project templates.
- **Phase 8 — Final Polish:** Performance profiling, accessibility, keyboard shortcut audit, and full end-to-end tests.

