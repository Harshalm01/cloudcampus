# CAMPUS CLOUD STUDIO — Testing Plan

1. **Phase 1 (Workspace, Files & Editor):**
   - Path traversal & symlink-escape rejection tests (`../`, `C:\Windows\System32`).
   - Atomic write + `expected_sha256` external-change conflict (`409`) tests.
   - File create/rename/delete/search tests and unauthenticated `401` boundary tests.
   - Frontend TypeScript strict build (`tsc -b && vite build`) verifying Monaco chunking.
2. **Phase 2 (Terminal & Execution):** Spawn PowerShell PTY, run commands, resize, terminate without orphan processes, run Python/Node/Java files.
3. **Phases 3–4 (LSP & Debugging):** Real diagnostics from installed LSPs; real `debugpy` / Node Inspector breakpoint hit & variable inspection.
4. **Phases 5–6 (Preview, DB & Deploy):** Edit project in Studio → Save → Deploy → verify healthy container + local/LAN/public URL.
5. **Phase 7 (Git & Templates):** Template generation, `git status`/`diff`/`commit` in temp repo.

