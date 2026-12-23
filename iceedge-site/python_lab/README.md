# IceEdge • NHL Data Science Lab

A beginner-friendly data science portfolio using Python and NumPy. Standalone scripts, a Jupyter notebook, automated tests, and a synthetic example dataset are included.

## Run locally (macOS / Linux)

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python run.py
python -m unittest discover -s tests -v
```

On Windows, activate with `.venv\Scripts\activate`. The runner writes `outputs/recent_form.csv` and `outputs/report.json`. For a notebook, install Jupyter (`python -m pip install jupyter`), launch `jupyter notebook`, then open `notebooks/iceedge_lab.ipynb`. Or upload the package and notebook to Colab, keeping the folder structure intact and setting the notebook working directory to the project root.

## Four projects

| Project | NumPy skills | What it demonstrates |
| --- | --- | --- |
| Recent xG form | arrays, boolean masks, vectorization, argsort | compare the latest five games against the preceding five using nested windows |
| Goal probability | exp, expm1, clipping | an illustrative Poisson model for zero / one / multiple goals |
| Matchup simulator | default_rng, poisson, mean, bincount | Monte Carlo simulation and regulation score distributions |
| xG diagnostics | masks, corrcoef, mean, abs, sqrt | same-period expected vs observed goals, error and group-level averages |

## Bring your own data

Use the IceEdge site's **Skater leaderboard → Download CSV** (clear filters for all skaters) or a compatible JSON snapshot. The required columns are `team`, `name`, `xg5`, `games5`, `xg10`, `games10`, `goals`. `xg5` and `xg10` are aggregate individual expected goals, and `goals` is the last-five total. All other columns are optional. Blank/non-finite numbers are treated as missing, not zero. Do not publish or redistribute proprietary/sourced data unless permitted by its provider. The included CSV is completely fictional and is safe to use as an example in a public repository.

```sh
python run.py --data /path/to/IceEdge_skaters_YYYY-MM-DD.csv --output outputs/real
python run.py --home-xg 3.4 --away-xg 2.6 --trials 50000 --seed 42
```

The form project requires five and ten complete nested game windows. The diagnostics require five complete games. They describe historical aggregate outcomes; they do not constitute an out-of-sample model test. The Poisson scoring model assumes a constant event rate and independent goals. The simulator uses user-specified team means, independent regulation goal counts and leaves ties unresolved. There is no automatic injury, goalie, schedule, or odds adjustment. No claim of live or calibrated predictive accuracy is made.

## GitHub portfolio

1. Create an empty repository on GitHub called `iceedge-python-lab` (initially private).
2. Unzip these files to the repository, and commit them with GitHub Desktop or Git.
3. Use the example dataset and run the tests. The included GitHub Actions workflow automatically validates the examples on push.
4. Add your own research notes and verified findings to this README; publish only code/data you have rights to share.

**Next step:** collect date-stamped player-game records and train a model using chronological splits; compute features strictly from games before the predicted game, compare with a baseline, and measure log loss/Brier score and calibration. The included dashboard snapshot alone cannot support this honest backtest.
