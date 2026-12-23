# Update IceEdge with CSVs through GitHub

Repository: **Sean71392/nhl-analytics-engine** (keep it private). This setup does not replace your existing project README or code.

## One-time setup

1. Extract this setup ZIP into the root of your existing repository using GitHub Desktop or Git. Preserve `.github/workflows/iceedge-csv-update.yml` and the `iceedge_pipeline/` folder. Commit and push the files to your default branch.
2. Put the three available MoneyPuck ZIPs (or CSV folders) into `iceedge-data/incoming/YYYY-MM-DD/`, using the download date. Example: `iceedge-data/incoming/2026-12-23/Skaters_12_23.zip`, `Goalies_12_23.zip`, `Lines_12_23.zip`. Alternatively use `skaters/`, `goalies/`, and `lines/` directories with one CSV per team in each. Commit all three groups together.
3. In GitHub Actions, check **Build IceEdge from CSVs**. It validates all 32 teams in all three groups, runs Python and NumPy, then commits `iceedge-data/published/latest.json` back to your default branch. No Excel workbook is involved. If branch protections prevent the action's commit, adjust the workflow with your repo's permitted PR process; don't bypass protections.
4. Create a fine-grained GitHub access token with access only to `nhl-analytics-engine` and **Repository permissions → Contents: Read-only** (metadata read is automatic). Choose an expiration. Do not put this token in GitHub files, commits, chat, or the workflow.
5. In the private IceEdge site, open **Data & updates → GitHub CSV updates**, paste the token into the secure connection form and connect. It is encrypted at rest and only the signed-in site owner can configure or retrieve private-repo data. IceEdge reads the processed JSON from your repository; it never needs write access to your repository.

## Daily update

Upload the three new bundles into a new dated folder and commit/push. The GitHub workflow publishes the processed data. Open or refresh IceEdge to see the newest version (cache may take up to two minutes). A failed or partial upload will not overwrite the last valid snapshot. In the site, click **Refresh GitHub data** to request the latest processed file. Old CSV files can be removed from the active branch if you wish to reduce clutter; repository history still retains prior commits.

## Calculations and limitations

- Skaters: `situation == all`, positive TOI, regular-season games, unique team/player/game records. Last 5 and 10 appearances for that team/player. xG per game, total xG, averaged TOI, recent goals and shots.
- Goalies: `situation == all`, positive TOI, GSAx = xGoals − goals, save percentage = (shots on goal − goals) / shots on goal, GAA = goals per 60 minutes, high-danger stop proxy = 1 − high-danger goals / high-danger attempts.
- Lines: `5on5`, most recent five team games, top 15 combinations per team by total ice time. xG share = xG for / (xG for + xG against).
- The NHL Web feed provides the game schedule and current team rosters. These CSVs alone cannot identify projected starting goalies, injuries, confirmed lines or current roster membership. The website labels these unavailable rather than inventing data.
- Python NumPy builds the research form and descriptive statistics alongside the dashboard data. No new data science models are being claimed as calibrated predictions.
- Keep your repository private, and clearly credit MoneyPuck.com. Check the source's usage terms before sharing the CSVs or derived datasets publicly or commercially. The included setup ZIP is code only, not the raw CSVs.

Run locally if desired:

```sh
python3 -m pip install -r iceedge_pipeline/requirements.txt
python3 iceedge_pipeline/build_snapshot.py
```

## Player game-by-game xG

The pipeline retains each regular-season skater appearance as a compact tuple
`[gameId, team, individual xG]` under `gameXg[playerId]`. IceEdge joins it
to official NHL game logs by player ID, game ID and team. An unmatched game
is displayed as missing, not as zero; genuine zero-xG games remain included
in historical rates and averages. Continue uploading the same three CSV
bundles. The workflow automatically rebuilds the history.
