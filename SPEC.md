# HaggleLab — Product & Technical Specification

**Status:** Frozen MVP specification  
**Product:** HaggleLab  
**MVP category:** Used Phones

## 1. Product Overview

HaggleLab is a negotiation-practice web application. A user negotiates with an adaptive AI seller in a simulated used-phone marketplace.

The seller has hidden negotiation parameters, remembers the buyer's previous offers and tactics, and responds according to deterministic server-side rules.

The experience should feel like a polished SaaS product, not a generic chatbot or CRUD application.

### MVP goals

- Let users register and log in.
- Let users choose one of three seller scenarios.
- Run a timed negotiation with a maximum of six buyer turns.
- Support offers and negotiation tactics.
- Adapt seller concessions and patience based on buyer behavior.
- End with a deal, seller walk-away, or session expiry.
- Reveal hidden seller parameters after the session.
- Provide an explainable score and feedback.
- Save session history for the authenticated user.

### Out of scope

- Multiplayer negotiations.
- External LLM API dependency.
- Multiple product categories.
- Real marketplace listings or price valuations.
- Phone inspection or defect-discovery mechanics.
- Separate negotiation engines for individual personas.

## 2. Technology Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Better Auth with email/password authentication
- Neon PostgreSQL
- Standard Node.js `pg` package and `Pool`
- Plain SQL for application tables
- GitHub private repository
- Vercel deployment

### Architecture constraints

- Use the Node.js runtime for database-backed routes. Do not use the Edge runtime for these routes.
- Use Neon's pooled PostgreSQL connection string.
- Use `import { Pool } from "pg"`.
- Do not add Prisma or Drizzle.
- Better Auth owns and migrates its own authentication tables.
- Application tables are created separately using `schema.sql`.
- Run the Better Auth migration using the current documented CLI command: `npx auth@latest migrate`. Verify the command against the installed Better Auth version.
- Keep database credentials and authentication secrets server-side.
- Use `.env.local` locally and configure production environment variables in Vercel.
- Never commit `.env.local`.
- Do not put a GitHub personal access token in project environment variables or expose it to Antigravity.

## 3. Seller Scenarios

All three scenarios use the same negotiation engine. Their differences are configuration presets, not separate implementations.

| Persona             | Listing                   | Condition                         | Listing price |
| ------------------- | ------------------------- | --------------------------------- | ------------- |
| Urgent Student      | Used iPhone 14            | Light scratches                   | $450          |
| Stubborn Shopkeeper | Used Samsung Galaxy S23   | Excellent condition, box included | $600          |
| Reseller Shark      | Refurbished iPhone 15 Pro | Refurbished                       | $780          |

These are illustrative application prices, not real-world market valuations.

### Hidden persona configuration

| Persona             | Reservation price band  | Base flexibility |
| ------------------- | ----------------------- | ---------------- |
| Urgent Student      | 72–77% of listing price | 0.36             |
| Stubborn Shopkeeper | 78–83% of listing price | 0.24             |
| Reseller Shark      | 84–89% of listing price | 0.18             |

At session creation:

1. Generate a random reservation price within the persona's configured band.
2. Round the generated price to a whole dollar.
3. Generate flexibility with ±10% relative jitter around the persona's base flexibility.
4. Persist all generated values. Never regenerate them during subsequent requests.

The reservation price and flexibility are hidden while the session is active.

## 4. Money Representation

All money is stored as integer cents.

Examples:

- $450 = `45000`
- $600 = `60000`
- $780 = `78000`
- $5 minimum concession = `500`

All listing prices, reservation prices, buyer offers, and seller counteroffers must be whole-dollar amounts. Validate that submitted offer amounts are positive whole dollars.

Do not use floating-point values for stored money or monetary comparisons.

Use integer arithmetic where possible. Convert to decimal ratios only for calculations such as percentages and scoring.

## 5. Negotiation Session State

Each session stores:

