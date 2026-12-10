"""Optional per-user bearer tokens for shared deployments."""

from functools import lru_cache
from hmac import compare_digest
import json
from os import getenv
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

bearer = HTTPBearer(auto_error=False)


@lru_cache(maxsize=4)
def parse_tokens(raw: str) -> tuple[tuple[str, bytes], ...]:
    tokens = json.loads(raw)
    if not isinstance(tokens, dict) or not tokens:
        raise ValueError("CONTEXTGUARD_API_TOKENS must be a nonempty JSON object.")
    if any(
        not owner.strip() or len(owner) > 128 or not isinstance(token, str)
        or not token or not token.isascii() or any(char.isspace() for char in token)
        for owner, token in tokens.items()
    ) or len(set(tokens.values())) != len(tokens):
        raise ValueError("Use unique bearer tokens and nonblank owner IDs of at most 128 characters.")
    return tuple((owner, token.encode("ascii")) for owner, token in tokens.items())


def configured_tokens() -> tuple[tuple[str, bytes], ...]:
    raw = getenv("CONTEXTGUARD_API_TOKENS", "").strip()
    return parse_tokens(raw) if raw else ()


def get_request_owner(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> str | None:
    tokens = configured_tokens()
    if not tokens:
        return None

    if credentials is not None:
        presented = credentials.credentials.encode("utf-8")
        matched_owner = None
        for owner, token in tokens:
            if compare_digest(presented, token):
                matched_owner = owner
        if matched_owner is not None:
            return matched_owner

    raise HTTPException(
        status_code=401, detail="A valid bearer token is required.",
        headers={"WWW-Authenticate": "Bearer"},
    )
