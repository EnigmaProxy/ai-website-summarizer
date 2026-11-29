// Persist only curated diagnostics, never raw provider messages or credentials.
export function jobFailure(error) {
  const message = error instanceof Error ? error.message : String(error);
  const status = Number(error?.status || error?.cause?.status || message.match(/\b(?:HTTP\s*|status\s*|failed:\s*)(\d{3})\b/i)?.[1]);
  if (/spawn.*(?:EPERM|EACCES)|BROWSER_PERMISSIONS/i.test(message)) return { code: "BROWSER_PERMISSIONS", message: "This process is not allowed to launch Chromium. Stop the server and run npm start from a normal terminal on your computer.", retryable: false };
  if (error?.code === "ERR_MODULE_NOT_FOUND" || /Cannot find (?:package|module)/i.test(message)) return { code: "SETUP_REQUIRED", message: "Required packages are missing. Stop the server, run npm run setup from the project folder, then restart with npm start.", retryable: false };
  if (/Executable doesn't exist|Chromium unavailable|Chromium is not installed|browserType.launch.*executable/i.test(message)) return { code: "BROWSER_MISSING", message: "Chromium is not installed. Run npm run setup, then restart the server.", retryable: false };
  if (/OPENAI_API_KEY is missing/i.test(message)) return { code: "AI_KEY_MISSING", message: "Add OPENAI_API_KEY to the root .env and restart the server.", retryable: false };
  if (/OpenAI/i.test(message)) {
    if (status === 401 || /Incorrect API key|invalid_api_key/i.test(message)) return { code: "AI_AUTH", message: "OpenAI rejected the API key. Check OPENAI_API_KEY in .env and restart.", retryable: false };
    if (status === 404 || /model_not_found|does not exist|do not have access/i.test(message)) return { code: "AI_MODEL", message: "Your OpenAI account cannot access the configured model. Set OPENAI_MODEL to an available model in .env and restart.", retryable: false };
    if (/insufficient_quota|exceeded your current quota/i.test(message)) return { code: "AI_QUOTA", message: "OpenAI API quota is exhausted. Check billing and available API credit.", retryable: false };
    if (status === 429) return { code: "AI_RATE_LIMIT", message: "OpenAI rate-limited this request. Wait briefly, then retry.", retryable: true };
    if (status === 400) return { code: "AI_REQUEST", message: "OpenAI rejected the request settings. Check that OPENAI_MODEL supports the Responses API and structured outputs.", retryable: false };
    if (/invalid structured|empty response|refus/i.test(message)) return { code: "AI_RESPONSE", message: "OpenAI did not return a usable structured summary. Try a different source or model.", retryable: false };
    return { code: "AI_CONNECTION", message: "Could not reach OpenAI. Check your network connection and API service availability.", retryable: true };
  }
  if (/Proxy configuration/i.test(message)) return { code: "PROXY_SETTINGS", message: "No proxy connection is saved. Add one in Connections before retrying this proxy job.", retryable: false };
  if (/proxy|ERR_TUNNEL/i.test(message) || status === 407) return { code: "PROXY_CONNECTION", message: "Proxy connection failed. Check the saved server, username, password, and provider balance.", retryable: false };
  if (/disallowed by robots/i.test(message)) return { code: "ROBOTS_DISALLOWED", message: "The source disallows this page in robots.txt. Choose an allowed source.", retryable: false };
  if (/crawl delay/i.test(message)) return { code: "CRAWL_DELAY", message: "This source requires a crawl delay longer than this dashboard supports.", retryable: false };
  if (/robots/i.test(message)) return { code: "ROBOTS_UNAVAILABLE", message: "Could not verify the source robots.txt policy. Check the source connection or try another page.", retryable: false };
  if (/private|reserved network|standard HTTP|Only HTTP|complete http/i.test(message)) return { code: "SOURCE_URL", message: "The source URL is not permitted. Use a public HTTP(S) page on a standard port.", retryable: false };
  if (/ENOTFOUND|ERR_NAME_NOT_RESOLVED|EAI_AGAIN/i.test(message)) return { code: "SOURCE_DNS", message: "The source hostname could not be resolved. Check the URL and your network connection.", retryable: true };
  if (status >= 400) return { code: `SOURCE_HTTP_${status}`, message: `The source returned HTTP ${status}. ${[401, 403].includes(status) ? "It may require authorization or may block this browser." : "Check the page URL and source availability."}`, retryable: status === 429 || status >= 500 };
  if (/timeout|timed out/i.test(message)) return { code: "SOURCE_TIMEOUT", message: "The source took too long to load. Try again or choose a faster page.", retryable: true };
  if (/No readable|empty or invalid HTML/i.test(message)) return { code: "SOURCE_EMPTY", message: "The page had no readable content. It may require login or additional rendering.", retryable: false };
  if (/HTML limit|too large/i.test(message)) return { code: "SOURCE_TOO_LARGE", message: "The source exceeds the dashboard page-size limit.", retryable: false };
  return { code: "RESEARCH_ERROR", message: "Research failed unexpectedly. Run npm run doctor to check the runtime, then retry.", retryable: /network|net::|ERR_|ECONN|connection|temporar/i.test(message) };
}
