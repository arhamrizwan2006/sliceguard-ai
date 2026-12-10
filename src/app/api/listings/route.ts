import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { validateListingBody } from "@/lib/listing-validation";
import { checkRateLimit } from "@/lib/rate-limit";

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

  const rl = checkRateLimit(`create-listing:${user.id}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many listings created recently. Please wait a minute." },
      { status: 429 }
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
  const listingId = `custom-${crypto.randomUUID()}`;

  try {
    await pool.query(
      `INSERT INTO scenarios (
        id, name, listing_title, condition, description, persona, config, active,
        asking_price_pkr, floor_price_pkr, display_prices, category,
        defects, missing_accessories, image_url, image_urls, seller_name,
        created_by_user_id, is_custom
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7::jsonb, TRUE,
        $8, $9, $10::jsonb, $11,
        $12::jsonb, $13::jsonb, $14, $15::jsonb, $16,
        $17, TRUE
      )`,
      [
        listingId,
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
        user.id,
      ]
    );

    return NextResponse.json(
      {
        id: listingId,
        listing: {
          id: listingId,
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
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/listings failed:", error);
    return NextResponse.json(
      { error: "Failed to create custom listing." },
      { status: 500 }
    );
  }
}
