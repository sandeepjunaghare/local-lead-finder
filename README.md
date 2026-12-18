# Local Lead Finder: an Archon workflow

> **Mini Hackathon Challenge #5: Archon workflows for anything but coding.**
> *"Think about the things you keep asking your coding agent or second brain to do. A lot of them could be Archon workflows, and turning them into one makes them repeatable, a lot more reliable, and way more token efficient than running one big skill every time."*

`find-leads` is an [Archon](https://github.com/coleam00/Archon) workflow for a chore small agencies (web design, local SEO, reputation, marketing) repeat every week:

> "Find me 20 local businesses I could pitch, with contacts, and tell me which ones to call first."

```bash
archon workflow run find-leads --no-worktree "roofing contractors in Waco, TX"
# about a minute later:
#   leads-out/roofing-contractors-in-waco-tx.csv   scored, sorted, Excel-ready
#   leads-out/roofing-contractors-in-waco-tx.md    who to pitch first, and why
```

## How it works

Code does the facts. AI does only the judgment.

```
"roofing contractors in Waco, TX"
   │
   ▼
search      [script]  official Google Places API → 20 businesses (name, phone, website, rating, reviews)
   │
   ├─ stop-if-empty [cancel]  no results → stop before any AI spend
   ▼
enrich      [script]  each business's own home + contact pages → public email
                      (robots.txt respected, 1 request/s per site, 8 s timeout, no logins)
   ▼
score       [AI]      1-5 score + a one-line pitch angle per lead, grounded only in that lead's data
   ▼
export      [script]  leads.csv (sorted by score) + summary.md
                      deterministic gate: exactly one score per lead, or the run fails
```

## Real runs

| Search | Leads | With email | Strong (4-5) | Time | AI cost |
|---|---|---|---|---|---|
| dentists in Austin, TX | 20 | 9 | 0 | 54 s | $0.064 |
| roofing contractors in Waco, TX | 20 | 11 | 2 | ~55 s | $0.046 |
| plumbers in Dallas, TX | 20 | 14 | 0 | ~55 s | $0.048 |

The AI said no to the Austin dentists: every one rated 4.8+ with hundreds of reviews, so they are already well served. In Waco it put **Longhorn Roofing** (no website, 10 reviews) first, with the angle *"No website and only 10 reviews at 5.0 stars: they need a site to showcase their work and a plan to collect more reviews."* It also flagged two scraped emails as unreliable instead of passing them along.

## How it meets the brief

| The brief asks for | `find-leads` |
|---|---|
| **Something you keep asking your agent to do** | "Find me businesses to pitch, with contacts, and tell me who to call first": a weekly agency chore with no coding in it. |
| **Repeatable** | One command. The same four nodes run in the same order with the same rules every time, and every run is recorded (`archon workflow runs`). |
| **A lot more reliable** | Search, email lookup and CSV writing are code, so an agent cannot make up a phone number. The export step refuses to finish unless every lead was scored exactly once, and an empty search stops before any AI spend. |
| **Way more token efficient** | Only one node uses a model (the `medium` tier, about 21k tokens, about 5 cents for 20 leads). The HTTP calls and string handling, which a single big skill would spend tokens on, cost nothing here. |

It is also safe by design: official API only, never scraped map pages. robots.txt is obeyed, nothing is fetched behind a login, nothing is sent to a business, and the key is never printed.

The full requirements, the bet and the acceptance checks are in [`PRD.md`](PRD.md).

## Setup

1. Install [Archon](https://archon.diy/getting-started/installation/) 0.19+ and a provider (`archon provider add claude`, `archon ai default claude`).
2. Get a Google API key with **Places API (New)** enabled (Google Cloud Console → APIs & Services).
3. Clone this repo and add the key:

   ```bash
   git clone https://github.com/sandeepjunaghare/local-lead-finder && cd local-lead-finder
   cp .env.example .env    # then put your key after GOOGLE_PLACES_API_KEY=
   ```

4. Run it: `archon workflow run find-leads --no-worktree "dentists in Austin, TX"`

`--no-worktree` runs it in your checkout, where `.env` is. The workflow never changes your files: it declares `mutates_checkout: false` and writes only to `leads-out/` (gitignored) and the run's artifacts.

## Test it without spending anything

```bash
archon validate workflows find-leads   # schema, references, prompt file
archon workflow test find-leads        # fixtures: the happy path, and the red path (empty search stops before AI)
```

CI runs both on every push.

## Files

| File | Role |
|---|---|
| [`find-leads.yaml`](.archon/workflows/leads/find-leads/find-leads.yaml) | The workflow: nodes, gates, typed outputs |
| [`scripts/search-places.ts`](.archon/workflows/leads/find-leads/scripts/search-places.ts) | Google Places Text Search (New) |
| [`scripts/find-emails.ts`](.archon/workflows/leads/find-leads/scripts/find-emails.ts) | Polite public-email lookup |
| [`commands/score-leads.md`](.archon/workflows/leads/find-leads/commands/score-leads.md) | The only prompt: scoring rubric and pitch angle |
| [`scripts/export-csv.ts`](.archon/workflows/leads/find-leads/scripts/export-csv.ts) | CSV (RFC 4180, BOM for Excel, formula-safe) + summary, with the coverage gate |
| [`fixtures/`](.archon/workflows/leads/find-leads/fixtures/) | Dry-run fixtures for `archon workflow test` |

## Known limits

- One page of 20 results per search.
- Email lookup is a regex over the home and contact pages, so it can pick up a stray address. The scoring step reads the data and points out emails that look wrong.

## License

MIT
