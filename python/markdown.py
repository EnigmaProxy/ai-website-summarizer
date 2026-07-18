import sys

from dotenv import load_dotenv

from browser import fetch_html
from extractor import extract_content
from summarizer import summarize_website, summary_to_markdown
from utils import run_cli, write_output


def main() -> None:
    load_dotenv()
    if len(sys.argv) != 2:
        raise ValueError("Usage: python markdown.py https://example.com")
    html, final_url = fetch_html(sys.argv[1])
    website = extract_content(html)
    summary = summarize_website(website["title"], website["content"])
    markdown = (
        f"# {website['title']}\n\n**URL:** {final_url}\n\n"
        f"{summary_to_markdown(summary)}\n"
    )
    print(f"Saved {write_output('summary.md', markdown)}")


if __name__ == "__main__":
    run_cli(main)
