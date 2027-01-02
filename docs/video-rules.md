# Video rules: make people click and stay (Pradeep 2026-12-23)

Read before making any video (all businesses). Why: DRS channel on 2026-12-23: long videos 7-27 views each, Shorts 6-310.
Every title starts with "Packers and Movers in Gurgaon..." or "Best Packers...", so it reads as an advert.
What gets views in the same search results (YouTube, 2026-12-23): "I got scammed by packers and movers..." 34 lakh,
"kapde pack karne ka hack" 3.7 lakh, "Packers and movers charges in Bangalore" 4.6 lakh, "Must Know Tips" 2.2 lakh,
"Red Flags vs Green Flags" 32K (long). Mover adverts with a company name mostly get 10-300.
Limits: these are the visible hits, many small videos on the same topics got few views too. No view count is promised.

1. Topic = the viewer's problem (scam, charges, damage, hack, mistake), not our service. One idea per video.
2. First 2 seconds: the problem or a surprise, in big Hinglish text, on a moving close-up. No logo, no "Welcome", no company name.
3. The hook opens a question that is answered only near the end; something new on screen every 1-2 seconds.
4. Shorts/Reels 15-25 s; last frame runs into the first (loop). Contact details only in the last 2-3 s. Under 30 s also fits Google Business Profile.
5. Real voice or a person's face beats music only. Ask Pradeep for a voice note or a 10 s talking clip; real sounds (tape, wrap) stay in.
6. Title: hook first, under 50 characters, Hinglish; "Gurgaon" at the end or in the description. No "Best", no company name. Max 3 hashtags.
7. Cover/thumbnail: one close-up photo, at most 4 big words, strong contrast, readable on a phone.
8. Before rendering, write 3 hooks and 3 covers and pick the one a stranger would stop for.
9. True only: no fake scam story, no invented price, customer or claim, no clickbait the video does not answer.
10. After 48 hours compare with the last video: YouTube Studio > Shorts "Viewed vs swiped away" and average view duration. Low viewed = change the hook; drop in the middle = cut faster.

Branding rules still apply: blur plates, keep KUNJEYANS sticker, never show other movers' cartons.
- Voice (Pradeep 2026-12-24): AmEx videos = female narrator, DRS videos = male narrator, soft and warm, pleasant to listen to, no shouting (Pradeep: "voice or soft kro"; Algieba, not Puck; voice EQ is in sabse-sasta-sound.py). The careless mover stays a second male voice (Algenib).

## SEO in every video (Pradeep 2026-12-24: "keywords b ho sbme")
- One main keyword per video, taken from YouTube/Google suggestions for that topic, plus 2-3 related ones. Never the same main keyword twice in a month.
- Title = hook + main keyword, under 70 characters, #shorts last. (Rule 6 still holds: no "Best", no company name.)
- Keyword is also spoken or written on screen in the first 5 seconds, in the first line of the description, in the file name and in the captions (.srt).
- Description: 2-3 useful lines, "Gurgaon" once or twice, number, link to the matching page of the site. 3 hashtags, tags box 6-8 phrases. No keyword lists in the description (YouTube spam policy).
- Main keywords used: 01 Jan DRS packers and movers quotation; 02 Jan AmEx mattress packing for moving; 03 Jan DRS sabse sasta / cheapest packers and movers in gurgaon.
- AmEx January real-photo set (4-31 Jan): sofa packing kaise karen; ac shifting kaise kare; bike parcel by train; scooty transport kaise kare; wooden crate packing; refrigerator shifting tips; washing machine shifting; truck loading; machine packing in wooden box; bubble wrap packing tips; packers and movers kaise book karen; part load transport service; transit insurance; ghar shifting kaise kare; cycle packing kaise karen; wide: house shifting packing tips, bike transport kaise kare, packers and movers kaise kaam karte hain.

## Concept (Pradeep 2026-12-24)
- No guessing games or festival gimmicks ("Christmas gift, andar kya hai?" was rejected: not right for the business). Use real packing clips plus advice a customer can use; source: scripts/video/packing-check/.

## Professional style (Pradeep 2026-12-24: "ruko" in every video is wrong, make it professional)
- Never open with "Ruko". Every video opens differently, normally with one plain question the viewer already has.
- Polite Hindi: dekhiye, poochiye, lijiye. No "lo!", "dekho", "arre", no shouting.
- Clean look: Poppins headline in normal case, soft fade-in, no screen shake, no big white flash, no slam sounds. At most one emoji in a caption, none in the title.

## 3D video engine (from 2026-12-24)
- scripts/video/jan/: eng.js (three.js models: truck, house, building, person, car, crane, cartons, furniture; tags, lists, photo frames), drs.js / amex.js (one scene per video), *-lines.cjs (Hindi voice + screen text), kits.py (titles, descriptions, tags), index.html + app.js (page), rr.cjs (stills / frames), align.py (cuts the voice take into lines), mix.py (music), finish.py (joins, cover, kit, .srt). Build: npm i three esbuild @fontsource/poppins, esbuild app.js --bundle --outfile=app.b.js.
- Free Gemini voice = 10 requests a day (resets 1:30 pm IST): put two scripts in one request (docs/voice/pair-*.txt).
- A mover shown doing something wrong never stands next to our branded truck (truck({plain:1})). Photos are not in the repo.

## Real move clips
- 2027-01-01 Three problem Shorts (DRS): scripts/video/problem/ (v.html scenes, lines.cjs, r.cjs render, align3.py, mix3.py, fin.py). Real photo behind, phone chat / quotation card marked MISAAL, problem in the first 2 seconds. Main keywords: packers and movers extra charges; tv packing for moving; packers and movers fraud. Helplines: 112, 1915 (consumer), 1930 (cyber).
- 2026-12-30 Gurgaon to Hisar (DRS): scripts/video/hisar/ (snd.py, bg.py, v.html, voice docs/voice/drs-hisar.txt). Main keyword: packers and movers packing video (YouTube suggests it; the route itself has no suggestions). Blur the printed purple carton tape, skip shots with courier labels or the customer.
- 2027-01-02 AmEx real-photo set (15 Shorts + 3 wide): scripts/video/amex-jan/ (lines.cjs = script, headlines, picture and card per line; voices.cjs, prep.py crops and blurs, v.html one engine for 9:16 and 16:9, align.py, mix.py, all.sh render, fin.py kits). Number plates, client name, brand and other movers' names are cropped or blurred in prep.py.
