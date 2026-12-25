# Audit plan, January 2027

Answer to the remediation brief from ChatGPT (25 December 2026). First step only: what was checked, what we accept, what blocks us. No website was changed.

## 1. Verdict

- **Indexing is not DRS's main problem.** Google's own URL Inspection (22 December) shows 84 of 89 pages indexed. The drop from 57 to 30 came from `site:` searches, which are not a count. The average position is 42: Google knows the pages and prefers others.
- AmEx: 41 of 61 indexed. 11 pages were crawled between July and October and left out; the area-page text was rewritten in December, so a new crawl is worth asking for. 9 were unknown to Google.
- The technical base is clean on all three sites.
- **No visitor or lead tracking runs on any of the three sites.** We cannot say which page brings a call.
- The biggest gaps are proof (real jobs, photos), mentions and links from other sites, and reviews. More pages will not close them.

## 2. Checked on the live sites, 25 December (Observed)

| Check | AmEx | DRS | StorageWale |
|---|---|---|---|
| Sitemap pages answering 200 | 64 of 64 | 91 of 91 | 84 of 84 |
| Wrong canonical, noindex, H1 not exactly one | 0 | 0 | 0 |
| Duplicate titles | 0 | 0 | 0 |
| Broken or redirecting internal links | 0 | 0 | 0 |
| Pages with fewer than 3 internal links | 0 | 0 | 0 |
| Broken structured data; own ratings in schema | 0; 0 | 0; 0 | 0; 0 |
| FAQ in schema but not visible on the page | 0 | 7 pages (all fixed in the build, live 1 January) | 0 |
| Images without alt | 0 | 0 | 0 |
| Median server response from our test machine | 0.40 s | 0.39 s | 0.44 s |
| Visitor tracking | none (code ready, no ID) | none (code ready, no ID) | none (code ready, no ID) |

Not checked: Core Web Vitals field data, layout on real phones, Manual Actions, Security Issues, Google-selected canonical.

## 3. What Google says (pages opened 25 December 2026)

| Topic | Google says | Meaning for us |
|---|---|---|
| Two brands, one address | "If the brands operate independently, you may use a separate profile for each brand at this location." [Guidelines](https://support.google.com/business/answer/3038177). Businesses at one address need different names and "clearly visible differences in signage"; an appeal asks for proof of permanent signage. [Duplicate profiles](https://support.google.com/business/answer/12756178) | AmEx and DRS: **cannot determine** until we know about boards, staff and registration |
| Doorway pages | Example: "multiple domain names or pages targeted at specific regions or cities that funnel users to one page". [Spam policies](https://developers.google.com/search/docs/essentials/spam-policies) | Area pages need real local proof; no mass city pages |
| Scaled content | "Many pages ... for the primary purpose of manipulating search rankings and not helping users ... no matter how it's created". Same page | AI writing is allowed; volume without value is the risk |
| Word count | "Are you writing to a particular word count because you've heard or read that Google has a preferred word count? (No, we don't.)" [Helpful content](https://developers.google.com/search/docs/fundamentals/creating-helpful-content) | Our 800 to 900 word minimum is our own rule, not Google's |
| FAQ rich results | "No longer shown in Google Search results" (change log, June 2026). [Updates](https://developers.google.com/search/updates) | Keep FAQs for readers; the schema brings no extra display |

## 4. The brief, point by point

| Point | Our answer |
|---|---|
| `site:` is not an index count | **Right.** We used it wrongly. Weekly decisions will use URL Inspection |
| Zero new pages until the January audit is complete | **Accept.** Replaces the plan of 2 a week per site. Pages already built still go live on 1 January |
| Drop word count and FAQ as must-pass rules | **Accept.** Keep them as hints; judge usefulness and proof |
| Drop the 3-internal-links rule | **Keep ours.** It stops orphan pages and does no harm |
| Drop fixed blog and daily post quotas | **Accept for blogs:** fewer, only with demand and facts. GBP posts may go on as customer updates, not for ranking |
| Human approval of every page | **Accept in short form:** a 5-line summary per page (facts, prices, area, claims, photos) for Pradeep's yes |
| Same-address check of AmEx and DRS | **Accept, first priority.** Needs owner facts |
| Trademark lawyer for the American Express name | **Accept.** We prepare the facts, a lawyer decides. No name or domain change now |
| Old Bangalore number on americanpackersmovers.in | Checked: the site is a Bangalore movers site with 7676767570 and also the AmEx number 9008590012. Owner decides its future |
| Old Localo page of DRS | Checked: still live, correct phone, 4.8 and 216 reviews. It ranks first for "defence relocation services gurgaon", above our site, so it should be removed (research 25 December) |
| StorageWale facility facts | **Accept.** Needs owner facts for each city |
| Lead tracking | **Accept, high priority** |
| Five keyword comparisons | To do in January, with dated results |

## 5. Work order

| # | Task | Who | When |
|---|---|---|---|
| 1 | AmEx Request indexing, 22 pages (docs/INDEX-REQUESTS-JAN-2027.md) | Pradeep | from now |
| 2 | Same-address facts for AmEx and DRS | Pradeep, then Claude writes the assessment | before 1 January |
| 3 | Visitor tracking: calls, WhatsApp, forms on all three sites | Pradeep creates the IDs, Claude installs | build before 1 January |
| 4 | Deploy and check every changed page live | Claude | 1 January |
| 5 | Review message to every customer, no reward, no filter | Claude writes, Pradeep sends | from now |
| 6 | Proof from 5 real jobs each for AmEx and DRS: photos, area, what was moved, customer permission | Pradeep | January |
| 7 | Main directories with one name, address and phone | Pradeep with our kits | January |
| 8 | Five keyword comparisons and area-page review (keep, improve, merge) | Claude | January |
| 9 | StorageWale facility sheet per city | Pradeep | January |
| 10 | 10 local partners asked for a real mention | Pradeep, Claude writes the message | February |
| 11 | Decide on new pages from data | Both | end of January |

## 6. Needed from Pradeep

1. Same address: boards are separate (answered 25 December). Still open: separate staff and rooms.
2. Analytics IDs for the three sites (IDs are public, no password).
3. StorageWale Search Console: access for the report account.
4. Search Console, for each site: is "Manual actions" and "Security issues" empty?
5. StorageWale: is the facility in each city owned, rented or a partner's? Is it staffed?
6. Photos and permission from real jobs.

## 7. Same-address assessment (25 December, first reading)

| Point | What we know | Source |
|---|---|---|
| Boards | Each business has its own board; a photo shows a DRS board outside and an AmEx board inside | Pradeep, his photos |
| Tax registration | The two boards and websites carry different GSTINs | Observed |
| Phones | Different main numbers. The second number on the DRS board, 7009920160, is also StorageWale's number | Observed |
| Staff, separate rooms, customer visits | Not known | ask |

**Result: likely fine to keep both profiles, not proven.** Google asks for brands that operate independently and permanent, clearly different signs. Both websites show a fixed, lit board over the office door (AmEx photo confirmed as real by Pradeep, 25 December); the printed banners are extra. Keep a plain phone photo of both boards as proof in case Google asks. Do not merge, rename or move a profile. Do not use one photo with both names.

## 7. Rollback

Each site is in Git. A bad change is undone by reverting its commit and deploying again. No URL or H1 of a ranking page changes without a written reason.
