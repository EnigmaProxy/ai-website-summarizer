import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from proxy import create_proxy


class SavedProxyTests(unittest.TestCase):
    def test_reads_shared_settings_without_environment_variables(self):
        with tempfile.TemporaryDirectory() as directory:
            filename = Path(directory) / "proxy.json"
            with patch("proxy.PROXY_SETTINGS_FILE", filename):
                self.assertIsNone(create_proxy())
                expected = {"server": "http://proxy.example:8080", "username": "fixture", "password": "fixture-password"}
                filename.write_text(json.dumps(expected), encoding="utf-8")
                self.assertEqual(create_proxy(), expected)
                self.assertIsNone(create_proxy(username="", password=""))

    def test_rejects_incomplete_saved_authentication(self):
        with tempfile.TemporaryDirectory() as directory:
            filename = Path(directory) / "proxy.json"
            filename.write_text(json.dumps({"server": "http://proxy.example", "username": "fixture"}), encoding="utf-8")
            with patch("proxy.PROXY_SETTINGS_FILE", filename):
                with self.assertRaisesRegex(ValueError, "incomplete"):
                    create_proxy()


if __name__ == "__main__":
    unittest.main()
