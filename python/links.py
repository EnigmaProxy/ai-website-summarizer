from urllib.parse import urljoin, urlparse

from bs4 import BeautifulSoup

from extractor import normalize_whitespace


def extract_links(html: str, page_url: str) -> list[dict[str, str]]:
    soup = BeautifulSoup(html, "html.parser")
    links: list[dict[str, str]] = []
    seen: set[str] = set()
    for anchor in soup.find_all("a", href=True):
        url = urljoin(page_url, str(anchor["href"]))
        if urlparse(url).scheme not in {"http", "https"} or url in seen:
            continue
        seen.add(url)
        links.append({"text": normalize_whitespace(anchor.get_text(" ")), "url": url})
    return links
