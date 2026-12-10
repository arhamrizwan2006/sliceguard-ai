import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { mapAnalysisRow, type AnalysisRow } from "@/lib/mappers";
import { UuidSchema } from "@/lib/validators";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid analysis ID." }, { status: 400 });
  }

  try {
    const result = await pool.query<AnalysisRow>(
      `SELECT a.id, a.user_id, a.printer_id, p.name AS printer_name,
              a.file_name, a.filament_type, a.parsed_telemetry, a.photo_data_url,
              a.risk_score, a.risk_level, a.diagnosis_summary,
              a.failure_modes, a.slicer_fixes, a.model_version, a.created_at,
              f.id AS feedback_id,
              f.was_accurate AS feedback_was_accurate,
              f.actual_outcome AS feedback_actual_outcome,
              f.created_at AS feedback_created_at
       FROM print_analyses a
       LEFT JOIN printer_profiles p
         ON p.id = a.printer_id AND p.user_id = a.user_id
       LEFT JOIN analysis_feedback f
         ON f.analysis_id = a.id AND f.user_id = a.user_id
       WHERE a.id = $1 AND a.user_id = $2`,
      [id, user.id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Print analysis not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ analysis: mapAnalysisRow(result.rows[0]) });
  } catch (error) {
    console.error("GET /api/analyses/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch print analysis." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid analysis ID." }, { status: 400 });
  }

  try {
    const result = await pool.query<{ id: string }>(
      `DELETE FROM print_analyses
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [id, user.id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Print analysis not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true, id: result.rows[0].id });
  } catch (error) {
    console.error("DELETE /api/analyses/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete print analysis." },
      { status: 500 }
    );
  }
}
