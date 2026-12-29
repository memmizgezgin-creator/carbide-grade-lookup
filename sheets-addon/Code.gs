/**
 * CuttingToolsAI Grade Finder for Google Sheets.
 * Carbide grade cross-reference as a spreadsheet function.
 * Data: free CuttingToolsAI API, https://cuttingtoolsai.eu/api (no key).
 *
 * @OnlyCurrentDoc
 */

var API_URL = 'https://cuttingtoolsai.eu/api/xref?grade=';
var CACHE_HIT_SECONDS = 21600;  // 6 h, the CacheService maximum
var CACHE_MISS_SECONDS = 1800;  // 30 min for "not found"

function onInstall(e) { onOpen(e); }

function onOpen() {
  SpreadsheetApp.getUi()
    .createAddonMenu()
    .addItem('Open Grade Finder', 'showHelp')
    .addItem('About', 'showAbout')
    .addToUi();
}

function showHelp() {
  var html = HtmlService.createHtmlOutputFromFile('Sidebar').setTitle('Grade Finder');
  SpreadsheetApp.getUi().showSidebar(html);
}

function showAbout() {
  var html = HtmlService.createHtmlOutput(
    '<div style="font:13px Arial,sans-serif;line-height:1.5">' +
    '<p><b>CuttingToolsAI Grade Finder</b></p>' +
    '<p>Free carbide grade cross-reference by CuttingToolsAI. Brand-neutral, ISO 513 based.</p>' +
    '<p><a href="https://cuttingtoolsai.eu" target="_blank">cuttingtoolsai.eu</a></p>' +
    '</div>').setTitle('About').setWidth(300);
  SpreadsheetApp.getUi().showSidebar(html);
}

/**
 * Finds carbide grades from other brands at the same ISO 513 application position.
 *
 * @param {string} grade The grade to look up, for example "GC4325".
 * @param {string} brand Optional. Only return this brand, for example "Kennametal".
 * @param {boolean} verified Optional. TRUE returns verified rows only.
 * @return {Array<Array<string>>} Table with Brand, Grade, ISO, Verified.
 * @customfunction
 */
function XREF(grade, brand, verified) {
  return xrefRows_(grade, brand, verified);
}

function xrefRows_(grade, brand, verified) {
  if (grade === null || grade === undefined || String(grade).trim() === '') {
    throw new Error('Enter a grade, for example =XREF("GC4325")');
  }
  var g = String(grade).trim();
  var data = fetchGrade_(g);
  var rows = data.results || [];

  if (brand !== null && brand !== undefined && String(brand).trim() !== '') {
    var b = String(brand).trim().toLowerCase();
    rows = rows.filter(function (r) { return String(r.brand).toLowerCase() === b; });
  }
  if (verified === true || String(verified).toUpperCase() === 'TRUE') {
    rows = rows.filter(function (r) { return r.verified === true; });
  }

  if (!data.matched || !data.matched.length) {
    throw new Error('Grade "' + g + '" not found. Check spelling or see cuttingtoolsai.eu/ref/');
  }
  if (!rows.length) {
    throw new Error('No match for the selected brand or filter.');
  }

  var out = [['Brand', 'Grade', 'ISO', 'Verified']];
  rows.forEach(function (r) {
    out.push([r.brand, r.grade, r.iso_app_class, r.verified ? 'yes' : 'no']);
  });
  return out;
}

/* ---- Sidebar (works without the formula) ---- */

/** Grade text of the active cell, for the sidebar's "Use selected cell" button. */
function getSelectedGrade() {
  var v = SpreadsheetApp.getActiveRange().getCell(1, 1).getDisplayValue();
  return String(v || '').trim();
}

/**
 * Writes the result table starting at the active cell.
 * Refuses to overwrite: the target block must be empty.
 */
function insertResults(grade, brand, verified) {
  var table;
  try {
    table = xrefRows_(grade, brand, verified === true);
  } catch (e) {
    return {ok: false, message: String(e.message || e)};
  }
  var start = SpreadsheetApp.getActiveRange().getCell(1, 1);
  var sheet = start.getSheet();
  var needRows = table.length, needCols = table[0].length;
  var maxRows = sheet.getMaxRows() - start.getRow() + 1;
  if (start.getColumn() + needCols - 1 > sheet.getMaxColumns()) {
    return {ok: false, message: 'Not enough columns to the right. Select a cell further left.'};
  }
  if (needRows > maxRows) {
    return {ok: false, message: 'Not enough rows below the selected cell. Select a cell higher up or add rows manually.'};
  }
  var target = sheet.getRange(start.getRow(), start.getColumn(), needRows, needCols);
  var filled = target.getValues().some(function (r) {
    return r.some(function (c) { return c !== ''; });
  }) || target.getFormulas().some(function (r) {
    return r.some(function (f) { return f !== ''; });
  }) || target.isPartOfMerge();
  if (filled) {
    return {ok: false, message: 'The target area is not empty or includes merged cells. Select an empty, unmerged cell with ' + needCols + ' free columns and ' + needRows + ' free rows below it.'};
  }
  target.setValues(table);
  target.offset(0, 0, 1, needCols).setFontWeight('bold');
  return {ok: true, message: (needRows - 1) + ' rows written from ' + start.getA1Notation() + '.'};
}

/**
 * Rate-limit identity for the grade service: a SHA-256 hash of Google's temporary active-user key
 * (it rotates and cannot identify the person). Used only to give each add-on user a fair share of the
 * add-on request cap. If the key is unavailable the headers are simply left out.
 */
function addonHeaders_() {
  try {
    var key = Session.getTemporaryActiveUserKey();
    if (!key) return {};
    var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, key);
    var hex = bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
    return {'x-ctai-addon': 'sheets', 'x-ctai-addon-user': hex};
  } catch (err) {
    return {};
  }
}

/** Fetch with cache and one retry on 429/5xx. Returns parsed JSON. */
function fetchGrade_(grade) {
  var cache = CacheService.getScriptCache();
  var key = 'xref:' + grade.toLowerCase().replace(/\s+/g, '').slice(0, 80);
  var hit = cache.get(key);
  if (hit) return JSON.parse(hit);

  var res = null, code = 0;
  for (var attempt = 0; attempt < 2; attempt++) {
    try {
      res = UrlFetchApp.fetch(API_URL + encodeURIComponent(grade), {muteHttpExceptions: true, headers: addonHeaders_()});
      code = res.getResponseCode();
    } catch (err) {
      code = 0;
    }
    if (code === 200) break;
    if (code !== 0 && code !== 429 && code < 500) break;
    Utilities.sleep(800 * (attempt + 1));
  }
  if (code !== 200) {
    throw new Error('Grade service unavailable (' + (code || 'no connection') + '). Try again in a minute.');
  }
  var full = JSON.parse(res.getContentText());
  // Keep only the fields the sheet needs, so the entry fits the 100 KB cache limit.
  var data = {
    matched: (full.matched || []).map(function (r) { return {brand: r.brand, grade: r.grade, iso_app_class: r.iso_app_class}; }),
    results: (full.results || []).map(function (r) {
      return {brand: r.brand, grade: r.grade, iso_app_class: r.iso_app_class, verified: r.verified === true};
    })
  };
  var text = JSON.stringify(data);
  if (text.length < 95000) {
    cache.put(key, text, data.matched.length ? CACHE_HIT_SECONDS : CACHE_MISS_SECONDS);
  }
  return data;
}
