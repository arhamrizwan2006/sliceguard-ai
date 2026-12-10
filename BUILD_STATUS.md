# HaggleLab Build Status

## Checkpoint 1 — Foundation, Database, Auth & Negotiation Engine
- **Status:** Complete
- **Completed:**
  - Initialized Next.js 15 App Router + TypeScript + Tailwind CSS with `better-auth`, `pg`, `@types/pg`, and `lucide-react`.
  - Configured shared `pg` `Pool` in `src/lib/db.ts` using `process.env.DATABASE_URL`.
  - Configured Better Auth (`src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/app/api/auth/[...all]/route.ts`) with email/password authentication and rate limiting.
  - Applied Better Auth PostgreSQL migration via `npx auth@latest migrate --config src/lib/auth.ts -y` and verified `"user"` table (`id TEXT`, `name`, `email`, `emailVerified`, `image`, `createdAt`, `updatedAt`).
  - Created and applied `schema.sql` (`scenarios`, `negotiation_sessions`, `rounds` with all constraints & indexes) and `seed.sql` (Urgent Student `$450`, Stubborn Shopkeeper `$600`, Reseller Shark `$780`) to Neon.
  - Implemented deterministic server-side negotiation engine (`src/lib/engine.ts`) covering integer cents, hidden parameter generation, reversal/repeat precedence, exact offer classifications (`extremely_low`, `low`, `reasonable`, `strong`, immediate acceptance), defensive mode (`0.85x`), movement multiplier, 4 tactics with repeat/below-floor bluff penalties, `$5` minimum concession bounded by gap, `>45s` response-delay penalty (`-3`), Round 6 3-condition final acceptance rule, Deal Score, Process Score (`0` when `current_round === 0`), and explainable feedback from recorded rounds.
  - Implemented Node.js runtime API routes (`/api/scenarios`, `/api/sessions`, `/api/sessions/[id]`, `/api/sessions/[id]/offer`, `/api/history`) with single-`PoolClient` transactions, `SELECT ... FOR UPDATE`, pre-terminal idempotency checks, consistent server-side expiry transitions, and hidden-state redaction while active.

## Checkpoint 2 — Complete Frontend UI & Integration
- **Status:** Complete
- **Completed:**
  - Styled to match `design-reference/stitch_hagglelab_negotiation_simulator` dark-navy SaaS palette (`#0B1326`, `#131B2E`, `#171F33`, `#4D8EFF`, `#4EDEA3`, `#FFB95F`, `#FFB4AB`) and font pairing (`Schibsted Grotesk`, `Commissioner`, `Source Code Pro`).
  - Built Landing & Scenario Selection (`/`), Authentication (`/auth`), Negotiation Arena (`/negotiate/[id]`), Results (`/results/[id]`), and Session History (`/history`).
  - Wired Negotiation Arena to server `expiresAt` countdown (no separate 45s timer), patience meter with low-patience warning, 4 tactic selector cards, whole-dollar input, and per-action UUID `requestId` reuse on retries.

## Checkpoint 3 — Targeted Verification & Build Check
- **Status:** Complete
- **Verified:**
  - `scripts/verify-engine.ts`: All negotiation engine edge-case assertions passed (defensive mode, reversal/repeat penalties, repeated below-floor bluff penalty, 45s delay penalty, $5 min concession bounded by remaining gap, Round 6 3-condition rule overriding 3% rule, zero-round expiry Process Score = 0, Deal Score bounds).
  - `npx tsc --noEmit`: Passed with zero errors.
  - `npm.cmd run build`: Compiled and generated production build cleanly (`next build` exit code 0).

## Run Locally
1. Ensure `.env.local` contains `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL=http://localhost:3000`.
2. Start the development server:
   ```powershell
   npm.cmd run dev
   ```
   (Or `npm run dev` in bash/cmd; use `npm.cmd` in PowerShell if script execution policy restricts `npm.ps1`.)
3. Open `http://localhost:3000` in Chrome.
