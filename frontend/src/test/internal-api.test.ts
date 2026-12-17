import { describe, expect, it, vi } from "vitest";
import { INTERNAL_API_KEY_HEADER, withInternalApiKey } from "@/lib/internal-api";

const API = "https://www.asiaelectronics.lk/api";

function sentHeaders(mock: ReturnType<typeof vi.fn>) {
  const init = mock.mock.calls[0]?.[1] as RequestInit | undefined;
  return new Headers(init?.headers);
}

describe("withInternalApiKey", () => {
  it("adds the key to requests aimed at the API", async () => {
    const base = vi.fn().mockResolvedValue(new Response("{}"));
    await withInternalApiKey(
      base,
      API,
      "secret",
    )(`${API}/products/abc`, {
      headers: { "Content-Type": "application/json" },
    });
    const headers = sentHeaders(base);
    expect(headers.get(INTERNAL_API_KEY_HEADER)).toBe("secret");
    expect(headers.get("Content-Type")).toBe("application/json");
  });

  it("never sends the key to other sites", async () => {
    const base = vi.fn().mockResolvedValue(new Response("{}"));
    const wrapped = withInternalApiKey(base, API, "secret");
    await wrapped("https://example.com/api/products");
    await wrapped("https://www.asiaelectronics.lk/about");
    for (const call of base.mock.calls) {
      expect(
        new Headers((call[1] as RequestInit | undefined)?.headers).has(INTERNAL_API_KEY_HEADER),
      ).toBe(false);
    }
  });
});
