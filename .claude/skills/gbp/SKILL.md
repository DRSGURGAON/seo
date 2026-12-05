---
name: gbp
description: One-prompt GBP posts for a business - "amex81 ke 30 posts", "drs ka January", "storagewale ke 15 post schedule karo". Plans the next free dates from the Google Sheet, writes unique SEO posts, adds them to the <id>_posts tab, and schedules every post on Google (Business Profile scheduler) with photo and Call now, using the built-in browser. Use whenever Pradeep names a business and asks for posts, a month, or scheduling.
---

# GBP batch: sheet + Google scheduling from one prompt

Pradeep says a business id (Businesses tab `id`, e.g. `amex`, `amex81`, `drs`) and either a count ("30 posts") or a month ("January"). Default: next month, sized by the business's plan.

Plans (Businesses tab `plan`, src/plans.js): `3500` = 20 posts a month spread over the whole month, `5000` = 30 (daily), empty = daily. With `--month` the plan is the quota (minus posts that month already has); with `--count` the posts are spaced the same way. Offer posts (`type = offer`) are the business's own offers, on top of the plan. A new business with no keywords yet: run the gbp-research skill first. Do everything below without asking, in order, and report at the end. Stop and ask only where this file says "stop".

Browser: always the **built-in browser** (`mcp__Claude_Browser__*`), never Claude in Chrome. Pradeep signs in to Google there once; if a sign-in page shows up, stop and ask him to sign in in the browser pane, then continue.

Never do: change other businesses' rows or tabs, edit `businesses/*.json` or `out/*/posts.json` by hand, publish "now" instead of scheduling, type passwords.

## 1. Plan (no duplicates by construction)

```
node scripts/batch.js plan <id> --count 30        # or: --month 2027-01
```
Reads the live sheet (`GBP_SHEET_ID` in `.env`; if missing, write `GBP_SHEET_ID=<sheet id>` into `.env`, it is git-ignored) and writes `out/<id>/batch/plan.json`: dates (the day after the last post, never today or earlier), one posting time per date (business rule), the sheet row to paste at, keywords, services, areas, season, and titles to avoid.
- "No business" / "No <id>_posts tab": stop and tell Pradeep exactly what to add (row in Businesses; tab made by duplicating any `*_posts` tab and keeping only the header row).
- If `out/<id>/batch/localo.json` exists from an earlier run and the sheet already holds those posts, skip to step 5 (resume): only the scheduling part was unfinished. (The file keeps its old name; it is the per-post schedule list.)

## 2. Write the posts

Write `out/<id>/batch/posts.json`: an array, one object per planned date, in date order, each `{ "topic", "title", "text" }`. Rules (same as `buildPrompt` in src/month.js):
- title + 1 + text between `rules.min_chars` and `rules.max_chars` (aim 750-950). Title under 70 characters.
- `primary_keyword` in the first sentence, `secondary_keyword` near the end, both exactly as written.
- Write for the business's `category` (plan.json): topics a customer of that kind of business cares about (for storage: what can be stored, how long, access, safety, moving between homes; for packers: packing, routes, seasons). Every post a different practical topic (a service, a tip, season from `season`, customer worry, area); name 2-3 areas from `areas`. Never reuse a title or angle from `avoid_titles`.
- Plain English. No phone numbers, prices, discounts, emojis, hashtags, ALL CAPS, reviews, guarantees, certifications or invented extras. Only the listed services. Transit insurance only in an insurance post, and as optional.
- End with an invitation to call.

```
node scripts/batch.js stage <id> out/<id>/batch/posts.json
```
It checks every post against everything already in the sheet and the rest of the batch (length, both keywords, phone numbers, similarity < max_similarity, repeated titles, taken dates). On PROBLEM lines rewrite only those posts and stage again until it passes. Output: `sheet.tsv`, `NN.txt` (post text), `localo.json` (schedule list).

## 3. Add the posts to the sheet

1. Built-in browser: open `https://docs.google.com/spreadsheets/d/<GBP_SHEET_ID>/edit`, click the `<id>_posts` tab.
   The signed-in Google account needs Editor access ("View only" badge = no access: stop and ask Pradeep to share the sheet with that account as Editor).
