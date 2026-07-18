import re
from typing import TypedDict

from bs4 import BeautifulSoup

MAX_CONTENT_CHARS = 50_000
IGNORED_ELEMENTS = (
    "script", "style", "noscript", "svg", "canvas", "iframe",
    "footer", "header", "aside", "nav",
)


class ExtractedContent(TypedDict):
    title: str
    content: str
    truncated: bool


def normalize_whitespace(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def extract_content(html: str, max_chars: int = MAX_CONTENT_CHARS) -> ExtractedContent:
    if not isinstance(html, str) or not html.strip():
        raise ValueError("The website returned empty or invalid HTML.")
    soup = BeautifulSoup(html, "html.parser")
    title = normalize_whitespace(soup.title.get_text(" ") if soup.title else "")
    for tag in soup.find_all(IGNORED_ELEMENTS):
        tag.decompose()
    body = soup.body or soup
    full_content = normalize_whitespace(body.get_text(" "))
    if not full_content:
        raise ValueError("No readable content was found on the page.")
    truncated = len(full_content) > max_chars
    content = f"{full_content[:max_chars].rstrip()}…" if truncated else full_content
    return {"title": title or "Untitled page", "content": content, "truncated": truncated}
