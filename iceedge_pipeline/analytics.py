"""IceEdge research functions. NumPy only; no network requests or NHL API keys."""
from __future__ import annotations

import csv
import json
from pathlib import Path
from typing import Iterable
import numpy as np


def load_skaters(path: str | Path) -> list[dict]:
    """Read IceEdge's skater CSV export, a JSON array, or its data.js snapshot."""
    path = Path(path)
    if path.suffix.lower() == '.csv':
        with path.open(encoding='utf-8-sig', newline='') as file:
            return list(csv.DictReader(file))
    raw = path.read_text(encoding='utf-8').strip()
    prefix = 'window.ICE_DATA='
    if raw.startswith(prefix):
        raw = raw[len(prefix):].rstrip(';')
    obj = json.loads(raw)
    return obj['skaters'] if isinstance(obj, dict) else obj


def column(rows: Iterable[dict], key: str) -> np.ndarray:
    def parse(value):
        try:
            number = float(value)
            return number if np.isfinite(number) else np.nan
        except (TypeError, ValueError):
            return np.nan
    return np.asarray([parse(row.get(key)) for row in rows], dtype=float)


def recent_form(rows: list[dict]) -> list[dict]:
    """Rank xG/game for eligible skaters: complete 5- and 10-game windows.

    The previous five games are the last-ten total minus the last-five total.
    Never subtract rounded rates, compare overlapping windows as independent
    samples, or treat incomplete/missing windows as full five-game samples.
    """
    x5, x10, n5, n10 = (column(rows, k) for k in ('xg5', 'xg10', 'games5', 'games10'))
    mask = (n5 == 5) & (n10 == 10) & np.isfinite(x5) & np.isfinite(x10) & (x5 >= 0) & (x10 >= x5)
    recent = x5[mask] / 5
    prior = (x10[mask] - x5[mask]) / 5
    delta = recent - prior
    selected = np.flatnonzero(mask)
    order = np.argsort(-delta, kind='stable')
    return [dict(name=str(rows[selected[i]].get('name', '')), team=str(rows[selected[i]].get('team', '')),
                 recent=float(recent[i]), prior=float(prior[i]), delta=float(delta[i])) for i in order]


def scoring_probabilities(rate: float, adjustment: float = 1.0) -> dict:
    """Illustrative Poisson scoring model, not a calibrated forecast."""
    rate, adjustment = float(rate), float(adjustment)
    if not np.isfinite(rate) or not np.isfinite(adjustment) or rate < 0 or adjustment < 0:
        raise ValueError('rate and adjustment must be finite and non-negative')
    lam = rate * adjustment
    if not np.isfinite(lam):
        raise ValueError('adjusted rate must be finite')
    p0 = np.exp(-lam)
    p1 = lam * p0
    return dict(expected_goals=lam, zero=float(p0), one=float(p1),
                two_plus=float(np.clip(1-p0-p1, 0, 1)), one_plus=float(-np.expm1(-lam)))


def simulate_game(home_xg: float, away_xg: float, trials: int = 20000, seed: int = 42) -> dict:
    """Independent Poisson regulation goal counts using NumPy's seeded RNG."""
    if not all(np.isfinite(v) and 0 <= v <= 15 for v in (home_xg, away_xg)):
        raise ValueError('goal means must be in [0, 15]')
    if not isinstance(trials, (int, np.integer)) or not 1 <= trials <= 1_000_000:
        raise ValueError('trials must be an integer from 1 to 1,000,000')
    rng = np.random.default_rng(seed)
    home = rng.poisson(home_xg, trials)
    away = rng.poisson(away_xg, trials)
    totals = home + away
    counts = np.bincount(totals)
    return dict(home_xg=home_xg, away_xg=away_xg, trials=trials, seed=seed,
                home_win=float(np.mean(home > away)), tie=float(np.mean(home == away)),
                away_win=float(np.mean(home < away)), mean_total=float(np.mean(totals)),
                total_goals=[dict(goals=int(i), probability=float(n/trials)) for i,n in enumerate(counts)])


def xg_diagnostics(rows: list[dict]) -> dict:
    """Descriptive agreement of aggregate 5-game xG and actual goals.

    This uses xG and outcomes from the same retrospective window, so it is not
    a holdout forecast, backtest, or proof of predictive accuracy.
    """
    expected, actual, games = (column(rows,k) for k in ('xg5','goals','games5'))
    mask = (games == 5) & np.isfinite(expected) & np.isfinite(actual) & (expected >= 0) & (actual >= 0)
    x, y = expected[mask], actual[mask]
    if not len(x):
        return dict(n=0, expected=None, actual=None, mae=None, rmse=None, correlation=None, bins=[])
    errors = y - x
    r = float(np.corrcoef(x,y)[0,1]) if len(x)>1 and x.std()>0 and y.std()>0 else None
    bins = []
    for lo, hi in zip((0,.5,1,1.5,2,3),(.5,1,1.5,2,3,np.inf)):
        idx = (x>=lo)&(x<hi)
        if idx.any():
            bins.append(dict(label=f'{lo:g}–{hi:g}' if np.isfinite(hi) else f'{lo:g}+', n=int(idx.sum()),
                             expected=float(x[idx].mean()), actual=float(y[idx].mean())))
    return dict(n=int(len(x)), expected=float(x.sum()), actual=float(y.sum()),
                mae=float(np.abs(errors).mean()), rmse=float(np.sqrt(np.mean(errors**2))), correlation=r, bins=bins)
