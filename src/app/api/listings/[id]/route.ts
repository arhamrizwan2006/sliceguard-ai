import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { validateListingBody } from "@/lib/listing-validation";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id || typeof id !== "string") {
    return NextResponse.json({ error: "Invalid listing ID." }, { status: 400 });
  }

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

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const validated = validateListingBody(body);
  if ("error" in validated) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const v = validated.data;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const checkRes = await client.query<{
      id: string;
      is_custom: boolean;
      created_by_user_id: string | null;
      active: boolean;
    }>(
      `SELECT id, is_custom, created_by_user_id, active
       FROM scenarios
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    if (checkRes.rowCount === 0 || !checkRes.rows[0].active) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }

    const row = checkRes.rows[0];
    if (!row.is_custom || row.created_by_user_id !== user.id) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "You can only edit your own custom listings." },
        { status: 403 }
      );
    }

    await client.query(
      `UPDATE scenarios
       SET name = $1,
           listing_title = $2,
           condition = $3,
           description = $4,
           persona = $5,
           config = $6::jsonb,
           asking_price_pkr = $7,
           floor_price_pkr = $8,
           display_prices = $9::jsonb,
           category = $10,
           defects = $11::jsonb,
           missing_accessories = $12::jsonb,
           image_url = $13,
           image_urls = $14::jsonb,
           seller_name = $15
       WHERE id = $16 AND is_custom = TRUE AND created_by_user_id = $17`,
      [
        v.scenarioName,
        v.trimmedTitle,
        v.trimmedCondition,
        v.description,
        v.preset.label,
        JSON.stringify(v.config),
        v.askingPricePkr,
        v.floorPricePkr,
        JSON.stringify(v.displayPrices),
        v.category,
        JSON.stringify(v.cleanDefects),
        JSON.stringify(v.cleanMissing),
        v.primaryImageUrl,
        JSON.stringify(v.imageUrls),
        v.preset.defaultSellerName,
        id,
        user.id,
      ]
    );

    await client.query("COMMIT");

    return NextResponse.json({
      id,
      listing: {
        id,
        listingTitle: v.trimmedTitle,
        category: v.category,
        condition: v.trimmedCondition,
        askingPricePkr: v.askingPricePkr,
        displayPrices: v.displayPrices,
        persona: v.preset.label,
        defects: v.cleanDefects,
        missingAccessories: v.cleanMissing,
        imageUrls: v.imageUrls,
        isCustom: true,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("PATCH /api/listings/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update custom listing." },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id || typeof id !== "string") {
    return NextResponse.json({ error: "Invalid listing ID." }, { status: 400 });
  }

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

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const checkRes = await client.query<{
      id: string;
      is_custom: boolean;
      created_by_user_id: string | null;
      active: boolean;
    }>(
      `SELECT id, is_custom, created_by_user_id, active
       FROM scenarios
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    if (checkRes.rowCount === 0 || !checkRes.rows[0].active) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }

    const row = checkRes.rows[0];
    if (!row.is_custom || row.created_by_user_id !== user.id) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "You can only delete your own custom listings." },
        { status: 403 }
      );
    }

    const sessionsRef = await client.query(
      `SELECT 1 FROM negotiation_sessions WHERE scenario_id = $1 LIMIT 1`,
      [id]
    );

    if (sessionsRef.rowCount && sessionsRef.rowCount > 0) {
      await client.query(
        `UPDATE scenarios
         SET active = FALSE
         WHERE id = $1 AND is_custom = TRUE AND created_by_user_id = $2`,
        [id, user.id]
      );
    } else {
      await client.query(
        `DELETE FROM scenarios
         WHERE id = $1 AND is_custom = TRUE AND created_by_user_id = $2`,
        [id, user.id]
      );
    }

    await client.query("COMMIT");
    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("DELETE /api/listings/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete custom listing." },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
