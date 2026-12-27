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
- Photo names (every business, every future website too): uploads keep any name (IMG_001, WhatsApp Image...); sync gives each post/blog photo its own `image_file` (keyword slug) and `image_alt` (src/photoname.js). A website must serve blog/post photos from its own domain under `image_file` with `image_alt` (copy step before build: website repo scripts/blog-images.mjs, StorageWale storagewale/scripts/blog-images.mjs) and use them as og:image and Article image; GBP uploads use `image_file` too.
- From Jan 2027 every post has its own time anywhere in the 24 hours (month generator, `post_time_window`, default 00:00-23:59); no two posts at the same time.

## Layout
businesses/<id>.json config - src/ engine - scripts/ CLI - widget/ website widget - out/<id>/ generated posts.json - docs/ notes.

## Google Sheet is the source of truth
Pradeep edits one Google Sheet (tabs: Businesses, <id>_posts per profile, Photos); `npm run sync` (src/sheet.js, scripts/sync.js) rebuilds businesses/<id>.json, out/<id>/posts.json and out/<id>/photos.json from it. Do not hand-edit those JSON files, change the sheet (or the generator that fills it). Sheet ID is in `.env` as GBP_SHEET_ID; the sheet is link-shared, so no customer data in it. `npm run sheet:export` rebuilds an .xlsx from the JSON (first upload only).

## Website blogs (separate from GBP posts)
`<id>_posts` = GBP updates (short, daily, also in the widget). `<id>_blogs` = website-only articles (700-1400 words, Markdown body, one long-tail keyword each, page /blogs/<slug>/), never posted to GBP. `npm run blogs -- <id> <YYYY-MM>` / the "Generate month of blogs" Action (src/blogs.js) writes `out/<id>/<YYYY-MM>.blogs.csv` for import; Blog keywords are informational (questions, how-tos, cost factors, checklists, comparisons) and never name an area or a page the site already has (takenTopics: areas list + sitemap pages), so blogs do not compete with the area pages; each blog gets a different angle (BLOG_ANGLES). Count = Businesses `blogs_per_month` (empty = 8). Sync writes `out/<id>/blogs.json` (body + rendered html), only if the tab exists. The website (Astro, repo DRSGURGAON/website) builds /blogs/<slug>/ pages from out/amex/blogs.json at build time (src/data/blogs.ts), only on/after the blog date; its "Build and deploy" Action builds daily 06:00 IST into a `deploy` branch that Hostinger Git pulls (HOSTINGER-GIT.md there).

Since 2026-12-27: two blogs a month per website (5th, 20th), researched and written by hand: docs/blog-playbook.md; written up to 20 March. Everything is LOCKED until 31 March 2027 (pages, titles, plan); changes only from April.

## Start here
Read docs/SYSTEM.md first (one page: sites, what runs when, sessions, rules, common commands, open items). Older decisions and details: docs/HISTORY.md (grep it, do not read it whole). Weekly numbers: out/WEEKLY.md.

## Saving tokens (Pradeep 2026-12-20)
- Read only the files the task needs; never read the whole repo, HISTORY.md or long reports end to end.
- Session reports to the main session: at most 2 lines (what was done + commit). Write more only for a problem or a question for Pradeep.
- New dated decisions: one line in docs/HISTORY.md; update docs/SYSTEM.md only if the map changed.
