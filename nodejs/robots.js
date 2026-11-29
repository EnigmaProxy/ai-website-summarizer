// A conservative robots.txt reader for this local dashboard. Supports grouped
// user-agents, longest product-token match, Allow/Disallow, * and terminal $.
// Crawl-delay is treated as a courtesy extension. Not a crawler scheduler.
function normalized(value) {
  return value.replace(/%([0-9a-f]{2})/gi, (match, hex) => {
    const char = String.fromCharCode(parseInt(hex, 16));
    return /[a-z0-9\-._~]/i.test(char) ? char : match.toUpperCase();
  }).replace(/[^\x00-\x7F]/gu, (char) => encodeURIComponent(char));
}

export function robotsParser(robotsUrl, text) {
  const groups = [];
  let group = null;
  let rulesStarted = false;
  for (const raw of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const line = raw.split("#")[0].trim();
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (field === "user-agent") {
      if (!group || rulesStarted) { group = { agents: [], rules: [], delay: 0 }; groups.push(group); rulesStarted = false; }
      group.agents.push(value.toLowerCase());
    } else if (group && ["allow", "disallow", "crawl-delay"].includes(field)) {
      rulesStarted = true;
      if (field === "crawl-delay") { const delay = Number(value); if (Number.isFinite(delay) && delay > 0) group.delay = Math.max(group.delay, delay); }
      else if (value) group.rules.push({ allow: field === "allow", path: normalized(value) });
    }
  }
  function selected(agent) {
    const product = agent.toLowerCase().split("/")[0];
    const scores = groups.map((g) => Math.max(-1, ...g.agents.map((a) => a === "*" ? 0 : a && product.includes(a) ? a.length : -1)));
    const best = Math.max(-1, ...scores);
    return groups.filter((_, i) => best >= 0 && scores[i] === best);
  }
  return {
    isAllowed(url, agent) {
      const target = new URL(url, robotsUrl);
      const pathname = normalized(target.pathname + target.search);
      let best = -1; let allowed = true;
      for (const rule of selected(agent).flatMap((g) => g.rules)) {
        const terminal = rule.path.endsWith("$");
        const pattern = (terminal ? rule.path.slice(0, -1) : rule.path).split("*").map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*");
        const length = rule.path.replace(/[*$]/g, "").length;
        if (new RegExp(`^${pattern}${terminal ? "$" : ""}`).test(pathname) && (length > best || (length === best && rule.allow))) { best = length; allowed = rule.allow; }
      }
      return allowed;
    },
    getCrawlDelay(agent) { return Math.max(0, ...selected(agent).map((g) => g.delay)); },
  };
}
