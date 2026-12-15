"""Fetch readable text from a public HTTP(S) page with bounded network I/O."""

from dataclasses import dataclass
from http.client import HTTPConnection, HTTPException, HTTPSConnection
from ipaddress import IPv6Address, ip_address
import socket
from ssl import SSLContext, SSLCertVerificationError, create_default_context
from time import monotonic
from urllib.parse import SplitResult, urljoin, urlsplit

from anyio import fail_after, run, to_thread
from bs4 import BeautifulSoup
from pydantic import HttpUrl, TypeAdapter, ValidationError

from backend.analysis import visible_text
from backend.config import MAX_CLAIM_CHARS, MAX_SOURCE_CHARS

PAGE_TIMEOUT = 12.0
MAX_PAGE_BYTES = 2 * 1024 * 1024
MAX_REDIRECTS = 4
REDIRECT_CODES = {301, 302, 303, 307, 308}
TEXT_TYPES = {"text/html", "text/plain", "application/xhtml+xml"}
URL = TypeAdapter(HttpUrl)


class UrlInputError(ValueError):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code


@dataclass(frozen=True)
class FetchedPage:
    url: HttpUrl
    text: str
    headline: str | None = None

    def evidence_text(self) -> str:
        if len(self.text) > MAX_SOURCE_CHARS:
            raise UrlInputError(422, "The evidence page contains too much text. Paste the relevant source passage.")
        return self.text


@dataclass(frozen=True)
class PageResponse:
    content: bytes = b""
    media_type: str = ""
    charset: str | None = None
    redirect: str | None = None


class PublicHTTPSConnection(HTTPSConnection):
    """Use the validated network address and verify TLS for the original host."""

    def __init__(self, host: str, address: str, port: int, timeout: float, context: SSLContext):
        super().__init__(host, port=port, timeout=timeout, context=context)
        self.address = address
        self.context = context

    def connect(self):
        raw = socket.create_connection((self.address, self.port), self.timeout)
        try:
            self.sock = self.context.wrap_socket(raw, server_hostname=self.host)
        except Exception:
            raw.close()
            raise


def validated_addresses(parts: SplitResult) -> tuple[str, ...]:
    host = parts.hostname
    allowed_port = 443 if parts.scheme == "https" else 80
    if not host or parts.username is not None or parts.password is not None:
        raise UrlInputError(422, "Use a public page URL without credentials.")
    if parts.port not in (None, allowed_port):
        raise UrlInputError(422, "Use the standard port for an HTTP or HTTPS page.")

    try:
        resolved = socket.getaddrinfo(host, allowed_port, type=socket.SOCK_STREAM)
    except socket.gaierror as error:
        raise UrlInputError(502, "The page hostname could not be resolved.") from error

    addresses = tuple(dict.fromkeys(row[4][0] for row in resolved))
    if not addresses:
        raise UrlInputError(502, "The page hostname could not be resolved.")
    for address in addresses:
        parsed = ip_address(address)
        public = (parsed.ipv4_mapped or parsed) if isinstance(parsed, IPv6Address) else parsed
        if "%" in address or not public.is_global or public.is_multicast:
            raise UrlInputError(422, "The URL must resolve to a public web server.")
    return addresses


def remaining_time(deadline: float) -> float:
    remaining = deadline - monotonic()
    if remaining <= 0:
        raise UrlInputError(504, "The page fetch timed out.")
    return remaining


def read_response(connection: HTTPConnection, deadline: float) -> PageResponse:
    with connection.getresponse() as response:
        if response.status in REDIRECT_CODES:
            location = response.headers.get("Location")
            if not location:
                raise UrlInputError(502, "The page returned a redirect without a destination.")
            return PageResponse(redirect=location)
        if not 200 <= response.status < 300:
            raise UrlInputError(502, f"The source website returned HTTP {response.status}. ContextGuard could not read the page.")

        media_type = response.headers.get_content_type()
        if not response.headers.get("Content-Type") or media_type not in TEXT_TYPES:
            raise UrlInputError(415, "Use an HTML or plain-text page URL.")
        if response.headers.get("Content-Encoding", "identity").lower() != "identity":
            raise UrlInputError(415, "The source website returned an unsupported encoding.")
        length = response.length
        if length is not None and length > MAX_PAGE_BYTES:
            raise UrlInputError(413, "The source page exceeds the download limit.")

        chunks = bytearray()
        while True:
            remaining_time(deadline)
            chunk = response.read1(min(65_536, MAX_PAGE_BYTES + 1 - len(chunks)))
            if not chunk:
                if response.length not in (None, 0):
                    raise UrlInputError(502, "The website closed before sending the full page.")
                break
            chunks.extend(chunk)
            if len(chunks) > MAX_PAGE_BYTES:
                raise UrlInputError(413, "The source page exceeds the download limit.")
        return PageResponse(bytes(chunks), media_type, response.headers.get_content_charset())


