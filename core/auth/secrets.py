"""Fernet encryption helpers for secrets at rest (env vars, DB passwords)."""

from __future__ import annotations

from cryptography.fernet import Fernet

from core.config import get_settings


def _get_fernet() -> Fernet:
    key = get_settings().get_or_create_master_key()
    return Fernet(key)


def encrypt_secret(plaintext: str) -> str:
    return _get_fernet().encrypt(plaintext.encode("utf-8")).decode("utf-8")


def decrypt_secret(ciphertext: str) -> str:
    return _get_fernet().decrypt(ciphertext.encode("utf-8")).decode("utf-8")

