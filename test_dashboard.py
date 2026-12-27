import json
from pathlib import Path
import unittest
from build_dashboard import render


class DashboardTests(unittest.TestCase):
    def test_bundle(self):
        directory = Path(__file__).with_name("dashboard")
        text = (directory / "data.js").read_text(encoding="utf-8")
        data = json.loads(text[len("const DEMO="):-2])
        self.assertEqual(data, json.loads(render()[len("const DEMO="):-2]))
        self.assertEqual(set(data["runs"]), {"0", "5", "10", "20"})
        for run in data["runs"].values():
            self.assertEqual(run["review"]["decision"], "hold")
            self.assertEqual(run["review"]["follow_up"], ["strategy"])
            self.assertEqual(len(run["rows"]), 20)
            for row in run["rows"]:
                assets = data["periods"][str(row["t"])]
                self.assertEqual(len(assets), 12)
                self.assertEqual(sum(a["prediction"] is not None for a in assets),
                                 row["coverage"]["paired"])
