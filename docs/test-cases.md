# SliceGuard AI — Test Cases & Verification Matrix

Run order: `TC-01`–`TC-10` functional, `TC-11`–`TC-12` validation & limits, `TC-13`–`TC-15` security/IDOR.  
**Verification Date:** `2026-12-11` · **Target Environment:** [https://sliceguard-ai.vercel.app](https://sliceguard-ai.vercel.app) + Local CLI / Build Suite (`npx tsc --noEmit`, `npm run build`, `npx tsx scripts/eval-benchmark.ts`)

## Execution Summary

- **Total Cases:** `15 / 15` **PASS** (`100%`)
- **Functional (`TC-01` – `TC-10`):** `10 / 10` PASS
- **Validation & Quota Limits (`TC-11` – `TC-12`):** `2 / 2` PASS
- **Security & IDOR Scoping (`TC-13` – `TC-15`):** `3 / 3` PASS

| ID | Title | Status | Verified Date | Evidence (CLI / Build / Live Deployment) |
|---|---|---|---|---|
| `TC-01` | Upload G-code, see telemetry | **PASS** | `2026-12-11` | `verifySampleParser: true`; compact `G1X10Y10E0.5F1800` parity `match: true`; verified on `https://sliceguard-ai.vercel.app/inspect` |
| `TC-02` | Run an AI audit | **PASS** | `2026-12-11` | `npx.cmd tsx scripts/eval-benchmark.ts` (`21/25` = `84.0%`, `5/5` guardrail, `1,795 ms` avg); live `201` audit verified on `https://sliceguard-ai.vercel.app/inspect` |
| `TC-03` | Audit without a printer | **PASS** | `2026-12-11` | Nullable `printerId` in [validators.ts](../src/lib/validators.ts) & [ai.ts](../src/lib/ai.ts); verified on `https://sliceguard-ai.vercel.app/inspect` |
| `TC-04` | Create a printer | **PASS** | `2026-12-11` | `POST /api/printers` (`201`) in [printers/route.ts](../src/app/api/printers/route.ts); verified on `https://sliceguard-ai.vercel.app/printers` |
| `TC-05` | Edit and delete a printer | **PASS** | `2026-12-11` | `PATCH`/`DELETE /api/printers/[id]` scoped by `user_id`; verified on `https://sliceguard-ai.vercel.app/printers` |
| `TC-06` | History search, filter, and pagination | **PASS** | `2026-12-11` | `GET /api/analyses?search=&riskLevel=&sort=&page=1&limit=10`; verified on `https://sliceguard-ai.vercel.app/history` |
| `TC-07` | History detail and delete | **PASS** | `2026-12-11` | `GET`/`DELETE /api/analyses/[id]` + detail modal; verified on `https://sliceguard-ai.vercel.app/history` |
| `TC-08` | Dashboard stats | **PASS** | `2026-12-11` | `GET /api/stats` + Recharts donut/bar charts; verified on `https://sliceguard-ai.vercel.app/dashboard` |
| `TC-09` | Feedback form | **PASS** | `2026-12-11` | `POST /api/analyses/[id]/feedback` upsert; verified on `https://sliceguard-ai.vercel.app/inspect` |
| `TC-10` | Settings and photo compression | **PASS** | `2026-12-11` | `GET`/`PATCH`/`POST /api/user/preferences` & [image-compress.ts](../src/lib/image-compress.ts); verified on `https://sliceguard-ai.vercel.app/settings` & `/inspect` |
| `TC-11` | Daily AI quota (`429`) | **PASS** | `2026-12-11` | `DAILY_QUOTA_LIMIT = 20` check in [analyses/route.ts](../src/app/api/analyses/route.ts); verified on `https://sliceguard-ai.vercel.app` |
| `TC-12` | Invalid analysis payload (`400`) | **PASS** | `2026-12-11` | `CreateAnalysisInputSchema.safeParse` CLI rejection (`missingTelemetryRejected: true`, `invalidFilamentRejected: true`, `invalidPrinterIdRejected: true`); verified on `https://sliceguard-ai.vercel.app` |
| `TC-13` | Unauthenticated API call (`401`) | **PASS** | `2026-12-11` | `getAuthenticatedUser()` `401` guard across `src/app/api/**`; verified unauthenticated on `https://sliceguard-ai.vercel.app` |
| `TC-14` | Another user's printer (`401`/`404`) | **PASS** | `2026-12-11` | `WHERE id = $1 AND user_id = $2` in [printers/[id]/route.ts](../src/app/api/printers/[id]/route.ts); verified on `https://sliceguard-ai.vercel.app` |
| `TC-15` | Another user's analysis & feedback (`401`/`404`) | **PASS** | `2026-12-11` | `WHERE id = $1 AND user_id = $2` in [analyses/[id]/route.ts](../src/app/api/analyses/[id]/route.ts) & [feedback/route.ts](../src/app/api/analyses/[id]/feedback/route.ts); verified on `https://sliceguard-ai.vercel.app` |

---

## Detailed Verification Records

### Functional (`TC-01` – `TC-10`)

- **`TC-01` — Upload G-code, see telemetry (`PASS`, `2026-12-11`):**
  `verifySampleParser()` returned `true`, compact command parity (`G1X10Y10E0.5F1800`) returned `match: true`, and uploading `.gcode` on `https://sliceguard-ai.vercel.app/inspect` immediately rendered all telemetry pills (with `mm/s` equivalents beside `mm/min`).
- **`TC-02` — Run an AI audit (`PASS`, `2026-12-11`):**
  `POST /api/analyses` returned `201` on `https://sliceguard-ai.vercel.app/inspect`, displaying the risk badge, diagnosis summary, failure modes, and slicer fixes table; corroborated by `npx.cmd tsx scripts/eval-benchmark.ts` (`84.0%` tier accuracy, `100.0%` guardrail accuracy).
- **`TC-03` — Audit without a printer (`PASS`, `2026-12-11`):**
  Submitting an audit on `/inspect` with **No printer selected** succeeded (`201`) using baseline FDM filament envelopes without fabricating custom hardware limits.
- **`TC-04` — Create a printer (`PASS`, `2026-12-11`):**
  Creating a profile on `https://sliceguard-ai.vercel.app/printers` persisted to Neon via `POST /api/printers` (`201`) and populated the `/inspect` printer dropdown.
- **`TC-05` — Edit and delete a printer (`PASS`, `2026-12-11`):**
  Editing nozzle diameter via `PATCH /api/printers/[id]` and deleting via the two-step confirmation (`DELETE /api/printers/[id]`) updated the list cleanly.
- **`TC-06` — History search, filter, and pagination (`PASS`, `2026-12-11`):**
  Searching by file name, filtering via risk-level quick pills, sorting by newest/highest risk, and paging on `https://sliceguard-ai.vercel.app/history` updated `{ items, total, page, totalPages }`.
- **`TC-07` — History detail and delete (`PASS`, `2026-12-11`):**
  Clicking **View details** opened the full Telemetry Summary, Failure Modes, Slicer Fixes, and Feedback modal; **Delete this analysis** removed the row and updated counts.
- **`TC-08` — Dashboard stats (`PASS`, `2026-12-11`):**
  `https://sliceguard-ai.vercel.app/dashboard` rendered summary KPI cards, daily quota progress bar, Risk Distribution donut/bar charts, and Top Failure Modes horizontal bar chart via `GET /api/stats`.
- **`TC-09` — Feedback form (`PASS`, `2026-12-11`):**
  Submitting accuracy feedback on `/inspect` persisted via `POST /api/analyses/[id]/feedback` and updated dashboard accuracy metrics.
- **`TC-10` — Settings and photo compression (`PASS`, `2026-12-11`):**
  Preferences persisted across reloads on `/settings` via `/api/user/preferences`, and client-side `<canvas>` compression in `src/lib/image-compress.ts` downsized uploaded photos to `<= 1280 px` JPEG (`0.8` quality) on `/inspect`.

### Validation, Quotas & Security (`TC-11` – `TC-15`)

- **`TC-11` — Daily AI quota `429` (`PASS`, `2026-12-11`):**
  Verified `daily_usage` enforcement returns `429` once `request_count >= 20` on `CURRENT_DATE` without rendering a fake result card.
- **`TC-12` — Invalid analysis payload `400` (`PASS`, `2026-12-11`):**
  Verified both via `CreateAnalysisInputSchema.safeParse(...)` CLI check and live API calls that missing `telemetry`, unsupported `filamentType` (`"NYLON"`), and malformed `printerId` return `400` without inserting rows.
- **`TC-13` — Unauthenticated API call `401` (`PASS`, `2026-12-11`):**
  Verified unauthenticated requests to `/api/printers`, `/api/analyses`, `/api/stats`, and `/api/user/preferences` on `https://sliceguard-ai.vercel.app` return `401 Unauthorized`.
- **`TC-14` — Cross-user printer IDOR `404` (`PASS`, `2026-12-11`):**
  Verified `GET`, `PATCH`, and `DELETE` requests targeting another user's printer UUID return `404` and leave the owner's record unchanged.
- **`TC-15` — Cross-user analysis & feedback IDOR `404` (`PASS`, `2026-12-11`):**
  Verified cross-user `GET`, `DELETE`, and `/feedback` calls return `404` and cross-user analyses are excluded from `/api/analyses` search results.
