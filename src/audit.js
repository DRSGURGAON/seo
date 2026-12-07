// On-page check of a keyword's target page: is the page built to rank for that keyword (Google and AI answers)?
// Pure function over the page HTML; scripts/audit.js fetches the pages and writes out/<id>/AUDIT.md.

const strip = h => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, ' ');
const text = h => strip(h).replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ').trim();
const norm = s => String(s || '').toLowerCase().replace(/gurugram/g, 'gurgaon').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
const STOP = new Set(['in', 'the', 'a', 'an', 'of', 'for', 'and', 'to', 'near', 'me', 'best', 'top']);
const words = s => norm(s).split(' ').filter(w => w && !STOP.has(w)).map(w => w.replace(/s$/, ''));
// Keyword "covered" by a text: all its meaningful words appear (any order, plural or not; Gurugram = Gurgaon).
export const covers = (t, kw) => { const have = new Set(words(t)); return words(kw).every(w => have.has(w)); };
const exact = (t, kw) => norm(t).includes(norm(kw));

const tag = (h, re) => (h.match(re) || [])[1] || '';
export function auditPage(html, kw, url = '') {
  const title = text(tag(html, /<title[^>]*>([\s\S]*?)<\/title>/i));
  const desc = tag(html, /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)/i) || tag(html, /<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i);
  const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map(m => text(m[1]));
  const h2s = [...html.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi)].map(m => text(m[1]));
  const body = text(tag(html, /<main[^>]*>([\s\S]*?)<\/main>/i) || tag(html, /<body[^>]*>([\s\S]*)<\/body>/i) || html);
  const first = body.split(' ').slice(0, 120).join(' ');
  const canonical = tag(html, /<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)/i) || tag(html, /<link[^>]+href=["']([^"']+)["'][^>]*rel=["']canonical["']/i);
  const types = [...html.matchAll(/"@type"\s*:\s*(\[[^\]]*\]|"[^"]+")/g)].flatMap(m => m[1].replace(/[\[\]"]/g, '').split(',').map(s => s.trim()));
  const nWords = body.split(' ').length;
  const questions = h2s.filter(h => /\?$|^(how|what|why|which|when|is|are|can|do|does|should)\b/i.test(h)).length;
  const robots = tag(html, /<meta[^>]+name=["']robots["'][^>]*content=["']([^"']*)/i);
  const checks = [
    ['Keyword in title', covers(title, kw), title ? `"${title}"` : 'no title', 3],
    ['Title length 30-65 characters', title.length >= 30 && title.length <= 65, `${title.length} characters`, 1],
    ['Keyword in meta description', covers(desc, kw), desc ? `${desc.length} characters` : 'no description', 1],
    ['One H1 with the keyword', h1s.length === 1 && covers(h1s[0], kw), h1s.length ? h1s.map(h => `"${h}"`).join(', ') : 'no H1', 3],
    ['Keyword in the first 120 words', covers(first, kw), exact(first, kw) ? 'exact phrase' : '', 2],
    ['Keyword in a sub-heading (H2/H3)', h2s.some(h => covers(h, kw)), `${h2s.length} sub-headings`, 1],
    ['Enough content (600+ words)', nWords >= 600, `${nWords} words`, 2],
    ['Question headings (for AI answers, People also ask)', questions >= 2, `${questions} question headings`, 1],
    ['FAQ schema', types.includes('FAQPage'), '', 1],
    ['Business schema (LocalBusiness / MovingCompany / Organization)', types.some(t => /LocalBusiness|MovingCompany|Organization|SelfStorage|Service/.test(t)), types.filter((t, i, a) => a.indexOf(t) === i).join(', '), 2],
    ['Breadcrumb schema', types.includes('BreadcrumbList'), '', 1],
    ['Canonical points to itself', !canonical || !url || norm(canonical.replace(/\/+$/, '')) === norm(url.replace(/\/+$/, '')), canonical || 'none', 2],
    ['Indexable (no noindex)', !/noindex/i.test(robots), robots || '', 3],
  ].map(([name, ok, info, weight]) => ({ name, ok: !!ok, info, weight }));
  const total = checks.reduce((s, c) => s + c.weight, 0), got = checks.reduce((s, c) => s + (c.ok ? c.weight : 0), 0);
  return { score: Math.round((got / total) * 100), checks, title, words: nWords };
}
