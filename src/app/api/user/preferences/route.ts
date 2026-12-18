import { NextResponse } from "next/server";
import { normalizeUserRole } from "@/lib/admin";
import { getAuthenticatedUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import {
  FILAMENT_TYPES,
  PreferencesPatchSchema,
  SPEED_UNITS,
  type FilamentType,
  type SpeedUnit,
} from "@/lib/validators";

export const runtime = "nodejs";

function normalizeFilament(value: string | null | undefined): FilamentType {
  return FILAMENT_TYPES.includes(value as FilamentType)
    ? (value as FilamentType)
    : "PLA";
}

function normalizeSpeedUnit(value: string | null | undefined): SpeedUnit {
  return SPEED_UNITS.includes(value as SpeedUnit)
    ? (value as SpeedUnit)
    : "mm/min";
}

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await pool.query<{
      default_filament: string | null;
      speed_unit: string | null;
      role: string | null;
    }>(
      `SELECT default_filament, speed_unit, role
       FROM "user"
       WHERE id = $1`,
      [user.id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const row = result.rows[0];
    return NextResponse.json({
      role: normalizeUserRole(row.role),
      preferences: {
        defaultFilament: normalizeFilament(row.default_filament),
        speedUnit: normalizeSpeedUnit(row.speed_unit),
      },
    });
  } catch (error) {
    console.error("GET /api/user/preferences failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch user preferences." },
      { status: 500 }
    );
  }
}

async function handleUpdatePreferences(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = PreferencesPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid preferences payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const { defaultFilament, speedUnit } = parsed.data;

  try {
    const result = await pool.query<{
      default_filament: string;
      speed_unit: string;
      role: string | null;
    }>(
      `UPDATE "user"
       SET default_filament = COALESCE($2, default_filament),
           speed_unit = COALESCE($3, speed_unit),
           "updatedAt" = NOW()
       WHERE id = $1
       RETURNING default_filament, speed_unit, role`,
      [user.id, defaultFilament ?? null, speedUnit ?? null]
    );

    if (result.rowCount === 0) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const row = result.rows[0];
    return NextResponse.json({
      role: normalizeUserRole(row.role),
      preferences: {
        defaultFilament: normalizeFilament(row.default_filament),
        speedUnit: normalizeSpeedUnit(row.speed_unit),
      },
    });
  } catch (error) {
    console.error("UPDATE /api/user/preferences failed:", error);
    return NextResponse.json(
      { error: "Failed to update user preferences." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  return handleUpdatePreferences(request);
}

export async function POST(request: Request) {
  return handleUpdatePreferences(request);
}
