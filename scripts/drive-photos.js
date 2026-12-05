// Asks the sheet's Apps Script to add every new photo from Drive > "GBP Photos" > <business id> to the Photos tab.
// Runs at the start of "Sync posts from Google Sheet" and "Daily content". Needs SHEET_IMPORT_URL / SHEET_IMPORT_TOKEN.
const url = (process.env.SHEET_IMPORT_URL || '').trim(), token = (process.env.SHEET_IMPORT_TOKEN || '').trim();
if (!url || !token) { console.log('SHEET_IMPORT_URL / SHEET_IMPORT_TOKEN not set, Drive photos skipped.'); process.exit(0); }
try {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, action: 'drive-photos' }), redirect: 'follow' });
  const r = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}, not JSON (is the newest Apps Script deployed?)` }));
  if (!r.ok) throw new Error(r.error || 'unknown error');
  const added = Object.entries(r.added || {});
  console.log(added.length ? `New Drive photos: ${added.map(([id, n]) => `${id} ${n}`).join(', ')}` : 'No new Drive photos.');
  if (r.failed?.length) console.log(`::warning::Could not share these Drive photos: ${r.failed.join(', ')}`);
} catch (e) {
  // Never stop the sync for this: the posts still go out with the photos already in the sheet.
  console.log(`::warning::Drive photos skipped: ${e.message}`);
}
