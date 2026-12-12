import { NextResponse } from "next/server";
import {
  runProjectDesignAdvisor,
  type PrinterProfileContext,
} from "@/lib/ai";
import { getAuthenticatedUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import {
  DAILY_QUOTA_LIMIT,
  ProjectAdvisorInputSchema,
} from "@/lib/validators";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = ProjectAdvisorInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid project advisor request payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  let printers: PrinterProfileContext[] = [];
  try {
    const [printersResult, usageResult] = await Promise.all([
      pool.query<PrinterProfileContext>(
        `SELECT id, name, nozzle_mm, hotend_max_c, bed_max_c,
                build_x_mm, build_y_mm, build_z_mm, notes
         FROM printer_profiles
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [user.id]
      ),
      pool.query<{ request_count: number }>(
        `SELECT request_count
         FROM daily_usage
         WHERE user_id = $1 AND usage_date = CURRENT_DATE`,
        [user.id]
      ),
    ]);

    printers = printersResult.rows;
    const usedToday = usageResult.rows[0]?.request_count ?? 0;
    if (usedToday >= DAILY_QUOTA_LIMIT) {
      return NextResponse.json(
        {
          error: `Daily AI limit (${DAILY_QUOTA_LIMIT}/day) reached.`,
          remainingQuota: 0,
        },
        { status: 429 }
      );
    }
  } catch (error) {
    console.error("POST /api/advisor pre-check failed:", error);
    return NextResponse.json(
      { error: "Failed to load printer profiles or quota." },
      { status: 500 }
    );
  }

  let advisorResult: Awaited<ReturnType<typeof runProjectDesignAdvisor>>;
  try {
    advisorResult = await runProjectDesignAdvisor({
      ...parsed.data,
      printers,
    });
  } catch (error) {
    console.error("POST /api/advisor AI evaluation failed:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error &&
          error.message.includes("OPENROUTER_API_KEY")
            ? "OpenRouter API key is not configured on the server."
            : "AI project advisor failed. Please try again.",
      },
      { status: 502 }
    );
  }

  try {
    const quotaUpdate = await pool.query<{ request_count: number }>(
      `INSERT INTO daily_usage (user_id, usage_date, request_count)
       VALUES ($1, CURRENT_DATE, 1)
       ON CONFLICT (user_id, usage_date)
       DO UPDATE SET request_count = daily_usage.request_count + 1
       RETURNING request_count`,
      [user.id]
    );
    const updatedCount = quotaUpdate.rows[0]?.request_count ?? 1;
    const remainingQuota = Math.max(0, DAILY_QUOTA_LIMIT - updatedCount);

    return NextResponse.json({
      recommendation: advisorResult.recommendation,
      modelVersion: advisorResult.modelVersion,
      remainingQuota,
    });
  } catch (error) {
    console.error("POST /api/advisor quota update failed:", error);
    // Return recommendation cleanly even if quota increment logging hit a transient DB error
    return NextResponse.json({
      recommendation: advisorResult.recommendation,
      modelVersion: advisorResult.modelVersion,
      remainingQuota: null,
    });
  }
}
