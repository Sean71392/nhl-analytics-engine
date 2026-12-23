# IceEdge Hockey Analytics — website source

This directory is a source backup of the published IceEdge website (version 7, 2026-12-23; Site source commit `b308bfc28c4eaf997d0ff02145a2e582d2816e28`), including the black theme, sortable NHL roster and line-combination tables, team logos, and the updated opposing-goaltenders panel.

## Directory guide

- `web/`: dashboard UI, styles, bundled data fallback, NHL integration, and downloadable Python projects.
- `worker/`: server-side NHL requests and private GitHub snapshot integration.
- `scripts/`: local preview and build.
- `tests/`: Node.js tests covering the UI, NHL responses, and private GitHub integration.
- `python_lab/`: Python/NumPy analytics examples, notebook, synthetic sample data, and tests.
- `github_setup/`: historical export of the site’s CSV pipeline setup; reference only. The repository-root pipeline and workflow are the active ones.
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
