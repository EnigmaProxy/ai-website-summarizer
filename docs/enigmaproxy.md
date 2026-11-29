# Connect EnigmaProxy to EnigmaProxy Research

Start in direct extraction mode to learn the workflow. Add a proxy when your research needs a different network exit point or location-specific content.

## 1. Generate a connection

Open [EnigmaProxy](https://enigmaproxy.net/?tracking=github&utm_medium=opensource&utm_campaign=ai-website-summarizer&utm_content=integration_guide), sign in, and use the residential proxy generator. Select the location and session options available to your account. Copy the generated server address, complete username, and password.

Country, state, city, ISP, and sticky-session options depend on the product and available pool. Use the current generator as the source of truth. This repository does not invent or reconstruct EnigmaProxy username suffixes.

## 2. Save your connection in the dashboard

Start the app and open **Connections**. Enter the generated server URL, complete username, and password in the proxy editor. Click **Save connection**. No `.env` edit or restart is needed.

The server field initially suggests `http://resi.enigmaproxy.net:12321`. If your account generator gives you a different endpoint, use that endpoint. Authenticated HTTP proxies are supported. SOCKS5 endpoints must be unauthenticated because Chromium does not support SOCKS5 authentication here.

Settings are stored locally in the git-ignored `nodejs/data/proxy.json`. The saved password is never returned by the API. Leave its field blank when editing to retain it, or enter a new password to replace it. To use an unauthenticated proxy, clear both username and password. Choose **Remove connection** to delete the saved configuration.

A configured badge means settings were saved, not that authentication or exit location was tested.

## 3. Start a proxy job

1. Choose **New research**.
2. Enter one or more public URLs, one per line.
3. Choose **Extract content** or **AI summary + extraction**. AI requires an OpenAI key.
4. Give the batch a collection name.
5. Enable **Use EnigmaProxy**, then start the batch.

The queue records the connection selection on each job. A retry uses the current server credentials, retaining the job's proxy/direct selection. A proxy-selected job never silently switches to direct if its connection fails.

## Session behavior

The dashboard launches a browser for each job. It passes your username through unchanged. A generated sticky username retains the provider's configured session behavior; a rotating username uses the provider's rotation behavior. The app does not rotate usernames, guarantee a fixed exit IP, or request a new country per URL. To change location or session settings, generate a new username and save it in **Connections**. New jobs and retries use the latest saved settings; an already-running attempt keeps its original connection.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Proxy switch disabled | Save your proxy endpoint and credentials in **Connections** |
| Authentication/network failure | Compare all three fields with the account generator; verify your balance and plan |
| Page fails only with proxy | Verify the target permits your traffic and that robots.txt can be reached through this connection |
| Wrong region or session | Verify generated username options in the provider dashboard |
| AI mode unavailable | Set `OPENAI_API_KEY` and an accessible structured-output model |
| Empty or incomplete page | Some pages require longer hydration, login, consent, or unsupported resources; the dashboard does not solve challenges |

No particular success rate, target access, IP count, bandwidth use, or savings is promised. Compare direct and proxy results for the pages you are authorized to collect.
