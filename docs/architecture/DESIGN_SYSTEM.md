# CAMPUS CLOUD — Design System

## 1. Visual Identity

**Direction:** Premium dark developer infrastructure control center (inspired by Linear, Vercel, Raycast, Railway, Supabase—without copying any single layout).
**Avoid:** Purple gradients, neon glow borders, heavy glassmorphism, decorative cards, or cluttered charts.

## 2. Color Palette (Dark-First)

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#09090B` | Main application background |
| `--bg-surface` | `#111114` | Sidebar, panels, table surfaces |
| `--bg-elevated` | `#18181C` | Modals, dropdowns, hover states |
| `--border-subtle` | `#242429` | Hairline dividers & panel borders |
| `--border-strong` | `#34343C` | Focus rings & active borders |
| `--text-primary` | `#F4F4F5` | Primary headings & values |
| `--text-secondary` | `#A1A1AA` | Labels, descriptions |
| `--text-muted` | `#71717A` | Timestamps, secondary metadata |
| `--accent-primary` | `#E4E4E7` | Warm monochrome primary CTA |
| `--status-healthy` | `#22C55E` | Running / healthy indicators |
| `--status-warning` | `#F59E0B` | Resource warnings / building |
| `--status-error` | `#EF4444` | Failed deployments / stopped errors |
| `--status-info` | `#38BDF8` | Active sync / info states |

## 3. Typography

- **UI Sans:** `Inter` (or system UI fallback) — clean, compact hierarchy.
- **Technical / Metrics / Logs / Ports:** `JetBrains Mono` with `tabular-nums` for aligned live metrics.

## 4. Layout & Motion Rules

- **Shell:** Collapsible left sidebar (220px / 64px), context-aware top header with agent/Docker status pill, command palette (`Ctrl+K`), and dense operational workspace.
- **Motion:** GPU-composited `transform` and `opacity` only (`150ms–220ms cubic-bezier(0.16, 1, 0.3, 1)`). Respect `prefers-reduced-motion`. Target 60 FPS; pause off-screen animations.

