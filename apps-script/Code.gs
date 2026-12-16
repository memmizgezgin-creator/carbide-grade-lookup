/**
 * Carbide grade cross-reference for Google Sheets.
 * Data: free CuttingToolsAI API, https://cuttingtoolsai.eu/api (no key).
 *
 * Extensions > Apps Script > paste this file > save. Then in a cell:
 *   =XREF("GC4325")                  all other brands at the same ISO position
 *   =XREF("GC4325", "Kennametal")    only one target brand
 */
function XREF(grade, targetBrand) {
  if (!grade) return 'grade required';
  var url = 'https://cuttingtoolsai.eu/api/xref?grade=' + encodeURIComponent(String(grade).trim());
  var res = UrlFetchApp.fetch(url, {muteHttpExceptions: true});
  if (res.getResponseCode() !== 200) return 'API error ' + res.getResponseCode();
  var data = JSON.parse(res.getContentText());
  var rows = data.results || [];
  if (targetBrand) {
    var t = String(targetBrand).toLowerCase();
    rows = rows.filter(function (r) { return r.brand.toLowerCase() === t; });
  }
  if (!rows.length) return 'no match';
  var out = [['Brand', 'Grade', 'ISO', 'Verified']];
  rows.forEach(function (r) {
    out.push([r.brand, r.grade, r.iso_app_class, r.verified ? 'yes' : 'no']);
  });
  return out;
}
