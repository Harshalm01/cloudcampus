# CAMPUS CLOUD — Performance Guidelines

1. **Frontend Bundle & Rendering:**
   - Lazy-load route views (`React.lazy` + `Suspense`).
   - Memoize high-frequency metric cards and use `tabular-nums` to avoid layout shifts.
   - Virtualize long log lists (build logs, container logs) and cap in-memory log buffers.
   - Debounce search/filter inputs (150–250ms).

2. **Backend & Monitoring:**
   - Sample host metrics (`psutil`) on a controlled interval (e.g., every 2 seconds) and broadcast via SSE only when at least one UI client is connected.
   - Run Docker builds and blocking I/O in async background workers/threadpools so the FastAPI event loop and desktop UI stay responsive.
   - Enforce build concurrency limits (default: 1–2 concurrent builds based on host CPU cores/RAM).

3. **Resource Budgeting:**
   - Never allocate 100% of host RAM or CPU to managed containers; reserve a safety headroom (e.g., 25% RAM or minimum 3 GB for Windows 11 + WSL2 host).
   - Verify 60 FPS UI responsiveness during active Docker builds before Phase 6 sign-off.

