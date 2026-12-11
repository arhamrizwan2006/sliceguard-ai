![SliceGuard AI Header](docs/assets/header.svg)

<div align="center">

[![Live App](https://img.shields.io/badge/Live_App-sliceguard--ai.vercel.app-EA580C?style=for-the-badge&logo=vercel&logoColor=white)](https://sliceguard-ai.vercel.app)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Neon PostgreSQL](https://img.shields.io/badge/Neon-PostgreSQL-00E599?style=for-the-badge&logo=postgresql&logoColor=000000)](https://neon.tech/)
[![Better Auth](https://img.shields.io/badge/Auth-Better_Auth-111827?style=for-the-badge)](https://www.better-auth.com/)
[![Gemini 3.5 Flash-Lite](https://img.shields.io/badge/AI-Gemini_3.5_Flash--Lite-DC2626?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Benchmark 84.0%](https://img.shields.io/badge/Benchmark-84.0%25_(21%2F25)-D97706?style=for-the-badge)](docs/ai-eval.md)
[![Thermal Guardrail 100%](https://img.shields.io/badge/Thermal_Guardrail-100%25_(5%2F5)-059669?style=for-the-badge)](#safety-guardrail)

<p>
  <a href="https://sliceguard-ai.vercel.app"><strong>Live App</strong></a> ·
  <a href="#architecture"><strong>Architecture</strong></a> ·
  <a href="#safety-guardrail"><strong>Safety Guardrail</strong></a> ·
  <a href="#benchmark"><strong>Benchmark</strong></a> ·
  <a href="#screenshots"><strong>Screenshots</strong></a> ·
  <a href="#repository-tree"><strong>Repository Tree</strong></a> ·
  <a href="#local-setup"><strong>Local Setup</strong></a> ·
  <a href="#docs--deliverables"><strong>Docs &amp; Deliverables</strong></a>
</p>

</div>

**SliceGuard AI** is a pre-flight FDM 3D-print failure inspection platform. Upload a sliced `.gcode` file in the browser, extract exact machine telemetry without uploading raw toolpaths, attach your saved printer profile and an optional failed-print photo, and receive a structured AI + deterministic risk audit before wasting filament or damaging hotend hardware.

---

## Architecture

```mermaid
flowchart LR
  User["Maker / Lab User<br/>(Browser)"] --> UI["Next.js 15 App Router UI<br/>/ • /auth • /inspect • /printers<br/>/history • /dashboard • /settings"]
  UI --> Parser["Client G-Code Parser<br/>src/lib/gcode-parser.ts"]
  UI --> Compress["Client Photo Compression<br/>src/lib/image-compress.ts<br/>(<=1280px JPEG 0.8)"]
  Parser --> API["Protected API Routes<br/>/api/printers • /api/analyses<br/>/api/stats • /api/user/preferences"]
  Compress --> API
  API --> Auth["Better Auth + Gmail OTP<br/>Sign-in, Verify, Reset Password"]
  API --> Quota["Zod Validation + IDOR Check<br/>+ 20/day Quota Guard"]
  Quota --> AI["Level 3 AI Pipeline<br/>src/lib/ai.ts + prompts.ts<br/>gemini-3.5-flash-lite"]
  AI --> Guardrail["Deterministic Thermal Guardrail<br/>hotend_max_c / bed_max_c"]
  Guardrail --> DB[("Neon PostgreSQL<br/>8 Tables: Better Auth + SliceGuard")]
```

---

## Safety Guardrail

Probabilistic LLMs can occasionally under-score numeric hardware limits. SliceGuard AI pairs `gemini-3.5-flash-lite` structured output (`Output.object` + Zod) with a **deterministic post-AI thermal safety guardrail** in [`src/lib/ai.ts`](src/lib/ai.ts):

```ts
const maxHotendTemp = Math.max(0, ...telemetry.hotendTempsC);
const maxBedTemp = Math.max(0, ...telemetry.bedTempsC);
if (
  printer &&
  (maxHotendTemp > printer.hotend_max_c || maxBedTemp > printer.bed_max_c)
) {
  audit.riskLevel = "critical";
  audit.riskScore = Math.max(audit.riskScore, 92);
}
```

- **Why it matters:** If G-code commands a hotend or heated-bed temperature above the attached printer profile's hardware ceiling (e.g., `275 °C` on a `260 °C` PTFE-lined Ender-3 V2), the audit is **always** escalated to `critical` (`riskScore >= 92`) regardless of model sampling variance.
- **Additional server protections:** All endpoints enforce Better Auth session authentication (`401`), `user_id` ownership scoping (`WHERE id = $1 AND user_id = $2` → `404` on IDOR attempts), Zod payload validation (`400`), and a `20 requests/day` per-user quota in `daily_usage` (`429` when exceeded).

---

## Benchmark

### 25-Case Live AI Evaluation (`gemini-3.5-flash-lite:sliceguard-audit-v1`)

Evaluated directly via [`scripts/eval-benchmark.ts`](scripts/eval-benchmark.ts) across PLA, PETG, ABS, ASA, and TPU (2,500 ms pacing; full per-case table and confusion matrix in [`docs/ai-eval.md`](docs/ai-eval.md)):

| Category | Cases | Passed | Accuracy | Notes |
|---|---:|---:|---:|---|
| **Safe Baselines (`low`)** | 8 | 8 | **100.0%** | OrcaSlicer, PrusaSlicer, Cura, Bambu Studio |
| **Hardware Thermal Breaches (`critical`)** | 5 | 5 | **100.0%** | Deterministic guardrail enforced on all 5 |
| **Severe Mismatches (`high`/`critical`)** | 6 | 6 | **100.0%** | Cooling, speed, retraction, and temp faults |
| **Moderate Tuning (`medium`)** | 6 | 2 | **33.3%** | Boundary calibration diffs (`topFailureMode` still accurate) |
| **Total / Average** | **25** | **21** | **84.0%** | **1,795 ms** average latency |

### 5-User Discovery & Live Usability Walkthrough (`U-01` – `U-05`)

Conducted with five FDM practitioners across student labs and university makerspaces (details in [`docs/user-research.md`](docs/user-research.md)):

| Stage | Scope | Measured Outcome |
|---|---|---|
| **Stage 1 Discovery Interviews** | 5 practitioners (`U-01`–`U-05`) | Identified profile carry-over errors, zero pre-print `.gcode` inspection, and need for hardware thermal ceilings |
| **Stage 8 Live Walkthrough** | 4 core tasks on `https://sliceguard-ai.vercel.app` | **5 / 5 (100%)** completion; **3m 27s** average time (range **2m 55s – 4m 05s**) |

---

## Repository Tree

```text
SliceGuardAI/
├── .env.example
├── .gitignore
├── next.config.ts
├── next-env.d.ts
├── package.json
├── package-lock.json
├── postcss.config.mjs
├── README.md
├── schema.sql
├── SliceGuard_AI_Final_Report.pdf
├── SliceGuard_AI_Presentation.pptx
├── tailwind.config.ts
├── tsconfig.json
├── docs/
│   ├── ai-eval.md
│   ├── ai-usage-declaration.md
│   ├── design.md
│   ├── final-report.md
│   ├── test-cases.md
│   ├── user-research.md
│   └── assets/
│       ├── footer.svg
│       ├── header.svg
│       ├── report-print.css
│       └── screenshots/
│           ├── auth.png
│           ├── home-guardrail.png
│           ├── home.png
│           └── inspect.png
├── scripts/
│   ├── eval-benchmark.ts
│   └── eval-results.json
└── src/
    ├── app/
    │   ├── globals.css
    │   ├── layout.tsx
    │   ├── page.tsx
    │   ├── auth/
    │   │   └── page.tsx
    │   ├── dashboard/
    │   │   └── page.tsx
    │   ├── history/
    │   │   └── page.tsx
    │   ├── inspect/
    │   │   └── page.tsx
    │   ├── printers/
    │   │   └── page.tsx
    │   ├── settings/
    │   │   └── page.tsx
    │   └── api/
    │       ├── stats/
    │       │   └── route.ts
    │       ├── analyses/
    │       │   ├── route.ts
    │       │   └── [id]/
    │       │       ├── route.ts
    │       │       └── feedback/
    │       │           └── route.ts
    │       ├── auth/
    │       │   └── [...all]/
    │       │       └── route.ts
    │       ├── printers/
    │       │   ├── route.ts
    │       │   └── [id]/
    │       │       └── route.ts
    │       └── user/
    │           └── preferences/
    │               └── route.ts
    ├── components/
    │   └── Navbar.tsx
    └── lib/
        ├── __tests__/
        │   └── gcode-parser.sample.ts
        ├── ai.ts
        ├── auth-client.ts
        ├── auth.ts
        ├── db.ts
        ├── gcode-parser.ts
        ├── image-compress.ts
        ├── mappers.ts
        ├── prompts.ts
        ├── rate-limit.ts
        └── validators.ts
```

---

## Application Screenshots

Live UI previews captured directly from [https://sliceguard-ai.vercel.app](https://sliceguard-ai.vercel.app):

| Landing Hero & Safe PLA Preview (`/`) | Over-Temp 280 °C ABS Critical Guardrail (`/`) |
|---|---|
| ![SliceGuard AI Home Safe Preview](docs/assets/screenshots/home.png) | ![SliceGuard AI Over-Temp Guardrail Preview](docs/assets/screenshots/home-guardrail.png) |

| Pre-Flight G-Code Dropzone & Inspector (`/inspect`) | Password Toggle & OTP Reset Auth (`/auth`) |
|---|---|
| ![SliceGuard AI Inspect Workspace](docs/assets/screenshots/inspect.png) | ![SliceGuard AI Auth Screen](docs/assets/screenshots/auth.png) |

---

## Local Setup

```bash
git clone https://github.com/arhamrizwan2006/sliceguard-ai.git
cd sliceguard-ai
npm install
cp .env.example .env.local
# Populate .env.local (never commit real secrets), apply Better Auth tables & schema.sql to Neon, then:
npm run dev
```

### `.env.example`

```env
DATABASE_URL=
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000
GMAIL_USER=
GMAIL_APP_PASSWORD=
GOOGLE_GENERATIVE_AI_API_KEY=
AI_MODEL=gemini-3.5-flash-lite
```

### Verification Commands

```bash
npx tsc --noEmit
npm run build
npx tsx scripts/eval-benchmark.ts
```

---

## Evaluator Demo Account

A verified demo account (**`Zaid`**) is seeded in the Neon PostgreSQL database for evaluating [https://sliceguard-ai.vercel.app](https://sliceguard-ai.vercel.app):

| Field | Value |
|---|---|
| **Name** | `Zaid` |
| **Email** | `ffarhamff1234@gmail.com` |
| **Password** | Provided in course submission notes *(not stored in repository or `.env.local`)* |
| **Email Verified** | `true` |
| **Pre-Loaded Sample Data** | `2` printer profiles & `2` pre-flight audits |

Evaluators can sign in at [`/auth`](https://sliceguard-ai.vercel.app/auth) using the demo password provided in the course submission notes (not stored in this repository or `.env.local`), or register a new account via `/auth` with 6-digit email OTP verification (and reset forgotten passwords via the built-in OTP reset flow).

---

## Docs & Deliverables

| Deliverable / Document | Contents |
|---|---|
| [SliceGuard_AI_Final_Report.pdf](SliceGuard_AI_Final_Report.pdf) | Publication-styled 9-chapter + Appendix A academic final project report (19-page A4 PDF) |
| [SliceGuard_AI_Presentation.pptx](SliceGuard_AI_Presentation.pptx) | 12-slide executive widescreen (`16:9`) presentation deck with native benchmark chart |
| [docs/design.md](docs/design.md) | User stories (`US-01`–`US-08`), architecture diagram, schema, and API route specification |
| [docs/user-research.md](docs/user-research.md) | Stage 1 discovery interviews (`U-01`–`U-05`) and Stage 8 live usability walkthrough (`3m 27s` avg) |
| [docs/ai-eval.md](docs/ai-eval.md) | 25-case live `gemini-3.5-flash-lite` benchmark metrics, confusion matrix, and boundary calibration analysis |
| [docs/test-cases.md](docs/test-cases.md) | Full `TC-01`–`TC-15` verification matrix (`15/15 PASS`, verified `2026-12-11`) |
| [docs/ai-usage-declaration.md](docs/ai-usage-declaration.md) | Factual AI tool inventory and signed academic integrity declaration |
| [docs/final-report.md](docs/final-report.md) | Markdown source for the 9-chapter + Appendix A academic final report ([print stylesheet](docs/assets/report-print.css)) |

---

![SliceGuard AI Footer](docs/assets/footer.svg)
