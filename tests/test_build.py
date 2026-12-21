"""Build-contract tests for the standalone roadmap artifact."""

from __future__ import annotations

import json
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build  # noqa: E402


class BuildTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.html = build.render()
        cls.guide = json.loads((ROOT / "src" / "content" / "guide.json").read_text(encoding="utf-8"))

    def test_all_placeholders_are_replaced(self) -> None:
        for token in ("__STYLE__", "__DATA__", "__APP__"):
            self.assertNotIn(token, self.html)

    def test_data_embedded_in_script_is_valid_json(self) -> None:
        match = re.search(
            r'<script id="guide-data" type="application/json">\s*(.*?)\s*</script>',
            self.html,
            re.S,
        )
        self.assertIsNotNone(match)
        embedded = json.loads(match.group(1))
        self.assertEqual(embedded, self.guide)

    def test_html_is_self_contained(self) -> None:
        self.assertNotRegex(self.html, r'<(?:script|link|img)[^>]+(?:src|href)="https?://')
        self.assertNotIn("../Notes", self.html)
        self.assertNotIn("../Cards", self.html)
        self.assertNotIn("<script src=", self.html)
        self.assertEqual(self.html.count("<style>"), 1)
        self.assertGreater(len(self.html.encode("utf-8")), 100_000)

    def test_expected_ui_anchors_exist(self) -> None:
        for marker in (
            'id="route-app"', 'id="layers"', 'id="missions-app"',
            'id="projects-app"', 'id="frontiers"', 'id="viva-app"',
            'id="careers"', 'id="dashboard"', "从闭环，到作品",
        ):
            self.assertIn(marker, self.html)
        self.assertNotIn('id="start"', self.html)
        self.assertNotIn("这个仓库里的你", self.html)

    def test_committed_dist_is_current(self) -> None:
        dist = ROOT / "dist" / "index.html"
        self.assertTrue(dist.is_file(), "run `python scripts/build.py` first")
        self.assertEqual(build._read(dist), self.html)

    def test_cli_build_and_check(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "index.html"
            result = subprocess.run(
                [sys.executable, str(ROOT / "scripts" / "build.py"), "--output", str(out)],
                cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace",
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(out.read_text(encoding="utf-8"), self.html)

            result = subprocess.run(
                [sys.executable, str(ROOT / "scripts" / "build.py"), "--output", str(out), "--check"],
                cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace",
            )
            self.assertEqual(result.returncode, 0, result.stderr)

            out.write_text(self.html + "stale", encoding="utf-8")
            result = subprocess.run(
                [sys.executable, str(ROOT / "scripts" / "build.py"), "--output", str(out), "--check"],
                cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace",
            )
            self.assertNotEqual(result.returncode, 0, "stale output must fail the check")


if __name__ == "__main__":
    unittest.main()
