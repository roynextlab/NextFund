import unittest
from unittest.mock import patch
from collections import Counter
from lab.data import Fact, facts, visible
from lab.industry import exposure, Link
from lab.factors import GROUP, features, standardize
from lab.model import train
from lab.strategy import select, settle, drawdown
from lab.review import verdict
from lab.__main__ import run


class ResearchTests(unittest.TestCase):
    def test_arrival_and_revision(self):
        first = Fact("X00", 1, 1, 2, 4)
        revision = Fact("X00", 1, 3, 3, 5)
        events = [revision, first]
        self.assertFalse(visible(events, 1))
        self.assertEqual(visible(events, 2)["X00"], first)
        self.assertEqual(visible(events, 3)["X00"], revision)

    def test_ambiguous_version(self):
        with self.assertRaises(ValueError):
            visible([Fact("X00", 1, 1, 1, x) for x in [1, 2]], 2)

    def test_link_interval(self):
        edges = [Link("X00", "P", 3, 5, 0.5, 0.8)]
        for t in [2, 6]:
            self.assertEqual(exposure(edges, {"P": 2}, t), {})
        for t in [3, 5]:
            self.assertAlmostEqual(exposure(edges, {"P": 2}, t)["X00"], 0.8)
        self.assertEqual(exposure(edges, {}, 4), {})

    def test_constant_is_observed(self):
        self.assertEqual(standardize({"X00": 1, "X01": 1, "X04": 2}),
                         {"X00": 0, "X01": 0})

    def test_maturity(self):
        records = list(facts())
        panel = {t: features(records, t)[0] for t in range(12)}
        with patch("lab.model.outcomes", return_value=dict.fromkeys(GROUP, 0)) as calls:
            _, dates = train(panel, 8)
            self.assertEqual(dates, list(range(7)))
            self.assertEqual([c.args[0] for c in calls.call_args_list], dates)
        with self.assertRaises(ValueError):
            train(panel, 2)

    def test_execution(self):
        with self.assertRaises(ValueError):
            select({"X00": 3, "X01": 2, "X02": 1})
        self.assertEqual(settle(["A"], ["B"], {"B": 2}, 5)["net_bp"], -8)
        self.assertAlmostEqual(drawdown([{"net_bp": 100}, {"net_bp": -100}]), 0.01)

    def test_replay(self):
        report = run()
        self.assertEqual(report["skipped"], [])
        self.assertEqual(report["sessions"], 20)
        self.assertEqual(report["rows"][0]["coverage"]["excluded"], ["X06"])
        for r in report["rows"]:
            for name in ["base", "candidate"]:
                held = r[name]["holdings"]
                self.assertFalse(set(held) & set(r["coverage"]["excluded"]))
                self.assertLessEqual(max(Counter(GROUP[a] for a in held).values()), 2)
        self.assertAlmostEqual(report["stats"]["delta_bp"], -0.197866766, places=6)
        self.assertEqual(report["review"]["follow_up"], ["strategy"])
        self.assertEqual(report["review"]["decision"], "hold")

    def test_review(self):
        self.assertFalse(run(used=[(7, 8)])["review"]["fresh"])
        ok = dict.fromkeys(["data", "industry", "factor", "model", "strategy"], True)
        self.assertEqual(verdict({"model": True}, True, 8), "hold")
        self.assertEqual(verdict(ok, False, 8), "shadow")
        self.assertEqual(verdict(ok, True, 7), "shadow")
        self.assertEqual(verdict(ok, True, 8), "review")
        self.assertEqual(verdict({"data": False}, True, 8), "hold")

    def test_cost_attribution(self):
        for cost in (0, 5, 10, 20):
            report = run(cost)
            for row in report["rows"]:
                b, c = row["base"], row["candidate"]
                delta = c["gross_bp"] - b["gross_bp"] - cost*(c["traded"]-b["traded"])
                self.assertAlmostEqual(c["net_bp"] - b["net_bp"], delta)
                if row["t"] == 21:
                    self.assertEqual(set(b["holdings"]), set(c["holdings"]))
                    self.assertAlmostEqual(delta, 2*cost/3)

    def test_reference_report(self):
        from pathlib import Path
        from lab.report import render
        self.assertEqual(Path(__file__).with_name("REPORT.md").read_text(encoding="utf8"),
                         render() + "\n")
