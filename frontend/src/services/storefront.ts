/**
 * Real products for server-rendered pages, so visitors and search engines get
 * them with the page instead of waiting for the browser to download the list.
 * Every function returns null on failure: the browser then loads the products.
 */
import type { Product, ProductPage, ProductQuery } from "@/lib/types";
import { categories } from "@/data/catalog";
import { fetchBrandsApi, fetchSettingsApi, DEFAULT_SETTINGS, type HomepageBanner } from "./api";
import { fetchProductsApi } from "./api";
import { relatedProducts, selectProducts, withDisplayImages } from "./catalog";

const FRESH_MS = 60 * 1000;
const TIMEOUT_MS = 8000;
const HOME_PRODUCTS_PER_SECTION = 8;

let cached: { products: Promise<Product[] | null>; expires: number } | null = null;

/** Keeps a result for a minute, and forgets a failure at once. */
function remember<T>(load: () => Promise<T | null>) {
  let entry: { value: Promise<T | null>; expires: number } | null = null;
  return (): Promise<T | null> => {
    if (entry && entry.expires > Date.now()) return entry.value;
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), TIMEOUT_MS));
    const value = Promise.race([load(), timeout]).catch(() => null);
    const current = { value, expires: Date.now() + FRESH_MS };
    entry = current;
    void value.then((v) => {
      if (v === null && entry === current) entry = null;
    });
    return value;
  };
}

const loadSettings = remember(async () => {
  const settings = await fetchSettingsApi();
  // fetchSettingsApi falls back to the defaults on failure; don't treat those as real.
  return settings === DEFAULT_SETTINGS ? null : settings;
});
const loadBrandRecords = remember(fetchBrandsApi);

/** The homepage banners, as set in admin. */
export async function loadHomeBanners(): Promise<HomepageBanner[] | null> {
  return (await loadSettings())?.homepageBanners ?? null;
}

export type BrandSummary = { name: string; count: number; logo?: string };

/** Brands that have products, most products first. Same rules as the browser uses. */
export function summariseBrands(
  products: Product[],
  brandLogos: Record<string, string> | undefined,
): BrandSummary[] {
  const map = new Map<string, BrandSummary>();
  products.forEach((p) => {
    const b = (p.brand || "").trim();
    if (!b || b.toLowerCase() === "generic") return;
    if (!map.has(b)) {
      map.set(b, {
        name: b,
        count: 1,
        logo: brandLogos?.[b] || p.attributes["brandLogo"] || "",
      });
    } else {
      const item = map.get(b)!;
      item.count += 1;
      if (!item.logo && p.attributes["brandLogo"]) {
        item.logo = p.attributes["brandLogo"];
      }
    }
  });
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

export async function loadHomeBrands(): Promise<BrandSummary[] | null> {
  const [products, records] = await Promise.all([loadProducts(), loadBrandRecords()]);
  if (!products) return null;
  const logos = Object.fromEntries(
    (records ?? []).filter((b) => b.imageUrl).map((b) => [b.name, b.imageUrl as string]),
  );
  return summariseBrands(products, logos);
}

function loadProducts(): Promise<Product[] | null> {
  if (cached && cached.expires > Date.now()) return cached.products;
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), TIMEOUT_MS));
  const request = fetchProductsApi({ limit: 1000 }).then((res) =>
    res?.products?.length ? res.products.map(withDisplayImages) : null,
  );
  const products = Promise.race([request, timeout]).catch(() => null);
  const entry = { products, expires: Date.now() + FRESH_MS };
  cached = entry;
  // Don't hold on to a failure: the next page should try again.
  void products.then((list) => {
    if (!list && cached === entry) cached = null;
  });
  return products;
}

/** The same page of results the browser would show for this search. */
export async function loadShopPage(query: ProductQuery): Promise<ProductPage | null> {
  const products = await loadProducts();
  if (!products) return null;
  const filterKey = categories.find((c) => c.slug === query.category)?.filterKey;
  const page = selectProducts(products, query, filterKey);
  return { ...page, items: page.items.map(forCard) };
}

/** Hot sellers plus the first few products of each category. */
export async function loadHomeProducts(): Promise<Product[] | null> {
  const products = await loadProducts();
  if (!products) return null;
  const perCategory = new Map<string, number>();
  let hot = 0;
  return (
    products
      // A photo stored inside the product record would bloat the page; it appears
      // once the browser has the full catalogue.
      .filter((p) => !p.images[0]?.startsWith("data:"))
      .filter((p) => {
        const seen = perCategory.get(p.category) ?? 0;
        perCategory.set(p.category, seen + 1);
        const isHot = isHotSeller(p) && hot < HOME_PRODUCTS_PER_SECTION;
        if (isHot) hot += 1;
        return isHot || seen < HOME_PRODUCTS_PER_SECTION;
      })
      .map(forCard)
  );
}

export async function loadRelatedProducts(slug: string): Promise<Product[] | null> {
  const products = await loadProducts();
  return products && relatedProducts(products, slug).map(forCard);
}

/** Only what a product card shows, to keep the page small. */
function forCard(p: Product): Product {
  return { ...p, images: p.images.slice(0, 1), description: "", specs: {} };
}

export function isHotSeller(product: Product): boolean {
  return Boolean(product.featured) && product.stock > 0;
}
