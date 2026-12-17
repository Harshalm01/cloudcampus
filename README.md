# CAMPUS CLOUD

**Your PC. Your Cloud. Your Infrastructure.**

CAMPUS CLOUD is a local-first, self-hosted developer infrastructure platform that transforms an individual's personal computer into their own private cloud environment—with ₹0 external infrastructure cost, full data ownership, and no mandatory cloud dependencies.

## Documentation

- [Master Architecture](docs/architecture/MASTER_ARCHITECTURE.md)
- [Product Requirements](docs/PRODUCT_REQUIREMENTS.md)
- [API Contracts](docs/api/API_CONTRACTS.md)
- [Database Schema](docs/architecture/DATABASE_SCHEMA.md)
- [Security Policy](docs/security/SECURITY_POLICY.md)
- [Design System](docs/architecture/DESIGN_SYSTEM.md)
- [Agent Development Rules](docs/AGENT_DEVELOPMENT_RULES.md)
- [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md)
- [Performance Guidelines](docs/PERFORMANCE_GUIDELINES.md)
- [Installation & Prerequisites](docs/installation/SETUP.md)

## Repository Structure

- `apps/` — Tauri 2 desktop application (`desktop/`) and local web dashboard (`web-dashboard/`)
- `core/` — FastAPI Core Control Engine (API, auth, projects, deployments, services, resources, networking, storage, monitoring, backups, database)
- `agent/` — Background Core Agent modules (system hardware, Docker client, metrics collector, networking, security)
- `engines/` — Execution engines (build, deployment, database, storage, routing)
- `shared/` — Shared TypeScript types, API contract schemas, and configuration defaults
- `infrastructure/` — Docker, Caddy, and PostgreSQL templates and configurations
- `tests/` — Unit, integration, security, and end-to-end test suites
- `docs/` — Architecture, API, security, and installation documentation

## License

MIT License — see [LICENSE](LICENSE).

