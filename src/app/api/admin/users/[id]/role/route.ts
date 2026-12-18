import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizeUserRole, requireAdmin } from "@/lib/admin";
import { pool } from "@/lib/db";

export const runtime = "nodejs";

const UserIdSchema = z.string().trim().min(1).max(128);
const RolePatchBodySchema = z
  .object({
    role: z.enum(["user", "admin"]).optional(),
  })
  .optional();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  const parsedId = UserIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
  }

  let requestedRole: "user" | "admin" | undefined;
  const rawText = await request.text().catch(() => "");
  if (rawText.trim().length > 0) {
    let jsonBody: unknown = null;
    try {
      jsonBody = JSON.parse(rawText);
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    const parsedBody = RolePatchBodySchema.safeParse(jsonBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: "Invalid role payload.", details: parsedBody.error.flatten() },
        { status: 400 }
      );
    }
    requestedRole = parsedBody.data?.role;
  }

  try {
    const existing = await pool.query<{
      id: string;
      role: string | null;
      email: string;
    }>(`SELECT id, role, email FROM "user" WHERE id = $1`, [parsedId.data]);

    if (existing.rowCount === 0) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const currentRole = normalizeUserRole(existing.rows[0].role);
    const nextRole = requestedRole ?? (currentRole === "admin" ? "user" : "admin");

    if (parsedId.data === gate.user.id && nextRole !== "admin") {
      return NextResponse.json(
        { error: "Administrators cannot demote their own account." },
        { status: 400 }
      );
    }

    const updated = await pool.query<{
      id: string;
      name: string | null;
      email: string;
      role: string;
    }>(
      `UPDATE "user"
       SET role = $2,
           "updatedAt" = NOW()
       WHERE id = $1
       RETURNING id, name, email, role`,
      [parsedId.data, nextRole]
    );

    const row = updated.rows[0];
    return NextResponse.json({
      ok: true,
      user: {
        id: row.id,
        name: row.name ?? "Unnamed User",
        email: row.email,
        role: normalizeUserRole(row.role),
      },
    });
  } catch (error) {
    console.error("PATCH /api/admin/users/[id]/role failed:", error);
    return NextResponse.json(
      { error: "Failed to update user role." },
      { status: 500 }
    );
  }
}
