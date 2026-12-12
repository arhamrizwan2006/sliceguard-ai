import { NextResponse } from "next/server";
import { z } from "zod";
import { runPrintPreflightAudit, type PrinterProfileContext } from "@/lib/ai";
import { getAuthenticatedUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { mapAnalysisRow, type AnalysisRow } from "@/lib/mappers";
import {
  CreateAnalysisInputSchema,
  DAILY_QUOTA_LIMIT,
  RiskLevelSchema,
} from "@/lib/validators";

export const runtime = "nodejs";
export const maxDuration = 60;

const ListAnalysesQuerySchema = z.object({
  search: z.string().max(160).optional().default(""),
  riskLevel: z.union([RiskLevelSchema, z.literal("")]).optional().default(""),
  sort: z.enum(["newest", "risk_desc"]).optional().default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

function escapeLikePattern(input: string): string {
  return input.replace(/[\\%_]/g, "\\$&");
}

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const parsedQuery = ListAnalysesQuerySchema.safeParse({
    search: searchParams.get("search") ?? "",
    riskLevel: searchParams.get("riskLevel") ?? "",
    sort: searchParams.get("sort") ?? "newest",
    page: searchParams.get("page") ?? "1",
    limit: searchParams.get("limit") ?? "10",
  });

  if (!parsedQuery.success) {
    return NextResponse.json(
      {
        error: "Invalid query parameters.",
        details: parsedQuery.error.flatten(),
      },
      { status: 400 }
    );
  }

  const { search, riskLevel, sort, page, limit } = parsedQuery.data;
  const trimmedSearch = search.trim();
  const orderBySql =
    sort === "risk_desc"
      ? "a.risk_score DESC, a.created_at DESC"
      : "a.created_at DESC";

  const conditions: string[] = ["a.user_id = $1"];
  const params: unknown[] = [user.id];

  if (trimmedSearch.length > 0) {
    params.push(`%${escapeLikePattern(trimmedSearch)}%`);
    const pIdx = params.length;
    conditions.push(
      `(a.file_name ILIKE $${pIdx} ESCAPE '\\' OR a.diagnosis_summary ILIKE $${pIdx} ESCAPE '\\' OR a.filament_type ILIKE $${pIdx} ESCAPE '\\')`
    );
  }

  if (riskLevel !== "") {
    params.push(riskLevel);
    conditions.push(`a.risk_level = $${params.length}`);
  }

  const whereSql = conditions.join(" AND ");

  try {
    const countResult = await pool.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total
       FROM print_analyses a
       WHERE ${whereSql}`,
      params
    );

    const total = countResult.rows[0]?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;

    const listParams = [...params, limit, offset];
    const limitParam = listParams.length - 1;
    const offsetParam = listParams.length;

    const itemsResult = await pool.query<AnalysisRow>(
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
       WHERE ${whereSql}
       ORDER BY ${orderBySql}
       LIMIT $${limitParam} OFFSET $${offsetParam}`,
      listParams
    );

    return NextResponse.json({
      items: itemsResult.rows.map(mapAnalysisRow),
      total,
      page,
      totalPages,
    });
  } catch (error) {
    console.error("GET /api/analyses failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch print analyses." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = CreateAnalysisInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid analysis request payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const { fileName, filamentType, printerId, telemetry, photoDataUrl } =
    parsed.data;

  let printer: PrinterProfileContext | null = null;

  try {
    if (printerId !== null) {
      const printerResult = await pool.query<PrinterProfileContext>(
        `SELECT id, name, nozzle_mm, hotend_max_c, bed_max_c,
                build_x_mm, build_y_mm, build_z_mm, notes
         FROM printer_profiles
         WHERE id = $1 AND user_id = $2`,
        [printerId, user.id]
      );

      if (printerResult.rowCount === 0) {
        return NextResponse.json(
          { error: "Printer profile not found." },
          { status: 404 }
        );
      }

      printer = printerResult.rows[0];
    }

    const usageResult = await pool.query<{ request_count: number }>(
      `SELECT request_count
       FROM daily_usage
       WHERE user_id = $1 AND usage_date = CURRENT_DATE`,
      [user.id]
    );

    const usedToday = usageResult.rows[0]?.request_count ?? 0;
    if (usedToday >= DAILY_QUOTA_LIMIT) {
      return NextResponse.json(
        {
          error: `Daily analysis limit (${DAILY_QUOTA_LIMIT}/day) reached.`,
          remainingQuota: 0,
        },
        { status: 429 }
      );
    }
  } catch (error) {
    console.error("POST /api/analyses pre-check failed:", error);
    return NextResponse.json(
      { error: "Failed to verify printer profile or quota." },
      { status: 500 }
    );
  }

  let auditResult: Awaited<ReturnType<typeof runPrintPreflightAudit>>;
  try {
    auditResult = await runPrintPreflightAudit({
      userId: user.id,
      fileName,
      filamentType,
      telemetry,
      printer,
      photoDataUrl,
    });
  } catch (error) {
    console.error("POST /api/analyses AI audit failed:", error);
    return NextResponse.json(
      { error: "AI pre-flight audit failed. Please try again." },
      { status: 502 }
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const insertResult = await client.query<AnalysisRow>(
      `INSERT INTO print_analyses (
         user_id, printer_id, file_name, filament_type, parsed_telemetry,
         photo_data_url, risk_score, risk_level, diagnosis_summary,
         failure_modes, slicer_fixes, model_version
       )
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10::jsonb, $11::jsonb, $12)
       RETURNING id, user_id, printer_id, file_name, filament_type,
                 parsed_telemetry, photo_data_url, risk_score, risk_level,
                 diagnosis_summary, failure_modes, slicer_fixes, model_version, created_at`,
      [
        user.id,
        printerId,
        fileName,
        filamentType,
        JSON.stringify(telemetry),
        photoDataUrl,
        auditResult.audit.riskScore,
        auditResult.audit.riskLevel,
        auditResult.audit.diagnosisSummary,
        JSON.stringify(auditResult.audit.failureModes),
        JSON.stringify(auditResult.audit.slicerFixes),
        auditResult.modelVersion,
      ]
    );

    const quotaUpdate = await client.query<{ request_count: number }>(
      `INSERT INTO daily_usage (user_id, usage_date, request_count)
       VALUES ($1, CURRENT_DATE, 1)
       ON CONFLICT (user_id, usage_date)
       DO UPDATE SET request_count = daily_usage.request_count + 1
       RETURNING request_count`,
      [user.id]
    );

    await client.query("COMMIT");

    const insertedRow: AnalysisRow = {
      ...insertResult.rows[0],
      printer_name: printer?.name ?? null,
    };
    const updatedCount = quotaUpdate.rows[0]?.request_count ?? 1;
    const remainingQuota = Math.max(0, DAILY_QUOTA_LIMIT - updatedCount);

    return NextResponse.json(
      {
        analysis: mapAnalysisRow(insertedRow),
        remainingQuota,
      },
      { status: 201 }
    );
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("POST /api/analyses save failed:", error);
    return NextResponse.json(
      { error: "Failed to save print analysis." },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
