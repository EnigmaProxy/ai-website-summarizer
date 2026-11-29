import os
import unittest
from unittest.mock import patch
from types import SimpleNamespace

from browser import validate_url
from extractor import extract_content
from links import extract_links
from metadata import extract_metadata
from proxy import create_proxy
from summarizer import summarize_website, summary_to_markdown

HTML = """<!doctype html><html lang="en"><head><title> Test  Page </title>
<meta name="description" content="A test page"><meta property="og:image" content="/cover.png">
<link rel="canonical" href="/article"></head><body><header>Menu</header>
<main>Hello   world<script>bad()</script><a href="/about"> About us </a></main></body></html>"""


class CoreTests(unittest.TestCase):
    def test_extracts_cleaned_and_truncated_content(self) -> None:
        result = extract_content(HTML, 11)
        self.assertEqual(result["title"], "Test Page")
        self.assertEqual(result["content"], "Hello world…")
        self.assertTrue(result["truncated"])

    def test_extracts_absolute_metadata_and_links(self) -> None:
        metadata = extract_metadata(HTML, "https://example.com/page")
        self.assertEqual(metadata["canonical"], "https://example.com/article")
        self.assertEqual(metadata["open_graph"]["image"], "https://example.com/cover.png")
        self.assertEqual(extract_links(HTML, "https://example.com/page"), [
            {"text": "About us", "url": "https://example.com/about"}
        ])

    @patch.dict(os.environ, {}, clear=True)
    def test_validates_urls_and_optional_proxy(self) -> None:
        self.assertEqual(validate_url("https://example.com"), "https://example.com")
        with self.assertRaisesRegex(ValueError, "Invalid URL"):
            validate_url("example.com")
        self.assertIsNone(create_proxy(username="", password=""))
        with self.assertRaisesRegex(ValueError, "incomplete"):
            create_proxy(username="user", password="")

    def test_requests_and_renders_a_structured_summary(self) -> None:
        captured = {}

        def create(**kwargs):
            captured.update(kwargs)
            return SimpleNamespace(output_text=(
                '{"summary":"Short summary.","key_points":["One point"],'
                '"keywords":["test"],"category":"Reference",'
                '"estimated_reading_time":"1 minute"}'
            ))

        client = SimpleNamespace(responses=SimpleNamespace(create=create))
        summary = summarize_website("Title", "Content", client=client)
        self.assertEqual(captured["text"]["format"]["type"], "json_schema")
        self.assertIn("## Key points\n\n- One point", summary_to_markdown(summary))


if __name__ == "__main__":
    unittest.main()
