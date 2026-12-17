"""Provider-independent TunnelProvider abstraction for CAMPUS CLOUD Public Access."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass(frozen=True)
class BinaryCheckResult:
    installed: bool
    version: str | None
    executable_path: str | None
    install_command: str
    guidance: str | None


@dataclass(frozen=True)
class TunnelStatus:
    provider: str
    status: str  # stopped | starting | active | error | recovering
    public_url: str | None
    pid: int | None
    uptime_seconds: float
    recovery_attempts: int
    auto_recover: bool
    last_error: str | None
    healthy: bool


class TunnelProvider(ABC):
    """Abstract interface for public tunnel providers (Cloudflare, future Tailscale/Ngrok)."""

    provider_id: str
    display_name: str
    is_temporary: bool

    @abstractmethod
    def check_binary(self) -> BinaryCheckResult:
        """Detect whether the provider CLI is installed and check its version."""

    @abstractmethod
    def start(self, upstream_url: str) -> TunnelStatus:
        """Start the tunnel forwarding to the local reverse proxy upstream_url."""

    @abstractmethod
    def stop(self) -> TunnelStatus:
        """Stop the tunnel process cleanly."""

    @abstractmethod
    def restart(self, upstream_url: str) -> TunnelStatus:
        """Restart the tunnel process."""

    @abstractmethod
    def get_status(self) -> TunnelStatus:
        """Return current tunnel status and public URL."""

    @abstractmethod
    def get_public_url(self) -> str | None:
        """Return the active public HTTPS URL if available."""

    @abstractmethod
    def get_logs(self, limit: int = 200) -> list[str]:
        """Return recent captured stdout/stderr tunnel log lines."""

    @abstractmethod
    def health_check(self) -> bool:
        """Verify both local tunnel process liveness and public URL reachability."""

