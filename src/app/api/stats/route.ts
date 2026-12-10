import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import {
  DAILY_QUOTA_LIMIT,
  RISK_LEVELS,
  type RiskLevel,
} from "@/lib/validators";

export const runtime = "nodejs";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [summaryRes, usageRes, distRes, modesRes, feedbackRes] =
      await Promise.all([
        pool.query<{ total_analyses: number; avg_risk_score: number }>(
          `SELECT COUNT(*)::int AS total_analyses,
                  COALESCE(ROUND(AVG(risk_score))::int, 0) AS avg_risk_score
           FROM print_analyses
           WHERE user_id = $1`,
          [user.id]
        ),
        pool.query<{ daily_quota_used: number }>(
          `SELECT COALESCE(request_count, 0)::int AS daily_quota_used
           FROM daily_usage
           WHERE user_id = $1 AND usage_date = CURRENT_DATE`,
          [user.id]
        ),
        pool.query<{ level: RiskLevel; count: number }>(
          `SELECT risk_level AS level, COUNT(*)::int AS count
           FROM print_analyses
           WHERE user_id = $1
           GROUP BY risk_level`,
          [user.id]
        ),
        pool.query<{ mode: string; count: number }>(
          `SELECT fm->>'mode' AS mode, COUNT(*)::int AS count
           FROM print_analyses,
                jsonb_array_elements(failure_modes) AS fm
           WHERE user_id = $1
             AND fm->>'mode' IS NOT NULL
           GROUP BY fm->>'mode'
           ORDER BY count DESC, mode ASC
           LIMIT 5`,
          [user.id]
        ),
        pool.query<{ total_feedback_count: number; accurate_count: number }>(
          `SELECT COUNT(*)::int AS total_feedback_count,
                  COUNT(*) FILTER (WHERE was_accurate = true)::int AS accurate_count
           FROM analysis_feedback
           WHERE user_id = $1`,
          [user.id]
        ),
      ]);

    const totalAnalyses = summaryRes.rows[0]?.total_analyses ?? 0;
    const avgRiskScore = summaryRes.rows[0]?.avg_risk_score ?? 0;
    const dailyQuotaUsed = usageRes.rows[0]?.daily_quota_used ?? 0;

    const distMap = new Map<RiskLevel, number>(
      distRes.rows.map((row) => [row.level, row.count])
    );
    const riskDistribution = RISK_LEVELS.map((level) => ({
      level,
      count: distMap.get(level) ?? 0,
    }));

    const topFailureModes = modesRes.rows;

    const totalFeedbackCount =
      feedbackRes.rows[0]?.total_feedback_count ?? 0;
    const accurateCount = feedbackRes.rows[0]?.accurate_count ?? 0;
    const feedbackAccuracyPct =
      totalFeedbackCount > 0
        ? Math.round((accurateCount / totalFeedbackCount) * 100)
        : null;

    return NextResponse.json({
      totalAnalyses,
      avgRiskScore,
      dailyQuotaUsed,
      dailyQuotaLimit: DAILY_QUOTA_LIMIT,
      riskDistribution,
      topFailureModes,
      feedbackAccuracyPct,
      totalFeedbackCount,
    });
  } catch (error) {
    console.error("GET /api/stats failed:", error);
    return NextResponse.json(
      { error: "Failed to load dashboard statistics." },
      { status: 500 }
    );
  }
}
