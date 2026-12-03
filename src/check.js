// Validates a business's posts against its post_rules. Returns a list of problem strings.
import { findDuplicates, similarity } from './similarity.js';
import { BLOG_RULES } from './blogs.js';

export function checkPosts(biz, posts) {
  const r = biz.post_rules, tol = r.length_tolerance || 0, problems = [];
  const name = i => `post ${i + 1}${posts[i].id ? ` (${posts[i].id})` : ''}`;
  const texts = posts.map(p => `${p.title} ${p.text}`);
  const pk = biz.primary_keyword.toLowerCase(), sk = biz.secondary_keyword.toLowerCase();
  texts.forEach((t, i) => {
    if (t.length < r.min_chars - tol || t.length > r.max_chars + tol) problems.push(`${name(i)}: length ${t.length} outside ${r.min_chars}-${r.max_chars}`);
    if (!t.toLowerCase().includes(pk) && !t.toLowerCase().includes(sk)) problems.push(`${name(i)}: no keyword`);
  });
  findDuplicates(texts, r.max_similarity).forEach(d => problems.push(`${name(d.i)} & ${name(d.j)}: similarity ${d.s}`));
  if (new Set(posts.map(p => p.date)).size !== posts.length) problems.push('duplicate dates');
  return problems;
}

// Posts of DIFFERENT profiles must not look alike either (Google sees two profiles of one owner posting
// the same thing). profiles: [{ biz, posts }]. Uses the stricter max_similarity of the two profiles.
export function checkAcrossProfiles(profiles) {
  const list = profiles.filter(p => p.posts?.length);
  const problems = [];
  for (let a = 0; a < list.length; a++)
    for (let b = a + 1; b < list.length; b++) {
      const A = list[a], B = list[b];
      const max = Math.min(A.biz.post_rules.max_similarity, B.biz.post_rules.max_similarity);
      for (const pa of A.posts)
        for (const pb of B.posts) {
          const s = similarity(`${pa.title} ${pa.text}`, `${pb.title} ${pb.text}`);
          if (s > max) problems.push(`${A.biz.id} ${pa.id} & ${B.biz.id} ${pb.id}: similarity ${s.toFixed(2)} across profiles`);
        }
    }
  return problems;
}

// Website blogs (<id>_blogs): length, no phone numbers, no near-copies of each other.
export function checkBlogs(biz, blogs) {
  const r = { ...BLOG_RULES, ...(biz.blog_rules || {}) }, problems = [];
  blogs.forEach(b => {
    if (b.words < r.min_words || b.words > r.max_words) problems.push(`blog ${b.id}: ${b.words} words, must be ${r.min_words}-${r.max_words}`);
    if (/(\+?\d[\d\s-]{8,}\d)/.test(`${b.title} ${b.body}`)) problems.push(`blog ${b.id}: remove the phone number (the page has its own Call button)`);
  });
  findDuplicates(blogs.map(b => b.body), r.max_similarity).forEach(d => problems.push(`blogs ${blogs[d.i].id} & ${blogs[d.j].id}: similarity ${d.s}`));
  return problems;
}
