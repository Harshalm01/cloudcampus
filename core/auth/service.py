"""Local-first authentication service using Argon2id and SHA-256 session tokens."""

from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from core.config import get_settings
from core.database.models import AuditLog, SessionToken, User
from core.database.session import get_db

_hasher = PasswordHasher()
_bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except VerifyMismatchError:
        return False


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def record_audit(
    db: Session,
    *,
    action: str,
    actor: str,
    target_type: str = "system",
    target_id: str | None = None,
    status_value: str = "success",
    details: str | None = None,
    client_ip: str = "127.0.0.1",
) -> None:
    entry = AuditLog(
        action=action,
        actor=actor,
        target_type=target_type,
        target_id=target_id,
        status=status_value,
        details=details,
        client_ip=client_ip,
    )
    db.add(entry)
    db.commit()


def create_session(db: Session, user: User, client_ip: str = "127.0.0.1") -> tuple[str, datetime]:
    settings = get_settings()
    raw_token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=settings.session_ttl_hours)
    session_row = SessionToken(
        user_id=user.id,
        token_hash=hash_token(raw_token),
        expires_at=expires_at,
        client_ip=client_ip,
    )
    db.add(session_row)
    db.commit()
    return raw_token, expires_at


def _extract_token(request: Request, credentials: HTTPAuthorizationCredentials | None) -> str | None:
    if credentials and credentials.credentials:
        return credentials.credentials
    query_token = request.query_params.get("token")
    if query_token:
        return query_token
    return request.cookies.get("campuscloud_session")


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    raw_token = _extract_token(request, credentials)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "AUTH_REQUIRED",
                "message": "Authentication required.",
                "hint": "Sign in to receive a local session token.",
            },
        )

    token_hash = hash_token(raw_token)
    session_row = db.scalar(select(SessionToken).where(SessionToken.token_hash == token_hash))
    if not session_row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_SESSION", "message": "Session token is invalid or expired."},
        )

    expires_at = session_row.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at <= datetime.now(timezone.utc):
        db.delete(session_row)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "SESSION_EXPIRED", "message": "Session has expired. Please sign in again."},
        )

    session_row.last_seen_at = datetime.now(timezone.utc)
    db.commit()
    return session_row.user