- `P_list`: listing price.
- `P_min`: hidden seller reservation price.
- `P_ask`: current seller asking price.
- `H`: seller patience, initially 100.
- `r`: seller flexibility.
- `current_round`: initially 0 (represents the number of successfully processed buyer turns, not the next round number).
- `max_rounds`: 6.
- `started_at`: server-generated session start time.
- `expires_at`: server-generated deadline, four minutes after start.
- `last_turn_at`: timestamp of the last successfully processed buyer turn.
- `status`: active, deal, walked_away, or expired.

The server owns all of these values. The browser must never be trusted to supply or update hidden session state.

### Session deadline

A session has one total deadline of four minutes.

The browser may display the remaining total time, but the server independently checks `expires_at` on every request.

There is no separate 45-second countdown displayed in the UI.

### Response-delay penalty

For each buyer turn:

- On Round 1, measure elapsed time from `started_at`.
- On Rounds 2–6, measure elapsed time from `last_turn_at`.
- If elapsed time is greater than 45,000 milliseconds, deduct 3 patience.
- Apply this penalty at most once for that processed turn.
- Update `last_turn_at` after each successfully processed turn.

This is separate from the four-minute session deadline.

## 6. Offer Validation and Classification

Let:

- `O` = current buyer offer.
- `P_min` = hidden reservation price.
- `P_ask` = current seller ask.
- `G = max(0, P_ask - P_min)`.

Reject malformed, non-positive, non-integer, or non-whole-dollar offers.

### Immediate acceptance

If `O >= P_ask`, accept the offer immediately.

The seller must never accept an offer below `P_min`.

### Zero-gap case

If `G = 0`, accept any offer where `O >= P_min`.

### Strong offer

A strong offer satisfies:

`O >= P_min + 0.70 * G`

- If the offer is within 3% of the current ask, accept it (except on Round 6, where Section 12 governs all below-ask acceptances).
- Otherwise, make a seller concession using the concession formula.
- Deduct 5 patience.

Within 3% means:

`(P_ask - O) / P_ask <= 0.03`

Only evaluate this ratio when `P_ask > 0`.

### Reasonable offer

A reasonable offer satisfies:

`P_min <= O < P_min + 0.70 * G`

- Make a seller concession using the concession formula.
- Deduct 10 patience.

### Low offer

A low offer satisfies:

`0.82 * P_min <= O < P_min`

- Do not concede.
- Make a firm counter-response.
- Deduct 15 patience.

### Extremely low offer

An extremely low offer satisfies:

`O < 0.82 * P_min`

- Do not concede.
- Reject the offer.
- Deduct 30 patience.
- Activate defensive mode.

### Defensive mode

After an extremely low offer, reduce flexibility multiplicatively:

`r_new = 0.85 * r_old`

This reduction remains in effect for the rest of the session.

### Above-ask offers

Offers at or above the current ask are accepted immediately, provided they also satisfy the reservation-price floor.

## 7. Reversals and Repeated Offers

Reversal and repeated-offer handling takes precedence over normal offer classification.

### Reversal

A reversal occurs when the new offer is lower than the previous buyer offer.

Calculate:

`drop_ratio = (previous_offer - current_offer) / previous_offer`

- Drop of 10% or less: deduct 5 patience.
- Drop greater than 10%: deduct 12 patience.
- No seller concession.
- No tactic bonus.
- Do not also apply the low/extremely-low classification penalty for the same reversal event.

### Repeated identical offer

If the buyer submits the exact same offer as the previous turn:

- Deduct 15 patience.
- Give no seller concession.
- Do not award a tactic bonus.
- Do not also apply a low/extremely-low classification penalty for the same repeated-offer event.

All patience deductions are clamped so patience never falls below zero.

## 8. Movement Multiplier

Let:

- `G_init = P_list - P_min`
- `inc = O_current - O_previous`

For the first buyer offer, movement multiplier is `1.00`.

For subsequent eligible offers:

| Buyer movement                         | Multiplier |
| -------------------------------------- | ---------- |
| `inc >= 0.15 * G_init`                 | 1.20       |
| `0.05 * G_init <= inc < 0.15 * G_init` | 1.00       |
| `0 < inc < 0.05 * G_init`              | 0.75       |
| `inc <= 0`                             | 0          |

