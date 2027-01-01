// The dates in sitemap.xml (tested in sitemap-dates.test.mjs). Google uses <lastmod> only while it proves true: a page that says "changed
// today" on every deploy teaches it to ignore all of them, and a page that changed and doesn't say so waits for months.
/** The day every page's official address moved to www (canonical, hreflang, links): no page is older than that for a crawler */
export const MOVED = '2026-11-18'
/** The homepage's section pages: bump when content/home.json or their first screen really changes */
export const SECTIONS = '2027-01-01'
const iso = ms => new Date(ms).toISOString().slice(0, 10)
/** a property's time, saved as milliseconds, as their text or as ISO → YYYY-MM-DD, '' when unknown (Date.parse on milliseconds is NaN) */
export function dayOf(...values) {
  for (const v of values) {
    if (v === null || v === undefined || v === '') continue
    const n = /^\d{11,14}$/.test(String(v)) ? Number(v) : Date.parse(v)
    if (Number.isFinite(n) && n > 0) return iso(n)
  }
  return ''
}
export const newest = (...days) => days.flat().filter(d => /^\d{4}-\d\d-\d\d$/.test(d || '')).sort().pop() || ''
/** a content page's date for crawlers: its own, never before the move */
export const pageDay = updated => newest(MOVED, updated)
/** raise (never lower) the <lastmod> of the addresses `match` accepts */
export function raiseLastmod(xml, day, match) {
  return day ? xml.replace(/<url><loc>([^<]+)<\/loc><lastmod>([\d-]+)<\/lastmod>/g, (m, loc, d) => (match(loc) && day > d ? `<url><loc>${loc}</loc><lastmod>${day}</lastmod>` : m)) : xml
}
