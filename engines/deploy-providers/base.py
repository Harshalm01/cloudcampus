"""Provider-independent DeploymentProvider interface for CAMPUS CLOUD Web Mode."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class ProviderConnectionStatus:
    provider: str
    connected: bool
    account_label: str | None


@dataclass(frozen=True)
class ExternalDeploymentResult:
    external_id: str
    url: str | None
    status: str  # queued | building | ready | error


class DeploymentProvider(ABC):
    """Abstract interface for external hosting providers (Vercel, future Netlify)."""

    provider_id: str
    display_name: str

    @abstractmethod
    def verify_token(self, token: str) -> str:
        """Verify provider token and return the authenticated account label."""

    @abstractmethod
    def deploy_workspace(
        self,
        *,
        token: str,
        project_slug: str,
        framework: str,
        workspace_dir: Path,
        env_vars: dict[str, str],
        target: str = "production",
    ) -> ExternalDeploymentResult:
        """Upload/trigger a deployment and return external deployment metadata."""

    @abstractmethod
    def get_deployment_status(self, *, token: str, external_id: str) -> ExternalDeploymentResult:
        """Fetch live deployment state from the provider."""

    @abstractmethod
    def get_deployment_logs(self, *, token: str, external_id: str) -> list[str]:
        """Fetch build/runtime log lines from the provider."""

