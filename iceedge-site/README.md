# IceEdge Hockey Analytics — website source

This directory is a source backup of the published IceEdge website (version 10, 2026-12-23; Site source commit `e83253c63ecece829dea5a9a0c8c153957cc6749`), including the black theme, sortable NHL roster and line-combination tables, team logos, the updated opposing-goaltenders panel, NHL/MoneyPuck combined roster, player profiles and pregame team comparisons.

## Player game analysis (version 10)

- Select goals, assists, points, shots on goal or individual expected goals; choose an at-least/at-most threshold. The historical hit rates use the most recent 5, 10, season-to-date, and current-season head-to-head appearances with available statistics. The game table includes individual xG, score, TOI and official NHL counting stats.
- The active CSV pipeline preserves per-game MoneyPuck all-situations xG in the optional `gameXg` map, keyed by official NHL player ID with tuples of game ID, team and xG. Match all three fields; missing xG stays blank, and real zeros remain valid. A bundled fallback contains CSV xG through December 22, 2026. These are historical statistics, not forecasts.

## Skater leaderboard (version 9)

The leaderboard and its CSV export include only skaters with a recorded appearance no more than 10 calendar days before the dataset stats-through date (inclusive). Missing, invalid and future dates are omitted. Team roster views and source data are unchanged. The cutoff recalculates automatically when a newer CSV snapshot is loaded.

## NHL integration (version 8)

- **Combined roster:** exact NHL player-ID and team-code match to MoneyPuck; current official roster with season stats, alongside rolling xG. Unmatched xG values remain blank; the CSV view retains historical participants. Current rosters are not confirmed lineups or historical roster snapshots.
- **Player profiles:** select a player name from the CSV, Combined, NHL roster or leaderboard. The worker retrieves NHL player landing data and regular-season game logs; filter last 5/10/20 matching appearances by home, away or selected opponent. NHL season stats and MoneyPuck samples are labeled separately.
- **Team comparison:** uses completed NHL regular-season games strictly before the selected slate date; W–L–OTL, venue splits, recent records, league schedule-derived scoring averages, days since latest completed game and head-to-head history. Game score totals may include shootout adjustments. MoneyPuck roster aggregates remain a separate current snapshot, not a historical pregame xG metric.
- **New API routes:** `/api/nhl/player/{playerId}/{season}` and `/api/nhl/club/{team}/{season}`; only validated NHL IDs/teams and season parameters are accepted. The Worker caches results briefly and exposes errors and partial data explicitly.

## Directory guide

- `web/`: dashboard UI, styles, bundled data fallback, NHL integration, and downloadable Python projects.
- `worker/`: server-side NHL requests and private GitHub snapshot integration.
- `scripts/`: local preview and build.
- `tests/`: Node.js tests covering the UI, NHL responses, and private GitHub integration.
- `python_lab/`: Python/NumPy analytics examples, notebook, synthetic sample data, and tests.
- `github_setup/`: updated downloadable copy of the site’s CSV pipeline setup; reference only. The repository-root pipeline and workflow are the active ones.
- `extract.py`: historical workbook importer; not required for normal CSV updates.
- `.openai/hosting.json`: existing Site build configuration and project identifier (no runtime credentials).

## Run locally

From the repository root (Node.js 22+):

```sh
cd iceedge-site
npm test
npm run build
npm run dev
```

Open http://127.0.0.1:4173/ in your browser. The preview adapter does not have the hosted Site's private runtime storage or secrets. Live private GitHub data may therefore be unavailable locally; the bundled snapshot remains available. No workbook upload is needed for the normal hosted data-update process.

## Updating data versus updating code

- For new games, upload the CSVs into the existing repository-root `iceedge-data/incoming/` paths. The existing GitHub Actions workflow processes them into `iceedge-data/published/latest.json`, which the live site reads.
- Changes inside `iceedge-site/` are website-code changes, not data changes. Editing this GitHub backup does not automatically publish it to the live ChatGPT Site. Publish site changes separately through the Sites workflow, then sync the updated source into this directory.
- Runtime GitHub credentials, encryption keys, and private storage contents are not included. Do not commit them.

Live site: https://iceedge-hockey-analytics.engagingcactus10.chatgpt.site
