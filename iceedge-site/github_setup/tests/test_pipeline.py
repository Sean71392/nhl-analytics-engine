"""Synthetic tests for IceEdge. No NHL or MoneyPuck data are included."""
import csv
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "iceedge_pipeline"))
from analytics import recent_form, scoring_probabilities, simulate_game, xg_diagnostics
from build_snapshot import CODES, COMMON, KINDS, build, skater_game_xg

class AnalyticsTests(unittest.TestCase):
    def test_form_compares_nonoverlapping_windows(self):
        rows = [
            dict(name="Synthetic", team="NYR", xg5=4, xg10=5.5, games5=5, games10=10),
            dict(name="Incomplete", team="NYR", xg5=1, xg10=2, games5=4, games10=9),
        ]
        results = recent_form(rows)
        self.assertEqual(len(results), 1)
        self.assertAlmostEqual(results[0]["recent"], .8)
        self.assertAlmostEqual(results[0]["prior"], .3)
        self.assertAlmostEqual(results[0]["delta"], .5)

    def test_scoring_probabilities(self):
        p = scoring_probabilities(.7)
        self.assertAlmostEqual(p["zero"] + p["one"] + p["two_plus"], 1)
        self.assertAlmostEqual(p["one_plus"], 1 - p["zero"])
        self.assertEqual(scoring_probabilities(0)["one_plus"], 0)
        with self.assertRaises(ValueError):
            scoring_probabilities(-1)

    def test_simulation_seed_and_probability_totals(self):
        a = simulate_game(3.2, 2.8, 1000, 42)
        self.assertEqual(a, simulate_game(3.2, 2.8, 1000, 42))
        self.assertAlmostEqual(a["home_win"] + a["tie"] + a["away_win"], 1)

    def test_diagnostics_excludes_incomplete_rows(self):
        d = xg_diagnostics([
            dict(xg5=2, goals=3, games5=5),
            dict(xg5=1, goals=0, games5=5),
            dict(xg5=2, goals=5, games5=3),
        ])
        self.assertEqual(d["n"], 2)
        self.assertAlmostEqual(d["mae"], 1)
        self.assertAlmostEqual(d["rmse"], 1)

def write_fixture(root):
    # One fictional player/goalie/line per team per game; 10 games.
    values = {
        "skaters": dict(I_F_shotsOnGoal=2, I_F_goals=1),
        "goalies": dict(xGoals=3, goals=2, ongoal=20, highDangerShots=5, highDangerGoals=1),
        "lines": dict(xGoalsFor=1.5, xGoalsAgainst=.5),
    }
    for kind, keys in KINDS.items():
        folder = root / kind
        folder.mkdir()
        for team in sorted(CODES):
            with (folder / (team + ".csv")).open("w", newline="", encoding="utf-8") as f:
                writer = csv.DictWriter(f, fieldnames=COMMON + keys)
                writer.writeheader()
                for n in range(1, 11):
                    row = dict(name=team + " Synthetic " + kind, gameId=f"202602{n:04d}",
                               gameDate=f"202612{n:02d}", playerTeam=team,
                               position={"skaters": "C", "goalies": "G", "lines": "line"}[kind],
                               situation="5on5" if kind == "lines" else "all", icetime=1200)
                    row[keys[0]] = str(8480000+sorted(CODES).index(team)) if kind == "skaters" else team + "-synthetic"
                    row.update(values[kind])
                    if kind == "skaters":
                        row["I_F_xGoals"] = n / 10
                    writer.writerow(row)

class PipelineTests(unittest.TestCase):
    def test_build_all_teams(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            write_fixture(root)
            d = build(root, "2026-12-11")
            self.assertEqual(d["through"], "2026-12-10")
            self.assertEqual(len(d["teams"]), 32)
            self.assertEqual(len(d["skaters"]), 32)
            self.assertEqual(len(d["goalies"]), 32)
            self.assertEqual(len(d["lines"]), 32)
            self.assertAlmostEqual(d["skaters"][0]["xg5"], 4)
            self.assertAlmostEqual(d["skaters"][0]["xg10"], 5.5)
            self.assertAlmostEqual(d["goalies"][0]["gsax5"], 5)
            self.assertAlmostEqual(d["goalies"][0]["sv5"], .9)
            self.assertAlmostEqual(d["goalies"][0]["gaa5"], 6)
            self.assertAlmostEqual(d["lines"][0]["share"], .75)
            self.assertEqual(d["research"]["diagnostics"]["n"], 32)
            self.assertFalse(d["injuriesAvailable"])
            self.assertEqual(len(d["gameXg"]),32)
            pid=d["skaters"][0]["playerId"]
            self.assertEqual(len(d["gameXg"][pid]),10)
            self.assertEqual(d["gameXg"][pid][0],[2026020010,d["skaters"][0]["team"],1.0])

    def test_game_xg_preserves_zero_and_trade_history(self):
        rows=[dict(id="8480001",gameId="2026020001",team="NYR",I_F_xGoals=0.0),dict(id="8480001",gameId="2026020002",team="NJD",I_F_xGoals=.36)]
        self.assertEqual(skater_game_xg(rows),{"8480001":[[2026020002,"NJD",.36],[2026020001,"NYR",0.0]]})
        with self.assertRaisesRegex(ValueError,"Duplicate skater/game"):
            skater_game_xg(rows+[dict(rows[0],team="NJD")])

    def test_missing_team_fails(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            write_fixture(root)
            (root / "skaters" / "NYR.csv").unlink()
            with self.assertRaisesRegex(ValueError, "missing teams"):
                build(root, "2026-12-11")

if __name__ == "__main__":
    unittest.main()