2. Click the Name box (top-left, shows a cell like A1; check with a zoom that it is focused), type `B<nextRow>` (type, then press Enter as a separate key) and confirm the Name box shows that cell and the row is empty.
3. The built-in browser does not paste the system clipboard, so type the rows from `sheet.tsv` cell by cell: for every cell press **F2** first, then type, then **Tab** to the next column (without F2 the keystrokes are lost). Columns: date, time, title, text, image (skip with a Tab), cta, status, chars (the formula from sheet.tsv), notes; **Enter** after notes goes to column B of the next row. Max 25 actions per browser batch, so one row per batch.
4. Check: `npm run sync -- --dry` must show `<id>: <old + new> posts, 0 problem(s)`, and the last posts' title/text must equal posts.json. If not, ctrl+z in the sheet, find the cause, redo.

Gotchas: keystrokes typed right after the page loads can land in a cell; if a cell changed by accident, ctrl+z at once and verify. Dates go in as YYYY-MM-DD, the chars column is a formula.

## 4. Website sync

`gh workflow run sync.yml --ref main`, then `gh run watch` on that run. It commits `out/<id>/posts.json` on main only if every post passes. Report if it fails; do not retry blindly.

## 5. Schedule on Google (no Localo)

Localo is no longer used. Posts are scheduled in Google's own Business Profile editor (it has a schedule option for updates, set date and time). Website-only business (`gbp_profile_url` empty, e.g. StorageWale today): skip this step and say so in the report; the posts still reach the website through step 4.

Open the profile: `gbp_profile_url` from plan.json if set, else Google Search for the business name and pick the profile with the matching address (the signed-in account must be an owner/manager: "Your business on Google" panel appears). If a sign-in page shows up, stop and ask Pradeep to sign in in the browser pane.

Before posting, open the profile's Updates/Posts list (scheduled tab if shown) and note every date that already has an update. Skip those planned dates (never two posts on one day).

Photo for each post: the post's `image` from `out/<id>/posts.json` after step 4 (a repo copy on raw.githubusercontent.com, or empty). Download it first with Bash under the post's keyword file name, `image_file` in posts.json (e.g. `out/<id>/batch/sofa-packing-for-house-shifting-in-gurgaon.jpg`: `curl -sL -o "out/<id>/batch/<image_file>" "<url>"`), so Google gets a descriptive file name, not NN.jpg. No image: use one of the profile's own photos if the editor offers a picker, else stop and ask.

Click by `find` refs / visible text, never fixed coordinates. For each remaining post in `localo.json` (same per-post data: date, time, text file `NN.txt`), in order:
1. Click **Add update** (or "Add post" > "Add update"). Wait 3 s for the editor.
2. Photo: **Add photos** > upload `out/<id>/batch/<image_file>` (or pick from the profile's photos). Wait until the thumbnail shows.
3. Description: put the text of `NN.txt` (title, newline, text) with **form_input**; confirm the character count is the post's `chars` and under 1500.
4. Button: **Add a button** > **Call now** (uses the profile phone number).
5. Schedule: open the schedule option (clock icon / "Schedule"), set the planned date and time (IST). If the editor has no schedule option or the date is beyond what it allows, do not publish: stop and tell Pradeep how far ahead it lets you schedule.
6. Verify (zoom/screenshot): photo, full text, Call now, the date and time shown. Fix anything first.
7. Click **Schedule** (never "Post"/"Publish now"), wait 3 s, confirm it shows in the scheduled list.

If a post went out wrong, edit it from the scheduled list. Never leave a second copy: if one was created, delete the extra only after telling Pradeep which. If the screens differ a lot from this description, stop after the first post and describe what you see.

## 6. Verify and report

Reload the profile's scheduled updates list: every planned date must appear exactly once at its time. Also check each card has an image and "Call now". Then reply in Hinglish, short: how many posts, date range, times, sheet rows, Action result, anything skipped or fixed, and one screenshot of the scheduled list. Delete nothing in `out/<id>/batch/` (git-ignored) until the next run.
