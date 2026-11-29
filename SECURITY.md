# Security policy

## Reporting a vulnerability

Please do not open a public issue for a suspected vulnerability or leaked
credential. Use GitHub's private vulnerability reporting feature for this
repository. Include affected files, reproduction steps, impact, and any proposed
mitigation.

Maintainers will acknowledge a complete report as soon as practical and will
coordinate disclosure after a fix is available. Never include live OpenAI or
proxy credentials in a report, test fixture, screenshot, or generated output.

## Supported versions

Security fixes are applied to the latest revision on the default branch. This
project does not currently maintain older release branches.

## Local dashboard boundary

The v2 dashboard is a single-user local application. It listens on loopback,
checks Host and Origin headers, requires an ephemeral token for data/API routes,
and sends a restrictive Content Security Policy. These controls do not provide
multi-user authentication. Local programs can access the workspace. Do not
expose the server publicly or run it behind a tunnel or remote reverse proxy.
Cross-site Fetch Metadata requests are rejected, responses restrict cross-origin
resource access and framing, and JSON request bodies are limited to 32 KB.

Dashboard jobs reject common private, loopback, link-local, reserved, and mapped
address ranges, check DNS answers, and check browser navigation and resource
origins. DNS is not pinned to a socket, and a proxy may resolve DNS differently.
This is not a complete SSRF boundary or browser sandbox. For untrusted URL
submission, use a separately isolated browser host and network egress policy.
The CLI retains its original URL behavior and is intended for trusted inputs.

OpenAI credentials stay in the server environment. Proxy credentials are entered
in the dashboard and saved locally in the git-ignored `nodejs/data/proxy.json`.
The saved password is never returned by the API or included in job exports. Page content is still untrusted; AI output is not proof of
accuracy. AI mode sends extracted text to OpenAI. Do not submit sources that
contain secrets or private material you cannot share with that provider.

The local jobs file contains extracted text, URLs, and summaries without
encryption. Protect local filesystem access, back up important research, and
delete unwanted jobs through the UI. The data directory and environment files
are ignored by git. Check staged changes before publishing.

Run `npm run check:publish -- --history` before publishing. This checks common
credential signatures and private file paths in publishable files, staged
changes, and reachable Git history. It does not detect every secret or inspect
image contents. If a credential was ever committed, revoke it with its provider
before removing it from Git history; deleting it from the latest revision alone
does not remove the exposure. Dependency updates are proposed weekly, and CI
fails on high/critical npm advisories.
