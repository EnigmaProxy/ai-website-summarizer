# EnigmaProxy Research

### Your web, distilled.

An open-source **AI website summarizer and research dashboard**. Turn public webpages into clean text, structured summaries, metadata, and reusable research notes with Playwright, OpenAI, and optional [EnigmaProxy residential proxies](https://enigmaproxy.net/?tracking=github&utm_medium=opensource&utm_campaign=ai-website-summarizer&utm_content=readme_intro).

[![MIT License](https://img.shields.io/badge/license-MIT-58744b)](LICENSE)
[![Node.js 20.19+](https://img.shields.io/badge/Node.js-20.19%2B-339933?logo=node.js)](nodejs/package.json)
[![Python 3.10+](https://img.shields.io/badge/Python_CLI-3.10%2B-3776AB?logo=python)](python/requirements.txt)

**[Quick start](#quick-start) · [Features](#what-you-can-do) · [Connect EnigmaProxy](docs/enigmaproxy.md) · [Architecture](docs/architecture.md) · [Contribute](CONTRIBUTING.md)**

## Screenshots

All research shown below is clearly labeled illustrative sample data. The connection editor is shown without credentials.

![EnigmaProxy research dashboard](docs/screenshots/dashboard.jpg)

<details>
<summary>Research details and editable proxy connections</summary>

![Research result with summary, key points, and exports](docs/screenshots/research-details.jpg)

![Editable proxy connection settings](docs/screenshots/connections.jpg)

</details>

## Quick start

Use Node.js **20.19+** (22 recommended). From a terminal:

```bash
git clone https://github.com/EnigmaProxy/ai-website-summarizer.git
cd ai-website-summarizer
npm run setup
npm run doctor
npm start
```

Open **http://127.0.0.1:3000**. Select **Explore sample data** for an immediate tour, or **New research** to extract a public URL. Extraction does not require an OpenAI key or a proxy account. Sample results are illustrative and are never added to your saved jobs.

A dashboard can display sample data without a browser, but real jobs require the complete setup. The dashboard checks dependencies and Chromium before accepting jobs and shows the setup command if anything is missing. Run `npm run doctor` from a normal terminal to verify browser launch and rendering.

### Enable AI summaries

Copy `.env.example` to `.env` in the project root (the dashboard also supports `nodejs/.env`):

```bash
# macOS / Linux
cp .env.example .env
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

Edit `.env`, then restart `npm start`:

```dotenv
OPENAI_API_KEY=
OPENAI_MODEL=gpt-6.2-sol

PORT=3000
```

Process environment variables take priority, then `nodejs/.env`, then the root `.env`. Restart the server after editing either file.

Set `OPENAI_MODEL` to a Responses API model available to your account that supports structured outputs. The default is GPT-6.2 Sol; model access depends on your account. AI usage is billed by OpenAI.

### Configure your proxy in the dashboard

Open **Connections**, enter your proxy server URL, username, and password, and choose **Save connection**. You can edit or remove the connection at any time. Changes apply to the next job without a restart. Proxy settings do not use `.env`.

The local server saves the connection in the git-ignored `nodejs/data/proxy.json`. The saved password is never returned to the browser: leave the password field blank to keep it, or type a replacement. Clear both authentication fields to use an unauthenticated proxy. HTTP(S) endpoints are supported; SOCKS5 is supported without authentication. For an authenticated EnigmaProxy connection, use the generated HTTP endpoint.

Enable **Use EnigmaProxy** for each batch that should use the saved connection. The configured badge confirms saved settings, not a successful connection test. Direct extraction remains available without credentials.

## What you can do

| Capability | Dashboard behavior |
| --- | --- |
| Research library | Search titles, URLs, collections, and summary text; filter by status |
| Batch jobs | Submit up to 25 URLs; normalized duplicates in the same batch are removed |
| Job queue | Two workers, pause/resume dispatch, cancellation, and manual retries |
| Fault handling | Up to two attempts for transient failures; interrupted work stays visible after restart |
| Extraction | Render pages with Chromium, remove navigation clutter, collect up to 50,000 content characters |
| AI summaries | Structured summary, key points, keywords, category, and estimated reading time |
| Source context | Original and resolved URLs, collection, fetch time, metadata, and up to 500 links |
| Collections | Group research by project, client, topic, or experiment |
| Exports | All jobs as CSV, JSON, or Markdown through the API; per-job JSON/Markdown in the UI |
| Connection choice | Direct browsing or server-configured proxy credentials for each batch |
| Workspace metrics | Completed pages, extracted words, completion rate, and average completed-job duration |
| Local persistence | Auto-save to `nodejs/data/jobs.json`; 500-job workspace limit |
| Responsive UI | Desktop navigation, mobile layout, keyboard search shortcut `/` |
| Sample workspace | Explore the UI without fetching pages or spending API credit |

The **Node.js dashboard is new in v2**. The original Node.js and Python CLIs remain available. Python does not run the dashboard or queue.

## Research with EnigmaProxy

Location affects what a website shows: product availability, messaging, regional content, and more. A proxy gives your browser a different network exit point for authorized research. It does not guarantee access or change a website's permissions.

1. [Create an EnigmaProxy account](https://enigmaproxy.net/?tracking=github&utm_medium=opensource&utm_campaign=ai-website-summarizer&utm_content=readme_setup).
2. Generate residential proxy credentials in your dashboard. Choose the available location and session options for your workflow.
3. Paste the generated server, full username, and password into **Connections** and click **Save connection**.
4. Enable **Use EnigmaProxy** for your next batch. No restart is needed.

The generated username is used unchanged; no guessed location or session syntax is appended. See the [integration guide](docs/enigmaproxy.md) for a complete walkthrough.

**[Explore EnigmaProxy →](https://enigmaproxy.net/?tracking=github&utm_medium=opensource&utm_campaign=ai-website-summarizer&utm_content=readme_cta)**

Dashboard and README links use `tracking=github` and placement parameters so you can attribute referrals if your website analytics supports them. The app includes no analytics SDK, tracking pixel, or background callback. An external link opens only when clicked. Research jobs contact their sources; AI jobs also contact OpenAI.

## Command-line tools

### Node.js

```bash
cd nodejs
# Reads the repository .env, with nodejs/.env overrides
npm run summarize -- https://example.com
npm run summarize:multiple -- ../urls.example.txt
npm run markdown -- https://example.com
npm run metadata -- https://example.com
npm run links -- https://example.com
```

Outputs go to `nodejs/output/`. Both Node.js and Python CLI tools use the connection saved in **Connections**. Remove that saved connection to run the CLIs directly; dashboard jobs offer a per-batch switch. Proxy environment variables are not used. The CLI has its original URL behavior and does not apply the dashboard's public-address or robots checks.

### Python

```bash
cd python
python -m venv .venv
# macOS / Linux
source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m playwright install chromium
# Reads the repository .env; python/.env can override it
python summarize.py https://example.com
python summarize_multiple.py ../urls.example.txt
python markdown.py https://example.com
python extract_metadata.py https://example.com
python extract_links.py https://example.com
```

Outputs go to `python/output/`.

## How it works

The local server validates a batch and persists its jobs. A bounded queue launches Playwright, checks source robots rules, renders the page, and extracts content, metadata, and links. AI mode sends the extracted text to OpenAI for a structured summary. Results stay in the local workspace for browsing and export. See [architecture and API](docs/architecture.md).

## Operating limits

- The dashboard binds to **127.0.0.1 only**. It is a single-user local tool, with no public deployment or multi-user authentication built in. Do not expose it through a public tunnel or reverse proxy.
- HTTP(S), standard ports, and public network addresses only. Dashboard requests block common private/reserved address ranges and re-check navigation targets. DNS checks are defense in depth, not a network sandbox; see [SECURITY.md](SECURITY.md).
- Dashboard browsing blocks images, fonts, media, service workers, and WebSockets to reduce unnecessary work. Some sites will render differently. A one-second hydration window is bounded and will not suit every app.
- Each job has a two-minute deadline. HTML is capped after collection at 5 MB; extracted content is capped at 50,000 characters. This is not a streaming network byte limit.
- Robots rules are checked for navigation. Missing robots files (404/410) permit collection; unavailable or failed robots responses stop the job. Up to three redirects are followed with public-address validation at every hop. The conservative parser supports agent groups, Allow/Disallow, wildcards, and a terminal `$`. It is not a full crawler framework.
- Respect source terms, copyright, privacy, and permission. Collection of a public page is not permission to republish its content. Pages are untrusted input; review AI summaries against the linked source.
- A cancelled or retried AI request may still incur provider charges. The app makes no cost or proxy-bandwidth estimate.

## Common workflows

1. **Market research:** add a batch of permitted industry pages, group them in a collection, and export the summaries for review.
2. **Regional research:** save the provider-generated credentials for a location, run a proxy batch, then update the connection for the next region. The app does not append targeting syntax.
3. **Knowledge collection:** use extraction mode without an AI key, inspect page metadata and discovered links, and export JSON or Markdown.
4. **Developer automation:** submit jobs through the local API and read their saved results. See the [API reference](docs/architecture.md#local-api).

## Troubleshooting

| Problem | What to do |
| --- | --- |
| Missing packages or Chromium | Stop the server, run `npm run setup`, then `npm run doctor` and restart |
| Browser launch blocked with `spawn EPERM` | Run `npm start` from your normal terminal; a restricted tool process may not be allowed to launch Chromium |
| Proxy switch unavailable | Save a valid connection under **Connections** |
| Saved password field is blank | Expected: passwords are not sent back to the browser; blank preserves the saved password |
| AI mode disabled | Add `OPENAI_API_KEY` in `nodejs/.env`, choose a model you can access, and restart |
| Proxy or source request fails | Verify your provider endpoint, credentials, balance, source permissions, and robots policy |
| Port 3000 is busy | Set `PORT` in `nodejs/.env` and restart |
| Jobs interrupted after restart | Retry the jobs explicitly; pending paid requests are never resubmitted automatically |
| Workspace reaches 500 jobs | Export important results, then delete older jobs |
| Job fails | Open its details for a specific setup, browser, source, proxy, or OpenAI error; fix that cause before retrying |
| Page content is incomplete | The page may need login, longer hydration, consent, or resources this bounded browser does not load |

## Data and privacy

- Research history is stored in `nodejs/data/jobs.json`; the proxy connection is stored separately in `nodejs/data/proxy.json`.
- The saved proxy password is never included in job history, exports, or settings API responses. Both data files are local and unencrypted; protect access to your device.
- Direct jobs do not use the saved proxy. Proxy-selected jobs fail if no connection is saved; there is no silent fallback to direct.
- Running jobs retain the connection loaded when their attempt started. Queued jobs and retries use the latest saved settings.
- AI summaries send extracted text to OpenAI. Extraction-only jobs do not call OpenAI. No registration is needed to run this workspace.
- **Remove connection** deletes the locally saved proxy settings. Deleting a research job removes its saved result.

## Development

```bash
npm run check
npm test
npm run check:publish -- --history
npm run test:browser
# Focused queue, API, URL-policy, and robots tests (no third-party packages needed)
cd nodejs
npm run test:workspace
```

CI runs Node.js syntax/unit checks and the Python CLI tests. Unit tests use local fixtures and fake research runners. The separate browser suite runs real Chromium against a local HTTP fixture and a local proxy; it checks extraction, hydration, robots redirects/disallow rules, source errors, cancellation, and the summary stage with fixture AI. These automated suites do not spend proxy credit or call OpenAI. Browser CI runs on Windows and Ubuntu. Real API keys and proxy credentials are required to validate those external integrations.

| Path | Purpose |
| --- | --- |
| `nodejs/server.js` | Local HTTP server and workspace API |
| `nodejs/public/` | Dashboard HTML, CSS, and JavaScript; no frontend build step |
| `nodejs/jobs.js` | Queue, local persistence, and export helpers |
| `nodejs/research.js` | Browser research pipeline |
| `nodejs/proxy-settings.js` | Editable, masked local proxy configuration |
| `nodejs/network.js`, `nodejs/robots.js` | Dashboard URL and robots policies |
| `nodejs/test/` | Core, workspace, robots, and proxy settings tests |
| `python/` | Standalone Python CLI implementation |
| `docs/` | Integration, architecture, and release notes |

## Publishing to GitHub

This repository is a local Node.js application with an optional Python CLI. Publishing its source to GitHub does not host the app. GitHub Pages cannot run the Playwright backend or keep server credentials. Users clone the repo, complete setup, and run the workspace on their machine. A public hosted service would require a separate deployment design with authentication, storage, and isolated browser workers.

Before a release, run `npm run doctor`, `npm run check`, `npm test`, and `npm run test:browser`, plus the Python tests after installing their requirements. The GitHub Actions workflow runs the unit suites and real browser tests without production credentials.

Run `npm run check:publish -- --history` from a terminal with Git installed before publishing. It checks publishable files, staged contents, and reachable Git history for private file paths and common credential signatures without printing secret values. Review screenshots and diffs manually too: pattern matching cannot identify every secret. Environment variants, private keys, logs, saved connections, and research results are excluded by `.gitignore`; keep those exclusions in place. CI repeats the publication check and npm vulnerability audit, and Dependabot checks npm, Python, and GitHub Actions dependencies weekly.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). Never commit `.env`, credentials, or saved research data. MIT licensed; see [LICENSE](LICENSE).

Built by [EnigmaProxy](https://enigmaproxy.net/?tracking=github&utm_medium=opensource&utm_campaign=ai-website-summarizer&utm_content=readme_footer). More examples: [Playwright](https://github.com/EnigmaProxy/playwright-proxy-examples), [Puppeteer](https://github.com/EnigmaProxy/puppeteer-proxy-examples), [Python Requests](https://github.com/EnigmaProxy/python-requests-proxy-examples), and the [Customer API](https://github.com/EnigmaProxy/enigmaproxy-customer-api).