Movement is measured against the previous buyer offer, not the previous seller counteroffer.

Reversals and repeated offers are handled separately and cannot produce concessions.

## 9. Negotiation Tactics

The API accepts exactly four tactic keys:

- `none`
- `justify_value`
- `split_difference`
- `walk_away_bluff`

### none

Neutral tactic. Multiplier: `1.00`.

### justify_value

Appropriate only on Rounds 1–3 when the offer is classified as reasonable or strong.

- Appropriate multiplier: `1.15`.
- Otherwise neutral: `1.00`.

### split_difference

Appropriate when:

`O >= 0.85 * P_ask`

- Appropriate multiplier: `1.15`.
- Otherwise neutral: `1.00`.

### walk_away_bluff

Appropriate on Rounds 4–6 when:

`O >= P_min`

- Appropriate multiplier: `1.15`.
- Otherwise, the first below-floor use is neutral.
- Any subsequent below-floor use of this tactic in the same session deducts 20 patience.

A below-floor bluff does not create a concession.

### Consecutive tactic repetition

Using the same non-`none` tactic on two consecutive rounds reduces the tactic multiplier to `0.85` on the repeated turn.

This rule applies even if the tactic would otherwise be appropriate.

### Tactic restrictions

- Tactics never directly change hidden prices or guarantee acceptance.
- Reversals and repeated identical offers receive no tactic bonus.
- Tactic penalties and ordinary offer-event penalties may stack when they represent separate events.
- Apply each individual penalty only once.
- Clamp patience at zero.

For scoring, a tactic turn is appropriate only when its stated conditions are met, the turn is not a reversal or repeated identical offer, and it is not a consecutive tactic repeat.

## 10. Seller Concession Formula

Only eligible strong and reasonable offers may trigger a concession.

Let:

- `G = P_ask - P_min`
- `r` = current seller flexibility
- `m_movement` = movement multiplier
- `m_tactic` = tactic multiplier

Calculate:

`k = min(0.65, r * m_movement * m_tactic)`

Round concessions to whole dollars:

`rounded_concession = round((G * k) / 100) * 100`

Then:

`delta = min(G, max(500, rounded_concession))`

Finally:

`P_ask_new = P_ask - delta`

Requirements:

- The minimum concession is $5 when the remaining gap permits it.
- If the remaining gap is less than $5, concession is limited to the remaining gap.
- The seller ask must never fall below `P_min`.
- The total concession multiplier is capped at `0.65`.
- Do not execute this formula for reversals, repeated offers, low offers, extremely low offers, or offers with a zero movement multiplier.

## 11. Patience and Session Endings

Patience starts at 100 and cannot go below zero.

Apply the relevant penalties:

| Event                                | Patience change |
| ------------------------------------ | --------------- |
| Strong offer                         | -5              |
| Reasonable offer                     | -10             |
| Low offer                            | -15             |
| Extremely low offer                  | -30             |
| Reversal up to 10%                   | -5              |
| Reversal over 10%                    | -12             |
| Repeated identical offer             | -15             |
| Repeated below-floor walk-away bluff | -20             |
| Response delay over 45 seconds       | -3              |

Separate event penalties may stack. Do not apply multiple classification penalties to one reversal or repeated-offer event.

If patience reaches zero, the seller walks away.

A session also ends when:

- A deal is accepted.
- The seller walks away.
- The four-minute deadline expires.
- The sixth buyer turn is processed without a deal.

Use terminal statuses: `deal`, `walked_away`, and `expired`.

## 12. Round 6 Final Acceptance Rule

On the sixth buyer turn, the seller may accept below the current ask only if all three conditions are true:

1. `O >= P_min`
2. `H >= 15`
3. `O >= P_ask - 0.05 * (P_ask - P_min)`

If all three conditions are met, accept the offer.

If they are not all met, the seller walks away after the final turn.

The seller must never accept below `P_min`.

