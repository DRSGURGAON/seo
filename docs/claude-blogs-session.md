# Daily Claude blog session (instructions)

**Replaced 2026-12-27 by docs/blog-playbook.md (2 researched blogs a month per site). Do not run the steps below.**

A scheduled Claude Code session runs this every day. It writes the next website blogs for every business with the
same prompt and the same checks as the Gemini writer, and hands them to the "Add Claude blogs" Action, which checks
them again, adds them to the Google Sheet and runs Sync. Nothing here touches the sheet or a website directly.

1. Get the repo: if there is no `seo` checkout, attach DRSGURGAON/seo with push access (add_repo) and clone it; else
   `git pull` on main. Run `npm ci`.
2. `node scripts/claude-blogs.js plan` lists the blogs to write today (nearest dates first, at most 2 per business,
   8 in all) and writes one prompt file per blog: `out/claude/<today>/<id>-<date>.prompt.txt`.
   If it says nothing is missing, skip to step 5 (send still has to run: it tells the daily Gemini run that this
   session is alive; without it, Gemini takes the blogs back after 3 days).
3. For each prompt file, write the blog yourself, following the prompt exactly, and save the answer as
   `out/claude/<today>/<id>-<date>.json` with keys keyword, slug, title, description, body (body = Markdown).
   Quality bar, on top of the prompt:
   - Answer the keyword in the first paragraph (40-90 words), as an answer box would quote it.
   - Real, local, practical help: what to check, ask, do, in which order, and why. Plain Indian English, short sentences.
   - Never invent anything: no services outside the list, no equipment, facility features (CCTV, climate control, pest
     control, pallets), certifications, prices, timings, distances, statistics or customer stories.
   - Keyword in title, first paragraph, meta description and one ## heading; question headings; FAQ; business name and
     city in the closing paragraph with the call to action the prompt gives.
4. `node scripts/claude-blogs.js check`. For every REWRITE line, rewrite that blog from its `.fix.txt` (it lists the
   problems) and check again, until every blog is OK (at most 3 tries per blog; then leave it out).
5. `node scripts/claude-blogs.js send` starts the "Add Claude blogs" Action once per business.
6. Report in short Hinglish: blogs sent (business, date, title), any left out and why.

Never commit or push anything, never edit the sheet, businesses/*.json or out/*/*.json by hand, and never put a
phone number in a blog.

## Business facts confirmed by Pradeep
- DRS: https://raw.githubusercontent.com/DRSGURGAON/website/drs-website/scripts/FACTS.md (GST 18%, insurance 3% household / 1% car,
  local price by BHK not km within Gurgaon, Delhi +₹1,000, transit about 300 km a day, shared truck +1-2 days, Hyderabad 1,500-1,600 km).
  Read it before writing a DRS blog and never contradict it.
- AmEx: same facts, https://raw.githubusercontent.com/DRSGURGAON/website/claude/sister-website-audit-plan-2h7488/FACTS.md

## Report (Pradeep 2026-12-20: save tokens)
Message the main session in at most 2 lines: what was done + commit. Write more only for a problem or a question for Pradeep. Read only the files this task needs (map: seo docs/SYSTEM.md).
