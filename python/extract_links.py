import json
import sys

from dotenv import load_dotenv

from browser import fetch_html
from links import extract_links
from utils import run_cli, write_output


def main() -> None:
    load_dotenv()
    if len(sys.argv) != 2:
        raise ValueError("Usage: python extract_links.py https://example.com")
    html, final_url = fetch_html(sys.argv[1])
    links = extract_links(html, final_url)
    print(json.dumps(links, indent=2, ensure_ascii=False))
    print(f"Saved {write_output('links.json', links)}")


if __name__ == "__main__":
    run_cli(main)
