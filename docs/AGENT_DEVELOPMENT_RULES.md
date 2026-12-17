# CAMPUS CLOUD — Agent Development Rules

These rules govern all AI coding agents and contributors working on this repository:

1. **Incremental Delivery:** Implement one module at a time. Inspect -> Define Interface -> Implement -> Test -> Verify -> Document.
2. **No Fake Data:** Never hardcode dashboard metrics, fake logs, or mock deployment successes in production components.
3. **No Silent Removals:** Never overwrite or delete working modules without understanding their callers and tests.
4. **Zero Paid Services:** Never introduce paid APIs, cloud hosting, or proprietary dependencies.
5. **Security First:** Never expose the Docker socket to app containers, never run untrusted app code on the host, and never bypass local authentication.
6. **Tests Required:** A module is not complete until unit/integration tests are written and executed. Never claim a test passed without running it after the final edit.
7. **Sync Docs:** Keep `API_CONTRACTS.md`, `DATABASE_SCHEMA.md`, and `MASTER_ARCHITECTURE.md` synchronized with code changes.
8. **Module Ownership:** Keep modules decoupled behind clean interfaces (`core/`, `agent/`, `engines/`, `shared/`) so each can be tested independently.

