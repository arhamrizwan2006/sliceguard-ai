import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { isValidCountryCurrencyPair } from "@/lib/currency";
import { pool } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.emailVerified !== true) {
    return NextResponse.json(
      { error: "Email verification required.", code: "EMAIL_NOT_VERIFIED" },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { country, currency } = body as Record<string, unknown>;
  if (!isValidCountryCurrencyPair(country, currency)) {
    return NextResponse.json(
      { error: "Invalid or mismatched country and currency pair." },
      { status: 400 }
    );
  }

  try {
    const result = await pool.query<{
      country: string;
      currency: string;
    }>(
      `UPDATE "user"
       SET country = $2,
           currency = $3,
           "updatedAt" = NOW()
       WHERE id = $1
       RETURNING country, currency`,
      [user.id, country, currency]
    );

    if (result.rowCount === 0) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    return NextResponse.json({
      preferences: result.rows[0],
    });
  } catch (error) {
    console.error("POST /api/user/preferences failed:", error);
    return NextResponse.json(
      { error: "Failed to update preferences." },
      { status: 500 }
    );
  }
}
