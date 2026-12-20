# Daily ranking research (scheduled Claude session)

Goal: every day find ONE thing that will move Google (and AI search) rankings for our 3 main websites and turn it into a
concrete, ready-to-build proposal. Pradeep decides; we implement together. Focus only on:
- AmEx: americanpackersncr.in (Gurgaon packers and movers, has Google Business Profile)
- DRS: defencerelocationservices.in (Gurgaon packers and movers, website SEO only)
- StorageWale: storagewale.com (managed storage, city pages /gurgaon/ /pune/ /bangalore/, no GBP)
More pages and more blogs on these 3 sites is the main direction. Years in titles and content: 2027 from now on.
Pages are built daily by a separate page session per site (DRS first: website repo branch drs-website, scripts/PAGES.md and
scripts/pages-queue.md). When your factor means a page should be deepened or created, end your file with a section
"Queue suggestions" (one line per page: folder | keyword | what to add); the page session reads your newest file every day.

## Steps
1. `git checkout main && git pull`. Read docs/research/LOG.md (what is already done) and docs/research/FACTORS.md (backlog).
2. Look at the data first, it is the strongest evidence:
   - out/<id>/rankings.json and RESULTS.md (our positions, who is on top), out/<id>/AUDIT.md (our page scores),
   - docs/competitors/REPORT.md and data.json (Google India top 10 + Maps per keyword, competitor page measurements),
   - docs/research/competitor-report-2026-12-12.md (the full competitor research), docs/SYSTEM.md for what the engine already does (docs/HISTORY.md only by grep).
   Pick the factor with the biggest expected effect that is not in the LOG yet (a new idea of your own is fine if the data
   points to it, e.g. a keyword where we are 11-30 and one change could reach page 1).
3. Research it: WebSearch for the newest (2025-2026) evidence (Google Search Central, Search Engine Land/Roundtable,
   Whitespark, Sterling Sky, BrightLocal, Ahrefs, real tests). Date every source. Separate tests/data from opinions.
   Competitor pages cannot be fetched from this session (network allowlist); to measure pages run the
   "Competitor study" Action with urls (and keyword):
   `gh api -X POST repos/DRSGURGAON/seo/actions/workflows/competitors.yml/dispatches -f ref=main -f 'inputs[urls]=<url> <url>' -f 'inputs[keyword]=<kw>'`
   then wait for it, `git pull`, read docs/competitors/pages-<date>.md. Our own 3 sites can be fetched directly with curl.
   On Mondays (after the weekly rank check) also refresh the full study once: same command without urls (about 44 Serper credits).
4. Check our 3 sites against the factor: which pages pass, which fail, exact gaps (URL, what is missing).
5. Write docs/research/<YYYY-MM-DD>.md (plain simple English, short sentences):
   - Factor, and why today (the data that points to it)
   - Evidence (dated sources, links), and how strong it is
   - What the ranking competitors do (numbers from the study)
   - Our gap per site (URLs)
   - Proposal: exact changes (which page/file/engine part, what content), effort (S/M/L), expected effect, risk
     under Google's policies (doorway, scaled content, review/GBP rules). Never propose keyword-stuffed GBP names,
     fake reviews, review gating, bought links, city-swap pages or invented claims.
   - What we need from Pradeep (real prices, photos, facts), if anything
6. Add one line to docs/research/LOG.md (date | factor | proposal | status: proposed). Update FACTORS.md (move done items, add new ideas).
7. Commit ONLY docs/research/ (and nothing else) to main with a short message and push. Never commit secrets or customer data.
8. Finish with a short Hinglish summary (3-6 lines): factor, our gap, proposal, what is needed from Pradeep.

Rules: do not change websites, the sheet, businesses/*.json or out/ files; do not start other Actions than "Competitor study".
Never put API keys, tokens or phone numbers anywhere.

## Report (Pradeep 2026-12-20: save tokens)
Message the main session in at most 2 lines: what was done + commit. Write more only for a problem or a question for Pradeep. Read only the files this task needs (map: seo docs/SYSTEM.md).
