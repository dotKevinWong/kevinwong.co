import { createHash, timingSafeEqual } from "node:crypto";
import { syncInstagram } from "../../../lib/instagram-sync";
import { describeError, redact } from "../../../lib/redact";
import { InstagramReauthRequiredError } from "../../../lib/instagram";

export const config = {
  // Each media item is a download from Instagram plus an upload to Blob, and a
  // backlog of carousels adds up. Hobby projects with Fluid compute allow up to
  // 300s; without Fluid the ceiling is 60s and the DEFAULT is only 10s, which
  // this job would blow through — so set it explicitly either way.
  maxDuration: 300,
};

// Stop starting new posts after this long. The worst single post — a 20-slide
// carousel of videos — needs roughly 20 x (download + upload), so this leaves
// headroom inside maxDuration for the one already in flight to finish and for
// the summary to be returned. Anything not reached is picked up tomorrow.
const TIME_BUDGET_MS = 150_000;

// Constant-time, so response timing reveals nothing about how much of a guess
// matched. Hashing first gives both sides the same length, which
// timingSafeEqual requires (it throws otherwise).
function isAuthorized(authorization, secret) {
  const digest = (value) => createHash("sha256").update(value).digest();
  const presented = typeof authorization === "string" ? authorization : "";
  return timingSafeEqual(digest(presented), digest(`Bearer ${secret}`));
}

export default async function handler(req, res) {
  // A cached response is invisible in Vercel's logs and can stop a cron from
  // appearing to run at all.
  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", ["GET", "POST"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  const secret = process.env.CRON_SECRET;

  // Fail closed. Vercel documents that it sends CRON_SECRET as a bearer token
  // when the variable is set, but documents nothing about the unset case — so
  // an absent secret is treated as a misconfiguration, never as "allow all".
  // Otherwise this route would be an unauthenticated endpoint that writes to the
  // database and spends the Blob store's monthly upload allowance.
  if (!secret) {
    console.error("[cron/sync-instagram] CRON_SECRET is not set; refusing to run.");
    return res.status(500).json({ error: "CRON_SECRET is not configured" });
  }

  if (!isAuthorized(req.headers.authorization, secret)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const dryRun = req.query.dryRun === "1" || req.query.dryRun === "true";

  try {
    const summary = await syncInstagram({ dryRun, timeBudgetMs: TIME_BUDGET_MS, trigger: "cron" });

    console.log(
      `[cron/sync-instagram] fetched=${summary.fetched} new=${summary.inserted.length} ` +
        `present=${summary.alreadyPresent} uploads=${summary.uploads} ` +
        `deferred=${summary.deferred} skipped=${summary.skipped.length} ` +
        `warnings=${summary.warnings.length} errors=${summary.errors.length}`
    );

    // The body is the summary, redacted: it surfaces per-post failures as well as
    // the logs (the run as a whole still succeeded, and tomorrow will retry them).
    return res.status(200).json(redact(summary));
  } catch (error) {
    if (error instanceof InstagramReauthRequiredError) {
      // lib/instagram.js has already logged what to do and marked the token dead
      // so no further API calls are attempted until a new one is seeded.
      return res.status(503).json({
        error: "Instagram re-authorization required",
        detail: redact(String(error?.message ?? "")),
      });
    }

    // Name, code and message, redacted: an Error object would also print a pg
    // error's fields and the stack.
    console.error("[cron/sync-instagram] failed:", describeError(error));
    return res.status(500).json({ error: "Sync failed", detail: redact(String(error?.message ?? "")) });
  }
}
