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
    .addItem('How to use', 'showHelp')
    .addItem('About', 'showAbout')
    .addToUi();
}

function showHelp() {
  var html = HtmlService.createHtmlOutput(
    '<div style="font:13px Arial,sans-serif;line-height:1.5">' +
    '<p><b>Type in any cell:</b></p>' +
    '<p><code>=XREF("GC4325")</code><br>all other brands at the same ISO 513 position</p>' +
    '<p><code>=XREF("GC4325","Kennametal")</code><br>one target brand only</p>' +
    '<p><code>=XREF(A2,"Sandvik",TRUE)</code><br>verified rows only</p>' +
    '<p>Same ISO position is a starting point. Coating, substrate and edge prep still differ, so prove any substitution on a sample part.</p>' +
    '<p><a href="https://cuttingtoolsai.eu/api" target="_blank">Data and sources</a></p>' +
    '</div>').setTitle('Grade Finder').setWidth(300);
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

/** Fetch with cache and one retry on 429/5xx. Returns parsed JSON. */
function fetchGrade_(grade) {
  var cache = CacheService.getScriptCache();
  var key = 'xref:' + grade.toLowerCase().replace(/\s+/g, '').slice(0, 80);
  var hit = cache.get(key);
  if (hit) return JSON.parse(hit);

  var res = null, code = 0;
  for (var attempt = 0; attempt < 2; attempt++) {
    try {
      res = UrlFetchApp.fetch(API_URL + encodeURIComponent(grade), {muteHttpExceptions: true});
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
  var text = res.getContentText();
  var data = JSON.parse(text);
  // CacheService values are limited to 100 KB; skip caching if larger.
  if (text.length < 95000) {
    cache.put(key, text, (data.matched && data.matched.length) ? CACHE_HIT_SECONDS : CACHE_MISS_SECONDS);
  }
  return data;
}
