// Google Apps Script for the GBP sheet: lets the GitHub Actions ADD rows to <id>_blogs / <id>_posts tabs.
// One-time setup (Pradeep): Sheet > Extensions > Apps Script > paste this file > put the token below >
// Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone) > copy the Web app URL.
// The URL goes into the repo secret SHEET_IMPORT_URL, the token into SHEET_IMPORT_TOKEN.
// Safety: it only ADDS rows. It never changes or deletes a row, and it skips any row whose id is already in the tab.
// Never commit the real token: this repo is public.
// Search Console (read only, as Pradeep's own Google account): actions gsc-sites, gsc-query, gsc-inspect, used by the
// weekly "Search Console report" Action. Needs Services (+) > Google Search Console API added once in this editor.
// Also adds new photos from Drive > GBP Photos > <business id> to the Photos tab (action drive-photos, below).
const TOKEN = 'PASTE_TOKEN_HERE';
const TAB_RE = /^[a-z0-9][a-z0-9-]*_(blogs|posts)$/;

function doPost(e) {
  const out = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: 'bad JSON' }); }
  if (!TOKEN || TOKEN === 'PASTE_TOKEN_HERE' || req.token !== TOKEN) return out({ ok: false, error: 'wrong token' });
  if (req.action === 'drive-photos') return out(drivePhotos());
  if (req.action === 'update-rows') return out(updateRows(req));
  if (/^gsc-/.test(req.action || '')) return out(gsc_(req));
  if (!TAB_RE.test(req.tab || '')) return out({ ok: false, error: 'tab not allowed: ' + req.tab });
  const columns = req.columns || [], rows = req.rows || [];
  if (!columns.includes('id')) return out({ ok: false, error: 'columns must include id' });
  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName(req.tab), created = false;
    if (!sh) { sh = ss.insertSheet(req.tab); sh.getRange(1, 1, 1, columns.length).setValues([columns]); created = true; }
    const lastCol = Math.max(sh.getLastColumn(), 1);
    const header = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim().toLowerCase().replace(/\s+/g, '_'));
    const idCol = header.indexOf('id');
    if (idCol < 0) return out({ ok: false, error: 'tab ' + req.tab + ' has no id column in row 1' });
    const last = sh.getLastRow();
    const have = new Set(last > 1 ? sh.getRange(2, idCol + 1, last - 1, 1).getValues().map(r => String(r[0]).trim()) : []);
    const add = [], skipped = [];
    rows.forEach(r => {
      const id = String(r.id || '').trim();
      if (!id || have.has(id)) { skipped.push(id); return; }
      have.add(id);
      add.push(header.map(h => (h && r[h] != null ? String(r[h]) : '')));
    });
    if (add.length) {
      const range = sh.getRange(last + 1, 1, add.length, header.length);
      range.setNumberFormat('@'); // keep text as text (no dates, numbers or formulas made from it)
      range.setValues(add);
    }
    return out({ ok: true, tab: req.tab, created, added: add.length, skipped });
  } finally {
    lock.releaseLock();
  }
}

// ---- Rewritten blogs ----------------------------------------------------------------------------------
// The daily Action rewrites blogs that are not live yet so they meet the quality rules, or gives a new topic to a blog
// that repeats an earlier one. Only <id>_blogs tabs, only the columns below, and only rows whose date is after today:
// a published blog (and its URL) is never changed.
const UPDATE_COLS = ['keyword', 'slug', 'title', 'description', 'body', 'words', 'notes'];
function updateRows(req) {
  if (!/^[a-z0-9][a-z0-9-]*_blogs$/.test(req.tab || '')) return { ok: false, error: 'tab not allowed: ' + req.tab };
  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(req.tab);
    if (!sh) return { ok: false, error: 'no tab ' + req.tab };
    const v = sh.getDataRange().getValues();
    const header = v[0].map(h => String(h).trim().toLowerCase().replace(/\s+/g, '_'));
    const idCol = header.indexOf('id'), dateCol = header.indexOf('date');
    if (idCol < 0 || dateCol < 0) return { ok: false, error: 'tab ' + req.tab + ' needs id and date columns' };
    const today = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
    const iso = d => d instanceof Date ? Utilities.formatDate(d, 'Asia/Kolkata', 'yyyy-MM-dd') : String(d).trim().slice(0, 10);
    const rowOf = {};
    v.forEach((r, i) => { if (i) rowOf[String(r[idCol]).trim()] = i + 1; });
    let updated = 0; const skipped = [];
    (req.rows || []).forEach(r => {
      const n = rowOf[String(r.id || '').trim()];
      if (!n || !(iso(v[n - 1][dateCol]) > today)) { skipped.push(r.id); return; }
      UPDATE_COLS.forEach(c => {
        const col = header.indexOf(c);
        if (col >= 0 && r[c] != null && r[c] !== '') { const cell = sh.getRange(n, col + 1); cell.setNumberFormat('@'); cell.setValue(String(r[c])); }
      });
      updated++;
    });
    return { ok: true, tab: req.tab, updated: updated, skipped: skipped };
  } finally {
    lock.releaseLock();
  }
}

