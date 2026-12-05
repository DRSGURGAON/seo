# GBP Automation Engine (repo: seo)

Owner: Pradeep (Gurgaon). Businesses: American Express Packers and Movers (amex), Defence Relocation Services (drs), StorageWale. Casual Hinglish, wants copy-paste-ready output and speed.

## What this does
Generate unique SEO Google Business Profile posts per business, one per day, and publish them in two places:
1. Google: scheduled in Google's own Business Profile editor (schedule option), by hand or with the gbp skill in the browser. No Localo (dropped 2026-12-03) and no GBP API (rejected twice, not pursued).
2. The business website, via `widget/gbp-posts.js` reading `out/<id>/posts.json` ("one post, two outputs").

## Rules
- Repo is PUBLIC: never commit API keys, tokens, passwords or customer data. Use `.env` (git-ignored).
- Business name in GBP must be plain real-world name, no keywords/Unicode bold.
- Posts: 700-1000 chars, primary keyword in opener, secondary in closer, similarity to any other post < 0.5 (`npm run check`), no phone numbers in text, one photo, CTA = Call now.
- Photos: real business photos from a pool, rotated; no repeats until the pool is used. AI photos (Gemini, `npm run photos`) only for posts without one, only generic scenes (no text, logos, branded trucks, faces), and only after Pradeep approves them in the AI_Photos tab.
- Widget shows a post only on/after its date; offer posts (type = offer) hide after offer_end.
- From Jan 2027 every post has its own time anywhere in the 24 hours (month generator, `post_time_window`, default 00:00-23:59); no two posts at the same time.

## Layout
businesses/<id>.json config - src/ engine - scripts/ CLI - widget/ website widget - out/<id>/ generated posts.json - docs/ notes.

## Google Sheet is the source of truth
Pradeep edits one Google Sheet (tabs: Businesses, <id>_posts per profile, Photos); `npm run sync` (src/sheet.js, scripts/sync.js) rebuilds businesses/<id>.json, out/<id>/posts.json and out/<id>/photos.json from it. Do not hand-edit those JSON files, change the sheet (or the generator that fills it). Sheet ID is in `.env` as GBP_SHEET_ID; the sheet is link-shared, so no customer data in it. `npm run sheet:export` rebuilds an .xlsx from the JSON (first upload only).

## Website blogs (separate from GBP posts)
`<id>_posts` = GBP updates (short, daily, also in the widget). `<id>_blogs` = website-only articles (700-1400 words, Markdown body, one long-tail keyword each, page /blogs/<slug>/), never posted to GBP. `npm run blogs -- <id> <YYYY-MM>` / the "Generate month of blogs" Action (src/blogs.js) writes `out/<id>/<YYYY-MM>.blogs.csv` for import; Blog keywords are informational (questions, how-tos, cost factors, checklists, comparisons) and never name an area or a page the site already has (takenTopics: areas list + sitemap pages), so blogs do not compete with the area pages; each blog gets a different angle (BLOG_ANGLES). Count = Businesses `blogs_per_month` (empty = 8). Sync writes `out/<id>/blogs.json` (body + rendered html), only if the tab exists. The website (Astro, repo DRSGURGAON/website) builds /blogs/<slug>/ pages from out/amex/blogs.json at build time (src/data/blogs.ts), only on/after the blog date; its "Build and deploy" Action builds daily 06:00 IST into a `deploy` branch that Hostinger Git pulls (HOSTINGER-GIT.md there).

