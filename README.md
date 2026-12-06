# Service Usage Analytics Dashboard

A full-stack take-home project that processes daily service usage data and presents operational, latency, and cost metrics in a Next.js dashboard.

## Problem statement

Service-level usage data can contain duplicate entries, missing latency values, inconsistent service names, and invalid costs. The application cleans and aggregates the supplied October 2026 dataset, exposes it through a small API, and makes the results easy to review.

## Features

- Normalizes service names to lowercase and removes exact duplicate records.
- Preserves non-identical records that share a date, service, and region, while flagging them as potential duplicates.
- Preserves missing `p95_ms` values and excludes them from latency averages.
- Flags negative costs and excludes them from valid-cost totals while retaining the source values.
- Provides usage, KPI, and service-aggregate API endpoints.
- Displays a responsive daily request trend, KPI cards, service filter, performance table, data-quality summary, and data-derived service insights.
- Shows loading, empty, and error states in the dashboard.

## Technology stack

- Next.js 16 App Router and React 19
- TypeScript 5
- Tailwind CSS 4 with PostCSS
- Recharts 3
- Vitest 5

## Architecture and project structure

```text
service-usage.json                 # Source dataset; read-only at runtime
src/
  app/
    api/usage/route.ts             # GET /api/usage
    api/usage/summary/route.ts     # GET /api/usage/summary
    api/usage/services/route.ts    # GET /api/usage/services
    globals.css
    layout.tsx
    page.tsx
  components/dashboard/
    Dashboard.tsx                  # Data fetching, filter state, KPI selection
    DashboardPanels.tsx             # Chart, service table, insights, quality panel
  lib/usageData.ts                  # Shared JSON import and processing
  serviceUsage.ts                   # Reusable processing and calculation functions
tests/serviceUsage.test.ts          # Data-processing tests
postcss.config.mjs
package.json
tsconfig.json
```

`usageData.ts` imports the root JSON file and passes it to `processServiceUsage`. The API handlers reuse the exported calculations and service grouping function. The dashboard fetches from these handlers; its daily chart groups the returned processed records by date. No database is used.

## API endpoints

All successful responses use a `data` property. Invalid query parameters to `GET /api/usage` return HTTP 400 with an `error` object. The handler rejects unknown, empty, or repeated `service` values and unsupported query parameters.

### `GET /api/usage`

Returns processed records and a count. The optional service filter is trimmed and case-normalized.

```bash
curl http://localhost:3000/api/usage
curl "http://localhost:3000/api/usage?service=payments-api"
```

Abbreviated response (one record shown; `count` is the full filtered result):

```json
{
  "data": [
    {
      "date": "2026-10-01",
      "service": "payments-api",
      "region": "ap-south-1",
      "requests": 96720,
      "errors": 434,
      "p95_ms": 193,
      "cost_usd": 98.34,
      "potentialDuplicate": false,
      "invalidCost": false
    }
  ],
  "count": 31
}
```

### `GET /api/usage/summary`

Returns overall request and error totals, error rate, average reported p95 latency, total valid cost, and the cleaning summary.

```bash
curl http://localhost:3000/api/usage/summary
```

Example response:

```json
{
  "data": {
    "totalRequests": 44817354,
    "totalErrors": 168255,
    "errorRate": 0.37542376999766652,
    "averageP95Latency": 294.8655462184874,
    "totalValidCost": 16860.280000000013,
    "cleaningSummary": {
      "inputRecords": 241,
      "outputRecords": 240,
      "exactDuplicatesRemoved": 1,
      "serviceNamesNormalized": 1,
      "potentialDuplicateRecords": 2,
      "invalidCostRecords": 1,
      "recordsWithMissingValues": 2,
      "missingValuesByField": {
        "date": 0,
        "service": 0,
        "region": 0,
        "requests": 0,
        "errors": 0,
        "p95_ms": 2,
        "cost_usd": 0
      }
    }
  }
}
```

### `GET /api/usage/services`

Returns an array of service aggregates with `service`, `recordCount`, `requests`, `errors`, `errorRate`, `averageLatency`, and `validCost`.

```bash
curl http://localhost:3000/api/usage/services
```

## Data-quality findings and handling

The source file contains 241 records covering October 1-30, 2026.

| Finding | Observed | Handling |
|---|---:|---|
| Exact duplicate | 1 extra record | Removed from processed data; the source JSON remains unchanged. |
| Non-identical repeated date/service/region records | 2 records | Preserved and flagged as potential duplicates. |
| Inconsistent service-name casing | 1 record (`Payments-API`) | Normalized to `payments-api`. |
| Missing `p95_ms` | 2 records | Kept as `null`; excluded from latency averages. |
| Negative cost | 1 record (`search`, 2026-10-09) | Kept with `invalidCost: true`; excluded from valid-cost totals. |
| Invalid or out-of-period date, unexpected region, or errors greater than requests | 0 records | No special handling required for the observed dataset. |

After exact duplicate removal, the processed dataset has 240 records. The two non-identical potential duplicates are the October 19 `payments-api` entries after service-name normalization. The dashboard's data-quality panel reports the cleaning counts and highlights potential duplicates, missing latency, and invalid costs.

## KPI calculation methodology

- **Total requests / total errors:** Sum the corresponding fields from processed records. Potential duplicate records remain included.
- **Error rate:** `total errors / total requests * 100`; the implementation returns zero when there are no requests.
- **Average p95 latency:** Arithmetic mean of reported, non-null daily `p95_ms` values. This is an average of reported p95 measurements, not a recomputed percentile from individual requests.
- **Total valid cost:** Sum `cost_usd` for records not flagged with a negative cost.
- **Service aggregates:** Use the same calculations grouped by normalized service name.

When a service is selected, the dashboard uses that service's aggregate metrics for the KPI cards, filters the table, and requests that service's records for the trend chart. Automatic insights and data-quality counts continue to describe the full dataset.

## Installation and setup

Use Node.js 20.9 or later and npm.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the dashboard.

## Tests and production build

```bash
npm run typecheck
npm test
npm run build
npm start
```

The Vitest suite covers duplicate removal, normalization, potential-duplicate flags, missing latency, invalid costs, error-rate calculation, empty input, and service/date aggregation.

## One improvement with more time

Add API route integration tests for response schemas, service filtering, and invalid query parameters. The current test suite focuses on the data-processing module.
