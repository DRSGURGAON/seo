// Google Search Console (read only) through a service account: real searches, clicks, impressions and positions per
// query and page, and Google's own index status per sitemap URL (URL Inspection API), instead of site: guesses.
// Setup: docs/search-console-setup.md. Secret GSC_SERVICE_ACCOUNT_JSON = the service account's JSON key file.
import { createSign } from 'node:crypto';

const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const b64url = s => Buffer.from(s).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

// Signed JWT for the OAuth token exchange (RS256, 1 hour).
export function serviceJwt(key, now = Math.floor(Date.now() / 1000)) {
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({ iss: key.client_email, scope: SCOPE, aud: key.token_uri || 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sign = createSign('RSA-SHA256');
  sign.update(`${head}.${claim}`);
  return `${head}.${claim}.${sign.sign(key.private_key).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')}`;
}

export async function gscClient(keyJson) {
  const key = typeof keyJson === 'string' ? JSON.parse(keyJson) : keyJson;
  const res = await fetch(key.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: serviceJwt(key) }),
  });
  const tok = await res.json();
  if (!tok.access_token) throw new Error(`token: ${tok.error || res.status} ${tok.error_description || ''}`);
  const call = async (method, url, body) => {
    const r = await fetch(url, { method, headers: { authorization: `Bearer ${tok.access_token}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`${r.status} ${j.error?.message || ''}`.trim());
    return j;
  };
  return {
    email: key.client_email,
    sites: async () => (await call('GET', 'https://searchconsole.googleapis.com/webmasters/v3/sites')).siteEntry || [],
    query: (site, body) => call('POST', `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, body).then(j => j.rows || []),
    inspect: (site, url) => call('POST', 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', { inspectionUrl: url, siteUrl: site }).then(j => j.inspectionResult?.indexStatusResult || {}),
  };
}

// Same client through the sheet's Apps Script web app (runs as Pradeep's own Google account): no service account needed.
export function webAppClient(url, token, fetchFn = fetch) {
  const post = async body => {
    const r = await fetchFn(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, ...body }), redirect: 'follow' });
    const j = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}, not JSON (redeploy the web app as a new version?)` }));
    if (!j.ok) throw new Error(j.error || 'web app error');
    return j;
  };
  return {
    email: 'sheet owner (Apps Script)',
    sites: async () => (await post({ action: 'gsc-sites' })).sites,
    query: async (site, body) => (await post({ action: 'gsc-query', site, body })).rows,
    inspectMany: async (site, urls) => (await post({ action: 'gsc-inspect', site, urls })).results,
  };
}

// Which Search Console property belongs to a host: a domain property (sc-domain:host) first, else a URL-prefix one.
export function propertyFor(entries, host) {
  const h = host.replace(/^www\./, '');
  const ok = entries.filter(e => e.permissionLevel !== 'siteUnverifiedUser');
  return ok.find(e => e.siteUrl === `sc-domain:${h}`)?.siteUrl
    || ok.find(e => { try { return new URL(e.siteUrl).hostname.replace(/^www\./, '') === h; } catch { return false; } })?.siteUrl || '';
}

const r1 = n => Math.round(n * 10) / 10;
const pct = n => `${r1(n * 100)}%`;
const short = u => { try { return decodeURIComponent(new URL(u).pathname); } catch { return u; } };

// Report for one site: totals, top queries, "almost there" queries (position 8-20 with impressions = the quickest wins),
// top pages, and Google's index verdict per sitemap URL.
export function gscMarkdown({ label, property, from, to, totals, queries: q0, pages: p0, inspected = [], prev }) {
  const byWeight = (a, b) => b.clicks - a.clicks || b.impressions - a.impressions;
  const queries = [...q0].sort(byWeight), pages = [...p0].sort(byWeight);
  const out = [`# Search Console: ${label}`, '', `Property ${property}, last 28 days (${from} to ${to}). Source: Google Search Console API (exact Google data).`, ''];
  const t = totals || { clicks: 0, impressions: 0, position: 0 };
  const diff = (a, b) => (b == null ? '' : ` (${a - b >= 0 ? '+' : ''}${a - b} vs last week)`);
  out.push(`**Clicks ${t.clicks}${diff(t.clicks, prev?.clicks)} · Impressions ${t.impressions}${diff(t.impressions, prev?.impressions)} · Average position ${r1(t.position || 0)}**`, '');
  const near = queries.filter(q => q.position >= 8 && q.position <= 20 && q.impressions >= 3).sort((a, b) => b.impressions - a.impressions).slice(0, 25);
  out.push('## Almost on page 1 (position 8-20): improve these pages first', '');
  if (near.length) {
    out.push('| Query | Impressions | Clicks | Position |', '|---|---|---|---|');
    near.forEach(q => out.push(`| ${q.keys[0]} | ${q.impressions} | ${q.clicks} | ${r1(q.position)} |`));
  } else out.push('None yet.');
  out.push('', '## Top queries', '', '| Query | Clicks | Impressions | CTR | Position |', '|---|---|---|---|---|');
  queries.slice(0, 40).forEach(q => out.push(`| ${q.keys[0]} | ${q.clicks} | ${q.impressions} | ${pct(q.ctr)} | ${r1(q.position)} |`));
  out.push('', '## Top pages', '', '| Page | Clicks | Impressions | Position |', '|---|---|---|---|');
  pages.slice(0, 40).forEach(p => out.push(`| ${short(p.keys[0])} | ${p.clicks} | ${p.impressions} | ${r1(p.position)} |`));
  if (inspected.length) {
    const indexed = inspected.filter(i => i.verdict === 'PASS');
    out.push('', `## Index status (Google URL Inspection): ${indexed.length} of ${inspected.length} sitemap pages indexed`, '');
    const notIn = inspected.filter(i => i.verdict !== 'PASS');
    if (notIn.length) {
      out.push('| Page | Google says | Last crawl |', '|---|---|---|');
      notIn.forEach(i => out.push(`| ${short(i.url)} | ${i.coverageState || i.verdict || i.error || '-'} | ${(i.lastCrawlTime || '').slice(0, 10) || 'never'} |`));
    }
  }
  return out.join('\n') + '\n';
}
