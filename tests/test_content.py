"""Invariant checks for the curriculum data.

These tests protect the contract between src/content/guide.json and src/app.js.
They intentionally avoid asserting prose wording, so content can be improved
without breaking the test suite.
"""

from __future__ import annotations

import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GUIDE = json.loads((ROOT / "src" / "content" / "guide.json").read_text(encoding="utf-8"))


class ContentTests(unittest.TestCase):
    def test_top_level_shape(self) -> None:
        expected = {
            "meta", "tracks", "hoursOptions", "layers", "acts", "tracksFocus",
            "tracksFocusLabels", "missions", "projects", "anchors", "projectCats",
            "frontiers", "viva", "careers",
        }
        self.assertEqual(expected, set(GUIDE))
        self.assertNotIn("existing", GUIDE, "local reading assets must not return to the generic map")

    def test_counts_and_total_hours(self) -> None:
        self.assertEqual(len(GUIDE["missions"]), 13)
        self.assertEqual(len(GUIDE["viva"]), 24)
        self.assertEqual(len(GUIDE["projects"]), 15)
        self.assertEqual(len(GUIDE["frontiers"]), 7)
        self.assertEqual(len(GUIDE["layers"]), 5)
        self.assertEqual(len(GUIDE["acts"]), 5)
        self.assertEqual(len(GUIDE["careers"]), 4)
        self.assertEqual(GUIDE["meta"]["totalHours"], 486)
        self.assertEqual(sum(m["hours"] for m in GUIDE["missions"]), 486)

    def test_missions_are_well_formed_and_ordered(self) -> None:
        self.assertEqual([m["id"] for m in GUIDE["missions"]], [f"M{i:02d}" for i in range(1, 14)])
        for mission in GUIDE["missions"]:
            with self.subTest(mission=mission["id"]):
                for key in (
                    "act", "title", "hours", "prereq", "problem", "questions",
                    "constraints", "solutions", "learnTags", "projectTitle",
                    "steps", "repos", "pass",
                ):
                    self.assertIn(key, mission)
                self.assertIsInstance(mission["repos"], list)
                for key in (
                    "act", "title", "hours", "prereq", "problem", "questions",
                    "constraints", "solutions", "learnTags", "projectTitle",
                    "steps", "pass",
                ):
                    self.assertTrue(mission[key] not in ("", [], None), key)
                self.assertGreaterEqual(len(mission["questions"]), 3)
                self.assertGreaterEqual(len(mission["solutions"]), 3)
                self.assertEqual(len(mission["pass"]), 2)

    def test_evidence_ids_are_globally_unique(self) -> None:
        ids = [item["id"] for m in GUIDE["missions"] for item in m["pass"]]
        self.assertEqual(len(ids), 26)
        self.assertEqual(len(ids), len(set(ids)))
        for item in (item for m in GUIDE["missions"] for item in m["pass"]):
            self.assertTrue(item["text"].strip())
            self.assertTrue(item["proof"].strip())

    def test_cross_references_resolve(self) -> None:
        mission_ids = {m["id"] for m in GUIDE["missions"]}
        for act in GUIDE["acts"]:
            self.assertTrue(set(act["missions"]) <= mission_ids)
        for layer in GUIDE["layers"]:
            self.assertTrue(set(layer["missions"]) <= mission_ids)
        for frontier in GUIDE["frontiers"]:
            self.assertTrue(set(frontier["missions"]) <= mission_ids)
        for track, ids in GUIDE["tracksFocus"].items():
            self.assertIn(track, GUIDE["tracks"])
            self.assertTrue(set(ids) <= mission_ids)
        for ids in GUIDE["tracksFocus"].values():
            self.assertTrue(set(GUIDE["tracksFocusLabels"]) >= set(ids))

    def test_resources_exist_for_every_mission_link(self) -> None:
        resource_ids = {p["id"] for p in GUIDE["projects"] + GUIDE["anchors"]}
        for mission in GUIDE["missions"]:
            with self.subTest(mission=mission["id"]):
                self.assertTrue(set(mission["repos"]) <= resource_ids)

    def test_unique_viva_and_project_ids(self) -> None:
        self.assertEqual([v["id"] for v in GUIDE["viva"]], [f"V{i:02d}" for i in range(1, 25)])
        project_ids = [p["id"] for p in GUIDE["projects"]]
        anchor_ids = [p["id"] for p in GUIDE["anchors"]]
        self.assertEqual(len(project_ids), len(set(project_ids)))
        self.assertEqual(len(anchor_ids), len(set(anchor_ids)))
        self.assertFalse(set(project_ids) & set(anchor_ids))
        for project in GUIDE["projects"]:
            self.assertTrue(project["url"].startswith("https://github.com/"))
            self.assertTrue(set(project["cats"]) <= {c[0] for c in GUIDE["projectCats"] if c[0] != "all"})

    def test_generic_map_has_no_local_reading_links(self) -> None:
        text = json.dumps(GUIDE, ensure_ascii=False)
        self.assertNotIn("../Notes", text)
        self.assertNotIn("../Cards", text)
        for mission in GUIDE["missions"]:
            self.assertNotIn("你已有的", json.dumps(mission, ensure_ascii=False))

    def test_hour_options_and_tracks(self) -> None:
        self.assertEqual(GUIDE["hoursOptions"], [6, 10, 16, 24])
        self.assertEqual(set(GUIDE["tracks"]), {"learning", "sim2real", "control"})
        self.assertEqual(set(GUIDE["tracksFocus"]), set(GUIDE["tracks"]))


if __name__ == "__main__":
    unittest.main()
