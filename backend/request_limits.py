"""Enforce total request sizes before parsing JSON or multipart forms."""

from fastapi import HTTPException
from starlette.datastructures import Headers
from starlette.responses import JSONResponse

from backend.config import MAX_IMAGE_REQUEST_BYTES, MAX_TEXT_REQUEST_BYTES


class RequestLimitMiddleware:
    limits = {
        "/api/analyze/text": MAX_TEXT_REQUEST_BYTES,
        "/api/analyze/url": MAX_TEXT_REQUEST_BYTES,
        "/api/analyze/image": MAX_IMAGE_REQUEST_BYTES,
    }

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        path = scope.get("path", "").rstrip("/")
        limit = self.limits.get(path)
        if scope["type"] != "http" or scope["method"] != "POST" or limit is None:
            await self.app(scope, receive, send)
            return

        detail = "The request exceeds the permitted size."
        length = Headers(scope=scope).get("content-length")
        if length is not None and length.isascii() and length.isdecimal():
            size = length.lstrip("0")
            if len(size) > len(str(limit)) or (size and int(size) > limit):
                await JSONResponse({"detail": detail}, status_code=413)(scope, receive, send)
                return

        received = 0

        async def limited_receive():
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > limit:
                    raise HTTPException(status_code=413, detail=detail)
            return message

        await self.app(scope, limited_receive, send)
