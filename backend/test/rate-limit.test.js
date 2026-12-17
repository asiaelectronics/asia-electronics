import { test } from "node:test";
import assert from "node:assert/strict";
import { createRateLimiter } from "../src/middleware/security.js";

function hit(limiter, headers = {}) {
  const res = {
    statusCode: 200,
    setHeader() {},
    status(code) { this.statusCode = code; return this; },
    json() { return this; },
  };
  let passed = false;
  limiter({ headers: { "x-forwarded-for": "1.2.3.4", ...headers }, socket: {} }, res, () => { passed = true; });
  return passed;
}

test("blocks an ordinary visitor after the limit", () => {
  const limiter = createRateLimiter({ max: 2, internalKey: "secret" });
  assert.equal(hit(limiter), true);
  assert.equal(hit(limiter), true);
  assert.equal(hit(limiter), false);
});

test("never blocks the site's own server", () => {
  const limiter = createRateLimiter({ max: 2, internalKey: "secret" });
  for (let i = 0; i < 10; i++) assert.equal(hit(limiter, { "x-internal-api-key": "secret" }), true);
});

test("a wrong key gets no exemption", () => {
  const limiter = createRateLimiter({ max: 1, internalKey: "secret" });
  assert.equal(hit(limiter, { "x-internal-api-key": "guess" }), true);
  assert.equal(hit(limiter, { "x-internal-api-key": "guess" }), false);
});

test("no exemption at all when no key is configured", () => {
  const limiter = createRateLimiter({ max: 1 });
  assert.equal(hit(limiter, { "x-internal-api-key": "" }), true);
  assert.equal(hit(limiter, { "x-internal-api-key": "" }), false);
});
