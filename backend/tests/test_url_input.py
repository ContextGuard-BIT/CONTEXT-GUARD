import pytest

from backend.analysis import DEMO_CLAIM, DEMO_PASSAGE
from backend.config import MAX_CLAIM_CHARS
from backend import main
from backend.modules import url_input

SUBMISSION = "https://news.example.com/trial?from=link"
SOURCE = "https://journal.example.com/results"
FINAL = "https://journal.example.com/articles/results"
URL_ROUTE = "/api/analyze/url"
TEXT_ROUTE = "/api/analyze/text"
HISTORY = "/api/history"
PAYLOAD = {"url": SUBMISSION, "source_passage": DEMO_PASSAGE}


@pytest.fixture
def public_dns(monkeypatch):
    def resolve(host, port, **kwargs):
        return [(2, 1, 6, "", ("93.184.216.34", port))]
    monkeypatch.setattr(url_input.socket, "getaddrinfo", resolve)


def test_url_submission_uses_extracted_claim_and_saves_distinct_provenance(client, monkeypatch):
    def fetch(url):
        assert str(url) == SUBMISSION
        return url_input.FetchedPage(url, DEMO_CLAIM)

    monkeypatch.setattr(main, "fetch_page", fetch)
    result = client.post(URL_ROUTE, json={**PAYLOAD, "source_url": SOURCE})
    assert result.status_code == 200, result.text
    assert result.json()["extracted_claim"] == DEMO_CLAIM
    assert result.json()["submitted_url"] == SUBMISSION
    assert result.json()["source_url"] == SOURCE
    assert result.json()["label"] == "context_omitted"
    [row] = client.get(HISTORY).json()
    assert (row["submitted_url"], row["source_url"]) == (SUBMISSION, SOURCE)


def test_source_url_can_supply_the_evidence_without_pasted_text(client, monkeypatch):
    monkeypatch.setattr(
        main, "fetch_page", lambda url: url_input.FetchedPage(url_input.URL.validate_python(FINAL), DEMO_PASSAGE)
    )
    result = client.post(TEXT_ROUTE, json={"claim": DEMO_CLAIM, "source_url": SOURCE})
    assert result.status_code == 200
    assert result.json()["label"] == "context_omitted"
    assert result.json()["source_url"] == FINAL
    assert result.json()["submitted_url"] is None


def test_valid_url_alone_can_return_an_inconclusive_result(client, monkeypatch):
    monkeypatch.setattr(main, "fetch_page", lambda url: url_input.FetchedPage(url, DEMO_CLAIM))
    result = client.post(URL_ROUTE, json={"url": SUBMISSION})
    assert result.status_code == 200
    assert result.json()["status"] == "insufficient_evidence"


def test_pasted_evidence_bypasses_page_fetch(client, monkeypatch):
    def unexpected_fetch(url):
        pytest.fail("Pasted evidence should never be fetched again.")

    monkeypatch.setattr(main, "fetch_page", unexpected_fetch)
    result = client.post(TEXT_ROUTE, json={"claim": DEMO_CLAIM, "source_url": SOURCE, "source_passage": DEMO_PASSAGE})
    assert result.status_code == 200


def test_url_fetch_error_leaves_history_empty(client, monkeypatch):
    def unavailable(url):
        raise url_input.UrlInputError(504, "The page fetch timed out.")

    monkeypatch.setattr(main, "fetch_page", unavailable)
    assert client.post(URL_ROUTE, json=PAYLOAD).status_code == 504
    assert client.post(TEXT_ROUTE, json={"claim": DEMO_CLAIM, "source_url": SOURCE}).status_code == 504
    assert client.get(HISTORY).json() == []


def test_long_page_without_claim_extraction_requires_excerpt(client, monkeypatch):
    monkeypatch.setattr(main, "fetch_page", lambda url: url_input.FetchedPage(url, "a" * (MAX_CLAIM_CHARS + 1)))
    result = client.post(URL_ROUTE, json=PAYLOAD)
    assert result.status_code == 422
    assert client.get(HISTORY).json() == []


@pytest.mark.parametrize("value", ["https://user:secret@news.example.com/a", "https://news.example.com:8443/a"])
def test_unapproved_url_shape_is_rejected_before_network(client, monkeypatch, value):
    def unexpected_download(*args):
        pytest.fail("An invalid URL should be rejected before the download.")

    monkeypatch.setattr(url_input, "download_page", unexpected_download)
    assert client.post(URL_ROUTE, json={"url": value}).status_code == 422


