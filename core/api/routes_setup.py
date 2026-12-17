"""API routes for CAMPUS CLOUD Smart Setup & Environment Readiness Engine."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from core.auth.service import get_current_user
from core.database.models import User
from core.setup.detector import scan_environment
from core.setup.installer import build_install_plan, get_install_manager
from core.setup.registry import REGISTRY_BY_ID
from core.setup.state import load_setup_state, mark_setup_completed, save_setup_state

router = APIRouter(prefix="/api/v1/setup", tags=["setup"])


class InstallRequest(BaseModel):
    dependency_ids: list[str] | None = None
    include_optional: bool = False


class SkipOptionalRequest(BaseModel):
    dependency_id: str
    skip: bool = True


@router.get("/status")
def get_setup_status():
    """Return persisted setup state alongside a live environment readiness scan."""
    state = load_setup_state()
    report = scan_environment(
        skipped_optional=set(state.skipped_optional),
        pending_restart_ids=set(state.pending_restart_ids),
    )
    # If setup was previously completed and all mandatory checks still pass, keep unlocked
    if state.completed and report["mandatory_passed"]:
        can_unlock = True
    else:
        can_unlock = False
        if state.completed and not report["mandatory_passed"]:
            # A mandatory dependency went missing/unhealthy since last launch -> re-gate
            state.completed = False
            save_setup_state(state)

    return {
        "state": state.to_dict(),
        "report": report,
        "can_unlock_dashboard": can_unlock,
        "install_job": get_install_manager().get_status(),
    }


@router.post("/scan")
def run_environment_scan():
    """Force a fresh environment scan and clear resolved restart flags."""
    state = load_setup_state()
    report = scan_environment(
        skipped_optional=set(state.skipped_optional),
        pending_restart_ids=set(state.pending_restart_ids),
    )
    # Clear pending_restart_ids for dependencies that now pass
    healthy_ids = {d["id"] for d in report["dependencies"] if d["healthy"]}
    state.pending_restart_ids = [did for did in state.pending_restart_ids if did not in healthy_ids]
    save_setup_state(state)
    return {"state": state.to_dict(), "report": report}


@router.post("/plan")
def create_install_plan(req: InstallRequest):
    """Generate an ordered installation plan for missing/incompatible dependencies."""
    state = load_setup_state()
    report = scan_environment(
        skipped_optional=set(state.skipped_optional),
        pending_restart_ids=set(state.pending_restart_ids),
    )
    plan = build_install_plan(
        report,
        target_ids=req.dependency_ids,
        include_optional=req.include_optional,
    )
    return {"plan": plan, "report": report}


@router.post("/install")
def start_installation(req: InstallRequest, _user: User = Depends(get_current_user)):
    """Start allowlisted installation for missing requirements."""
    try:
        job = get_install_manager().start_install(
            target_ids=req.dependency_ids,
            include_optional=req.include_optional,
        )
        return job
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.get("/install/status")
def get_install_status():
    """Return live progress and logs for the active/last installation job."""
    return get_install_manager().get_status()


@router.post("/skip-optional")
def toggle_skip_optional(req: SkipOptionalRequest):
    """Skip or un-skip an optional dependency."""
    spec = REGISTRY_BY_ID.get(req.dependency_id)
    if not spec:
        raise HTTPException(status_code=404, detail="Unknown dependency")
    if spec.mandatory:
        raise HTTPException(status_code=400, detail="Mandatory dependencies cannot be skipped.")

    state = load_setup_state()
    if req.skip and req.dependency_id not in state.skipped_optional:
        state.skipped_optional.append(req.dependency_id)
    elif not req.skip and req.dependency_id in state.skipped_optional:
        state.skipped_optional.remove(req.dependency_id)
    save_setup_state(state)
    return {"state": state.to_dict()}


@router.post("/complete")
def complete_setup():
    """Verify mandatory requirements pass and unlock the main Desktop dashboard."""
    state = load_setup_state()
    report = scan_environment(
        skipped_optional=set(state.skipped_optional),
        pending_restart_ids=set(state.pending_restart_ids),
    )
    if not report["mandatory_passed"]:
        missing = [d["name"] for d in report["dependencies"] if d["mandatory"] and not d["healthy"]]
        raise HTTPException(
            status_code=409,
            detail=f"Cannot unlock dashboard. Mandatory requirements not ready: {', '.join(missing)}",
        )
    updated = mark_setup_completed()
    return {"state": updated.to_dict(), "report": report, "can_unlock_dashboard": True}