This rule is evaluated on Round 6 and does not replace immediate acceptance of an offer at or above `P_ask`.

On Round 6, these three conditions govern all below-ask acceptances (the 3% strong-offer rule does not bypass them).

## 13. Scoring

### Successful deal score

Only completed deals receive a Deal Score.

Total score is out of 100:

- Deal Quality: 70 points.
- Rapport: 15 points.
- Efficiency: 15 points.

#### Deal Quality

`S_quality = 70 * clamp((P_list - P_final) / (P_list - P_min), 0, 1)`

`P_final` is the accepted buyer offer.

#### Rapport

`S_rapport = 15 * (H_final / 100)`

#### Efficiency

Let:

- `R` = buyer turn on which the deal closed.
- `t_remaining` = server-calculated seconds remaining at deal completion.
- Total session duration = 240 seconds.

`S_efficiency = clamp(15 * (0.6 * ((7 - R) / 6) + 0.4 * (t_remaining / 240)), 0, 15)`

Clamp time remaining between 0 and 240 seconds.

#### Final Deal Score

`Deal Score = round(clamp(S_quality + S_rapport + S_efficiency, 0, 100))`

### Failed negotiation Process Score

Only `walked_away` and `expired` sessions receive a Process Score.

Do not display a Deal Score for failed sessions. Their result headline is **No Deal**.

If `current_round === 0`, Process Score is `0`. (`current_round` represents the number of successfully processed buyer turns, not the next round number.)

Otherwise:

#### Offer Progression — 50 points

Let `O_max` be the highest buyer offer submitted during the session.

`S_progress = 50 * clamp((O_max - 0.70 * P_min) / (0.30 * P_min), 0, 1)`

#### Patience Management — 30 points

`S_patience = 30 * (H_final / 100)`

#### Tactic Quality — 20 points

If the user used no non-`none` tactics, award 10 points.

Otherwise:

`S_tactic = 20 * (appropriate_tactic_turns / non_none_tactic_turns)`

Clamp the ratio between 0 and 1.

#### Expiration penalty

If `status === 'expired'`, subtract 25 points.

#### Final Process Score

`Process Score = round(clamp(S_progress + S_patience + S_tactic - expiry_penalty, 0, 100))`

Do not include turn efficiency in failed-session scoring.

Reveal the reservation price and other hidden seller parameters only after the session has ended.

## 14. Database Schema

Better Auth creates and manages its own authentication tables. Run its migration before creating the application tables.

The Better Auth user table is referenced as `"user"`; verify its actual generated ID type and table name before running the application schema.

Use `INTEGER` for all money fields because the MVP uses small integer-cent amounts.

### scenarios

- `id TEXT PRIMARY KEY`
- `name TEXT NOT NULL`
- `listing_title TEXT NOT NULL`
- `condition TEXT NOT NULL`
- `description TEXT NOT NULL`
- `persona TEXT NOT NULL`
- `config JSONB NOT NULL`
- `active BOOLEAN NOT NULL DEFAULT TRUE`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

### negotiation_sessions

- `id UUID PRIMARY KEY`
- `user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE`
- `scenario_id TEXT NOT NULL REFERENCES scenarios(id)`
- `status TEXT NOT NULL`
- `list_price INTEGER NOT NULL`
- `reservation_price INTEGER NOT NULL`
- `current_ask INTEGER NOT NULL`
- `flexibility_bps INTEGER NOT NULL`
- `patience INTEGER NOT NULL DEFAULT 100`
- `max_rounds INTEGER NOT NULL DEFAULT 6`
- `current_round INTEGER NOT NULL DEFAULT 0`
- `started_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `expires_at TIMESTAMPTZ NOT NULL`
- `last_turn_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `ended_at TIMESTAMPTZ`
- `final_offer INTEGER`
- `deal_score INTEGER`
- `process_score INTEGER`
- `final_result JSONB`

Constraints:

