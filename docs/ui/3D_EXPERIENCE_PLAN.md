# CAMPUS CLOUD — 3D Experience Plan

## 1. Technology Choice
- **Three.js** (`three` + `@types/three`) via a dedicated, lazy-loaded React `<InfrastructureCore3D />` canvas component.
- **Why direct `three` instead of heavy wrappers:** 100% compatible with React 19, minimal bundle impact, single WebGL context per active view, deterministic `renderer.dispose()` cleanup, and seamless **SVG/CSS non-WebGL fallback** when WebGL is unavailable or Performance Mode is enabled.

## 2. Functional 3D Scenes (Used Selectively)
1. **Overview — Interactive Infrastructure Core:**
   - Central glowing-ring wireframe/octahedral **Host Core** representing the user's PC.
   - Orbiting **Project Nodes** (real `projects`), **Database Nodes** (real `databases`), and **Tunnel/Proxy Node** (real `Caddy` / `Cloudflare` status), connected by live data-link lines.
   - Hovering/clicking any node displays real backend status (name, port, status) — zero fake nodes.
2. **Containers / Networking:** Interactive topology diagrams (HTML/SVG + subtle 3D perspective) showing real container-to-port and visitor-to-tunnel-to-proxy-to-app flows.
3. **Studio Welcome State:** Minimalist geometric workspace emblem when no file is open (never behind code!).

## 3. Performance Safeguards
- Lazy-loaded via `React.lazy()` so Studio and other tabs never load Three.js unless Overview is active.
- `IntersectionObserver` + `document.visibilityState` pause the `requestAnimationFrame` loop when hidden.
- Capped `devicePixelRatio` (`Math.min(window.devicePixelRatio, 1.75)`), low-poly geometry, and under 120 particles.

