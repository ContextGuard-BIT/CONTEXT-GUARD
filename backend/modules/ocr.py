"""Validate a screenshot and extract English text with Tesseract."""

from io import BytesIO
from os import getenv
from subprocess import CalledProcessError, TimeoutExpired, run

from PIL import Image, ImageOps, UnidentifiedImageError

from backend.config import MAX_IMAGE_BYTES, MAX_IMAGE_PIXELS, OCR_TIMEOUT_SECONDS


class OcrError(RuntimeError):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code


def extract_text(data: bytes) -> str:
    """Read a PNG, JPEG, or WebP without retaining the uploaded file."""
    if len(data) > MAX_IMAGE_BYTES:
        raise OcrError(413, "The image exceeds the 5 MiB upload limit.")
    try:
        with Image.open(BytesIO(data), formats=["PNG", "JPEG", "WEBP"]) as image:
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise OcrError(413, "The image exceeds the 12 megapixel limit.")
            if getattr(image, "is_animated", False):
                raise OcrError(415, "Upload a single-frame screenshot.")
            oriented = ImageOps.exif_transpose(image)
            clean_image = BytesIO()
            if "A" in oriented.getbands() or "transparency" in oriented.info:
                rgba = oriented.convert("RGBA")
                rgb = Image.new("RGB", rgba.size, "white")
                rgb.paste(rgba, mask=rgba.getchannel("A"))
            else:
                rgb = oriented.convert("RGB")
            rgb.save(clean_image, format="PNG")
    except Image.DecompressionBombError as error:
        raise OcrError(413, "The image exceeds the pixel limit.") from error
    except (UnidentifiedImageError, OSError, ValueError) as error:
        raise OcrError(415, "Upload a readable PNG, JPEG, or WebP screenshot.") from error

    tesseract = getenv("TESSERACT_CMD") or "tesseract"
    try:
        result = run(
            [tesseract, "stdin", "stdout", "-l", "eng"],
            input=clean_image.getvalue(),
            capture_output=True,
            check=True,
            timeout=OCR_TIMEOUT_SECONDS,
        )
    except OSError as error:
        raise OcrError(503, "Tesseract OCR is unavailable.") from error
    except TimeoutExpired as error:
        raise OcrError(504, "OCR timed out. Try a smaller screenshot.") from error
    except CalledProcessError as error:
        raise OcrError(503, "Tesseract could not process the screenshot.") from error

    text = " ".join(result.stdout.decode("utf-8", errors="replace").split())
    if not text:
        raise OcrError(422, "No readable text was found in the screenshot.")
    return text
