# Task 27 — RM-2: GitHub Actions CI workflow (D1 = yes)

**Status:** DONE

## What was implemented

Created `.github/workflows/ci.yml` exactly as the RM-2 block in `verify-code.md` gives it, with the two
`<FULL_SHA>` placeholders replaced by full 40-character commit SHAs and the tag in a trailing comment:

- `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`
- `actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0`

Nothing else differs from the block (triggers, `permissions: contents: read`, concurrency, `ubuntu-24.04`,
15-minute timeout, `persist-credentials: false`, `node-version-file: .nvmrc`, `cache: npm`, then `npm ci`,
`npm run lint`, `npx tsc --noEmit`, `npm test`). Not pushed; no PR; no workflow triggered.

## SHA resolution (commands and output, 2026-11-28)

Both are the latest releases (`gh api repos/actions/<repo>/releases/latest`: checkout v7.0.1 published
2026-07-20, setup-node v7.1.0 published 2026-10-08). Both tags are lightweight (`^{}` returns nothing), so
the comparison is against `refs/tags/<tag>`, which is the commit itself.

```
$ gh api repos/actions/checkout/commits/v7.0.1 --jq .sha
3d3c42e5aac5ba805825da76410c181273ba90b1
$ git ls-remote https://github.com/actions/checkout 'v7.0.1^{}'
(no output: lightweight tag)
$ git ls-remote https://github.com/actions/checkout 'refs/tags/v7.0.1'
3d3c42e5aac5ba805825da76410c181273ba90b1	refs/tags/v7.0.1

$ gh api repos/actions/setup-node/commits/v7.1.0 --jq .sha
949feb2413d6458794dcd2491c4babbbce0c15c1
$ git ls-remote https://github.com/actions/setup-node 'v7.1.0^{}'
(no output: lightweight tag)
$ git ls-remote https://github.com/actions/setup-node 'refs/tags/v7.1.0'
949feb2413d6458794dcd2491c4babbbce0c15c1	refs/tags/v7.1.0
```

Both pairs match.

## v7 compatibility check

- Release notes read (`gh api repos/actions/<repo>/releases/tags/<tag> --jq .body`) for checkout v7.0.0,
  v7.0.1 and setup-node v7.0.0, v7.1.0. No input the block uses was changed or removed.
- `action.yml` at each pinned SHA (`gh api repos/actions/<repo>/contents/action.yml?ref=<sha>`):
  checkout still declares `persist-credentials`; setup-node still declares `node-version-file` and `cache`.
  Both run on `node24`.
- setup-node's README at the pinned SHA: the only v7 breaking change is the removed dummy `NODE_AUTH_TOKEN`
  fallback, which matters only with `registry-url` (not used here). The node24 runtime needs runner
  v2.327.1+, which GitHub-hosted `ubuntu-24.04` runners have. So the v7 majors were kept; no fallback to v6.

## Checks

- YAML parse: `node -e 'require("js-yaml").load(...)'` (js-yaml 4.3.2 from node_modules) parsed it to the
  expected structure (`on.push.branches=["main"]`, `on.pull_request=null`, one `check` job with 6 steps,
  both `uses:` values carrying the full SHA). The `yaml` package in node_modules is v1 (no `toJS`), so
  js-yaml was used.
- `npm ls --package-lock-only --all` → exit 0 (lock agrees with package.json, so `npm ci` will not refuse).
  `npm ci` itself was not run, per the block.
- `npm run lint` → exit 0, no output. `npx tsc --noEmit` → exit 0.
- `npm test` → exit 0. Unit: `tests 365, pass 365, fail 0`. Integration (local test DB present):
  `tests 215, pass 215, fail 0`. In CI there is no `TEST_DATABASE_URL`, so the integration suites skip.

TDD: not applicable (the block has no test; "the first run is the test").

## Files changed

- `.github/workflows/ci.yml` (new)
- `docs/audits/2026-11-27-raw/impl/task-27.md` (this report)

## Self-review

- Matches the block line for line apart from the two pinned SHAs. No extra steps, no secrets, no DB.
- SHAs resolved two independent ways and equal; none shortened or invented.

## Not run (for Kevin / the orchestrator)

- The block's "Run": push a branch and open a PR so the `check` job runs. Only Kevin pushes. If a unit test
  turns out to be macOS-specific, it shows on that first run.
- No browser checks apply.

## Concerns

None. Note from the block: on a direct push to `main` the check runs alongside the Vercel deploy, so it
reports but does not block; blocking needs PRs or branch protection (a separate, later choice).
