# CAMPUS CLOUD — Unified Design System

## 1. Colour Tokens
| Token | Value | Role |
| :--- | :--- | :--- |
| `--cc-bg-obsidian` | `#070709` | Root OS canvas |
| `--cc-bg-graphite` | `#0D0D10` | Primary panel & rail surface |
| `--cc-bg-charcoal` | `#131318` | Interactive cards, tables, modals |
| `--cc-bg-elevated` | `#1B1B22` | Hover & elevated popovers |
| `--cc-border` | `rgba(255, 255, 255, 0.08)` | Refined hairline borders |
| `--cc-border-active` | `rgba(255, 255, 255, 0.16)` | Focus & active borders |
| `--cc-text-ivory` | `#F5F3EE` | Primary headings & values |
| `--cc-text-champagne` | `#B8B2A6` | Secondary labels |
| `--cc-text-muted` | `#71717A` | Metadata & timestamps |
| `--cc-accent-mint` | `#34D399` | Healthy / live status |
| `--cc-accent-gold` | `#D4AF37` | Warm gold brand highlight |
| `--cc-accent-cyan` | `#38BDF8` | Network / proxy / URLs |
| `--cc-accent-lime` | `#A3E635` | Compute / throughput |

## 2. Typography
- **Display / Editorial Headlines:** `Space Grotesk` + `Inter`
- **UI & Dense Technical Controls:** `Inter`
- **Code, Telemetry, Ports, Logs:** `IBM Plex Mono` / `JetBrains Mono` with `tabular-nums`

## 3. Shared Component Primitives (`src/design-system/`)
- `SurfacePanel`: Layered dark surface with subtle top specular highlight and controlled depth.
- `MagneticButton`: Subtle pointer-reactive button (auto-disabled on touch & reduced-motion).
- `StatusBadge`: Accessible pill with icon + text + colour (never colour alone).
- `CommandCenter`: Enhanced `Ctrl+K` palette searching views, projects, databases, and quick actions.

