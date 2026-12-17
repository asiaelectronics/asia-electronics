/**
 * Server-only: lets the website's own server identify itself to the API so the
 * per-visitor rate limit doesn't block server-rendered pages. Every rendered
 * page reaches the API from a few shared Vercel addresses; without the key
 * they all count as one visitor and run out after 120 requests.
 *
 * The key is attached only to requests aimed at the API's own address and is
 * never sent from the browser.
 */
export const INTERNAL_API_KEY_HEADER = "x-internal-api-key";

type Fetch = typeof fetch;

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function isApiRequest(url: string, apiBase: string): boolean {
  try {
    const target = new URL(url);
    const api = new URL(apiBase);
    return target.origin === api.origin && target.pathname.startsWith(api.pathname);
  } catch {
    return false;
  }
}

export function withInternalApiKey(baseFetch: Fetch, apiBase: string, key: string): Fetch {
  return ((input: RequestInfo | URL, init?: RequestInit) => {
    if (!isApiRequest(requestUrl(input), apiBase)) return baseFetch(input, init);
    const headers = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined),
    );
    headers.set(INTERNAL_API_KEY_HEADER, key);
    return baseFetch(input, { ...init, headers });
  }) as Fetch;
}

/** Call once on the server; does nothing in the browser or when no key is configured. */
export function installInternalApiKey(
  apiBase: string,
  key = process.env["INTERNAL_API_KEY"],
): void {
  if (typeof window !== "undefined" || !key || !apiBase.startsWith("http")) return;
  globalThis.fetch = withInternalApiKey(globalThis.fetch.bind(globalThis), apiBase, key);
}
