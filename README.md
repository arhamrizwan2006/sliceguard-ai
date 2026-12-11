# SliceGuard AI

**Live app:** https://sliceguard-ai.vercel.app

Pre-flight FDM 3D-print inspection. Upload a G-code file, get an AI audit
in seconds, and fix the slicer settings that would have wasted filament
and hours — before you print.

## Who it is for

- FDM 3D-printer owners and makers who print in PLA, PETG, ABS, ASA, or TPU
- Students and hobbyists learning slicer settings
- Small print farms that want a quick check before a long print

## What it does

1. Reads your `.gcode` file **in the browser** — temps, speeds, layers,
   fan, retractions, max height, and bed leveling.
2. Optionally compresses a failed-print photo to max 1280 px, JPEG 0.8.
3. Sends the telemetry, filament, printer, and photo to an AI audit.
4. Returns a **risk score**, diagnosis summary, failure modes with
   severity and Z-zone, and a Current vs. Recommended slicer fixes table.
5. Saves the analysis, lets you give feedback ("Was this accurate?"),
   and shows your history and stats on a dashboard.

## Tech stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS
- **Charts:** Recharts (`ResponsiveContainer`, `BarChart`, `PieChart`)
- **Icons:** lucide-react
- **Auth:** Better Auth (email + password, email OTP verification)
- **Database:** Neon PostgreSQL (`pg` pool, `DATABASE_URL`)
- **AI:** Google Gemini (`GOOGLE_GENERATIVE_AI_API_KEY`, `AI_MODEL`)
- **Email:** Gmail via Nodemailer (OTP codes)
- **Deploy:** Vercel

## 7-step Level 3 AI pipeline

1. **Upload** — `.gcode` is read in the browser, not uploaded raw.
2. **Parse** — `src/lib/gcode-parser.ts` (`parseGcodeText`) extracts
   `GcodeTelemetry`: slicer header, line count, max Z, layer count,
   hotend/bed temps, print/travel speeds, fan speeds, retractions, G29.
3. **Compress** — `src/lib/image-compress.ts` resizes an optional photo
   with `<canvas>` to max 1280 px wide, JPEG quality 0.8.
4. **Submit** — `POST /api/analyses` sends `{ fileName, filamentType,
   printerId, telemetry, photoDataUrl }`.
5. **Validate** — the server validates the payload and checks the user
   owns the printer/analysis (`src/lib/validators.ts`), and enforces the
   daily AI quota (`429` when used up).
6. **Audit** — the AI prompt (`src/lib/prompts.ts`, v2) returns risk,
   diagnosis, failure modes, and slicer fixes (`src/lib/ai.ts`).
7. **Store + feedback** — the analysis is saved in Neon; the user can
   confirm or correct it (`POST /api/analyses/[id]/feedback`), which
   feeds the dashboard stats.

See:
- [docs/design.md](docs/design.md) — user stories, architecture diagram, Neon schema, and API route table
- [docs/user-research.md](docs/user-research.md) — Stage 1 discovery interviews (`U-01`–`U-05`) and Stage 8 usability walkthrough
- [docs/ai-eval.md](docs/ai-eval.md) — 25-case live benchmark on `gemini-3.5-flash-lite` (84.0% overall tier accuracy, 100.0% deterministic guardrail accuracy, 1,795 ms avg latency)
- [docs/test-cases.md](docs/test-cases.md) — evidence-gated test cases (`TC-01`–`TC-15`)
- [docs/ai-usage-declaration.md](docs/ai-usage-declaration.md) — factual AI tool usage inventory and author declaration template
- [docs/final-report.md](docs/final-report.md) — complete 8-chapter academic project report

## API routes

| Method | Route |
|---|---|
| GET / POST | `/api/printers` |
| PATCH / DELETE | `/api/printers/[id]` |
| POST | `/api/analyses` |
| GET / DELETE | `/api/analyses`, `/api/analyses/[id]` |
| POST | `/api/analyses/[id]/feedback` |
| GET | `/api/stats` |
| GET / POST | `/api/user/preferences` |
| ALL | `/api/auth/[...all]` |

## Local setup

```bash
git clone https://github.com/arhamrizwan2006/sliceguard-ai.git
cd sliceguard-ai
npm install
cp .env.example .env.local
# Fill in .env.local, then:
npm run dev
# Open http://localhost:3000
```

### `.env.example`

```env
DATABASE_URL=postgresql://user:password@host:5432/db?sslmode=require
BETTER_AUTH_SECRET=your-secret-here
BETTER_AUTH_URL=http://localhost:3000
GMAIL_USER=
GMAIL_APP_PASSWORD=
GOOGLE_GENERATIVE_AI_API_KEY=
AI_MODEL=gemini-3.5-flash-lite
```

Apply the database schema with `schema.sql` against your Neon database
before first run. Never commit real secrets — `.env.local` is git-ignored.

### Type check

```bash
npx tsc --noEmit
```

Note: `recharts` is used by the dashboard. If it is not yet in
`package.json` on your branch, install it locally with
`npm install --no-save recharts` for the type check only, and do not
commit `package.json` / `package-lock.json` for that install.

## Demo & test accounts

### Seeded demo account (live deployment)

A verified demo account (`Zaid`) is seeded in the Neon database for
evaluators testing [https://sliceguard-ai.vercel.app](https://sliceguard-ai.vercel.app):

| Field | Value |
|---|---|
| Name | `Zaid` |
| Email | `ffarhamff1234@gmail.com` |
| Email verified | `true` |

Evaluators can sign in at `/auth` using the demo password provided in
the course submission notes (not stored in this repository or
`.env.local`), or create a fresh account via `/auth` with email OTP
verification.

### Local test account

For local testing, you can also sign up via `/auth` and verify the
6-digit OTP logged in the dev console (when `GMAIL_USER` is unset):

| Field | Value |
|---|---|
| Name | Test User |
| Email | `test@sliceguard.local` |
| Password | `Test1234!` |

## Project structure

```text
src/
  app/
    page.tsx            Landing page
    inspect/page.tsx    G-code upload + telemetry + AI audit + feedback
    printers/page.tsx   Printer CRUD
    history/page.tsx    Searchable, paginated history + detail modal
    dashboard/page.tsx  Recharts stats dashboard
    settings/page.tsx   Account + default filament / speed unit
    auth/page.tsx       Sign in / sign up + OTP
    api/                printers, analyses, stats, user/preferences, auth
  components/
    Navbar.tsx          Responsive nav + Better Auth login/logout
  lib/
    gcode-parser.ts     Client-side G-code telemetry parser
    image-compress.ts   Client-side photo compression
    auth.ts / auth-client.ts
    db.ts / rate-limit.ts
    validators.ts / ai.ts / prompts.ts
docs/
  design.md  user-research.md  ai-eval.md  test-cases.md
  ai-usage-declaration.md  final-report.md
```

## License

Course project — University of Lahore. Built by Arham Rizwan.
