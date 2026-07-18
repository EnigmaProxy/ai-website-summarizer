from urllib.parse import urljoin

from bs4 import BeautifulSoup

from extractor import normalize_whitespace


def extract_metadata(html: str, page_url: str) -> dict:
    soup = BeautifulSoup(html, "html.parser")

    def meta(name: str) -> str:
        tag = soup.find("meta", attrs={"name": name}) or soup.find(
            "meta", attrs={"property": name}
        )
        return normalize_whitespace(str(tag.get("content", ""))) if tag else ""

    def link(rel: str) -> str:
        tag = soup.find("link", rel=lambda value: value and rel in value)
        return urljoin(page_url, str(tag.get("href", ""))) if tag else ""

    def absolute(value: str) -> str:
        return urljoin(page_url, value) if value else ""

    return {
        "url": page_url,
        "title": normalize_whitespace(soup.title.get_text(" ") if soup.title else ""),
        "description": meta("description"), "keywords": meta("keywords"),
        "author": meta("author"),
        "language": str(soup.html.get("lang", "")) if soup.html else "",
        "canonical": link("canonical"), "favicon": link("icon"),
        "open_graph": {
            "title": meta("og:title"), "description": meta("og:description"),
            "image": absolute(meta("og:image")), "type": meta("og:type"),
            "url": absolute(meta("og:url")),
        },
        "twitter": {
            "card": meta("twitter:card"), "title": meta("twitter:title"),
            "description": meta("twitter:description"),
            "image": absolute(meta("twitter:image")),
        },
    }
