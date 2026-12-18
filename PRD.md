# find-leads: a lead list an agency can act on, from one Archon workflow run

> **Kind:** Archon workflow · **Owner:** sandeepjunaghare · **Brief:** Mini Hackathon Challenge #5, Archon workflows for anything but coding

## The brief

> Think about the things you keep asking your coding agent or second brain to do. A lot of them could be Archon workflows, and turning them into one makes them repeatable, a lot more reliable, and way more token efficient than running one big skill every time.

This PRD takes one such thing, a weekly prospecting chore with no coding in it, and turns it into an Archon workflow.

## Problem

Small agencies (web design, local SEO, reputation, marketing) win clients by pitching local businesses. Every week someone asks a person or an AI agent to "find 20 businesses in <city> I could pitch, with contacts, and tell me who to call first". By hand that takes an hour of searching a map, opening websites and copying details into a spreadsheet. Given to an agent as one big prompt, it is slow and costly, it comes out differently every time, and the agent can invent a phone number or an email that does not exist.

## Evidence

- Assumption: building a 20-business prospect list with contacts by hand takes over an hour. Validate by timing one manual list against one workflow run.
- Observed in real runs (2026-12-18): the workflow produced 20 leads with 9–14 public emails each, in about 55 seconds, for $0.046–$0.064 in model cost.

## Users and the job

- **Primary user:** someone at a small agency who prospects for new local clients, or the agent they hand that chore to.
- **Job:** When I want to pitch a type of local business in a city, I want a short, scored list with contacts and a reason to call, so I can start outreach today.
- **Not for:** bulk email senders, people collecting personal (non-business) data, anyone wanting data from behind a login.

## How the workflow answers the brief

| The brief asks for | How `find-leads` delivers it |
|---|---|
| **Repeatable** | One command, `archon workflow run find-leads --no-worktree "<type> in <city>"`. The same four nodes run in the same order every time, and every run is recorded in `archon workflow runs`. |
| **More reliable** | Facts come from code, never from a model: the official Places API, the businesses' own web pages, the CSV writer. A deterministic gate fails the run unless every lead was scored exactly once, and an empty search stops before any AI spend. |
| **Way more token efficient** | One AI node (the `medium` tier) does only the judgment: score and pitch angle. About 21k tokens and about 5 cents per 20 leads. The HTTP calls and string handling cost no tokens. |
| **Anything but coding** | Input is a business type and a city. Output is a CSV and a short brief a salesperson reads. No code is written or changed: the workflow declares `mutates_checkout: false`. |

## The bet

- **Hypothesis:** if prospecting is one workflow run, an agency will run it every week instead of building lists by hand or re-prompting an agent, because it gives a better list in a minute for cents.
- **Signal:** completed `find-leads` runs, and strong leads (score 4–5) per run.
- **Command:** `archon workflow runs --status completed | grep find-leads` lists each completed run with its search (for example `find-leads · "roofing contractors in Waco, TX"`). Each run's `leads-out/<search>.md` states its strong-lead count.
- **Threshold:** 4 or more completed runs in a week, at least half of them with 1 or more strong leads.
- **Window:** the first two weeks of use.
- **Wrong if:** runs keep finishing with zero strong leads in markets where the user expected some (the scoring is off), or the user goes back to asking an agent for the list.

## Requirements

1. **Search:** given "<business type> in <city>", return up to 20 businesses (name, address, phone, website, rating, review count) from the official Google Places API (New).
2. **Stop early:** when the search returns nothing, cancel the run before any model is called.
3. **Contacts:** for each business with a website, find a public contact email on its home and contact pages. Obey robots.txt, make at most one request per second per site, stop a page after 8 seconds, and never fetch behind a login.
4. **Judgment:** score every lead 1–5 for how promising it is as an agency client, with a one-sentence pitch angle grounded only in that lead's data. Write a 2–3 sentence summary of the list. The AI flags data that looks wrong instead of using it.
5. **Output:** write a CSV sorted by score (RFC 4180, UTF-8 with BOM for Excel, formula-safe cells) and a `summary.md` with the top leads to pitch first, to `leads-out/` and to the run's artifacts.
6. **Verify:** fail the run unless the CSV has exactly one row per lead and every lead has exactly one score.
7. **Secrets:** read `GOOGLE_PLACES_API_KEY` from the environment or the checkout's `.env`. Never print it or write it to a file.

## Acceptance

- [x] `archon validate workflows find-leads` passes.
- [x] `archon workflow test find-leads` passes both fixtures: the happy path completes, and an empty search ends `cancelled` before the AI node.
- [x] A real run on "dentists in Austin, TX" writes 20 scored rows and a summary.
- [x] A real run in a market with weaker businesses ("roofing contractors in Waco, TX") puts a business with no website and few reviews at the top, with a grounded pitch angle.
- [x] The key appears in no log, CSV or summary.
- [x] CI runs validation and the fixtures on every push, with no key and no model calls.

## Non-goals

- Scraping map web pages, or anything behind a login (LinkedIn included).
- Sending email, outreach sequences, or contacting businesses in any way.
- More than one page (20) of results per search.
- CRM sync, saved searches, or de-duplication across runs.
- A user interface. The workflow is the product.

## Open questions

- [ ] Is 20 results per search enough, or should the workflow page through up to 60? Settle after a week of real use.
- [ ] Should the scoring rubric differ by agency type (web design vs reputation)? Settle by running the same market with two rubrics and comparing which list the user would call from.
- [ ] Should a `wait: attention` pause let the user review the scored list before the CSV is written? Not yet: no step is irreversible or public-facing.
