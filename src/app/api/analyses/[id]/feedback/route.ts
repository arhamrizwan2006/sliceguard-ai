import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { mapFeedbackRow, type FeedbackRow } from "@/lib/mappers";
import { FeedbackInputSchema, UuidSchema } from "@/lib/validators";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid analysis ID." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = FeedbackInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid feedback payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const { wasAccurate, actualOutcome } = parsed.data;

  try {
    const ownershipResult = await pool.query<{ id: string }>(
      `SELECT id
       FROM print_analyses
       WHERE id = $1 AND user_id = $2`,
      [id, user.id]
    );

    if (ownershipResult.rowCount === 0) {
      return NextResponse.json(
        { error: "Print analysis not found." },
        { status: 404 }
      );
    }

    const upsertResult = await pool.query<FeedbackRow>(
      `INSERT INTO analysis_feedback (analysis_id, user_id, was_accurate, actual_outcome)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (analysis_id)
       DO UPDATE SET
         was_accurate = EXCLUDED.was_accurate,
         actual_outcome = EXCLUDED.actual_outcome
       WHERE analysis_feedback.user_id = $2
       RETURNING id, analysis_id, user_id, was_accurate, actual_outcome, created_at`,
      [id, user.id, wasAccurate, actualOutcome]
    );

    if (upsertResult.rowCount === 0) {
      return NextResponse.json(
        { error: "Print analysis not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      feedback: mapFeedbackRow(upsertResult.rows[0]),
    });
  } catch (error) {
    console.error("POST /api/analyses/[id]/feedback failed:", error);
    return NextResponse.json(
      { error: "Failed to save analysis feedback." },
      { status: 500 }
    );
  }
}
