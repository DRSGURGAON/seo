// Asks the sheet's Apps Script to add every new photo from Drive > "GBP Photos" > <business id> to the Photos tab.
// Runs at the start of "Sync posts from Google Sheet" and "Daily content". Needs SHEET_IMPORT_URL / SHEET_IMPORT_TOKEN.
const url = (process.env.SHEET_IMPORT_URL || '').trim(), token = (process.env.SHEET_IMPORT_TOKEN || '').trim();
if (!url || !token) { console.log('SHEET_IMPORT_URL / SHEET_IMPORT_TOKEN not set, Drive photos skipped.'); process.exit(0); }
try {
  // One retry: Drive sometimes answers 500 for a moment.
  let r;
  for (let i = 1; i <= 2; i++) {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, action: 'drive-photos' }), redirect: 'follow' });
    const text = await res.text();
    try { r = JSON.parse(text); break; } catch {
      // Apps Script error pages are HTML; keep the readable message ("TypeError: ... (line 70)").
      const msg = text.replace(/<[^>]+>/g, ' ').replace(/&#39;|&quot;/g, "'").replace(/\s+/g, ' ').match(/(?:Error|Exception)[^.]{0,200}/)?.[0] || text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 200);
      r = { ok: false, error: `HTTP ${res.status}: ${msg}` };
      if (i === 1) { console.log(`Drive photos: ${r.error}; trying once more`); await new Promise(z => setTimeout(z, 10000)); }
    }
  }
  if (!r.ok) throw new Error(r.error || 'unknown error');
  const added = Object.entries(r.added || {});
  console.log(added.length ? `New Drive photos: ${added.map(([id, n]) => `${id} ${n}`).join(', ')}` : 'No new Drive photos.');
  if (r.failed?.length) console.log(`::warning::Could not share these Drive photos: ${r.failed.join(', ')}`);
} catch (e) {
  // Never stop the sync for this: the posts still go out with the photos already in the sheet.
  console.log(`::warning::Drive photos skipped: ${e.message}`);
}
