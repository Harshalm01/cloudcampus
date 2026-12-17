# CAMPUS CLOUD — Public Access Engine Architecture

## Overview
The Public Access Engine allows explicitly published local applications to be reached over the public internet at **₹0 infrastructure cost** using **Cloudflare Quick Tunnels (TryCloudflare)**, while keeping the user's PC as the actual host.

## Traffic Flow & Security Isolation

```
External Visitor -> https://<random>.trycloudflare.com
                 -> cloudflared (127.0.0.1:8088 only)
                 -> cc-caddy (:8088 Public Gateway)
                 -> host.docker.internal:<published_project_port>
```

- **Private Services Stay Private:** The Core Agent (`127.0.0.1:4310`), PostgreSQL databases (`15432–15999`), and Docker daemon are **never** exposed through the tunnel.
- **Provider Abstraction (`engines/tunnel-engine/base.py`):** `TunnelProvider` decouples the Core Engine from `CloudflareQuickTunnelProvider`, allowing future adapters (e.g., Tailscale Funnel, Ngrok) without changing project or deployment logic.
- **Multiple Projects:** One active project is served at `/` (so Vite/React SPAs with root `/assets/*` paths work), and additional published projects are routed via `/apps/<slug>/*` (`handle_path` prefix stripping).

## Free Quick Tunnel Limitations (Important)
- Your PC must stay powered on, awake, and connected to the internet.
- `*.trycloudflare.com` URLs are temporary for development/testing and change when the tunnel restarts.
- Bandwidth and latency depend on your local internet upload speed.
- Future custom domains (e.g., `project.campuscloud.in`) will require a public ingress endpoint and are intentionally not faked in this local-first release.

