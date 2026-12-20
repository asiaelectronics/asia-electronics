import { describe, expect, it, vi } from "vitest";
import { buildSitemapXml, sitemapResponse } from "@/lib/sitemap";

const products = [
  { slug: "resistor-1", category: "electronic-components", createdAt: "2026-11-02T10:00:00Z" },
  { slug: "led-bulb", category: "lighting", createdAt: null },
  { slug: "resistor-1", category: "electronic-components" },
  { slug: "", category: "mobile" },
];

describe("buildSitemapXml", () => {
  const xml = buildSitemapXml(products, "https://example.lk");

  it("lists every permanent page", () => {
    for (const path of ["/", "/shop", "/wholesale", "/about", "/contact", "/policy/returns"]) {
      expect(xml).toContain(`<loc>https://example.lk${path}</loc>`);
    }
  });

  it("lists each product once, with its date when known", () => {
    expect(xml.match(/product\/resistor-1</g)).toHaveLength(1);
    expect(xml).toContain("product/resistor-1</loc><lastmod>2026-11-02</lastmod>");
    expect(xml).toContain("product/led-bulb</loc><changefreq>");
  });

  it("lists each category that has products once, with its newest product date", () => {
    expect(xml.match(/category=electronic-components</g)).toHaveLength(1);
    expect(xml).toContain("shop?category=electronic-components</loc><lastmod>2026-11-02</lastmod>");
    expect(xml).toContain("shop?category=lighting</loc><changefreq>");
    expect(xml).not.toContain("category=audio");
  });
});

describe("sitemapResponse", () => {
  it("serves XML built from the API", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(Response.json({ data: products }));
    const res = await sitemapResponse("https://api.test/api", fetchImpl);
    expect(fetchImpl.mock.calls[0]?.[0]).toBe("https://api.test/api/products?limit=100000");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/xml");
    expect(await res.text()).toContain("product/led-bulb");
  });

  it("returns 503 rather than an empty sitemap when the API fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const down = vi.fn().mockResolvedValue(new Response("oops", { status: 500 }));
    expect((await sitemapResponse("https://api.test/api", down)).status).toBe(503);
    const empty = vi.fn().mockResolvedValue(Response.json({ data: [] }));
    expect((await sitemapResponse("https://api.test/api", empty)).status).toBe(503);
  });
});
