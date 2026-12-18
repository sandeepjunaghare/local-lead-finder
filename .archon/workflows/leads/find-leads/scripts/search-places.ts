// Search the official Google Places API (Text Search, New) for "<type> in <city>".
// Writes the leads to $ARTIFACTS_DIR/leads.json and prints {query, count, leads_file} as JSON.
// Diagnostics go to stderr; stdout is the node's result.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PLACEHOLDER = "your-google-places-api-key-here";

/** Reads the key from the environment, else from the checkout's .env. Never prints it. */
function readKey(): string {
  let key = (process.env.GOOGLE_PLACES_API_KEY ?? "").trim();
  if (!key && existsSync(".env")) {
    const line = readFileSync(".env", "utf8").split(/\r?\n/).find((l) => l.startsWith("GOOGLE_PLACES_API_KEY="));
    key = (line ?? "").slice("GOOGLE_PLACES_API_KEY=".length).trim().replace(/^["']|["']$/g, "");
  }
  if (!key || key === PLACEHOLDER) {
    console.error("GOOGLE_PLACES_API_KEY is not set. Add it to .env in the checkout and run with --no-worktree.");
    process.exit(1);
  }
  return key;
}

const query = (process.env.ARGUMENTS ?? "").trim();
if (!query) {
  console.error('Give a search, e.g. archon workflow run find-leads --no-worktree "dentists in Austin, TX"');
  process.exit(1);
}

const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-Goog-Api-Key": readKey(),
    "X-Goog-FieldMask":
      "places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount",
  },
  body: JSON.stringify({ textQuery: query, pageSize: 20 }),
  signal: AbortSignal.timeout(15000),
});
const body = (await res.json()) as { places?: any[]; error?: { message?: string } };
if (!res.ok) {
  console.error(`Google Places error (${res.status}): ${body.error?.message ?? "unknown"}`);
  process.exit(1);
}

const leads = (body.places ?? []).map((p) => ({
  name: p.displayName?.text ?? "",
  address: p.formattedAddress ?? "",
  phone: p.nationalPhoneNumber ?? "",
  website: p.websiteUri ?? "",
  rating: p.rating ?? null,
  reviews: p.userRatingCount ?? 0,
  email: "",
}));

const leadsFile = join(process.env.ARTIFACTS_DIR ?? ".", "leads.json");
writeFileSync(leadsFile, JSON.stringify(leads, null, 2));
console.error(`found ${leads.length} businesses for "${query}"`);
console.log(JSON.stringify({ query, count: leads.length, leads_file: leadsFile }));
