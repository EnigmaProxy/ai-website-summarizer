from typing import Any
from urllib.parse import urlparse

from playwright.sync_api import Browser, Error as PlaywrightError, sync_playwright

from proxy import create_proxy

DEFAULT_TIMEOUT_MS = 60_000


def validate_url(value: str) -> str:
    parsed = urlparse(value)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError(f'Invalid URL: "{value}". Include http:// or https://.')
    return value


def create_browser() -> tuple[Any, Browser]:
    playwright = sync_playwright().start()
    try:
        proxy = create_proxy()
        browser = playwright.chromium.launch(
            headless=True,
            **({"proxy": proxy} if proxy else {}),
        )
        return playwright, browser
    except Exception as exc:
        playwright.stop()
        message = str(exc)
        if "Executable doesn't exist" in message:
            raise RuntimeError(
                "Playwright Chromium is not installed. Run: "
                "python -m playwright install chromium"
            ) from None
        raise RuntimeError(f"Could not start Chromium: {message.splitlines()[0]}") from None


def fetch_html(
    url: str,
    browser: Browser | None = None,
    timeout: int = DEFAULT_TIMEOUT_MS,
) -> tuple[str, str]:
    normalized_url = validate_url(url)
    owned_playwright = None
    owned_browser = None
    if browser is None:
        owned_playwright, owned_browser = create_browser()
        browser = owned_browser
    page = browser.new_page()
    try:
        response = page.goto(
            normalized_url,
            wait_until="domcontentloaded",
            timeout=timeout,
        )
        if response is None:
            raise RuntimeError("The browser did not receive an HTTP response.")
        if response.status >= 400:
            raise RuntimeError(f"The website returned HTTP {response.status}.")
        return page.content(), page.url
    except Exception as exc:
        raise RuntimeError(_friendly_browser_error(exc, normalized_url)) from None
    finally:
        page.close()
        if owned_browser is not None:
            owned_browser.close()
        if owned_playwright is not None:
            owned_playwright.stop()


def _friendly_browser_error(error: Exception, url: str) -> str:
    message = str(error).splitlines()[0]
    lowered = message.lower()
    if "timeout" in lowered:
        return f"Timed out while loading {url}."
    if "proxy" in lowered or "err_tunnel" in lowered:
        return f"Proxy connection failed while loading {url}. Check your proxy settings."
    if isinstance(error, PlaywrightError) or "net::" in lowered:
        return f"Network error while loading {url}: {message}"
    return f"Could not load {url}: {message}"
