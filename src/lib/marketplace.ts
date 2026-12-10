export const GENERAL_CATEGORIES = [
  "Electronics",
  "Vehicles & Bikes",
  "Home & Furniture",
  "Gaming",
  "Fashion & Watches",
  "Sports & Outdoors",
  "Other",
] as const;

export type GeneralCategory = (typeof GENERAL_CATEGORIES)[number];

export const CATEGORY_DEFAULT_IMAGES: Record<GeneralCategory, string> = {
  Electronics:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8d/A_blue_iPhone_14_Plus.jpg/960px-A_blue_iPhone_14_Plus.jpg",
  "Vehicles & Bikes":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/2012_Trek_1.1_Road_Bike.jpg/960px-2012_Trek_1.1_Road_Bike.jpg",
  "Home & Furniture":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Aeron_chair_Brooklyn_Museum.jpg/960px-Aeron_chair_Brooklyn_Museum.jpg",
  Gaming:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Black_and_white_Playstation_5_base_edition_with_controller.png/960px-Black_and_white_Playstation_5_base_edition_with_controller.png",
  "Fashion & Watches":
    "https://upload.wikimedia.org/wikipedia/commons/4/46/Seiko-5-blue-gold.jpg",
  "Sports & Outdoors":
    "https://upload.wikimedia.org/wikipedia/commons/d/d0/Shuttlecocks_Yonex_Aerosensa_20.jpg",
  Other: "/images/listings/laptop-thinkpad.svg",
};

export type SellerPersonaKey =
  | "home_seller"
  | "quick_seller"
  | "retail_shop"
  | "wholesale_bulk"
  | "flipper_reseller"
  | "collector_enthusiast";

export interface SellerPersonaMeta {
  key: SellerPersonaKey;
  label: string;
  tagline: string;
  description: string;
  minBandPct: number;
  maxBandPct: number;
  baseFlexibility: number;
  defaultSellerName: string;
  sellerBio: string;
  openingMessage: string;
}

export const SELLER_PERSONAS: Record<SellerPersonaKey, SellerPersonaMeta> = {
  home_seller: {
    key: "home_seller",
    label: "Home Seller",
    tagline: "Everyday owner selling from home · Fair & reasonable",
    description:
      "Balanced concessions and fair pricing. Responds best to polite offers, real condition points, and clean pickup.",
    minBandPct: 0.78,
    maxBandPct: 0.85,
    baseFlexibility: 0.29,
    defaultSellerName: "Home Owner",
    sellerBio:
      "Individual selling a personal item directly from home. Fair on realistic offers, firm against harsh lowballs.",
    openingMessage:
      "Thanks for checking out my listing! It's been well cared for at home. Feel free to send a fair offer.",
  },
  quick_seller: {
    key: "quick_seller",
    label: "Quick Seller",
    tagline: "Wants a fast sale · Flexible on price",
    description:
      "Motivated to sell soon. Generous concessions for serious buyers ready to close quickly.",
    minBandPct: 0.7,
    maxBandPct: 0.78,
    baseFlexibility: 0.35,
    defaultSellerName: "Quick Sale Owner",
    sellerBio:
      "Needs cash soon or clearing space this week. Willing to negotiate fairly if you move quickly.",
    openingMessage:
      "Hey! Looking for a quick, smooth sale this week. Happy to hear realistic offers.",
  },
  retail_shop: {
    key: "retail_shop",
    label: "Retail Shop",
    tagline: "Local store owner · Firm on pricing",
    description:
      "Operates on slim shop margins. Makes small, careful concessions and respects value-backed arguments.",
    minBandPct: 0.84,
    maxBandPct: 0.91,
    baseFlexibility: 0.22,
    defaultSellerName: "City Tech Store",
    sellerBio:
      "Independent storefront dealer with tested inventory and modest wiggle room above cost.",
    openingMessage:
      "Welcome in—this item has been inspected at our counter. Let me know what number works for you.",
  },
  wholesale_bulk: {
    key: "wholesale_bulk",
    label: "Wholesale / Bulk Seller",
    tagline: "Volume dealer · Discounts for serious buyers",
    description:
      "Rewards bold, decisive price jumps and serious offers; loses patience on tiny incremental nibbling.",
    minBandPct: 0.74,
    maxBandPct: 0.82,
    baseFlexibility: 0.32,
    defaultSellerName: "Metro Wholesale",
    sellerBio:
      "High-turnover supplier focused on speed and volume. Bring decisive offers, not tiny $1 bumps.",
    openingMessage:
      "Stock moves fast here. Make a strong, decisive offer and I can work with you on the margin.",
  },
  flipper_reseller: {
    key: "flipper_reseller",
    label: "Flipper / Reseller",
    tagline: "Buys & resells for margin · Tough negotiator",
    description:
      "Knows market comps cold. Punishes lowball offers harshly, moves steadily only for informed buyers.",
    minBandPct: 0.8,
    maxBandPct: 0.87,
    baseFlexibility: 0.2,
    defaultSellerName: "Market Reseller",
    sellerBio:
      "Experienced local reseller tracking current market prices. Unmoved by bluffs or extreme lowballs.",
    openingMessage:
      "Price reflects current market comps. If you're ready to deal seriously, put your best number forward.",
  },
  collector_enthusiast: {
    key: "collector_enthusiast",
    label: "Collector / Enthusiast",
    tagline: "Careful original owner · Proud of condition",
    description:
      "Knows every detail of the item. Patient with respectful buyers, but dislikes harsh flaw-nitpicking.",
    minBandPct: 0.82,
    maxBandPct: 0.89,
    baseFlexibility: 0.24,
    defaultSellerName: "Original Collector",
    sellerBio:
      "Enthusiast original owner who kept the item in careful condition. Appreciates fair appreciation of value.",
    openingMessage:
      "I've taken great care of this piece as an enthusiast. Happy to discuss a fair deal with someone who appreciates it.",
  },
};

