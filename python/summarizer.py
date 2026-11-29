import json
import os
from typing import Any, TypedDict

from openai import OpenAI

from prompts import SUMMARY_PROMPT, SUMMARY_SCHEMA

DEFAULT_MODEL = os.getenv("OPENAI_MODEL", "gpt-6.2-sol")


class WebsiteSummary(TypedDict):
    summary: str
    key_points: list[str]
    keywords: list[str]
    category: str
    estimated_reading_time: str


def summarize_website(
    title: str,
    content: str,
    *,
    client: Any | None = None,
    model: str | None = None,
) -> WebsiteSummary:
    api_key = os.getenv("OPENAI_API_KEY")
    if client is None and not api_key:
        raise ValueError(
            "OPENAI_API_KEY is missing. Add it to your environment or .env file."
        )
    if not content.strip():
        raise ValueError("There is no website content to summarize.")
    openai_client = client or OpenAI(api_key=api_key)
    try:
        response = openai_client.responses.create(
            model=model or os.getenv("OPENAI_MODEL", DEFAULT_MODEL),
            instructions=SUMMARY_PROMPT,
            input=f"Title: {title}\n\nWebsite content:\n{content}",
            text={
                "format": {
                    "type": "json_schema",
                    "name": "website_summary",
                    "strict": True,
                    "schema": SUMMARY_SCHEMA,
                }
            },
        )
        if not response.output_text:
            raise RuntimeError("OpenAI returned an empty response.")
        return json.loads(response.output_text)
    except json.JSONDecodeError:
        raise RuntimeError("OpenAI returned an invalid structured response.") from None
    except Exception as exc:
        if str(exc).startswith("OpenAI returned"):
            raise
        raise RuntimeError(f"OpenAI request failed: {exc}") from None


def summary_to_markdown(summary: WebsiteSummary) -> str:
    points = "\n".join(f"- {point}" for point in summary["key_points"])
    return (
        f"## Summary\n\n{summary['summary']}\n\n"
        f"## Key points\n\n{points}\n\n"
        f"## Keywords\n\n{', '.join(summary['keywords'])}\n\n"
        f"## Category\n\n{summary['category']}\n\n"
        "## Estimated reading time\n\n"
        f"{summary['estimated_reading_time']}"
    )
