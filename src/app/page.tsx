import React from "react";
import { getAuthenticatedUser } from "@/lib/auth";
import { isValidCurrency, RATES_FROM_PKR, type CurrencyCode } from "@/lib/currency";
import { pool } from "@/lib/db";
import type { ScenarioConfig } from "@/lib/engine";
import { Navbar } from "@/components/Navbar";
import { LandingClient, type PublicScenario } from "@/components/LandingClient";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function HomePage() {
  const user = await getAuthenticatedUser().catch(() => null);

  let userCountry: string | null = null;
  let userCurrency: CurrencyCode = "PKR";

  if (user) {
    try {
      const prefRes = await pool.query<{
        country: string | null;
        currency: string | null;
      }>(`SELECT country, currency FROM "user" WHERE id = $1`, [user.id]);
      if (prefRes.rowCount && prefRes.rowCount > 0) {
        userCountry = prefRes.rows[0].country;
        if (isValidCurrency(prefRes.rows[0].currency)) {
          userCurrency = prefRes.rows[0].currency;
        }
      }
    } catch (err) {
      console.error("Failed to fetch user currency preference:", err);
    }
  }

  let scenarios: PublicScenario[] = [];
  try {
    const result = await pool.query<{
      id: string;
      name: string;
      listing_title: string;
      category: string | null;
      condition: string;
      description: string;
      persona: string;
      asking_price_pkr: number | null;
      display_prices: Record<string, number> | null;
      defects: string[] | null;
      missing_accessories: string[] | null;
      image_urls: string[] | null;
      image_url: string | null;
      config: ScenarioConfig;
      is_custom: boolean;
      created_by_user_id: string | null;
    }>(
      `SELECT id, name, listing_title, category, condition, description, persona,
              asking_price_pkr, display_prices, defects, missing_accessories,
              image_urls, image_url, config, is_custom, created_by_user_id
       FROM scenarios
       WHERE active = TRUE
         AND is_custom = FALSE
       ORDER BY COALESCE(asking_price_pkr, 9999999) ASC`,
      []
    );

    scenarios = result.rows.map((row) => {
      const askingPricePkr =
        row.asking_price_pkr && row.asking_price_pkr > 0
          ? row.asking_price_pkr
          : Math.round(row.config.listPriceCents / 100 / RATES_FROM_PKR.USD);

      return {
        id: row.id,
        name: row.name,
        listingTitle: row.listing_title,
        category: row.category || "Other",
        condition: row.condition,
        description: row.description,
        persona: row.persona,
        askingPricePkr,
        displayPrices: row.display_prices ?? {},
        defects: Array.isArray(row.defects) ? row.defects : [],
        missingAccessories: Array.isArray(row.missing_accessories)
          ? row.missing_accessories
          : [],
        imageUrls:
          Array.isArray(row.image_urls) && row.image_urls.length > 0
            ? row.image_urls
            : row.image_url
            ? [row.image_url]
            : [],
        sellerName: row.config.sellerName,
        deviceSpecs: row.config.deviceSpecs,
        sellerBio: row.config.sellerBio,
        isCustom: Boolean(row.is_custom),
        isOwner: Boolean(user && row.created_by_user_id === user.id),
      };
    });
  } catch (err) {
    console.error("Failed to fetch scenarios on landing page:", err);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA]">
      <Navbar
        user={
          user
            ? {
                id: user.id,
                name: user.name,
                email: user.email,
                emailVerified: user.emailVerified,
                country: userCountry,
                currency: userCurrency,
              }
            : null
        }
      />
      <LandingClient
        scenarios={scenarios}
        currency={userCurrency}
        isAuthenticated={Boolean(user)}
        isEmailVerified={Boolean(user?.emailVerified)}
      />
    </div>
  );
}
