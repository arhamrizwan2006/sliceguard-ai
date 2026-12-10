import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { computeCareerStats } from "@/lib/career-stats";
import { isValidCurrency, type CurrencyCode } from "@/lib/currency";
import { pool } from "@/lib/db";
import {
  expireSessionInTx,
  type RoundRow,
  type SessionRow,
} from "@/lib/session-helpers";

export const runtime = "nodejs";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.emailVerified !== true) {
    return NextResponse.json(
      { error: "Email verification required.", code: "EMAIL_NOT_VERIFIED" },
      { status: 403 }
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const now = new Date();

    // Expire ONLY timed_challenge sessions whose expires_at has passed
    const expiredCandidates = await client.query<SessionRow>(
      `SELECT ns.*, s.name AS scenario_name, s.listing_title, s.condition,
              s.description, s.persona, s.config,
              s.asking_price_pkr, s.floor_price_pkr, s.display_prices, s.category,
              s.defects, s.missing_accessories, s.image_urls, s.seller_name, s.seller_joined
       FROM negotiation_sessions ns
       JOIN scenarios s ON s.id = ns.scenario_id
       WHERE ns.user_id = $1
         AND ns.status = 'active'
         AND ns.timed_challenge = TRUE
         AND ns.expires_at <= $2
       FOR UPDATE OF ns`,
      [user.id, now.toISOString()]
    );

    for (const candidate of expiredCandidates.rows) {
      const roundsRes = await client.query<RoundRow>(
        `SELECT * FROM rounds WHERE session_id = $1 ORDER BY round_number ASC`,
        [candidate.id]
      );
      await expireSessionInTx(client, candidate, roundsRes.rows, now);
    }

    const historyRes = await client.query<{
      id: string;
      scenario_id: string;
      status: string;
      list_price: number;
      current_ask: number;
      patience: number;
      current_round: number;
      max_rounds: number;
      started_at: Date;
      expires_at: Date;
      ended_at: Date | null;
      final_offer: number | null;
      deal_score: number | null;
      process_score: number | null;
      timed_challenge: boolean;
      display_currency: string;
      fx_rate_snapshot: Record<string, number> | null;
      listing_title: string;
      persona: string;
      condition: string;
    }>(
      `SELECT ns.id, ns.scenario_id, ns.status, ns.list_price, ns.current_ask,
              ns.patience, ns.current_round, ns.max_rounds, ns.started_at,
              ns.expires_at, ns.ended_at, ns.final_offer, ns.deal_score,
              ns.process_score, ns.timed_challenge, ns.display_currency,
              ns.fx_rate_snapshot, s.listing_title, s.persona, s.condition
       FROM negotiation_sessions ns
       JOIN scenarios s ON s.id = ns.scenario_id
       WHERE ns.user_id = $1
       ORDER BY ns.started_at DESC
       LIMIT 100`,
      [user.id]
    );

    const prefRes = await pool.query<{ currency: string | null }>(
      `SELECT currency FROM "user" WHERE id = $1`,
      [user.id]
    );
    const activeCurrency: CurrencyCode = isValidCurrency(
      prefRes.rows[0]?.currency
    )
      ? prefRes.rows[0].currency!
      : "PKR";

    const tacticRes = await client.query<{ tactic: string; count: number }>(
      `SELECT r.tactic, COUNT(*)::int AS count
       FROM rounds r
       JOIN negotiation_sessions ns ON ns.id = r.session_id
       WHERE ns.user_id = $1
         AND ns.status <> 'active'
         AND r.tactic <> 'none'
       GROUP BY r.tactic
       ORDER BY count DESC`,
      [user.id]
    );

    const careerStats = computeCareerStats(
      historyRes.rows,
      tacticRes.rows,
      activeCurrency
    );

    await client.query("COMMIT");

    const sessions = historyRes.rows.map((row) => ({
      id: row.id,
      scenarioId: row.scenario_id,
      status: row.status,
      timedChallenge: Boolean(row.timed_challenge),
      displayCurrency: row.display_currency,
      fxRateSnapshot: row.fx_rate_snapshot ?? {},
      listPrice: row.list_price,
      currentAsk: row.current_ask,
      patience: row.patience,
      currentRound: row.current_round,
      maxRounds: row.max_rounds,
      startedAt: new Date(row.started_at).toISOString(),
      expiresAt: new Date(row.expires_at).toISOString(),
      endedAt: row.ended_at ? new Date(row.ended_at).toISOString() : null,
      finalOffer: row.status !== "active" ? row.final_offer : null,
      dealScore: row.status === "deal" ? row.deal_score : null,
      processScore:
        row.status === "walked_away" || row.status === "expired"
          ? row.process_score
          : null,
      listingTitle: row.listing_title,
      persona: row.persona,
      condition: row.condition,
    }));

    return NextResponse.json({ sessions, careerStats });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("GET /api/history failed:", error);
    return NextResponse.json(
      { error: "Failed to load session history." },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
