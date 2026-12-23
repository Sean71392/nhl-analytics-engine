# IceEdge | NHL Analytics Engine

A private Python and NumPy hockey analytics project that transforms MoneyPuck game-level CSV data into a portable data snapshot for the [IceEdge dashboard](https://iceedge-hockey-analytics.engagingcactus10.chatgpt.site).

## What the engine does

- Skater expected goals (xG) and xG per game over the most recent 5 and 10 appearances.
- Goalie GSAx, save percentage and goals-against average.
- Recent 5-on-5 line combinations and expected goals share.
- NumPy-based form comparisons, descriptive diagnostics, illustrative Poisson goal probabilities and seeded Monte Carlo regulation-game simulations.
- Validation of required columns, teams, dates, duplicates and coverage, with protection against overwriting the last valid snapshot with older data.

The NHL Web API is integrated on the dashboard for schedules and current rosters; the CSV pipeline itself does not call that API. The research routines are descriptive or illustrative, not a trained or calibrated machine-learning model.

## Repository layout

```text
.github/workflows/iceedge-csv-update.yml  # Automated tests and CSV build
iceedge_pipeline/
  analytics.py                         # NumPy research functions
  build_snapshot.py                    # CSV validation and JSON export
  requirements.txt                     # NumPy dependency
  teams.json                           # 32-team configuration
iceedge-data/
  incoming/                            # Date-stamped private inputs
  published/                           # Generated latest.json
tests/test_pipeline.py                 # Synthetic tests
ICEEDGE-DATA-SETUP.md                   # Connection and daily update guide
```

## Quick start (macOS / Linux)

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r iceedge_pipeline/requirements.txt
python -m unittest discover -s tests -v
```

On Windows, activate with `.venv\\Scripts\\activate`. The tests generate fictional sample data in temporary directories; no external dataset is needed.

## Update the IceEdge dashboard

1. Create a folder such as `iceedge-data/incoming/2026-12-23/`.
2. Add the three MoneyPuck team CSV ZIPs (Skaters, Goalies, Lines) to that folder, or use the `skaters/`, `goalies/` and `lines/` CSV subdirectories. Add all three groups in one commit to `main`.
3. Under **Actions**, check **Build IceEdge from CSVs**. The workflow tests the code, builds the latest dated folder, and commits `iceedge-data/published/latest.json` when valid. Until data is uploaded, there is nothing to publish.
4. In the private dashboard, use **Data & updates** to connect this repository with a fine-grained GitHub access token limited to **Contents: Read-only**. Keep the token out of commits and chat. Click **Refresh GitHub data** after a successful run.

For a local build after adding input files:

```sh
python iceedge_pipeline/build_snapshot.py
```

See [ICEEDGE-DATA-SETUP.md](ICEEDGE-DATA-SETUP.md) for details, calculations and data limitations.

## Sources and responsible use

Game-level analytics: [MoneyPuck](https://moneypuck.com/data.htm). Schedule and roster data on the separate dashboard: [NHL](https://www.nhl.com/). Keep sourced datasets private and review the provider's usage terms before redistributing them. Never commit a personal access token, API key or credentials.

Historical expected goals and simulations are exploratory statistics, not guaranteed predictions. CSV inputs do not identify confirmed starting goalies, injuries or projected lineups.

## Roadmap

- Expand chronological, out-of-sample backtesting with baseline comparisons and calibration.
- Add notebook-based research and charts using data permitted for publication.
- Extend tests and data coverage checks as new seasons are introduced.
