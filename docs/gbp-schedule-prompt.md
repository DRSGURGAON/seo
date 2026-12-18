# Prompt: schedule GBP posts on Google (Claude Desktop on Pradeep's computer)

Localo is not renewed (Pradeep 2026-12-18). Its last posts: AmEx 21 Dec, Sector 81 24 Dec. From then on every post is
scheduled in Google's own Business Profile editor. Paste the prompt below into Claude Desktop (Chrome or the built-in
browser, signed in to the Google account that manages both profiles). Run it again whenever new posts are ready
(the daily system writes them up to the end of next month), e.g. once a month around the 15th.

---

Schedule my Google Business Profile posts on Google itself (no Localo). Use the browser where I am signed in to Google.

Posts (JSON, each has id, date with IST time, title, text, image, image_file, cta):
- American Express Packers and Movers (AmEx, Gurgaon): https://raw.githubusercontent.com/DRSGURGAON/seo/main/out/amex/posts.json, profile https://share.google/rqyJVTqpjHoKiw0Pw. Schedule every post dated 22 Dec 2026 or later.
- American Express Packers and Movers, Sector 81 (amex81): https://raw.githubusercontent.com/DRSGURGAON/seo/main/out/amex81/posts.json, profile https://www.google.com/maps?cid=8183579467764390471. Schedule every post dated 25 Dec 2026 or later.

For each profile:
1. Open the profile's Business Profile editor (search the business name on Google while signed in, or open the profile link and pick "Edit profile" / "Add update"). Open the list of updates, including scheduled ones, and note every date that already has an update. Skip those dates. Never put two posts on one day.
2. Go through the posts in date order. Download the post's `image` and save it under the post's `image_file` name.
3. Add update: paste `text` exactly, with no edits and no phone number. Add that one photo. Button: "Call now".
4. Use the schedule option (clock / "Schedule"). Set the post's date and time in IST, then click Schedule. Never click "Post" or "Publish now" for a future date. Check that it shows in the scheduled list.
5. If Google has no schedule option, or will not schedule that far ahead, stop and tell me how far ahead it allows. Do not publish anything early.
6. If a screen looks very different from this, stop after the first post and describe what you see.

At the end, reload each profile's scheduled list. Every planned date must be there exactly once, with a photo and "Call now". Reply in short Hinglish: per profile, how many posts were scheduled, the date range, anything skipped and why, plus one screenshot of each scheduled list.
