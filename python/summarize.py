import sys

from dotenv import load_dotenv

from browser import fetch_html
from extractor import extract_content
from summarizer import summarize_website, summary_to_markdown
from utils import run_cli


def main() -> None:
    load_dotenv()
    if len(sys.argv) != 2:
        raise ValueError("Usage: python summarize.py https://example.com")
    url = sys.argv[1]
    print(f"Visiting {url}...")
    html, _ = fetch_html(url)
    website = extract_content(html)
    print("Generating AI summary...\n")
    print(summary_to_markdown(summarize_website(website["title"], website["content"])))


if __name__ == "__main__":
    run_cli(main)
