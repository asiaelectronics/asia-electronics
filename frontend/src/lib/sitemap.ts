/**
 * Builds /sitemap.xml from the live product list, so every product that is on
 * the shop is listed and categories that no longer have products drop out on
 * their own. Served by src/server.ts; Vercel caches it for an hour.
 */
export const SITE_URL = "https://www.asiaelectronics.lk";

const STATIC_PATHS: Array<{ path: string; changefreq: string; priority: string }> = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/shop", changefreq: "daily", priority: "0.9" },
  { path: "/wholesale", changefreq: "weekly", priority: "0.8" },
  { path: "/blog", changefreq: "weekly", priority: "0.7" },
  { path: "/about", changefreq: "monthly", priority: "0.7" },
  { path: "/contact", changefreq: "monthly", priority: "0.7" },
  { path: "/policy/delivery", changefreq: "monthly", priority: "0.5" },
  { path: "/policy/returns", changefreq: "monthly", priority: "0.5" },
  { path: "/policy/warranty", changefreq: "monthly", priority: "0.5" },
  { path: "/policy/privacy", changefreq: "monthly", priority: "0.5" },
  { path: "/policy/terms", changefreq: "monthly", priority: "0.5" },
  { path: "/policy/cookies", changefreq: "monthly", priority: "0.5" },
];

export type SitemapProduct = {
  slug?: string | null;
  category?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

type Entry = { loc: string; lastmod?: string | undefined; changefreq: string; priority: string };

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function isoDate(value?: string | null): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10);
}

export function buildSitemapXml(products: SitemapProduct[], siteUrl = SITE_URL): string {
  const entries: Entry[] = STATIC_PATHS.map((p) => ({
    loc: `${siteUrl}${p.path}`,
    changefreq: p.changefreq,
    priority: p.priority,
  }));

  // Only categories that actually have products: empty or deleted categories
  // show "All Products" and should not be offered to search engines.
  const categories = [
    ...new Set(products.map((p) => p.category?.trim()).filter((c): c is string => !!c)),
  ].sort();
  for (const category of categories) {
    entries.push({
      loc: `${siteUrl}/shop?category=${encodeURIComponent(category)}`,
      changefreq: "weekly",
      priority: "0.8",
    });
  }

  const seen = new Set<string>();
  for (const product of products) {
    const slug = product.slug?.trim();
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    entries.push({
      loc: `${siteUrl}/product/${encodeURIComponent(slug)}`,
      lastmod: isoDate(product.updatedAt) ?? isoDate(product.createdAt),
      changefreq: "weekly",
      priority: "0.8",
    });
  }

  const urls = entries.map(
    (e) =>
      `  <url><loc>${escapeXml(e.loc)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ""}` +
      `<changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`,
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}

/** Fetches every product from the API and returns the sitemap response. */
export async function sitemapResponse(apiBase: string, fetchImpl: typeof fetch = fetch) {
  try {
    const res = await fetchImpl(`${apiBase}/products?limit=100000`);
    if (!res.ok) throw new Error(`products API returned ${res.status}`);
    const body = (await res.json()) as { data?: SitemapProduct[] };
    if (!Array.isArray(body.data) || body.data.length === 0) {
      throw new Error("products API returned no products");
    }
    return new Response(buildSitemapXml(body.data), {
      status: 200,
      headers: {
        "content-type": "application/xml; charset=utf-8",
        "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    // Never serve an empty sitemap: a temporary error tells Google to come back later.
    console.error("sitemap.xml failed:", error);
    return new Response("Sitemap temporarily unavailable", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "retry-after": "600" },
    });
  }
}
