import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { pool } from "@/lib/db";

export const runtime = "nodejs";

const UserIdSchema = z.string().trim().min(1).max(128);

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  const parsedId = UserIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
  }

  try {
    const userCheck = await pool.query<{ id: string; email: string }>(
      `SELECT id, email FROM "user" WHERE id = $1`,
      [parsedId.data]
    );
    if (userCheck.rowCount === 0) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    await pool.query(
      `INSERT INTO daily_usage (user_id, usage_date, request_count)
       VALUES ($1, CURRENT_DATE, 0)
       ON CONFLICT (user_id, usage_date)
       DO UPDATE SET request_count = 0`,
      [parsedId.data]
    );

    return NextResponse.json({
      ok: true,
      userId: parsedId.data,
      email: userCheck.rows[0].email,
      dailyQuotaUsed: 0,
    });
  } catch (error) {
    console.error("POST /api/admin/users/[id]/reset-quota failed:", error);
    return NextResponse.json(
      { error: "Failed to reset user daily quota." },
      { status: 500 }
    );
  }
}
