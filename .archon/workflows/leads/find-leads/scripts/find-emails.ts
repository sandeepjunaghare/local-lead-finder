// For each lead with a website, look for a public contact email on the home and contact pages.
// Polite by design: obeys robots.txt, one request at a time per site, 8 s timeout per page,
// at most 3 pages per site. Never fetches anything behind a login.
import { readFileSync, writeFileSync } from "node:fs";

const UA = "find-leads-archon-workflow/1.0 (public contact lookup)";
const PAGES = ["", "contact", "contact-us"];
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const JUNK = /(\.(png|jpe?g|gif|svg|webp)$)|example\.(com|org)|sentry|wixpress|godaddy|domain\.com|email\.com|yourname|@2x/i;

const leadsFile = process.env.INPUTS_LEADS_FILE!;
const leads = JSON.parse(readFileSync(leadsFile, "utf8")) as Array<{ website: string; email: string }>;

async function get(url: string): Promise<string> {
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow", signal: AbortSignal.timeout(8000) });
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("text")) return "";
    return (await r.text()).slice(0, 500_000);
  } catch {
    return "";
  }
}

/** True when robots.txt disallows all paths for every agent. Fail-open on errors. */
function blockedByRobots(robots: string): boolean {
  let applies = false;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.split("#")[0].trim().toLowerCase();
    if (line.startsWith("user-agent:")) applies = line.slice(11).trim() === "*";
    else if (applies && line.replace(/\s/g, "") === "disallow:/") return true;
  }
  return false;
}

let checked = 0;
let blocked = 0;

async function enrich(lead: { website: string; email: string }) {
  if (!lead.website) return;
  let origin: string;
  try {
    origin = new URL(lead.website).origin;
  } catch {
    return;
  }
  checked++;
  if (blockedByRobots(await get(`${origin}/robots.txt`))) {
    blocked++;
    return;
  }
  for (const path of PAGES) {
    const html = await get(`${origin}/${path}`);
    const mailto = [...html.matchAll(/mailto:([^"'?>\s]+)/gi)].map((m) => decodeURIComponent(m[1]));
    const found = [...mailto, ...(html.match(EMAIL) ?? [])].map((e) => e.toLowerCase()).filter((e) => !JUNK.test(e));
    if (found.length) {
      lead.email = found[0];
      return;
    }
    await Bun.sleep(1000); // one request per second per site
  }
}

// Five sites in parallel; each site is fetched one page at a time.
for (let i = 0; i < leads.length; i += 5) await Promise.all(leads.slice(i, i + 5).map(enrich));

writeFileSync(leadsFile, JSON.stringify(leads, null, 2));
const withEmail = leads.filter((l) => l.email).length;
console.error(`emails found for ${withEmail}/${leads.length} (checked ${checked} sites, ${blocked} blocked by robots.txt)`);
console.log(JSON.stringify({ leads_file: leadsFile, with_email: withEmail, sites_checked: checked, sites_blocked_by_robots: blocked }));
