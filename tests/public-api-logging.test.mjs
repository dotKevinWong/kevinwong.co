import "./helpers/resolve-extensionless.mjs";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { getDbPool } from "../lib/db.js";
import { fakeRes, withEnv } from "./helpers/admin-fakes.mjs";

// Nothing listens on port 9, so the route's first query fails with ECONNREFUSED. No test DB or third party is used.
process.env.DATABASE_URL = "postgres://kw:pw@127.0.0.1:9/none";

const { default: snapshotsHandler } = await import("../pages/api/snapshots/index.js");
const { default: bookshelfHandler } = await import("../pages/api/bookshelf.js");

after(() => getDbPool().end());

test("the snapshots route logs one redacted string, not the Error", async (t) => {
  const errors = t.mock.method(console, "error", () => {});
  const res = fakeRes();
  await snapshotsHandler({ method: "GET", headers: { "x-forwarded-for": "10.9.0.1" }, query: {} }, res);

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { error: "Failed to load snapshots" });
  assert.equal(errors.mock.callCount(), 1);
  const args = errors.mock.calls[0].arguments;
  assert.equal(args.length, 2);
  assert.equal(args[0], "[api/snapshots]");
  assert.equal(typeof args[1], "string");
  assert.match(args[1], /ECONNREFUSED/);
});

test("the bookshelf route logs one redacted string", async (t) => {
  const server = createServer((_req, res) => { res.statusCode = 500; res.end("down"); });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  after(() => new Promise((resolve) => server.close(resolve)));
  const { port } = server.address();

  const errors = t.mock.method(console, "error", () => {});
  const res = fakeRes();
  await withEnv({ GOODREADS_RSS_URL: `http://127.0.0.1:${port}/feed?key=abc` }, () =>
    bookshelfHandler({ method: "GET", headers: {}, query: {} }, res)
  );

  assert.equal(res.statusCode, 502);
  assert.deepEqual(res.body, { error: "Failed to load bookshelf" });
  assert.equal(errors.mock.callCount(), 1);
  assert.deepEqual(errors.mock.calls[0].arguments, ["[api/bookshelf]", "Error: Status code 500"]);
});
