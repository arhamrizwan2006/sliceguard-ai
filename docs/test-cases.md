# SliceGuard AI — Test cases

Run order: TC-01–TC-10 functional, TC-11–TC-12 limits, TC-13–TC-15
security. A case passes only when the exact expected status and the
exact expected visible result both happen.

## Functional

### TC-01 — Upload G-code, see telemetry
Steps: open `/inspect`, drop the sample `.gcode` file from
`src/lib/__tests__/gcode-parser.sample.ts`.
Expected: telemetry pills appear before submit — slicer Cura, 22 lines,
max Z 0.6 mm, 3 layers, hotend 245 °C, bed 100 °C, print 3000 mm/min,
travel 6000 mm/min, fan 50/100%, retractions 3, bed leveling Yes.

### TC-02 — Run an AI audit
Steps: with TC-01 loaded, pick PLA, pick a saved printer, click "Run AI audit".
Expected: loading spinner shows, then `201` — Risk Score badge, Diagnosis
Summary, Failure Modes with severity and Z-zone, and a Current vs.
Recommended slicer fixes table all appear.

### TC-03 — Audit without a printer
Steps: upload G-code, leave printer as "No printer selected", run audit.
Expected: audit still succeeds (`201`); the result does not claim a
printer-specific limit it was not given.

### TC-04 — Create a printer
Steps: open `/printers`, fill name "Test Printer", nozzle 0.4, hotend 260,
bed 100, build 220×220×250, save.
Expected: `POST /api/printers` succeeds; the new printer appears in the
list and in the `/inspect` printer selector.

### TC-05 — Edit and delete a printer
Steps: edit the TC-04 printer (change nozzle to 0.6), save; then delete it
using the confirmation step.
Expected: `PATCH /api/printers/[id]` updates the list; delete asks for
confirmation first, then `DELETE` removes it from the list.

### TC-06 — History search, filter, and pagination
Steps: create 12 analyses, open `/history`, search by a file name, filter
risk level "high", go to page 2.
Expected: search narrows the list, the filter narrows it further, page 2
shows the next 10 (limit 10) — total and page counts match the API
`{ items, total, page, totalPages }`.

### TC-07 — History detail and delete
Steps: open an item in `/history`, open its detail modal, delete it from
the modal.
Expected: modal shows summary, failure modes, and fixes; after delete the
item is gone from the list and the total drops by 1.

### TC-08 — Dashboard stats
Steps: open `/dashboard` with at least 3 analyses and 1 feedback saved.
Expected: `GET /api/stats` values render — total, average risk, quota
used/limit with a progress bar, risk Pie + Bar charts, top failure modes
Bar chart, and feedback accuracy % with feedback count.

### TC-09 — Feedback form
Steps: after an audit on `/inspect`, choose "Yes, accurate", add an
actual outcome, submit.
Expected: `POST /api/analyses/[id]/feedback` succeeds; "Thanks — your
feedback was saved." appears; `GET /api/stats` feedback count rises by 1.

### TC-10 — Settings and photo compression
Steps: open `/settings`, change default filament to PETG and speed unit to
mm/s, save; on `/inspect`, attach a 3000 px PNG photo.
Expected: preferences save via `/api/user/preferences` and reload on
revisit; the photo preview shows, compressed to max 1280 px wide,
JPEG quality 0.8 (`data:image/jpeg;base64,...`).

## Validation and limits

### TC-11 — Daily AI quota (429)
Steps: use up the daily AI quota (set the test limit to 1, run 1 audit,
run a second audit).
Expected: second `POST /api/analyses` returns `429 { error }`; the UI
shows the quota error and no fake result card.

### TC-12 — Invalid analysis payload (400)
Steps: call `POST /api/analyses` with a missing `telemetry`, an invalid
`filamentType` ("NYLON"), and a `printerId` that does not exist.
Expected: each call returns `400` with an error; no analysis row is created.

## Security — unauthorized / IDOR

### TC-13 — Unauthenticated API call (401)
Steps: sign out, then call `GET /api/printers`, `POST /api/analyses`,
and `GET /api/stats` without a session.
Expected: each returns `401 { error: "Unauthorized" }`; no data is returned.

### TC-14 — Another user's printer (401/404)
Steps: sign in as User B, call `GET /api/printers/[id-of-User-A]`,
`PATCH` it, and `DELETE` it.
Expected: the server does not return or change User A's printer —
`401` or `404`, never `200`, and User A's printer is unchanged.

### TC-15 — Another user's analysis and feedback (401/404)
Steps: sign in as User B, call `GET /api/analyses?search=<User-A file>`,
`DELETE /api/analyses/[id-of-User-A]`, and
`POST /api/analyses/[id-of-User-A]/feedback`.
Expected: User A's analysis is not listed, not deleted, and no feedback
is recorded for it — `401` or `404` in each case, and User A's history
is unchanged.
