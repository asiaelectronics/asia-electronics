/**
 * Real products for server-rendered pages, so visitors and search engines get
 * them with the page instead of waiting for the browser to download the list.
 * Every function returns null on failure: the browser then loads the products.
 */
import type { Product, ProductPage, ProductQuery } from "@/lib/types";
import { categories } from "@/data/catalog";
import { fetchProductsApi } from "./api";
import { relatedProducts, selectProducts, withDisplayImages } from "./catalog";

const FRESH_MS = 60 * 1000;
const TIMEOUT_MS = 8000;
const HOME_PRODUCTS_PER_SECTION = 8;

let cached: { products: Promise<Product[] | null>; expires: number } | null = null;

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
