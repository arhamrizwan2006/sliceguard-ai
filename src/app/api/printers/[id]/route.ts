import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { mapPrinterRow, type PrinterRow } from "@/lib/mappers";
import { PrinterPatchSchema, UuidSchema } from "@/lib/validators";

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
    return NextResponse.json({ error: "Invalid printer ID." }, { status: 400 });
  }

  try {
    const result = await pool.query<PrinterRow>(
      `SELECT id, user_id, name, nozzle_mm, hotend_max_c, bed_max_c,
              build_x_mm, build_y_mm, build_z_mm, notes, created_at
       FROM printer_profiles
       WHERE id = $1 AND user_id = $2`,
      [id, user.id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Printer profile not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ printer: mapPrinterRow(result.rows[0]) });
  } catch (error) {
    console.error("GET /api/printers/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to load printer profile." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid printer ID." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = PrinterPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid printer update payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const columnMap: Record<keyof typeof parsed.data, string> = {
    name: "name",
    nozzleMm: "nozzle_mm",
    hotendMaxC: "hotend_max_c",
    bedMaxC: "bed_max_c",
    buildXMm: "build_x_mm",
    buildYMm: "build_y_mm",
    buildZMm: "build_z_mm",
    notes: "notes",
  };

  const setClauses: string[] = [];
  const values: unknown[] = [id, user.id];

  for (const [key, value] of Object.entries(parsed.data)) {
    if (value !== undefined) {
      const column = columnMap[key as keyof typeof parsed.data];
      values.push(value);
      setClauses.push(`${column} = $${values.length}`);
    }
  }

  try {
    const result = await pool.query<PrinterRow>(
      `UPDATE printer_profiles
       SET ${setClauses.join(", ")}
       WHERE id = $1 AND user_id = $2
       RETURNING id, user_id, name, nozzle_mm, hotend_max_c, bed_max_c,
                 build_x_mm, build_y_mm, build_z_mm, notes, created_at`,
      values
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Printer profile not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ printer: mapPrinterRow(result.rows[0]) });
  } catch (error) {
    console.error("PATCH /api/printers/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update printer profile." },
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
    return NextResponse.json({ error: "Invalid printer ID." }, { status: 400 });
  }

  try {
    const result = await pool.query<{ id: string }>(
      `DELETE FROM printer_profiles
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [id, user.id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Printer profile not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true, id: result.rows[0].id });
  } catch (error) {
    console.error("DELETE /api/printers/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete printer profile." },
      { status: 500 }
    );
  }
}
