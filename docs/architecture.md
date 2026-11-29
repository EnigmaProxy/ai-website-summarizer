# Architecture and local API

## Components

The server uses Node's built-in HTTP server. The frontend is static HTML/CSS and a JavaScript module, with no frontend build or third-party CDN. The existing extraction modules and OpenAI Responses integration are reused by a browser runner.

Jobs move from `queued` to `running`, then `completed`, `failed`, or `cancelled`. Server restart changes unfinished jobs to `interrupted`; it never automatically repeats previously pending paid calls. Failed, cancelled, and interrupted jobs can be explicitly retried. Queue pause prevents new dispatches; already-running jobs continue.

There are two workers, at most two attempts per job, a 1.5-second retry delay, and a two-minute job deadline. Jobs for the same initial origin are serialized. Each job owns its browser. Cancellation aborts its controller, closes its browser when available, and signals an active OpenAI call. It cannot reverse a charge for work already sent upstream.

## Persistence

`nodejs/data/jobs.json` contains job inputs and results, including collected text and metadata. Writes use a temporary file and rename. This is a single-process store: do not run several servers against the same directory. The workspace permits 500 jobs. Delete older jobs to make room. Back up the file if its contents matter. It is not encrypted and should be treated as sensitive research data.

List responses omit full page content, metadata, and links. Those are loaded on demand in the detail view, keeping polling traffic bounded. All exports use the stored results, with no new extraction or AI request. CSV cells neutralize common spreadsheet formula prefixes.

Proxy settings are stored separately in `nodejs/data/proxy.json`, edited through
Connections, and applied without restarting. The API returns the server, username,
and a password-present flag, never the saved password. Active attempts retain their
loaded connection; new attempts read the latest saved connection. `.env` remains
for OpenAI and the dashboard port, not dashboard proxy configuration.

## Local API

The dashboard first fetches `GET /api/session` to receive an ephemeral workspace token and configuration flags. Send that token in the `X-Workspace-Token` header for all other API requests. The server checks the Host header and any Origin header, does not enable CORS, and binds to loopback. This is protection against unsolicited browser-origin requests, not a user authentication system. Any local process can access it.

| Method | Route | Behavior |
| --- | --- | --- |
| GET | `/api/session` | Token, AI/proxy configured flags, model name, concurrency |
| GET | `/api/proxy` | Masked proxy settings |
| POST | `/api/proxy` | Save server, username, password; blank password preserves saved password; `{ "clear": true }` removes settings |
| GET | `/api/jobs` | Job list with compact result fields and queue pause status |
| GET | `/api/jobs/:id` | Full job and saved result |
| POST | `/api/jobs` | Create jobs; JSON body shown below |
| POST | `/api/queue` | `{ "paused": true }` or `{ "paused": false }` |
| POST | `/api/jobs/:id/cancel` | Cancel a queued or running job |
| POST | `/api/jobs/:id/retry` | Retry a failed, cancelled, or interrupted job |
| POST | `/api/jobs/:id/delete` | Delete a job and its saved result |
| GET | `/api/export?format=json` | Export all jobs; also supports `md` and `csv` |
| GET | `/api/export?format=md&id=:id` | Export one job |

```json
{
  "urls": ["https://example.com/"],
  "mode": "extract",
  "collection": "Market research",
  "useProxy": false
}
```

Mode is `extract` or `summary`. POST requests require `application/json` and are limited to 32 KB. A batch is limited to 25 input URLs with a 2,048-character URL limit. Invalid input rejects the entire batch. Duplicates are normalized and removed within a batch; running a URL again intentionally creates a new snapshot.

## Fetch policy

Dashboard URLs must use HTTP(S), ports 80/443, no embedded credentials, and public DNS/IP addresses. The browser route handler rechecks main-frame and subframe navigation, checks each network origin, and blocks images, fonts, media, service workers, and WebSockets. Redirect navigation targets receive public-address and robots checks. Browser-based checks are not DNS pinning or an OS-level network sandbox.

Robots files are fetched through the same browser context's request client, with automatic redirects disabled and a 15-second timeout. Up to three redirects are followed manually, validating each destination before making the request. 404/410 means absent. Other non-success statuses fail closed. The parser supports agent groups, longest path matches, Allow/Disallow, wildcard patterns, terminal `$`, and percent normalization. A crawl delay up to ten seconds is waited before page navigation. This is a bounded research tool, not a general crawler or complete robots standard implementation.

Fetched text is capped before AI input. Webpage instructions are explicitly treated as untrusted data by the summarizer prompt. Structured outputs constrain the shape of an AI response; they do not establish its factual accuracy.

## Runtime readiness and failures

The session response includes runtime readiness for required packages and the Chromium executable. New jobs and retries are rejected before queuing if setup is incomplete. `npm run doctor` also tests a real browser launch and rendering. A restricted process can have the browser installed but still be unable to launch it; run the app from a normal terminal in that case.

Failed jobs retain an `errorCode` and a curated, actionable message. Setup, browser permission, source HTTP/DNS/timeout, robots, proxy authentication, OpenAI key/model/quota, and provider-rate errors are distinguished. Raw provider error strings are not saved because they may contain credentials.
