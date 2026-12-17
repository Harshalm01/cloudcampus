"""Authentication endpoints for local owner setup, login, and session management."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from core.api.schemas import AuthResponse, AuthStatusResponse, LoginRequest, SetupRequest
from core.auth.service import (
    _extract_token,
    create_session,
    get_current_user,
    hash_password,
    hash_token,
    record_audit,
    verify_password,
)
from core.database.models import SessionToken, User
from core.database.session import get_db

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])
_optional_bearer = HTTPBearer(auto_error=False)


@router.get("/status", response_model=AuthStatusResponse)
def auth_status(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_optional_bearer),
    db: Session = Depends(get_db),
) -> AuthStatusResponse:
    user_count = db.scalar(select(func.count()).select_from(User)) or 0
    initialized = user_count > 0
    if not initialized:
        return AuthStatusResponse(initialized=False, authenticated=False, username=None)

    raw_token = _extract_token(request, credentials)
    if not raw_token:
        return AuthStatusResponse(initialized=True, authenticated=False, username=None)

    try:
        user = get_current_user(request=request, credentials=credentials, db=db)
        return AuthStatusResponse(initialized=True, authenticated=True, username=user.username)
    except HTTPException:
        return AuthStatusResponse(initialized=True, authenticated=False, username=None)


@router.post("/setup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def setup_owner(
    payload: SetupRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    existing_count = db.scalar(select(func.count()).select_from(User)) or 0
    if existing_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "ALREADY_INITIALIZED",
                "message": "Local owner account is already configured.",
            },
        )

    user = User(username=payload.username, password_hash=hash_password(payload.password))
    db.add(user)
    db.commit()
    db.refresh(user)

    client_ip = request.client.host if request.client else "127.0.0.1"
    token, expires_at = create_session(db, user, client_ip=client_ip)
    record_audit(
        db,
        action="auth.setup",
        actor=user.username,
        target_type="user",
        target_id=user.id,
        client_ip=client_ip,
    )
    response.set_cookie(
        key="campuscloud_session",
        value=token,
        httponly=True,
        samesite="lax",
    )
    return AuthResponse(token=token, username=user.username, expires_at=expires_at.isoformat())


@router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    client_ip = request.client.host if request.client else "127.0.0.1"
    user = db.scalar(select(User).where(User.username == payload.username))
    if not user or not verify_password(payload.password, user.password_hash):
        record_audit(
            db,
            action="auth.login",
            actor=payload.username,
            status_value="denied",
            details="Invalid credentials",
            client_ip=client_ip,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_CREDENTIALS", "message": "Invalid username or password."},
        )

    token, expires_at = create_session(db, user, client_ip=client_ip)
    record_audit(
        db,
        action="auth.login",
        actor=user.username,
        target_type="user",
        target_id=user.id,
        client_ip=client_ip,
    )
    response.set_cookie(
        key="campuscloud_session",
        value=token,
        httponly=True,
        samesite="lax",
    )
    return AuthResponse(token=token, username=user.username, expires_at=expires_at.isoformat())


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    credentials: HTTPAuthorizationCredentials | None = Depends(_optional_bearer),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    raw_token = _extract_token(request, credentials)
    if raw_token:
        session_row = db.scalar(select(SessionToken).where(SessionToken.token_hash == hash_token(raw_token)))
        if session_row:
            db.delete(session_row)
            db.commit()
    response.delete_cookie("campuscloud_session")
    client_ip = request.client.host if request.client else "127.0.0.1"
    record_audit(db, action="auth.logout", actor=current_user.username, client_ip=client_ip)
    return {"status": "logged_out"}

