# ServicePulse

[Open the live ServicePulse demo](https://service-usage-dashboard-wv9h.onrender.com/). The free Render instance may take a moment to wake after inactivity.

ServicePulse is an operations intelligence dashboard for exploring a historical snapshot of service usage. It shows how much traffic each service handled, how often requests failed, and how much recorded spend is available.

## Features

- Three KPIs for total requests, weighted error rate, and recorded cost with coverage.
- Service filtering, an interactive daily error-rate chart, and a table of daily values.
- Historical deterioration alerts and a data-quality summary.
- An Express API backed by the supplied snapshot in `data/service-usage.json`.
- Two automated regression tests for data cleaning and analytics.

## Technology stack

React, Vite, Tailwind CSS, Recharts, Lucide React, Node.js, Express, and the Node.js test runner.

## Run locally

Use Node.js 22.12 or newer and npm. Open a terminal in this folder.

```sh
npm ci
npm run dev
```

After dependencies are installed, `npm run dev` starts the frontend and API together at http://127.0.0.1:5173. Open that address in a browser. Stop both with Ctrl+C. If PowerShell blocks npm scripts, use `npm.cmd` in place of `npm`.

Run `npm test` for the two automated tests and `npm run build` to check the frontend build. Run `npm start` after building to serve the dashboard and API together at http://localhost:3000.

## Deploy on Render

Create a Free Node web service from this repository's `main` branch. Use `npm ci --include=dev && npm run build` as the build command and `npm start` as the start command. Set the HTTP health check path to `/api/usage`.

The production server serves the React build and API on the same origin. It reads the snapshot from the committed `data/service-usage.json` and uses the port assigned by Render.

## Folder structure and API flow

| Path | Purpose |
| --- | --- |
| `data/service-usage.json` | Original snapshot |
| `server/clean.js` | Validates, normalizes, and deduplicates records |
| `server/api.js` | Reads the snapshot once and exposes `GET /api/usage` |
| `server/dev.js` | Starts Vite and mounts Express on the same local server |
| `src/main.jsx` | Fetches the API, handles view states, and renders the filter, KPI cards, alert, and chart |
| `src/metrics.js` | Pure functions for totals, daily chart values, and alerts |
| `test/usage.test.js` | Cleaning and analytics regression checks |

See http://127.0.0.1:5173/api/usage while running. The response contains `rows`, `services`, `dateRange` (inclusive `start` and `end`, or null), and `quality` counts. Each row has `date`, `service`, `region`, `requests`, `errors`, `p95_ms`, and `cost_usd`. The React app fetches once and filters those rows locally. That same selection drives the three cards and the chart.

## Cleaning decisions

- The expected grain is a calendar date, service, and region. A row needs a valid ISO calendar date, valid identifiers, and nonnegative integer request and error counts with errors at or below requests. Invalid rows are excluded. An unreadable file, invalid JSON, or a non-array root stops startup with an error.
- Trim and lowercase service labels. Collapse equivalent rows after validation. When measurements conflict for the same key, keep a single distinct row with a canonical service label if there is exactly one. Otherwise exclude all conflicting rows for that key.
- Drop one exact Oct 12 payments-api duplicate. On Oct 19, keep canonical payments-api and exclude the conflicting Payments-API row. Its values resemble web-gateway, but service identity is unconfirmed. The web-gateway trend has a gap that day.
- Missing or invalid latency and cost become null. Retain valid counts on those rows. This affects two latency values and the Oct 9 search cost of -$130.28. The snapshot does not say whether the negative value is a billing credit.
- The 241 input rows yield 239 usable rows. No missing service-days are imputed. High but valid search measurements are retained.

## KPIs and performance alert

- **Requests** sums valid request counts. The full snapshot has 44,229,319 requests.
- **Error rate** divides summed errors by summed requests, then multiplies by 100. The full snapshot rate is 0.379% when rounded. The chart applies the same formula per day. Days with no rows or zero requests show a gap. An all-services chart point uses available rows for that day, so coverage can vary.
- **Recorded cost** sums known costs to the nearest cent per row. The full snapshot has $16,713.25 across 238 of 239 usable rows. A selection without known costs shows Unavailable.
- **Alert** compares each service's weighted error rate over the last five calendar days in the snapshot with the preceding five. Both windows need records on all five days and positive total request counts. The alert triggers when the rate at least doubles and rises by at least one percentage point. The supplied data flags search. Thresholds are heuristic and the alert evaluates the snapshot, with no live monitoring or notifications.

## Known limitations

Latency is retained in the API. The source provides per-row p95 values, so a period-wide p95 would require finer-grained latency data. The dashboard covers a single local snapshot with eight services and has no database or background jobs.
