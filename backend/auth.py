import hashlib
import os
import secrets
from typing import Optional

# In-memory token storage mapping token -> user_id
SESSIONS = {}

def hash_password(password: str, salt: Optional[str] = None) -> str:
    if not salt:
        salt = secrets.token_hex(16)
    hashed = hashlib.pbkdf2_hmac(
        'sha256',
        password.encode('utf-8'),
        salt.encode('utf-8'),
        100000
    ).hex()
    return f"{salt}${hashed}"

def verify_password(stored_hash: str, provided_password: str) -> bool:
    try:
        salt, hashed = stored_hash.split('$', 1)
        test_hash = hashlib.pbkdf2_hmac(
            'sha256',
            provided_password.encode('utf-8'),
            salt.encode('utf-8'),
            100000
        ).hex()
        return secrets.compare_digest(hashed, test_hash)
    except Exception:
        return False

def create_session(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    SESSIONS[token] = user_id
    return token

def get_user_id_from_token(token: str) -> Optional[int]:
    return SESSIONS.get(token)

def delete_session(token: str):
    if token in SESSIONS:
        del SESSIONS[token]
