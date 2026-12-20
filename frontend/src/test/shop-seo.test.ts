import { describe, expect, it, vi } from "vitest";
import { fetchCategoryCount, needsCategoryCount, shopSeo } from "@/lib/shop-seo";

const SHOP = "https://www.asiaelectronics.lk/shop";

describe("shopSeo", () => {
  it("keeps the main shop page as it was", () => {
    const seo = shopSeo({});
    expect(seo.title).toBe("Shop Electronics, Components & Parts | Asia Electronics");
    expect(seo.canonical).toBe(SHOP);
    expect(seo.noindex).toBe(false);
  });

  it("gives a stocked category its own title and canonical", () => {
    const seo = shopSeo({ category: "lighting" }, "Lighting");
    expect(seo.title).toContain("LED Panel");
    expect(seo.canonical).toBe(`${SHOP}?category=lighting`);
    expect(seo.noindex).toBe(false);
  });

  it("hides empty categories, and lists them again once they have products", () => {
    expect(shopSeo({ category: "audio" }, "Media Equipment", 0).noindex).toBe(true);
    const stocked = shopSeo({ category: "audio" }, "Media Equipment", 3);
    expect(stocked.noindex).toBe(false);
    expect(stocked.title).toBe("Media Equipment in Sri Lanka | Asia Electronics");
    expect(stocked.canonical).toBe(`${SHOP}?category=audio`);
  });

  it("never hides a category just because the stock check failed", () => {
    const seo = shopSeo({ category: "audio" }, "Media Equipment", undefined);
    expect(seo.noindex).toBe(false);
    expect(seo.canonical).toBe(SHOP);
  });

  it("hides searches and filtered lists", () => {
    expect(shopSeo({ q: "repair parts" }).noindex).toBe(true);
    expect(shopSeo({ brands: "Philips" }).noindex).toBe(true);
    expect(shopSeo({ category: "lighting", subcategory: "Panel Light" }).noindex).toBe(true);
    expect(shopSeo({ min: 0 }).noindex).toBe(true);
  });

  it("gives later pages their own address", () => {
    expect(shopSeo({ page: 2 }).canonical).toBe(`${SHOP}?page=2`);
    expect(shopSeo({ category: "mobile", page: 3 }).canonical).toBe(
      `${SHOP}?category=mobile&page=3`,
    );
    expect(shopSeo({ page: 1 }).canonical).toBe(SHOP);
  });
});

describe("fetchCategoryCount", () => {
  it("checks only categories that aren't known to be stocked", () => {
    expect(needsCategoryCount("lighting")).toBe(false);
    expect(needsCategoryCount("audio")).toBe(true);
    expect(needsCategoryCount(undefined)).toBe(false);
  });

  it("returns the total once and then reuses it", async () => {
    const api = vi.fn().mockResolvedValue(Response.json({ pagination: { total: 0 } }));
    expect(await fetchCategoryCount("https://api.test/api", "a b", api)).toBe(0);
    expect(await fetchCategoryCount("https://api.test/api", "a b", api)).toBe(0);
    expect(api).toHaveBeenCalledTimes(1);
    expect(api.mock.calls[0]?.[0]).toBe("https://api.test/api/products?limit=1&category=a%20b");
  });

  it("returns undefined when the API fails", async () => {
    const down = vi.fn().mockRejectedValue(new Error("down"));
    expect(await fetchCategoryCount("https://api.test/api", "down", down)).toBeUndefined();
    const busy = vi.fn().mockResolvedValue(new Response("busy", { status: 429 }));
    expect(await fetchCategoryCount("https://api.test/api", "busy", busy)).toBeUndefined();
  });
});
