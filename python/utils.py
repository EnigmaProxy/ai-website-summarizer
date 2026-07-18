import json
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

OUTPUT_DIR = Path(__file__).resolve().parent / "output"


def write_output(filename: str, value: str | Any) -> Path:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    destination = OUTPUT_DIR / filename
    if isinstance(value, str):
        destination.write_text(value, encoding="utf-8")
    else:
        destination.write_text(
            json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
        )
    return destination


def run_cli(main: Callable[[], None]) -> None:
    try:
        main()
    except (KeyboardInterrupt, SystemExit):
        raise
    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        raise SystemExit(1) from None