def download_page(parts: SplitResult, addresses: tuple[str, ...], deadline: float) -> PageResponse:
    tls = parts.scheme == "https"
    host = parts.hostname
    port = 443 if tls else 80
    target = parts.path or "/"
    if parts.query:
        target += "?" + parts.query
    headers = {
        "Host": parts.netloc,
        "User-Agent": "ContextGuard/1.0",
        "Accept": "text/html, application/xhtml+xml, text/plain",
        "Accept-Encoding": "identity",
    }
    last_error = None
    ssl_context = create_default_context() if tls else None
    for address in addresses:
        timeout = min(4.0, remaining_time(deadline))
        connection = (
            PublicHTTPSConnection(host, address, port, timeout, ssl_context)
            if tls else HTTPConnection(address, port, timeout=timeout)
        )
        try:
            connection.request("GET", target, headers=headers)
            return read_response(connection, deadline)
        except (OSError, HTTPException) as error:
            last_error = error
        finally:
            connection.close()
    if isinstance(last_error, TimeoutError):
        raise UrlInputError(504, "The page fetch timed out.") from last_error
    if isinstance(last_error, SSLCertVerificationError):
        raise UrlInputError(502, "The website TLS certificate could not be verified.") from last_error
    raise UrlInputError(502, "The public page could not be fetched.") from last_error


def article_headline(page: BeautifulSoup) -> str | None:
    """Prefer a single visible article heading over the publisher's sharing title."""
    articles = [node for node in page.find_all("article") if not node.find_parent("article")]
    kind = page.select_one('meta[property="og:type"]')
    marked_article = kind is not None and str(kind.get("content", "")).strip().lower() == "article"
    if len(articles) > 1 and not marked_article:
        return None
    scope = articles[0] if len(articles) == 1 else page.find("main")
    if scope is None and not marked_article:
        return None
    scope = scope or page.body or page
    headings = scope.find_all("h1")
    candidates = []
    if len(headings) == 1:
        candidates.append(headings[0].get_text(" ", strip=True))
    if marked_article:
        title = page.select_one('meta[property="og:title"]')
        if title is not None:
            candidates.append(title.get("content", ""))
        # Some publishers place the story headline above the article body.
        body_headings = page.find_all("h1")
        if not headings and len(body_headings) == 1:
            candidates.insert(0, body_headings[0].get_text(" ", strip=True))
    for value in candidates:
        candidate = " ".join(value.split())
        if len(candidate) <= MAX_CLAIM_CHARS:
            try:
                return visible_text(candidate)
            except ValueError:
                continue
    return None


def parse_page(url: HttpUrl, response: PageResponse) -> FetchedPage:
    headline = None
    if response.media_type == "text/plain":
        try:
            raw = response.content.decode(response.charset or "utf-8", errors="replace")
        except LookupError:
            raw = response.content.decode("utf-8", errors="replace")
    else:
        page = BeautifulSoup(response.content, "html.parser", from_encoding=response.charset)
        for tag in page.select('script, style, noscript, template, nav, aside, footer, form, [hidden], [aria-hidden="true"]'):
            if tag.parent is not None:
                tag.decompose()
        headline = article_headline(page)
        article = page.find("article") or page.find("main") or page.body or page
        raw = article.get_text(" ", strip=True)

    text = " ".join(raw.split())
    try:
        visible_text(text)
    except ValueError as error:
        raise UrlInputError(422, "The page did not contain readable text.") from error
    return FetchedPage(url, text, headline)


def fetch_page_with_limits(url: HttpUrl) -> FetchedPage:
    """Revalidate each redirect and use only the addresses vetted for that hop."""
    current = url
    deadline = monotonic() + PAGE_TIMEOUT
    for _ in range(MAX_REDIRECTS + 1):
        parts = urlsplit(str(current))
        addresses = validated_addresses(parts)
        response = download_page(parts, addresses, deadline)
        if response.redirect is None:
            return parse_page(current, response)
        try:
            current = URL.validate_python(urljoin(str(current), response.redirect))
        except ValidationError as error:
            raise UrlInputError(422, "The page redirected to an invalid URL.") from error
    raise UrlInputError(502, "The page redirected too many times.")


async def fetch_before_deadline(url: HttpUrl) -> FetchedPage:
    with fail_after(PAGE_TIMEOUT):
        return await to_thread.run_sync(fetch_page_with_limits, url, abandon_on_cancel=True)


def fetch_page(url: HttpUrl) -> FetchedPage:
    try:
        return run(fetch_before_deadline, url)
    except TimeoutError as error:
        raise UrlInputError(504, "The page fetch timed out.") from error
