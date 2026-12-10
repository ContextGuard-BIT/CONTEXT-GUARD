"""Local settings and request limits."""

from math import isfinite
from os import getenv

CORS_ORIGINS = [
    origin.strip()
    for origin in getenv(
        "CONTEXTGUARD_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]
MAX_CLAIM_CHARS = 4_000
MAX_SOURCE_CHARS = 30_000
MAX_RETRIEVED_PASSAGES = 10
MAX_EVIDENCE_CHARS = 60_000
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_IMAGE_PIXELS = 12_000_000
OCR_TIMEOUT_SECONDS = 15

# Allow room for JSON Unicode escapes and multipart metadata.
MAX_TEXT_REQUEST_BYTES = 512 * 1024
MAX_IMAGE_REQUEST_BYTES = MAX_IMAGE_BYTES + MAX_TEXT_REQUEST_BYTES

ADAPTER_TIMEOUT_SECONDS = float(getenv("CONTEXTGUARD_ADAPTER_TIMEOUT_SECONDS", "30"))
if not isfinite(ADAPTER_TIMEOUT_SECONDS) or ADAPTER_TIMEOUT_SECONDS <= 0:
    raise ValueError("CONTEXTGUARD_ADAPTER_TIMEOUT_SECONDS must be a positive finite number.")
