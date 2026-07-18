import json
import sys

from dotenv import load_dotenv

from browser import fetch_html
from metadata import extract_metadata
from utils import run_cli, write_output


def main() -> None:
    load_dotenv()
    if len(sys.argv) != 2:
        raise ValueError("Usage: python extract_metadata.py https://example.com")
    html, final_url = fetch_html(sys.argv[1])
    metadata = extract_metadata(html, final_url)
    print(json.dumps(metadata, indent=2, ensure_ascii=False))
    print(f"Saved {write_output('metadata.json', metadata)}")


if __name__ == "__main__":
    run_cli(main)
