"""Local settings and optional teammate adapters."""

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
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_IMAGE_PIXELS = 12_000_000
OCR_TIMEOUT_SECONDS = 15
