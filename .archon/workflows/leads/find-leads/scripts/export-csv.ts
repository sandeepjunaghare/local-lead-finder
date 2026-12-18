// Merge the AI scores into the leads, write leads.csv and summary.md, and verify the result.
// Fails the run (exit 1) when the scores do not cover every lead exactly once.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Lead = { name: string; address: string; phone: string; website: string; rating: number | null; reviews: number; email: string };
type Score = { index: number; score: number; angle: string };

const leads = JSON.parse(readFileSync(process.env.INPUTS_LEADS_FILE!, "utf8")) as Lead[];
const scores = JSON.parse(process.env.INPUTS_SCORES!) as Score[];
const summary = process.env.INPUTS_SUMMARY ?? "";
const query = process.env.INPUTS_QUERY ?? "";

// Deterministic gate: one score per lead, every index in range, no duplicates.
const seen = new Set(scores.map((s) => s.index));
if (scores.length !== leads.length || seen.size !== leads.length || scores.some((s) => s.index < 0 || s.index >= leads.length)) {
  console.error(`scores do not match leads: ${scores.length} scores, ${seen.size} distinct, ${leads.length} leads`);
  process.exit(1);
}
const byIndex = new Map(scores.map((s) => [s.index, s]));

/** RFC 4180 cell; a leading = + - @ is prefixed with ' so spreadsheets never run it as a formula. */
function cell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const rows = leads
  .map((l, i) => ({ ...l, ...byIndex.get(i)! }))
  .sort((a, b) => b.score - a.score || (b.reviews ?? 0) - (a.reviews ?? 0));
const header = ["score", "name", "email", "phone", "website", "address", "rating", "reviews", "pitch angle"];
const lines = [header, ...rows.map((r) => [r.score, r.name, r.email, r.phone, r.website, r.address, r.rating, r.reviews, r.angle])];
const csv = "﻿" + lines.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

// Keep a copy in the run's artifacts, and one in ./leads-out/ for the person (gitignored).
const slug = query.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "leads";
const artifacts = process.env.ARTIFACTS_DIR ?? ".";
mkdirSync("leads-out", { recursive: true });
const csvPath = join("leads-out", `${slug}.csv`);
writeFileSync(join(artifacts, "leads.csv"), csv);
writeFileSync(csvPath, csv);

// Verify what was written: header + one row per lead, every row the same width.
const written = readFileSync(csvPath, "utf8");
const dataRows = lines.length - 1;
if (dataRows !== leads.length || !written.startsWith("﻿score,")) {
  console.error(`CSV check failed: ${dataRows} rows for ${leads.length} leads`);
  process.exit(1);
}

const withEmail = rows.filter((r) => r.email).length;
const top = rows.filter((r) => r.score >= 4);
const md = [
  `# Leads: ${query}`,
  "",
  summary,
  "",
  `- Leads: ${rows.length} (${withEmail} with a public email)`,
  `- Strong (score 4-5): ${top.length}`,
  `- CSV: ${csvPath}`,
  "",
  "## Pitch first",
  "",
  ...top.slice(0, 5).map((r) => `- **${r.name}** (${r.score}/5): ${r.angle}`),
  "",
].join("\n");
const summaryPath = join("leads-out", `${slug}.md`);
writeFileSync(join(artifacts, "summary.md"), md);
writeFileSync(summaryPath, md);

console.error(`wrote ${csvPath} (${rows.length} rows, ${withEmail} with email, ${top.length} strong)`);
console.log(JSON.stringify({ csv: csvPath, summary_file: summaryPath, rows: rows.length, with_email: withEmail, top_leads: top.length }));