- `reservation_price > 0`
- `reservation_price < list_price`
- `current_ask >= reservation_price`
- `list_price > 0`
- `patience BETWEEN 0 AND 100`
- `current_round BETWEEN 0 AND 6`
- `max_rounds = 6`
- `status IN ('active', 'deal', 'walked_away', 'expired')`

Store flexibility as integer basis points to avoid relying on PostgreSQL NUMERIC parsing in JavaScript. For example, `3600` represents `0.36`.

### rounds

- `id UUID PRIMARY KEY`
- `session_id UUID NOT NULL REFERENCES negotiation_sessions(id) ON DELETE CASCADE`
- `round_number INTEGER NOT NULL`
- `request_id UUID NOT NULL`
- `offer_amount INTEGER NOT NULL`
- `tactic TEXT NOT NULL`
- `classification TEXT NOT NULL`
- `seller_response TEXT NOT NULL`
- `counteroffer INTEGER`
- `patience_after INTEGER NOT NULL`
- `ask_after INTEGER NOT NULL`
- `event_flags JSONB NOT NULL DEFAULT '{}'`
- `response_json JSONB NOT NULL`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

Constraints:

- `round_number BETWEEN 1 AND 6`
- `offer_amount > 0`
- `offer_amount % 100 = 0`
- `tactic IN ('none', 'justify_value', 'split_difference', 'walk_away_bluff')`
- `UNIQUE(session_id, round_number)`
- `UNIQUE(session_id, request_id)`

### Indexes

- `negotiation_sessions(user_id, started_at DESC)`
- `rounds(session_id, round_number)`
- `scenarios(active)`

The `UNIQUE(session_id, request_id)` constraint prevents the same request UUID from being processed more than once within a session.

## 15. API Routes

All session and offer routes require authentication.

### `GET /api/scenarios`

Returns active public scenario information.

Never return hidden reservation prices or generated session parameters.

### `POST /api/sessions`

Input:

- `scenarioId`

Server actions:

- Verify the authenticated user.
- Validate that the scenario exists and is active.
- Generate hidden seller state.
- Create a session with a four-minute deadline.
- Return only public session data.

### `GET /api/sessions/[id]`

- Verify authentication.
- Verify session ownership.
- Return public session state and negotiation history.
- Hide reservation price and other hidden parameters while active.
- Reveal result data after the session ends.

### `POST /api/sessions/[id]/offer`

Input:

- `offerAmount`
- `tactic`
- `requestId`

Server actions:

- Verify authentication and ownership.
- Validate the input.
- Lock the session row.
- Check for an already-processed request UUID.
- Check session status and deadline.
- Apply response-delay rules.
- Load offer history.
- Process reversal/repeated-offer rules.
- Classify the offer.
- Apply tactic and movement rules.
- Calculate seller response and patience.
- Apply the final-round rule when appropriate.
- Save the round and updated session state atomically.
- Return the public response.

Never accept client-supplied `userId`, `P_min`, `P_ask`, patience, flexibility, score, or round number.

### `GET /api/history`

Returns only the authenticated user's sessions and results.

### Better Auth

Use the Better Auth catch-all route:

`/api/auth/[...all]`

Use Better Auth's server-side session APIs to derive the authenticated user ID.

## 16. Transaction Safety and Idempotency

Every offer submission must be processed in one PostgreSQL transaction using a checked-out `PoolClient`.

Do not split transaction statements across independent `pool.query()` calls.

Transaction sequence:

1. `BEGIN`.
2. Select the session using `SELECT ... FOR UPDATE`, checking both session ID and authenticated user ID.
3. Check whether the request UUID has already been processed for this session.
4. If it exists, return the saved response without processing another turn.
5. Check that the session is active and has not expired.
6. Validate and process the offer.
7. Insert the round, including its persisted public `response_json`.
8. Update the session.
9. `COMMIT`.
10. Release the client in `finally`.

On errors, roll back before releasing the client.

The duplicate-request check must happen before terminal-state rejection so a network retry can receive its original saved response even if the session has since ended.

The browser generates one UUID per offer action and reuses that UUID if it retries the same request. A new buyer action must use a new UUID.

