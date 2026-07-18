import sys
from pathlib import Path

from dotenv import load_dotenv

from browser import create_browser, fetch_html, validate_url
from extractor import extract_content
from summarizer import summarize_website
from utils import run_cli, write_output


def main() -> None:
    load_dotenv()
    if len(sys.argv) != 2:
        raise ValueError("Usage: python summarize_multiple.py urls.txt")
    url_file = Path(sys.argv[1])
    if not url_file.is_file():
        raise ValueError(f"URL file not found: {url_file}")
    urls = [line.strip() for line in url_file.read_text(encoding="utf-8").splitlines() if line.strip()]
    if not urls:
        raise ValueError("The URL file is empty.")

    playwright, browser = create_browser()
    results: list[dict] = []
    try:
        for candidate in urls:
            print(f"Processing {candidate}")
            try:
                url = validate_url(candidate)
                html, final_url = fetch_html(url, browser)
                website = extract_content(html)
                results.append({
                    "url": final_url,
                    "title": website["title"],
                    "summary": summarize_website(website["title"], website["content"]),
                })
            except Exception as exc:
                results.append({"url": candidate, "error": str(exc)})
    finally:
        browser.close()
        playwright.stop()
    print(f"Saved {write_output('summary.json', results)}")


if __name__ == "__main__":
    run_cli(main)
