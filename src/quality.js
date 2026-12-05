// Quality rules shared by blogs and GBP posts: what makes an article useful to readers, Google and AI answer
// engines (ChatGPT, Gemini, Perplexity, Google AI Overviews), checked in code so a weak draft is rewritten
// instead of published.
//
// Why these rules (answer engines quote passages that answer a question directly, from pages that state who
// they are and where they work; Google rewards people-first pages and demotes mass-produced filler):
//  - answer first: the opening paragraph answers the keyword in 40-90 words, quotable on its own;
//  - question headings: at least two ## headings phrased as the questions people ask;
//  - structure: lists or numbered steps, an FAQ section of 3-4 real questions (the site emits FAQ schema);
//  - entity: the business name and city appear in the body, so the article is attributable;
//  - no filler: phrases typical of generated text are refused.

// Phrases that mark low-effort generated text. Lower-case; matched as words.
export const FILLER = [
  "in today's fast-paced world", 'in this day and age', 'look no further', 'navigating the', 'navigate the complexities',
  'seamless', 'hassle-free', 'stress-free', 'unlock', 'delve', 'game-changer', 'game changer', 'ultimate guide',
  'whether you are', 'when it comes to', 'peace of mind', 'rest assured', 'embark', 'a testament to', 'tapestry',
  'in conclusion', 'elevate your', 'one-stop', 'second to none', 'world-class', 'top-notch', 'cutting-edge',
];

export function fillerFound(text, max = 1) {
  const low = ` ${String(text).toLowerCase().replace(/[’]/g, "'")} `;
  const hits = FILLER.filter(f => low.includes(f));
  return hits.length > max ? hits : [];
}

const words = s => String(s).split(/\s+/).filter(Boolean).length;

// Problems with an article's structure for search and answer engines. body = Markdown.
export function aeoProblems(biz, b) {
  const probs = [];
  const body = String(b.body || '');
  const first = body.split(/\n\s*\n/).map(p => p.trim()).find(p => p && !p.startsWith('#')) || '';
  const fw = words(first);
  if (fw < 35 || fw > 100) probs.push(`start with one paragraph of 40-90 words that directly answers "${b.keyword}" (it is ${fw} words)`);
  const h2 = [...body.matchAll(/^##\s+(.+)$/gm)].map(m => m[1].trim());
  if (h2.filter(h => /\?$/.test(h)).length < 2) probs.push('phrase at least two ## headings as the questions readers ask, ending with "?"');
  if (!/^\s*(-|\d+\.)\s+/m.test(body)) probs.push('use at least one bullet list or numbered steps');
  const faq = body.split(/\n##\s+(?:Frequently asked questions|FAQs?)\s*\n/i)[1];
  const faqQs = faq ? (faq.match(/^###\s+.+\?\s*$/gm) || []).length : 0;
  if (faqQs < 3) probs.push('end with "## Frequently asked questions" holding 3-4 ### questions that end with "?"');
  const name = String(biz.name || '').toLowerCase(), city = String(biz.widget?.city || '').toLowerCase();
  if (name && !body.toLowerCase().includes(name.split(' ')[0])) probs.push(`mention ${biz.name} by name at least once (in the closing paragraph is fine)`);
  if (city && !body.toLowerCase().includes(city)) probs.push(`mention ${biz.widget.city} in the body`);
  const filler = fillerFound(`${b.title}\n${b.body}`);
  if (filler.length) probs.push(`remove filler phrases: ${filler.join(', ')}`);
  return probs;
}

// The writing brief added to every blog prompt (matches aeoProblems).
export const AEO_BRIEF = [
  'Structure (search engines and AI answer engines quote articles built like this):',
  '- First paragraph: 40-90 words that directly answer the keyword question, as if quoted alone in an answer box. No preamble.',
  '- At least two ## headings phrased as the exact questions readers ask, ending with "?". Under each, answer in the first sentence, then explain.',
  '- Concrete over vague: numbered steps, checklists, what to check or ask, typical mistakes and how to avoid them, the why behind each tip.',
  '- Write like an experienced local operator advising a customer: plain words, short sentences, no hype.',
  `- Never use these phrases: ${FILLER.slice(0, 18).join(', ')}.`,
];
