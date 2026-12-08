// One-time setup of a business in the GBP sheet, run by hand from the Apps Script editor (no deploy, no token):
// Sheet > Extensions > Apps Script > "+" next to Files > Script > name it setup-business > paste this file > Save >
// choose setupDrs in the function list at the top > Run (allow access the first time).
// It fills the business's row in the Businesses tab by column name (adds the row, and any missing column such as
// blog_focus, if needed) and adds its keywords to the Keywords tab (made if missing). Rows already there are not repeated.
// Only public business details here: this repo is public.

function setupDrs() {
  setupBusiness_({
    id: 'drs', active: 'yes', name: 'Defence Relocation Services', website: 'https://defencerelocationservices.in',
    phone: '+91-8550800801', address: 'I Block, 134, Old Choma Road, New Palam Vihar, Sector 110, Gurugram, Haryana 122017',
    established: '2015', primary_keyword: 'packers and movers in Gurgaon', secondary_keyword: 'movers and packers Gurgaon',
    min_chars: '700', max_chars: '1000', max_similarity: '0.5',
    services: 'house shifting, office shifting, commercial shifting, car transport, bike transport, storage, intercity shifting',
    areas: 'New Palam Vihar, Palam Vihar, DLF, Golf Course Road, Sohna Road, Dwarka Expressway, Manesar, Udyog Vihar',
    widget_city: 'Gurgaon', category: 'packers and movers', plan: 'website', blogs_per_month: '8',
    blog_focus: 'packers and movers in Gurgaon, packers and movers in Palam Vihar Gurgaon, cheapest packers and movers in Gurgaon, ' +
      'bike transport service in Gurgaon, car transport service in Gurgaon, house shifting services in Gurgaon, office shifting services in Gurgaon',
  }, [
    // keyword, target page, check (web = Google only; DRS's Google profile is run by someone else), monthly searches
    ['packers and movers in Gurgaon', '/', 'web', '22200'],
    ['movers and packers Gurgaon', '/', 'web', '14800'],
    ['local packers and movers in Gurgaon', '/', 'web', ''],
    ['packers and movers in Palam Vihar Gurgaon', '/packers-and-movers-palam-vihar/', 'web', ''],
    ['packers and movers Palam Vihar', '/packers-and-movers-palam-vihar/', 'web', ''],
    ['movers and packers Palam Vihar', '/packers-and-movers-palam-vihar/', 'web', ''],
    ['bike transport service in Gurgaon', '/bike-transport-gurgaon/', 'web', '590'],
    ['car transport service in Gurgaon', '/car-transport-gurgaon/', 'web', '480'],
    ['car carrier in Gurgaon', '/car-transport-gurgaon/', 'web', '20'],
    ['cheapest packers and movers in Gurgaon', '/packers-and-movers-gurgaon-price/', 'web', '1000'],
    ['house shifting services in Gurgaon', '/household-shifting-services/', 'web', ''],
    ['office shifting services in Gurgaon', '/office-shifting-services/', 'web', ''],
  ]);
}

const KEYWORD_COLS_ = ['business_id', 'keyword', 'target_url', 'check', 'location', 'volume', 'active', 'notes'];
const key_ = h => String(h).trim().toLowerCase().replace(/\s+/g, '_');

function setupBusiness_(biz, keywords) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName('Businesses');
  if (!sh) throw new Error('Businesses tab not found');
  // Columns: add any the sheet doesn't have yet (e.g. blog_focus) at the end.
  let header = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(key_);
  Object.keys(biz).filter(k => !header.includes(k)).forEach(k => { sh.getRange(1, header.length + 1).setValue(k); header.push(k); });
  // The business's row: found by id (or by name), else a new row.
  const last = sh.getLastRow();
  const data = last > 1 ? sh.getRange(2, 1, last - 1, header.length).getValues() : [];
  let i = data.findIndex(r => String(r[header.indexOf('id')]).trim() === biz.id);
  if (i < 0) i = data.findIndex(r => String(r[header.indexOf('name')]).trim().toLowerCase() === biz.name.toLowerCase());
  const rowNo = i < 0 ? last + 1 : i + 2;
  const range = sh.getRange(rowNo, 1, 1, header.length);
  range.setNumberFormat('@'); // text stays text
  const row = range.getValues()[0];
  header.forEach((h, c) => { if (biz[h] !== undefined) row[c] = biz[h]; });
  range.setValues([row]);

  // Keywords tab.
  let kw = ss.getSheetByName('Keywords');
  if (!kw) { kw = ss.insertSheet('Keywords'); kw.getRange(1, 1, 1, KEYWORD_COLS_.length).setValues([KEYWORD_COLS_]); kw.setFrozenRows(1); }
  const kh = kw.getRange(1, 1, 1, kw.getLastColumn()).getValues()[0].map(key_);
  const have = new Set(kw.getLastRow() > 1 ? kw.getRange(2, 1, kw.getLastRow() - 1, kh.length).getValues()
    .map(r => r[kh.indexOf('business_id')] + '|' + String(r[kh.indexOf('keyword')]).toLowerCase()) : []);
  const site = biz.website.replace(/\/+$/, '');
  const add = keywords.filter(([k]) => !have.has(biz.id + '|' + k.toLowerCase())).map(([keyword, page, check, volume]) => {
    const r = { business_id: biz.id, keyword, target_url: /^https?:/.test(page) ? page : site + page, check, location: '', volume, active: 'yes', notes: '' };
    return kh.map(h => (r[h] != null ? r[h] : ''));
  });
  if (add.length) { const r = kw.getRange(kw.getLastRow() + 1, 1, add.length, kh.length); r.setNumberFormat('@'); r.setValues(add); }
  Logger.log(biz.id + ': Businesses row ' + rowNo + (i < 0 ? ' (new)' : ' (updated)') + ', ' + add.length + ' keyword(s) added to Keywords');
}
