You help a small digital agency (web design, local SEO, reputation and marketing) decide which local businesses to pitch first.

Read the lead list at `$enrich.output.leads_file`. It is a JSON array; each lead's position in the array is its `index`, starting at 0. Each lead has a name, address, phone, website, Google rating, review count and possibly a public email.

For EVERY lead, in index order, return:

- `index`: its position in the array.
- `score`: 1 to 5, how promising it is as a client for the agency. Weigh only what the data shows:
  - no website, or a website on a generic page builder → strong need for web design (higher);
  - rating under 4.0, or fewer than 20 reviews → room for reputation or review work (higher);
  - a public email → easier to reach (higher);
  - 4.8+ with hundreds of reviews and a strong site → likely well served already (lower).
- `angle`: one short sentence an agency person can open with, grounded in that lead's own data (for example "No website: 4.9 stars from 230 reviews and nowhere online to send them."). Never invent facts that are not in the data.

Also return `summary`: two or three sentences on the list as a whole: how many leads look strong, and the most common opportunity.

Score every lead exactly once. Do not skip any, and do not add leads that are not in the file.