## Status (2026-11-21)
AmEx: 30 posts scheduled in Localo 22 Nov - 21 Dec at 11:00 IST, `out/amex/posts.json` is the same set. Photo URLs in it are Localo-hosted (test only); replace with the site's own /gbp/img/*.
Google Sheet sync added 2026-11-21 (DRS, StorageWale rows in the sheet with active = no, to be filled).
Month generator done: `npm run month -- <id> <YYYY-MM>` (src/month.js, src/gemini.js) and the "Generate month of GBP posts" Action write a CSV for the sheet; key = GEMINI_API_KEY (.env locally, repo secret in Actions).
Offers (2026-11-22): `out/amex/offers-2026-11-to-2027-03.csv`, 10% off local shifting, runs 2-7 and 16-25 each month; to be imported into amex_posts; terms in notes confirmed by Pradeep. Photos for them: "Generate AI photos" Action (only = offer, source = pool: own photo + code-drawn offer banner, src/banner.js), review in AI_Photos. Gemini image generation failed 2026-11-24 with free-tier quota 0: needs billing on the key.
amex81 (Sector 81 profile, 2026-11-24): 30 posts in amex81_posts and scheduled in Localo 25 Nov - 24 Dec at 11:00 IST, done by hand in the browser.
One-prompt flow (2026-11-24): skill `.claude/skills/gbp/SKILL.md` ("<id> ke 30 posts") plans dates from the live sheet (`node scripts/batch.js plan`), checks a written batch against all existing posts (`stage`, src/batch.js), pastes it into `<id>_posts`, runs the Sync Action and schedules each post in Localo with the built-in browser. Localo has no public API, so the Localo step is browser automation.
Plans and business types (2026-11-24): Businesses columns `plan` (3500 = 20 posts/month spread over the month, 5000 = 30, empty = daily; src/plans.js) and `category` (business type used in prompts, default packers and movers). Offer posts are each business's own, on top of the plan. New client keywords: skill `.claude/skills/gbp-research` + `node scripts/suggest.js`.
StorageWale (2026-11-24): website only (no GBP profile), one profile per city page: storagewale-gurgaon / -bangalore / -pune (rows 5-7, plan 5000, category managed storage, tabs <id>_posts). `stage` checks new posts against every other business so the cities never copy each other. Widget per city page reads its own out/<id>/posts.json.
Localo dropped (2026-12-03): gbp skill step 5 schedules on Google directly. Localo-hosted photos: run the "Copy photos into the repo" Action (scripts/mirror-photos.js -> photos/pool + photos/mirror.json), then Sync; sync swaps the URLs. Do this before the Localo plan ends.
Sheet import (2026-12-05): Actions ADD rows to the sheet through an Apps Script web app bound to it (apps-script/sheet-import.gs; secrets SHEET_IMPORT_URL, SHEET_IMPORT_TOKEN; adds only, skips ids already there). "Generate month of blogs" now adds its blogs and runs Sync itself; "Add blogs to the sheet" (import-blogs.yml) does the same for earlier runs' artifacts.
StorageWale blogs (2026-12-05): storagewale.com builds /blog/<slug>/ from out/storagewale-<city>/blogs.json (DRSGURGAON/website, branch storagewale-src, built site on branch storagewale). Blog prompt now carries facts per business type (src/blogs.js CATEGORY_FACTS: storage = priced per item, pickup by load size not distance, no survey, written quote) and rejects drafts that contradict them; the website also holds back any blog that still does.
Daily content (2026-12-05): the "Daily content" Action (daily.yml, 14:05 IST, just after Gemini's free quota resets at 13:30 IST) runs scripts/daily.js: src/daily.js plans the nearest missing GBP posts (next 35 days, per plan) and blogs (next 45 days, blogs_per_month) of every business, nearest date first, and writes them within DAILY_REQUESTS Gemini requests (repo variable, default 40); it stops cleanly at the budget or the daily quota and the next day continues. New rows go to the sheet (sheet-import.js, posts and blogs) and Sync runs. Quality rules in src/quality.js (answer-first opening, question headings, FAQ, business name + city, no filler phrases) are checked in code; failing drafts are rewritten. AmEx blog pages emit FAQPage schema.
Photos from Drive (2026-12-05): Pradeep drops photos once a month into Google Drive > "GBP Photos" > <business id> (folders made by the Apps Script, drivePhotos in apps-script/sheet-import.gs). Sync and Daily content call it first (scripts/drive-photos.js): new images become Photos tab rows (photo_id drive-<file id>), then sync copies them into photos/pool (mirror) and points the JSON at the repo copies. pickPhotos: never-used photos first, then least recently used (posts and blogs).
Photo names (2026-12-05): sync gives every post/blog photo its own image_alt and image_file from that post's keyword (src/photoname.js: photo's own alt from the Photos tab + blog keyword or post topic + city). Widget renders <img alt>; the gbp skill uploads to Google under image_file; the AmEx site copies blog photos to /blogs/img/<image_file> at build.
Next: topic engine, DRS and StorageWale details, Drive photo pool, `localo_location` = Localo place id per business (used by the skill).
