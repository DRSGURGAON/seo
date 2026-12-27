# SEO system: one-page map (read this first, not the whole repo)

Updated 2026-12-20. Owner: Pradeep (Gurgaon), Hinglish, short answers. Full history: CLAUDE.md "Status" and docs/research/LOG.md (read only if needed).

## Sites
| Site | Repo / branch | Deploy | Facts file |
|---|---|---|---|
| AmEx americanpackersncr.in (Astro) | DRSGURGAON/website, default branch (session branch claude/sister-website-audit-plan-2h7488) | push = build + deploy | website FACTS.md |
| DRS defencerelocationservices.in (static HTML) | DRSGURGAON/website, branch drs-website | "DRS website deploy" Action (id 444537744) -> drs-deploy, 5x a day | drs-website scripts/FACTS.md |
| StorageWale storagewale.com | DRSGURGAON/website, branch storagewale-src -> storagewale | Action | storagewale FACTS |
| Engine (posts, blogs, reports) | DRSGURGAON/seo, main (PUBLIC: no secrets) | Actions | src/blogs.js CATEGORY_FACTS |

GBP profiles: amex (main), amex81 (Sector 81, open 24h). DRS GBP = outside agency. StorageWale = no GBP.

## What runs by itself (IST)
| When | What | Output |
|---|---|---|
| 04:37 daily | Google review count (gbp-stats.yml) | out/<id>/gbp.json, gbp-history.json |
| 05:17 daily | Sync from Google Sheet (sync.yml) | out/<id>/posts.json, blogs.json |
| 10:37 on the 2nd and 17th | Blog session: checks the slot; all blogs to 20 March 2027 are written (docs/blog-playbook.md) | own-blogs/, storagewale-src |
| 13:19 daily | Research session | docs/research/<date>.md |
| 14:05 daily | Daily content (daily.yml): Gemini GBP posts | sheet + sync |
| 15:47 on odd dates, 1 Jan to 31 Mar 2027 | DRS pages session: ONE new page, Delhi/NCR/routes (drs-website scripts/pages-queue.md) | commits drs-website |
| 16:23 on even dates, 1 Jan to 31 Mar 2027 | AmEx pages session: ONE new page, Gurgaon sectors (scripts/amex-pages-queue.md) | commits the AmEx branch |
| paused | AmEx pages session (queue website scripts/amex-pages-queue.md), starts when the DRS list is done | commits AmEx |
| Mon 09:11 | Rankings (rank.yml, Serper, 61+ keywords) + audit + index check | out/<id>/RESULTS.md, AUDIT.md, INDEX.md |
| Mon 10:37 | Search Console report (gsc.yml) | out/<id>/GSC.md, KEYWORD-PLAN.md |
| 2nd of month 06:13 | Citations check (citations.yml, ~55 Serper credits) | out/citations/CITATIONS.md; kits docs/citations/KITS.md |

Persistent sessions: AmEx pages session_01UvLJLwtb9ASZuu9u3rmCce, DRS pages session_01UvLJLwWx8w9ozeVYXm8H9Q, research session_01UvLJLuNGCg5NGKhK7mhEZN, blogs runner session_01UvLJLte2DAVBuM8b3abWBe.

## Hard rules
- Never invent facts, prices, clients, awards. New fact = Pradeep confirms -> add to the site's FACTS file with date.
- Never change URL or H1 of a page that ranks. Old DRS /packers-and-movers-in-gurgaon/ 301s to / (homepage owns "packers and movers gurgaon").
- Blur number plates in photos/videos; keep KUNJEYANS sticker; never show other movers' branded cartons (Interem, Crown...).
- No GBP API, no Localo (not renewed). GBP posts scheduled on Google from Claude Desktop: docs/gbp-schedule-prompt.md, monthly ~15th.
- Don't hand-edit sheet-built JSON (out/*/posts.json, blogs.json, businesses/*.json).
- Reviews: ask every customer, no reward, no filtering, no "mention X" (Google policy Apr 2026).

## Common jobs (how)
- Re-run an Action: `gh api -X POST repos/DRSGURGAON/seo/actions/workflows/<file>.yml/dispatches -f ref=main` (gsc quick plan: add `-F 'inputs[quick]=true'`).
- DRS deploy now: `gh api -X POST repos/DRSGURGAON/website/actions/workflows/444537744/dispatches -f ref=drs-website`.
- Add a page job: append a `[ ]` line to the site's queue file; the page session does it.
- New fact: append to FACTS file, commit, send_message to that site's page session.
- Before any video: read docs/video-rules.md (hook first, viewer problem as topic, no logo at the start).
- Video: ffmpeg + OpenCV CSRT plate blur + mido/fluidsynth music (FluidR3_GM). Scripts pattern in an earlier session; outputs to /home/user/drs-video/.
- Video publishing (every business): each new video goes on YouTube, Instagram, Facebook Page (Pradeep 2026-12-24; easiest: Instagram auto-share), WhatsApp status and the Google Business Profile; extra if time: Pinterest, LinkedIn. Google takes max 30 s, 75 MB, 720p or higher, so also export a cut under 30 s. Google post = that cut + text + Call now, posted only after Pradeep's yes. StorageWale has no GBP: YouTube and Instagram only.
- Search Console data: out/<id>/gsc-queries.json (query+page rows), plan in KEYWORD-PLAN.md.

## Open items (update when done)
- Pradeep: AmEx Search Console sitemap + Request indexing (12 area pages); StorageWale GSC access for the sheet Gmail; AmEx homepage facts (year, trucks, Sunday, claims, photos); Sector 56/57 society names; YouTube/Insta links for the DRS packing video.
- Decisions pending: DRS price page as owner of "charges" searches (blog links to it); review WhatsApp system; amex81 category -> Mover; slow DRS new location pages (research 2026-12-18, reports/Local Maps ranking factors 2026.md).

## SEO lock (2026-12-26)
Existing pages are locked on all 3 sites (titles, H1, descriptions, URLs). Do not edit them until 31 March 2027 (Pradeep 2026-12-27: lock everything for 3 months, look at the result, change from April) unless Pradeep asks; see docs/HISTORY.md 2026-12-26 and `scripts/seo-lock.mjs` in each site.
