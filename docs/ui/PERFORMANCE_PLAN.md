# CAMPUS CLOUD — Frontend Performance Plan

1. **Code Splitting:** Three.js (`InfrastructureCore3D`), `StudioView` (Monaco + xterm), and every major section remain lazy-loaded route chunks.
2. **Single WebGL Context:** Only one WebGL canvas mounted at a time, disposed immediately on unmount.
3. **Performance Mode & Reduced Motion:**
   - User-toggleable **Performance Mode** in Settings (disables 3D WebGL, magnetic cursor/button tracking, and decorative particles, keeping SVG fallback).
   - Automatic `prefers-reduced-motion` detection.
4. **Editor & Terminal Priority:** No background animation loops or pointer listeners run inside Monaco or xterm.js containers.
5. **Memoization:** High-frequency SSE metric updates (`OverviewView`, `MonitoringView`) are isolated from static shell components so the sidebar and navigation never re-render every 2 seconds.

