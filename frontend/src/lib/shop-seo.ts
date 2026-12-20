/**
 * Search-engine tags for /shop. Each category with products gets its own title,
 * description and canonical; pages with nothing worth listing get "noindex".
 */
const SITE_URL = "https://www.asiaelectronics.lk";
const COUNT_TTL_MS = 10 * 60 * 1000;
const COUNT_TIMEOUT_MS = 5000;

/** Hand-written text for the categories that are stocked today. */
const CATEGORY_SEO: Record<string, { title: string; description: string }> = {
  "electronic-components": {
    title: "Electronic Components & Arduino in Sri Lanka",
    description:
      "Shop resistors, Arduino and ESP32 boards, sensors, modules and other electronic components in Sri Lanka, priced in LKR at Asia Electronics.",
  },
  lighting: {
    title: "LED Panel, Track & Step Lights in Sri Lanka",
    description:
      "Shop LED panel lights, track lights and track bars, step lights, office lights and LED modules in Sri Lanka, priced in LKR at Asia Electronics.",
  },
  "home-appliances": {
    title: "Smart TVs & Home Appliances in Sri Lanka",
    description:
      "Shop AEC smart TVs, electronic scales, trimmers, exhaust fans, sealers and other home appliances in Sri Lanka, priced in LKR at Asia Electronics.",
  },
  "appliance-spare-parts": {
    title: "Blender Motors & Spare Parts in Sri Lanka",
    description:
      "Shop full copper blender motors and appliance spare parts for repairs in Sri Lanka, priced in LKR at Asia Electronics.",
  },
  "power-solar-batteries": {
    title: "Solar Panels & Power Products in Sri Lanka",
    description:
      "Shop Jarrett solar panels in a range of sizes for homes and small projects in Sri Lanka, priced in LKR at Asia Electronics.",
  },
  mobile: {
    title: "Phone Repair Tools & Accessories in Sri Lanka",
    description:
      "Shop phone repair tools, chargers, data cables, power banks, earphones and tripods in Sri Lanka, priced in LKR at Asia Electronics.",
  },
  "tools-installation": {
    title: "Cable Ties & Installation Supplies in Sri Lanka",
    description:
      "Shop cable ties in a range of sizes and other installation supplies in Sri Lanka, priced in LKR at Asia Electronics.",
  },
  "laboratory-equipment": {
    title: "Soldering Stations & Lab Equipment in Sri Lanka",
    description:
      "Shop soldering stations, microscopes, multimeters, power supplies and repair lamps in Sri Lanka, priced in LKR at Asia Electronics.",
  },
};

export type ShopSeoSearch = {
  q?: string | undefined;
  category?: string | undefined;
  subcategory?: string | undefined;
  brands?: string | undefined;
  min?: number | undefined;
  max?: number | undefined;
  inStock?: boolean | undefined;
  attr?: string | undefined;
  page?: number | undefined;
};

export function categoryUrl(slug: string, siteUrl = SITE_URL): string {
  return `${siteUrl}/shop?category=${encodeURIComponent(slug)}`;
}

/** Only categories without hand-written text need a stock check. */
export function needsCategoryCount(category?: string): category is string {
  return Boolean(category) && !Object.hasOwn(CATEGORY_SEO, category as string);
}

const countCache = new Map<string, { count: number; expires: number }>();

/** Number of products in a category, or undefined when the API can't say. */
export async function fetchCategoryCount(
  apiBase: string,
  category: string,
  fetchImpl: typeof fetch = fetch,
): Promise<number | undefined> {
  const cached = countCache.get(category);
  if (cached && cached.expires > Date.now()) return cached.count;
  try {
    const res = await fetchImpl(
      `${apiBase}/products?limit=1&category=${encodeURIComponent(category)}`,
      { signal: AbortSignal.timeout(COUNT_TIMEOUT_MS) },
    );
    if (!res.ok) return undefined;
    const body = (await res.json()) as { pagination?: { total?: unknown } };
    const count = body.pagination?.total;
    if (typeof count !== "number") return undefined;
    // Bounded, because the category name comes from the address bar.
    if (countCache.size >= 200) countCache.clear();
    countCache.set(category, { count, expires: Date.now() + COUNT_TTL_MS });
    return count;
  } catch {
    return undefined;
  }
}

export function shopSeo(search: ShopSeoSearch, categoryName?: string, categoryCount?: number) {
  const { category } = search;
  const page = search.page && search.page > 1 ? Math.floor(search.page) : undefined;
  const known =
    category && Object.hasOwn(CATEGORY_SEO, category) ? CATEGORY_SEO[category] : undefined;
  // Unknown count (API busy) keeps the plain /shop tags rather than risking a wrong noindex.
  const ownPage = Boolean(category) && (Boolean(known) || (categoryCount ?? 0) > 0);
  const name = categoryName ?? category;

  let title = "Shop Electronics, Components & Parts";
  let description =
    "Browse electronic components, audio, lighting, solar products, mobile repair parts and equipment in Sri Lanka, priced in LKR.";
  if (known) {
    ({ title, description } = known);
  } else if (ownPage) {
    title = `${name} in Sri Lanka`;
    description = `Shop ${name} in Sri Lanka, priced in LKR at Asia Electronics.`;
  }
  if (page) title += ` (Page ${page})`;

  const filtered = Boolean(
    search.q ||
    search.subcategory ||
    search.brands ||
    search.attr ||
    search.min !== undefined ||
    search.max !== undefined ||
    search.inStock,
  );
  const noindex = filtered || (Boolean(category) && !ownPage && categoryCount === 0);

  const base = ownPage ? categoryUrl(category as string) : `${SITE_URL}/shop`;
  const canonical = page ? `${base}${ownPage ? "&" : "?"}page=${page}` : base;
  return { title: `${title} | Asia Electronics`, description, canonical, noindex };
}