export const SELLER_PERSONA_LIST: SellerPersonaMeta[] = [
  SELLER_PERSONAS.home_seller,
  SELLER_PERSONAS.quick_seller,
  SELLER_PERSONAS.retail_shop,
  SELLER_PERSONAS.wholesale_bulk,
  SELLER_PERSONAS.flipper_reseller,
  SELLER_PERSONAS.collector_enthusiast,
];

const PERSONA_ALIAS_MAP: Record<string, SellerPersonaKey> = {
  home_seller: "home_seller",
  "home seller": "home_seller",
  quick_seller: "quick_seller",
  "quick seller": "quick_seller",
  urgent_student: "quick_seller",
  "urgent student": "quick_seller",
  retail_shop: "retail_shop",
  "retail shop": "retail_shop",
  stubborn_shopkeeper: "retail_shop",
  "stubborn shopkeeper": "retail_shop",
  wholesale_bulk: "wholesale_bulk",
  "wholesale / bulk seller": "wholesale_bulk",
  "wholesale/bulk seller": "wholesale_bulk",
  "wholesale seller": "wholesale_bulk",
  flipper_reseller: "flipper_reseller",
  "flipper / reseller": "flipper_reseller",
  "flipper/reseller": "flipper_reseller",
  reseller_shark: "flipper_reseller",
  "reseller shark": "flipper_reseller",
  collector_enthusiast: "collector_enthusiast",
  "collector / enthusiast": "collector_enthusiast",
  "collector/enthusiast": "collector_enthusiast",
};

export function normalizePersonaKey(persona: string | null | undefined): SellerPersonaKey {
  if (!persona) return "home_seller";
  const key = persona.trim().toLowerCase();
  return PERSONA_ALIAS_MAP[key] ?? "home_seller";
}

export function getPersonaMeta(persona: string | null | undefined): SellerPersonaMeta {
  return SELLER_PERSONAS[normalizePersonaKey(persona)];
}

export function getCategoryDefaultImage(category: string | null | undefined): string {
  if (category && category in CATEGORY_DEFAULT_IMAGES) {
    return CATEGORY_DEFAULT_IMAGES[category as GeneralCategory];
  }
  return CATEGORY_DEFAULT_IMAGES.Other;
}
