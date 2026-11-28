import { test } from "node:test";
import assert from "node:assert/strict";
import { API_VERSION, GRAPH_HOST, fetchRecentMedia } from "../lib/instagram.js";
import { stubFetch } from "./helpers/fetch-stub.mjs";

test("fetchRecentMedia does not follow paging.next to another host", async (t) => {
  assert.equal(`${GRAPH_HOST}/${API_VERSION}/me/media`, "https://graph.instagram.com/v25.0/me/media");
  const warn = t.mock.method(console, "warn", () => {});
  const stub = stubFetch(t, {
    "https://graph.instagram.com/v25.0/me/media": () =>
      Response.json({ data: [{ id: "1" }], paging: { next: "https://evil.test/v25.0/me/media?after=x" } }),
  });

  const items = await fetchRecentMedia({ accessToken: "T", maxPosts: 50 });

  assert.deepEqual(items, [{ id: "1" }]);
  assert.equal(stub.mock.callCount(), 1);
  assert.equal(warn.mock.callCount(), 1);
  // The warning names no URL, so neither the foreign host nor a token reaches the logs.
  assert.doesNotMatch(String(warn.mock.calls[0].arguments[0]), /evil\.test|access_token/);
});

test("fetchRecentMedia checks the paging URL it actually fetches, after the token is stripped", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  // `&` is legal in userinfo, so this parses with origin graph.instagram.com, but stripping
  // `&access_token=…` from it leaves "https://evil.test".
  const next = "https://evil.test&access_token=@graph.instagram.com/v25.0/me/media?after=x";
  const stub = stubFetch(t, {
    "https://graph.instagram.com/v25.0/me/media": () => Response.json({ data: [{ id: "1" }], paging: { next } }),
  });

  const result = await fetchRecentMedia({ accessToken: "SECRET-TOKEN", maxPosts: 50 }).catch((error) => error);

  const fetched = stub.mock.calls.map((call) => String(call.arguments[0]));
  assert.ok(fetched.every((url) => url.startsWith("https://graph.instagram.com/")), "fetched only graph.instagram.com");
  assert.equal(stub.mock.callCount(), 1);
  assert.deepEqual(result, [{ id: "1" }]);
  assert.equal(warn.mock.callCount(), 1);
  assert.doesNotMatch(String(warn.mock.calls[0].arguments[0]), /evil\.test|access_token|SECRET-TOKEN/);
});

test("fetchRecentMedia warns and stops when paging.next is not a URL", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const stub = stubFetch(t, {
    "https://graph.instagram.com/v25.0/me/media": () =>
      Response.json({ data: [{ id: "1" }], paging: { next: "not a url" } }),
  });

  const items = await fetchRecentMedia({ accessToken: "T", maxPosts: 50 });

  assert.deepEqual(items, [{ id: "1" }]);
  assert.equal(stub.mock.callCount(), 1);
  assert.equal(warn.mock.callCount(), 1);
  assert.doesNotMatch(String(warn.mock.calls[0].arguments[0]), /not a url|access_token/);
});
