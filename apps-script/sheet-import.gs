// Google Apps Script for the GBP sheet: lets the GitHub Actions ADD rows to <id>_blogs / <id>_posts tabs.
// One-time setup (Pradeep): Sheet > Extensions > Apps Script > paste this file > put the token below >
// Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone) > copy the Web app URL.
// The URL goes into the repo secret SHEET_IMPORT_URL, the token into SHEET_IMPORT_TOKEN.
// Safety: it only ADDS rows. It never changes or deletes a row, and it skips any row whose id is already in the tab.
// Never commit the real token: this repo is public.
const TOKEN = 'PASTE_TOKEN_HERE';
const TAB_RE = /^[a-z0-9][a-z0-9-]*_(blogs|posts)$/;

function doPost(e) {
  const out = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: 'bad JSON' }); }
  if (!TOKEN || TOKEN === 'PASTE_TOKEN_HERE' || req.token !== TOKEN) return out({ ok: false, error: 'wrong token' });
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
