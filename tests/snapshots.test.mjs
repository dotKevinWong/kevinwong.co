import { test } from "node:test";
import assert from "node:assert/strict";

import { clampInt, decodeCursor, encodeCursor, toSnapshotPost } from "../lib/snapshots.js";

const POST_ROW = {
  id: "0b8a3c1e-1f2a-4b3c-8d4e-5f6a7b8c9d0e",
  caption: "Lake day",
  instagramUrl: "https://www.instagram.com/p/abc/",
  postedAt: new Date("2024-06-01T12:00:00Z"),
};

const slide = (position, extra = {}) => ({
  id: `m${position}`,
  position,
  kind: "image",
  url: `https://blob.example/${position}.jpg`,
  publicId: `snapshots/${position}.jpg`,
  width: 1440,
  height: 1920,
  ...extra,
});

test("toSnapshotPost returns every slide in position order", () => {
  const post = toSnapshotPost(POST_ROW, {
    postId: POST_ROW.id,
    mediaCount: 3,
    slides: [slide(0), slide(1, { kind: "video", width: null, height: null }), slide(2)],
  });

  assert.deepEqual(Object.keys(post), [
    "id", "caption", "instagramUrl", "postedAt", "mediaCount", "slides",
  ]);
  assert.equal(post.postedAt, "2024-06-01T12:00:00.000Z");
  assert.equal(post.mediaCount, 3);
  assert.deepEqual(post.slides.map((s) => s.position), [0, 1, 2]);
  assert.deepEqual(post.slides[1], slide(1, { kind: "video", width: null, height: null }));
});

test("toSnapshotPost gives a post without media an empty shape", () => {
  const post = toSnapshotPost({ ...POST_ROW, caption: null, postedAt: null }, undefined);

  assert.equal(post.caption, "");
  assert.equal(post.postedAt, null);
  assert.equal(post.mediaCount, 0);
  assert.deepEqual(post.slides, []);
});

test("toSnapshotPost passes slides through as given when slide 0 is missing", () => {
  const post = toSnapshotPost(POST_ROW, { mediaCount: 1, slides: [slide(1)] });

  assert.deepEqual(post.slides, [slide(1)]);
});

test("encodeCursor is the base64url of the cursor's JSON", () => {
  const cursor = { id: POST_ROW.id, postedAt: "2024-06-01T12:00:00.000Z" };

  assert.equal(
    encodeCursor(cursor),
    Buffer.from(JSON.stringify(cursor)).toString("base64url"),
  );
});

test("decodeCursor round-trips encodeCursor and normalizes postedAt to ISO", () => {
  const raw = encodeCursor({ id: POST_ROW.id, postedAt: "2024-06-01T08:00:00-04:00" });

  assert.deepEqual(decodeCursor(raw), {
    id: POST_ROW.id,
    postedAt: "2024-06-01T12:00:00.000Z",
  });
});

test("decodeCursor returns null for anything else", () => {
  const validPostedAt = "2024-06-01T12:00:00.000Z";
  const inputs = [
    undefined,
    "",
    "%%%",
    encodeCursor(null),
    encodeCursor(42),
    encodeCursor([]),
    encodeCursor({ id: 1, postedAt: "x" }),
    encodeCursor({ id: "not-a-uuid", postedAt: validPostedAt }),
    encodeCursor({ id: POST_ROW.id, postedAt: "not a date" }),
    Buffer.from("{").toString("base64url"),
  ];

  for (const input of inputs) {
    assert.equal(decodeCursor(input), null, `input: ${JSON.stringify(input)}`);
  }
});

test("clampInt falls back on junk and clamps to its range", () => {
  const range = { min: 3, max: 12, fallback: 6 };

  assert.equal(clampInt("abc", range), 6);
  assert.equal(clampInt(undefined, range), 6);
  assert.equal(clampInt("100", range), 12);
  assert.equal(clampInt("1", range), 3);
});
