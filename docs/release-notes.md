# v2.0 — EnigmaProxy Research workspace

The original website summarizer now has a local research dashboard. Users can try sample data immediately, extract public pages without credentials, and connect OpenAI or EnigmaProxy when their workflow needs them.

## Included

- Dashboard overview, job queue, research library, and connection setup.
- Batch research, collections, search, filters, result details, and exports.
- Persistent jobs with bounded concurrency, retries, cancellation, and restart recovery.
- Direct/proxy selection per batch; editable local proxy settings with masked saved passwords.
- Robots and public-address checks for dashboard research.
- `tracking=github` referral links across the README, integration guide, and UI.
- Existing Python and Node.js command-line workflows retained.

## Suggested GitHub repository description

Open-source AI website summarizer with a research dashboard, batch extraction, Playwright, structured OpenAI summaries, and EnigmaProxy integration.

## Suggested repository topics

`website-summarizer`, `web-research`, `ai`, `playwright`, `openai`, `web-extraction`, `residential-proxy`, `enigmaproxy`, `javascript`, `python`

## Release checklist

1. Run `npm run setup`, `npm run check`, and `npm test` on a machine with package-network access.
2. Run the Python tests after installing its requirements.
3. Complete one direct extraction, one AI summary, and one proxy extraction with real credentials and a permitted public source.
4. Verify proxy behavior against the generated account credentials; confirm the provider endpoint in the setup guide.
5. Review the included dashboard, research-details, and connection-editor screenshots. Refresh them if the UI changes; use sample data without credentials.
6. Confirm there are no `.env` or research-history files in the commit; then publish the code and a v2.0 release.

Campaign parameters label link placement. To measure conversion to paid sales, the EnigmaProxy website must retain attribution through registration and purchase. This repository does not implement that website-side analytics integration.

## Publication review (2026-11-29)

- JavaScript syntax checks and all 19 Node.js tests passed, including API origin/Host/token protections, request size limits, proxy password masking, CSV formula protection, and public-address validation.
- `npm audit --prefix nodejs --omit=dev` reported zero known vulnerabilities in installed npm dependencies at review time.
- Publishable text files and all three reachable Git revisions were inspected for common secret signatures and credential assignments; flagged matches were placeholders, environment lookups, and test fixtures. All three README screenshots were visually checked and contain sample data without live credentials.
- Expanded ignore rules cover environment variants, keys, logs, and local artifacts. Added a publication check for working files, staged contents, and reachable history; CI also checks npm advisories. Dependabot proposes npm, Python, and Actions updates weekly.
- Browser integration could not run in this restricted process because Chromium launch returned `spawn EPERM`. Run `npm run test:browser` from a normal terminal or inspect the Windows/Ubuntu CI jobs.
- Two focused Python proxy-settings tests passed. The full Python suite could not import Playwright; installing requirements was blocked by the environment's package index. Run the full suite in CI or a configured Python environment.
- The publication checker passed against 114 real file/version snapshots with zero findings. Because its direct Git subprocess is blocked here (`spawn EPERM`), Git outputs were collected through the available shell and supplied to the unchanged scanner. CI runs the command directly; it can also be run with `npm run check:publish -- --history` from a normal terminal.
- Live OpenAI requests and authenticated provider connections were not exercised during this review. The app remains a single-user local tool; public hosting requires a separate security design.
