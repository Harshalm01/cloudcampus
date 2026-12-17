# CAMPUS CLOUD — UI Redesign Architecture

## 1. Visual Identity Shift
Transform CAMPUS CLOUD from a flat admin dashboard into a **futuristic personal developer operating system**:
- **Base Surfaces:** Warm Obsidian (`#070709`), Deep Graphite (`#0D0D10`), Metallic Charcoal (`#131318`), Elevated Slate (`#1A1A21`), Hairline Metallic Borders (`rgba(255,255,255,0.07)` / `rgba(255,255,255,0.12)`).
- **Typography & Contrast:** Warm Ivory (`#F5F3EE`), Muted Champagne (`#C4BEB2`), Cool Ash (`#7E7E8A`).
- **Intentional Accents (No generic purple-blue AI slop):**
  - Electric Mint (`#34D399`) — live/healthy/active tunnel
  - Restrained Cyan (`#38BDF8`) — network, data flow, connections
  - Warm Gold (`#EAB308` / `#D4AF37`) — highlights, core telemetry, warnings
  - Subtle Lime (`#A3E635`) — secondary compute indicators

## 2. Preserved Core Architecture
All existing backend APIs (`core/api/*`), data types (`src/types/system.ts`), API clients (`src/lib/api.ts`, `src/studio/services/studioApi.ts`), Monaco Editor, and xterm.js ConPTY terminal remain **100% intact**. The redesign operates purely at the presentation, design-system, and visualization layers.

## 3. Unified Navigation & Views
Expanded, cohesive OS-style navigation (icon rail + expandable panel):
- **Overview** — Hero ("YOUR INFRASTRUCTURE. YOUR RULES.") + Interactive 3D Infrastructure Core + Live Resource Telemetry
- **Studio** — Refined 5-area IDE frame, welcome experience, sleek tabs, calm code-first focus
- **Projects** — Grid/List workspace view with unique per-project visual identity, search, sort, filter
- **Containers** — Interactive container topology + live stats, logs, Start/Stop/Restart
- **Deployments** — Visual 7-stage pipeline timeline (`SOURCE → BUILD → IMAGE → CONTAINER → HEALTH → ROUTING → LIVE`)
- **Databases** — Data command center with schema/connection visualization & vault
- **Networking** — Interactive traffic-flow topology (`Localhost` / `LAN` / `Caddy` / `Cloudflare Tunnel`)
- **Public Access** — Dedicated quick-tunnel & exposure control view (also accessible from Networking)
- **Backup & Recovery** — Recovery timeline, SHA-256 verification & storage breakdown
- **Monitoring** — Deep host + per-core + network throughput telemetry
- **Audit Log** — Security & operational event stream
- **Settings** — Resource budgeting, LAN access, Performance Mode & Reduced Motion toggles

