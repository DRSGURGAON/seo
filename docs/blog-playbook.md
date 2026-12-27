# Blogs: two a month per website (Pradeep 2026-12-27)

"Blogs well researched, well keyword-optimised, month mein 2 baar hi, teeno sites pe. Sabse zyada dhyan inme."
Slots: 5th and 20th. Written by hand by the blog session (2nd and 17th), never by Gemini. A real move told by Pradeep takes the next slot of its site.

## Steps for each blog
1. **Topic.** Take the next open line of the plan below. Check it is still worth it: Google suggestions, out/<id>/GSC.md (searches we already show for), and that no page or blog of ours answers it already. A better topic from GSC or suggestions may replace it; say why in the plan.
2. **Research, 30+ minutes of real work.** Google suggestions for 4-6 wordings of the keyword; web search of what ranks now; official source for every rule, fee or number (railways, transport department, oil company, brand care page), at least two sources when it is not official. Many sites cannot be opened from here: use WebSearch limited to the official domain. Write down what the ranking pages leave out or disagree on: that is our angle.
3. **Business facts** only from FACTS.md of the site (AmEx, DRS) or the StorageWale rate card and solutions.ts. Never invent equipment, stories, prices, numbers, reviews.
4. **Write 1,000-1,500 words.** First paragraph answers the question. Main keyword in title, first paragraph, description and one H2; the related searches become H2 questions. One table people would save. 4-5 FAQ from real suggestions. One honest opinion, including when the reader does not need us.
5. **Tone:** as in the last section of the page rules (PAGES.md on drs-website): talk like a mover from Gurgaon, no AI phrases, no long dashes, no closing summary.
6. **Photo:** a real photo of ours, caption or alt = only what is visible. StorageWale: none until Pradeep sends warehouse photos (he said no to AmEx/DRS photos; the pictures in its repo look AI-made, never use them).
7. **Where:** AmEx = `own-blogs/amex/<slug>.md` here (photo in photos/blogs/), then `node scripts/own-blogs.js`, `npm test`, commit with the changed out/*/blogs.json. DRS = same in `own-blogs/drs/`, or a page in the website repo when it needs its own layout (then add the date to `own` in blog-spacing.json). StorageWale = `storagewale/src/content/blog/<slug>.md` on branch storagewale-src with `published` = slot date.
8. **Check:** build the site with the date reached (AmEx/DRS `BLOGS_FILE=<copy with today's date>`, StorageWale `BLOG_TODAY=<date>`), look at it at 390 px, 3+ internal links, title under 60 characters, description 120-160. Commit with [skip ci].
9. Report in 2 lines: titles + dates; a question only if a fact is missing.

## Plan (Google suggestions checked 2026-12-27)
| Slot | AmEx | DRS | StorageWale |
|---|---|---|---|
| 1-5 Jan | [x] do packers and movers pack everything | [x] tower to tower shifting (real move) | [x] how to store a mattress |
| 20 Jan | [x] how to transport bike by train: charges, papers, train or packers | [x] how to pack washing machine for shifting | [x] how to store clothes long term without mould or smell |
| 5 Feb | [x] packers and movers GST: rate, bill, SAC code | [x] transit insurance claim for household goods (we already get clicks for transit insurance) | [x] how to protect stored furniture from termites |
| 20 Feb | [x] how to pack a TV without the box | [x] vehicle NOC and re-registration, Delhi to Haryana | [x] how to store books and papers long term |
| 5 Mar | [x] AC uninstallation and shifting: charges, who does it | [x] gas connection transfer when you shift house | [x] store or sell: old furniture when moving abroad |
| 20 Mar | [x] address change after moving house | [x] how to pack kitchen items for shifting | [x] how to store a sofa long term |

All slots to 31 March are written and dated (2026-12-27) and publish by themselves. A real move told by Pradeep takes the next slot of its site; the blog that was there moves to the first slot after March.
