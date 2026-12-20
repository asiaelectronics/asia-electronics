import { beforeEach, describe, expect, it, vi } from "vitest";
import { products as samples } from "@/data/catalog";

const real = samples.slice(0, 12).map((p, i) => ({
  ...p,
  id: `real-${i}`,
  slug: `real-${i}`,
  category: i < 10 ? "lighting" : "mobile",
  featured: i === 9,
  stock: 5,
}));
const ok = () =>
  Promise.resolve(
    Response.json({ success: true, data: real, pagination: { total: real.length, pages: 1 } }),
  );

beforeEach(() => {
  vi.resetModules();
  vi.restoreAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  localStorage.clear();
});

describe("products sent with the page", () => {
  it("returns the requested page of real products and reuses the list", async () => {
    const api = vi.spyOn(globalThis, "fetch").mockImplementation(ok);
    const { loadShopPage, loadRelatedProducts } = await import("@/services/storefront");
    const page = await loadShopPage({ category: "lighting", page: 2 });
    expect(page).toMatchObject({ total: 10, page: 2, pages: 2 });
    expect(page?.items.map((p) => p.slug)).toEqual(["real-7", "real-8"]);
    const related = await loadRelatedProducts("real-10");
    expect(related?.map((p) => p.slug)).toEqual(["real-11"]);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it("sends the homepage hot sellers and eight products per category", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(ok);
    const { loadHomeProducts } = await import("@/services/storefront");
    const slugs = (await loadHomeProducts())?.map((p) => p.slug);
    expect(slugs).toHaveLength(11);
    expect(slugs).toContain("real-9");
    expect(slugs).not.toContain("real-8");
  });

  it("returns null when the API is down, then tries again", async () => {
    const api = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("down"));
    const { loadShopPage } = await import("@/services/storefront");
    expect(await loadShopPage({})).toBeNull();
    api.mockImplementation(ok);
    expect((await loadShopPage({}))?.total).toBe(12);
  });
});

describe("a browser that has never loaded the catalogue", () => {
  it("has no products rather than sample ones", async () => {
    const { getStoredProducts } = await import("@/services/catalog");
    expect(getStoredProducts()).toEqual([]);
  });

  it("waits for the real products before listing any", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) =>
      String(input).includes("/products") ? ok() : Promise.resolve(Response.json({ data: [] })),
    );
    const { listProducts } = await import("@/services/catalog");
    expect((await listProducts({})).total).toBe(12);
  });

  it("reports an error when nothing can be loaded", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("down"));
    const { listProducts } = await import("@/services/catalog");
    await expect(listProducts({})).rejects.toThrow("could not be loaded");
  });

  it("lets the cart use products that came with the page", async () => {
    const { findKnownProduct, rememberProducts } = await import("@/services/catalog");
    expect(findKnownProduct("real-0")).toBeUndefined();
    rememberProducts([real[0]!]);
    expect(findKnownProduct("real-0")?.stock).toBe(5);
  });
});
