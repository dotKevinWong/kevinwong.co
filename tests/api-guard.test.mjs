import "./helpers/resolve-extensionless.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { rejectUncacheable } from "../lib/api-guard.js";
import { fakeRes, withEnv } from "./helpers/admin-fakes.mjs";

const { default: bookshelfHandler } = await import("../pages/api/bookshelf.js");

test("POST is refused with 405 and an Allow header", () => {
  const res = fakeRes();
  assert.equal(rejectUncacheable({ method: "POST", query: {} }, res), true);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.allow, "GET, HEAD");
  assert.deepEqual(res.body, { error: "Method not allowed" });
});

test("an unknown query key is refused with 400", () => {
  const refused = fakeRes();
  assert.equal(rejectUncacheable({ method: "GET", query: { x: "1" } }, refused), true);
  assert.equal(refused.statusCode, 400);
  assert.deepEqual(refused.body, { error: "Unknown query parameter" });

  const allowed = fakeRes();
  assert.equal(rejectUncacheable({ method: "GET", query: { limit: "all" } }, allowed, { allowedQuery: ["limit"] }), false);
  assert.equal(allowed.ended, false);
  assert.equal(allowed.body, undefined);
  assert.deepEqual(allowed.headers, {});
});

test("bookshelf refuses a non-canonical limit before any fetch", async () => {
  await withEnv({ GOODREADS_RSS_URL: undefined }, async () => {
    const bad = fakeRes();
    await bookshelfHandler({ method: "GET", headers: {}, query: { limit: "6a" } }, bad);
    assert.equal(bad.statusCode, 400);
    assert.deepEqual(bad.body, { error: "Bad limit" });

    const ok = fakeRes();
    await bookshelfHandler({ method: "GET", headers: {}, query: { limit: "all" } }, ok);
    assert.equal(ok.statusCode, 200);
    assert.equal(ok.body.configured, false);
  });
});
