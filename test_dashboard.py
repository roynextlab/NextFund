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

    def test_diagnostics(self):
        from lab.diagnostics import research
        from lab.__main__ import run
        rows = run(5)["rows"]
        for session, row in zip(research()["sessions"], rows):
            self.assertEqual(session["t"], row["t"])
            for i, name in enumerate(("base", "candidate")):
                book = session["books"][i]
                self.assertEqual(book["holdings"], row[name]["holdings"])
                self.assertAlmostEqual(book["gross_bp"] - 5*book["traded"], row[name]["net_bp"])
            for i in range(4):
                for j in range(4):
                    self.assertEqual(session["corr"][i][j], session["corr"][j][i])
            if session["t"] in [22, 27]:
                self.assertIsNone(session["ic"][1])
                self.assertIsNone(session["buckets"][1][0])

    def test_orders(self):
        from build_dashboard import build
        data = build()
        for s in data["research"]["sessions"]:
            for asset in data["periods"][str(s["t"])]:
                exposure = sum(edge["share"]*edge["confidence"]*s["orders"]["PQ".index(edge["buyer"])]
                               for edge in data["research"]["links"] if edge["supplier"] == asset["id"]
                               and edge["start"] <= s["t"] <= edge["end"])
                self.assertAlmostEqual(exposure, asset["exposure"])