Row locking serializes simultaneous offer requests for the same session.

## 17. Security Requirements

- All hidden negotiation state stays on the server.
- All negotiation calculations run on the server.
- Validate every request on the server.
- Derive user identity from the authenticated Better Auth session.
- Verify ownership on every session read and write.
- Never expose `P_min` while a session is active.
- Enforce the four-minute deadline server-side.
- Use atomic transactions for offer processing.
- Use idempotency keys to prevent duplicate turns.
- Keep secrets and database URLs server-side.
- Use secure authentication cookie settings.
- Add sensible rate limiting to authentication and offer endpoints.
- Do not trust browser timers or client-calculated scores.

## 18. User Interface

The product has three main screens.

### Screen 1: Landing and Scenario Selection

- Clear HaggleLab branding.
- Short explanation of the negotiation simulator.
- Three scenario cards.
- Each card displays the product, condition, seller persona, and listing price.
- Start negotiation action.
- Sign in/register entry points.

### Screen 2: Negotiation Arena

Display:

- Product and listing details.
- Seller persona and conversation.
- Current seller asking price.
- Buyer offer input.
- Four tactic choices.
- Remaining total session time.
- Patience indicator.
- Current round and maximum of six turns.
- Clear offer submission state and seller response.

Do not reveal hidden reservation price or flexibility during an active negotiation.

### Screen 3: Results and Session History

For completed deals:

- Deal result.
- Final accepted price.
- Deal Score.
- Deal Quality, Rapport, and Efficiency breakdown.
- Revealed reservation price.
- Explainable feedback.

For failed negotiations:

- No Deal result.
- Process Score.
- Offer Progression, Patience Management, and Tactic Quality breakdown.
- Expiration penalty where applicable.
- Revealed reservation price.
- Explainable feedback.

Include a history view showing the user's previous sessions and results.

Authentication may use a dedicated route or a modal.

## 19. Implementation Workflow

Use one controlled build plan with three internal checkpoints (maintaining `BUILD_STATUS.md`).

### Checkpoint 1 — Foundation and Engine

- Set up Next.js, TypeScript, and Tailwind.
- Configure Better Auth.
- Configure Neon and standard `pg`.
- Create application SQL schema and seed scenarios.
- Implement server-side negotiation engine.
- Implement API routes and transaction safety.
- Add unit tests for negotiation rules.

### Checkpoint 2 — UI and Integration

- Build the three main screens.
- Connect authentication and API routes.
- Implement offer submission, tactics, timer, patience display, and seller responses.
- Implement results and history.
- Keep all hidden state server-side.

### Checkpoint 3 — Verification and Polish

- Test registration and login.
- Test a complete successful deal.
- Test seller walk-away.
- Test expiry.
- Test Round 6 acceptance conditions.
- Test repeated offers and reversals.
- Test tactic eligibility and penalties.
- Test duplicate request retries and simultaneous requests.
- Test session ownership and hidden-state protection.
- Verify persistence after refresh and re-login.
- Fix responsive layout and production issues.

Before deployment, complete a local vertical-slice test:

**Register → Login → Start Scenario → Submit Offer → Seller Response → Result → History**

Push the verified project to GitHub and deploy to Vercel. Configure production environment variables in Vercel.

## 20. Acceptance Criteria

The MVP is ready when:

1. A user can register and log in.
2. A user can select any of the three scenarios.
3. A session is created with persistent hidden seller state.
4. The browser cannot change seller state or scores.
5. Offers are validated and processed according to this specification.
6. All money values remain whole-dollar amounts stored as integer cents.
7. The seller remembers previous offers and tactics.
8. The session ends correctly on deal, walk-away, sixth turn, or expiry.
9. Round 6 follows all three final acceptance conditions.
10. Deal and Process Scores match their specified formulas.
11. Hidden seller parameters are revealed only after session completion.
12. A user can view their own session history.
13. Duplicate requests do not create duplicate rounds.
14. Simultaneous requests cannot corrupt session state.
15. The app works locally and on Vercel with persistent Neon data.