def test_dns_must_resolve_only_to_public_addresses(client, monkeypatch):
    monkeypatch.setattr(url_input.socket, "getaddrinfo", lambda *args, **kwargs: [
        (2, 1, 6, "", ("192.168.10.20", 443)),
    ])

    def unexpected_download(*args):
        pytest.fail("The HTTP client should only see public destinations.")

    monkeypatch.setattr(url_input, "download_page", unexpected_download)
    assert client.post(URL_ROUTE, json=PAYLOAD).status_code == 422


def test_redirect_is_resolved_again_and_article_text_is_preserved(monkeypatch, public_dns):
    targets = []

    def download(parts, addresses, deadline):
        targets.append((parts.path, addresses))
        if len(targets) == 1:
            return url_input.PageResponse(redirect="/article")
        body = b"<nav>Skip menu</nav><article><h1>Trial results</h1><p>Only weekdays.</p><script>ignore()</script></article>"
        return url_input.PageResponse(body, "text/html")

    monkeypatch.setattr(url_input, "download_page", download)
    page = url_input.fetch_page(url_input.URL.validate_python(SUBMISSION))
    assert str(page.url) == "https://news.example.com/article"
    assert page.text == "Trial results Only weekdays."
    assert targets == [("/trial", ("93.184.216.34",)), ("/article", ("93.184.216.34",))]


def test_redirect_limit_returns_controlled_error(monkeypatch, public_dns):
    monkeypatch.setattr(
        url_input, "download_page", lambda *args: url_input.PageResponse(redirect="/redirect")
    )
    with pytest.raises(url_input.UrlInputError) as error:
        url_input.fetch_page(url_input.URL.validate_python(SUBMISSION))
    assert error.value.status_code == 502


@pytest.mark.parametrize("body", [
    b"<article><script>ignore()</script></article>",
    "<article>\u200b\u200d</article>".encode(),
    b"<article>Embedded \x00 byte</article>",
])
def test_empty_or_unusable_page_text_is_rejected(body):
    with pytest.raises(url_input.UrlInputError) as error:
        url_input.extract_page_text(url_input.PageResponse(body, "text/html"))
    assert error.value.status_code == 422


def test_download_size_is_enforced_without_trusting_a_content_length(monkeypatch):
    from email.message import Message
    from time import monotonic

    class FakeResponse:
        headers = Message()
        headers["Content-Type"] = "text/plain"
        status = 200
        length = None

        def __enter__(self):
            return self

        def __exit__(self, *args):
            pass

        def read1(self, size):
            return b"x" * size

    class FakeConnection:
        def getresponse(self):
            return FakeResponse()

    monkeypatch.setattr(url_input, "MAX_PAGE_BYTES", 12)
    with pytest.raises(url_input.UrlInputError) as error:
        url_input.read_response(FakeConnection(), monotonic() + 5)
    assert error.value.status_code == 413


def test_plain_text_declared_charset_is_used():
    page = url_input.PageResponse("Caf\u00e9".encode("latin-1"), "text/plain", "latin-1")
    assert url_input.extract_page_text(page) == "Caf\u00e9"


def test_redirect_to_non_web_scheme_is_stopped(monkeypatch, public_dns):
    monkeypatch.setattr(
        url_input, "download_page", lambda *args: url_input.PageResponse(redirect="mailto:help@example.org")
    )
    with pytest.raises(url_input.UrlInputError) as error:
        url_input.fetch_page(url_input.URL.validate_python(SUBMISSION))
    assert error.value.status_code == 422


def test_incomplete_page_is_not_analyzed_as_full_evidence():
    from email.message import Message
    from time import monotonic

    class FakeResponse:
        headers = Message()
        headers["Content-Type"] = "text/plain"
        status = 200
        length = 20

        def __enter__(self):
            return self

        def __exit__(self, *args):
            pass

        def read1(self, size):
            return b""

    class FakeConnection:
        def getresponse(self):
            return FakeResponse()

    with pytest.raises(url_input.UrlInputError) as error:
        url_input.read_response(FakeConnection(), monotonic() + 5)
    assert error.value.status_code == 502
