"""Run all four research projects against a local file."""
import argparse
import json
from pathlib import Path
import csv
import numpy as np
from analytics import load_skaters, recent_form, scoring_probabilities, simulate_game, xg_diagnostics


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data', type=Path, default=Path(__file__).parent/'sample_data'/'synthetic_skaters.csv')
    parser.add_argument('--output', type=Path, default=Path('outputs'))
    parser.add_argument('--rate', type=float, default=.45)
    parser.add_argument('--adjustment', type=float, default=1.0)
    parser.add_argument('--home-xg', type=float, default=3.2)
    parser.add_argument('--away-xg', type=float, default=2.8)
    parser.add_argument('--trials', type=int, default=20000)
    parser.add_argument('--seed', type=int, default=42)
    args = parser.parse_args()
    rows = load_skaters(args.data)
    form = recent_form(rows)
    args.output.mkdir(parents=True, exist_ok=True)
    with (args.output/'recent_form.csv').open('w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=['name','team','recent','prior','delta'])
        writer.writeheader()
        writer.writerows(form)
    report = dict(source=args.data.name, numpy_version=np.__version__, rows=len(rows),
                  form_eligible=len(form), scoring=scoring_probabilities(args.rate,args.adjustment),
                  simulation=simulate_game(args.home_xg,args.away_xg,args.trials,args.seed),
                  diagnostics=xg_diagnostics(rows))
    (args.output/'report.json').write_text(json.dumps(report,indent=2,allow_nan=False)+'\n',encoding='utf-8')
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__ == '__main__':
    main()
