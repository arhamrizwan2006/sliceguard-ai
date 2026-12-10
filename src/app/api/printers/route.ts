import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { mapPrinterRow, type PrinterRow } from "@/lib/mappers";
import { PrinterInputSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await pool.query<PrinterRow>(
      `SELECT id, user_id, name, nozzle_mm, hotend_max_c, bed_max_c,
              build_x_mm, build_y_mm, build_z_mm, notes, created_at
       FROM printer_profiles
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [user.id]
    );

    return NextResponse.json({
      printers: result.rows.map(mapPrinterRow),
    });
  } catch (error) {
    console.error("GET /api/printers failed:", error);
    return NextResponse.json(
      { error: "Failed to load printer profiles." },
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
  const parsed = PrinterInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid printer profile payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const {
    name,
    nozzleMm,
    hotendMaxC,
    bedMaxC,
    buildXMm,
    buildYMm,
    buildZMm,
    notes,
  } = parsed.data;

  try {
    const result = await pool.query<PrinterRow>(
      `INSERT INTO printer_profiles (
         user_id, name, nozzle_mm, hotend_max_c, bed_max_c,
         build_x_mm, build_y_mm, build_z_mm, notes
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, user_id, name, nozzle_mm, hotend_max_c, bed_max_c,
                 build_x_mm, build_y_mm, build_z_mm, notes, created_at`,
      [
        user.id,
        name,
        nozzleMm,
        hotendMaxC,
        bedMaxC,
        buildXMm,
        buildYMm,
        buildZMm,
        notes,
      ]
    );

    return NextResponse.json(
      { printer: mapPrinterRow(result.rows[0]) },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/printers failed:", error);
    return NextResponse.json(
      { error: "Failed to create printer profile." },
      { status: 500 }
    );
  }
}
