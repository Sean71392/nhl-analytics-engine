import unittest
import numpy as np
from analytics import recent_form, scoring_probabilities, simulate_game, xg_diagnostics, load_skaters

class AnalyticsTests(unittest.TestCase):
    def setUp(self):
        self.rows=[dict(name='A',team='X',xg5=2,games5=5,xg10=3,games10=10,goals=3),
                   dict(name='B',team='Y',xg5=1,games5=5,xg10=4,games10=10,goals=0),
                   dict(name='C',team='X',xg5=1,games5=2,xg10=1,games10=2,goals=1),
                   dict(name='D',team='X',xg5=3,games5=5,xg10=1,games10=10,goals=None)]
    def test_form(self):
        result=recent_form(self.rows)
        self.assertEqual([r['name'] for r in result],['A','B'])
        self.assertAlmostEqual(result[0]['delta'],.2)
        self.assertAlmostEqual(result[1]['delta'],-.4)
    def test_poisson(self):
        p=scoring_probabilities(.45)
        self.assertAlmostEqual(p['one_plus'],1-np.exp(-.45))
        self.assertAlmostEqual(p['zero']+p['one']+p['two_plus'],1)
        self.assertEqual(scoring_probabilities(0)['one_plus'],0)
        with self.assertRaises(ValueError): scoring_probabilities(-1)
    def test_simulation(self):
        p=simulate_game(3.2,2.8,30000,42)
        self.assertEqual(p,simulate_game(3.2,2.8,30000,42))
        self.assertAlmostEqual(p['home_win']+p['tie']+p['away_win'],1)
        self.assertAlmostEqual(p['mean_total'],6,delta=.1)
        self.assertEqual(simulate_game(0,0,100)['tie'],1)
        with self.assertRaises(ValueError): simulate_game(float('nan'),1)
    def test_diagnostics(self):
        d=xg_diagnostics(self.rows)
        self.assertEqual(d['n'],2)
        self.assertEqual(d['expected'],3)
        self.assertEqual(d['actual'],3)
        self.assertAlmostEqual(d['mae'],1)
        self.assertIsNone(xg_diagnostics([])['mae'])
    def test_csv(self):
        from pathlib import Path
        self.assertEqual(len(load_skaters(Path(__file__).parents[1]/'sample_data'/'synthetic_skaters.csv')),9)

if __name__ == '__main__': unittest.main()
