# CAMPUS CLOUD STUDIO — Requirements

## 1. Core Workflow
`Create/Open Workspace` → `Edit in Monaco` → `Save` → `Run / Terminal` → `Debug` → `Preview & Connect DB` → `Deploy via CAMPUS CLOUD` → `Local / LAN / Public URL`

## 2. Functional Requirements
1. **IDE Workspace & File Explorer:** Hierarchical tree, create/rename/delete/move/copy files & folders, search, context menus, multi-tab editing, dirty indicators, external modification detection, atomic saves.
2. **Monaco Editor:** Syntax highlighting, multi-cursor, find/replace, go-to-line, folding, minimap, configurable font/tab/wrap/auto-save persisted locally.
3. **Integrated Terminal (Phase 2):** `xterm.js` + Windows ConPTY (`PowerShell`, `CMD`, `WSL`), multiple tabs, resize, kill process, scoped to active workspace.
4. **Run & Execution Engine (Phase 2):** Detect and run Python, Node.js, React/Vite, FastAPI, Java (JDK 21 detected), C/C++ (when GCC/Clang installed) with live stdout/stderr and stop controls.
5. **Language Intelligence & Debugging (Phases 3–4):** Real LSP diagnostics/completions when language servers are installed; real DAP debugging (`debugpy`, Node Inspector) with breakpoints, call stack, and variables—never simulated.
6. **Preview, Database & Deploy Integration (Phases 5–6):** Split-screen live web preview, PostgreSQL connection & authorized SQL runner, and one-click **Deploy** using the existing `routes_projects.py` pipeline (preserving healthy deployments on failure).
7. **Git Source Control & Templates (Phase 7):** Local `git` status/diff/stage/commit/branch/pull/push and starter project templates.

## 3. Non-Functional Requirements
- **Zero Paid Services:** 100% free/open-source tooling.
- **Honest Capability Reporting:** Clearly distinguish between editing support, execution support, and debugging support based on actually installed local tools.
- **Performance:** Lazy-load Monaco and xterm.js chunks so the main CAMPUS CLOUD dashboard stays fast and lightweight.

