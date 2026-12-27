import unittest

from replay import experiment, fixture, rank_ic, replay, snapshot


class ReplayTests(unittest.TestCase):
    def test_revision_boundary(self):
        events = [("A", 1, 1, 4), ("A", 1, 3, 9)]
        self.assertEqual(snapshot(events, 0), {})
        self.assertEqual(snapshot(events, 2), {"A": 4})
        self.assertEqual(snapshot(events[::-1], 3), {"A": 9})
        self.assertEqual(snapshot(events + [("A", 2, 2, 6)], 3), {"A": 6})

    def test_future_changes(self):
        events, outcomes = fixture()
        rows = replay(events, outcomes, 0.4, 10)
        changed = events + [("B", 3, 4, 9999)]
        self.assertEqual(rows[:4], replay(changed, outcomes, 0.4, 10)[:4])

    def test_missing_asset(self):
        events, outcomes = fixture()
        with self.assertRaises(ValueError):
            replay([e for e in events if e[0] != "D"], outcomes, 0, 5)

    def test_bad_horizon(self):
        events, outcomes = fixture()
        outcomes[0, "A"] = (0, 0)
        with self.assertRaises(ValueError):
            replay(events, outcomes, 0, 5)

    def test_ranks(self):
        tied = dict(a=0, b=0, c=4)
        self.assertAlmostEqual(rank_ic(tied, dict(a=3, b=3, c=0)), -1)
        self.assertIsNone(rank_ic(tied, dict(a=0, b=0, c=0)))

    def test_first_divergence(self):
        report = experiment(10)
        base, candidate = (report[k]["rows"] for k in ("base", "candidate"))
        self.assertEqual(next(i for i in range(8) if base[i]["holdings"] != candidate[i]["holdings"]), 3)
        self.assertEqual(base[3]["holdings"], ["B", "C"])
        self.assertEqual(candidate[3]["holdings"], ["A", "C"])
        self.assertEqual((base[3]["traded"], candidate[3]["traded"]), (0, 1))

    def test_break_even(self):
        for bp, expected in [(0, 1.875), (5, 0), (10, -1.875), (20, -5.625)]:
            report = experiment(bp)
            self.assertAlmostEqual(report["delta_bp"], expected)
            self.assertEqual(report["review"], "investigate" if bp < 5 else "hold")
            self.assertEqual(report["base"]["rows"][0]["traded"], 1)
            self.assertGreater(report["candidate"]["mean_ic"], report["base"]["mean_ic"])