// ---- Photos from Google Drive -------------------------------------------------------------------------
// Pradeep drops photos into Drive > "GBP Photos" > <business id> (folders are made here on the first run).
// Every new image there becomes a row in the Photos tab (photo_id = drive-<file id>), shared as
// "anyone with the link can view" so the GitHub Action can copy it into the repo. Rows are only ADDED,
// never changed; deleting a photo from Drive does not remove its row (remove the row by hand if needed).
const PHOTO_ROOT = 'GBP Photos';

function drivePhotos() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ids = bizIds_(ss);
  const root = folder_(DriveApp.getRootFolder(), PHOTO_ROOT);
  const sh = ss.getSheetByName('Photos') || ss.insertSheet('Photos');
  if (sh.getLastRow() === 0) sh.getRange(1, 1, 1, 5).setValues([['business_id', 'photo_id', 'url', 'alt', 'last_used']]);
  const header = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(h => String(h).trim().toLowerCase());
  const pidCol = header.indexOf('photo_id');
  const last = sh.getLastRow();
  const have = new Set(last > 1 && pidCol >= 0 ? sh.getRange(2, pidCol + 1, last - 1, 1).getValues().map(r => String(r[0]).trim()) : []);
  const add = [], added = {}, failed = [];
  ids.forEach(id => {
    const files = folder_(root, id).getFiles();
    while (files.hasNext()) {
      const f = files.next();
      if (!/^image\//.test(f.getMimeType())) continue;
      const pid = 'drive-' + f.getId();
      if (have.has(pid)) continue;
      try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { failed.push(f.getName()); continue; }
      const row = { business_id: id, photo_id: pid, url: 'https://drive.google.com/thumbnail?id=' + f.getId() + '&sz=w1600', alt: alt_(f.getName()), last_used: '' };
      add.push(header.map(h => row[h] != null ? row[h] : ''));
      have.add(pid);
      added[id] = (added[id] || 0) + 1;
    }
  });
  if (add.length) {
    const range = sh.getRange(last + 1, 1, add.length, header.length);
    range.setNumberFormat('@');
    range.setValues(add);
  }
  return { ok: true, folder: root.getUrl(), added: added, failed: failed };
}

// Business ids from the Businesses tab (column "id").
function bizIds_(ss) {
  const sh = ss.getSheetByName('Businesses');
  const v = sh.getDataRange().getValues();
  const col = v[0].map(h => String(h).trim().toLowerCase()).indexOf('id');
  return v.slice(1).map(r => String(r[col]).trim()).filter(id => /^[a-z0-9][a-z0-9-]*$/.test(id));
}

function folder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

// "packing-team_sector-57.jpg" -> "packing team sector 57"; camera names (IMG_1234, WhatsApp Image ...) -> "".
function alt_(name) {
  const base = name.replace(/\.[a-z0-9]+$/i, '');
  if (/^(img|dsc|pxl|photo|image|whatsapp|screenshot|\d)/i.test(base)) return '';
  return base.replace(/[_-]+/g, ' ').trim();
}

// Run this once by hand in the Apps Script editor (Run > drivePhotosTest) to give Drive permission and make the folders.
function drivePhotosTest() { Logger.log(JSON.stringify(drivePhotos())); }

// ---- Search Console, read only (runs as the sheet owner, who already has access to the 3 properties) ----
function gsc_(req) {
  const base = 'https://searchconsole.googleapis.com';
  const call = (method, path, body) => {
    const r = UrlFetchApp.fetch(base + path, { method: method, contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, payload: body ? JSON.stringify(body) : undefined });
    const j = JSON.parse(r.getContentText() || '{}');
    if (r.getResponseCode() >= 300) throw new Error(r.getResponseCode() + ' ' + ((j.error && j.error.message) || ''));
    return j;
  };
  try {
    if (req.action === 'gsc-sites') return { ok: true, sites: call('get', '/webmasters/v3/sites').siteEntry || [] };
    if (req.action === 'gsc-query') return { ok: true, rows: call('post', '/webmasters/v3/sites/' + encodeURIComponent(req.site) + '/searchAnalytics/query', req.body || {}).rows || [] };
    if (req.action === 'gsc-inspect') {
      const res = [];
      (req.urls || []).forEach(u => {
        try { const j = call('post', '/v1/urlInspection/index:inspect', { inspectionUrl: u, siteUrl: req.site }); res.push({ url: u, r: (j.inspectionResult && j.inspectionResult.indexStatusResult) || {} }); }
        catch (e) { res.push({ url: u, error: String(e.message || e) }); }
      });
      return { ok: true, results: res };
    }
    return { ok: false, error: 'unknown action ' + req.action };
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
}
// Never called by the web app: it only makes Apps Script ask for the Search Console permission. Run it once from the editor.
function gscTest() { Logger.log(JSON.stringify(gsc_({ action: 'gsc-sites' }))); if (typeof SearchConsole !== 'undefined') SearchConsole.Sites.list(); }
