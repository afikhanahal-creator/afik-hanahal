// What a site event looks like when it goes to Google Analytics (2026-12-06 — the SEO analysis found 549 of 1,003 sessions
// in 90 days as "ישיר / (not set)" = Unassigned, and Paid Social gone from the reports).
// Two GA4 rules the old call broke:
//   1. `session_start` is GA4's own automatic event — sending one by hand starts a second "session" view of the visit.
//   2. Event parameters named source / medium / campaign / term / content / campaign_id are read as the session's
//      traffic source, so our label ('ישיר', 'Google', 'Facebook' with no medium) replaced the real source, medium
//      and UTM campaign (Meta ads, organic) on every visit.
// So the GA copy renames reserved events and moves the traffic keys to `site_*` names; personal data never goes
// (Google's terms). The browser's own log (ANALYTICS_KEY) keeps the original names.
const RESERVED_EVENTS = { session_start: 'site_visit', session_end: 'site_leave', first_visit: 'site_first_visit', user_engagement: 'site_engagement' }
const TRAFFIC_KEYS = ['source', 'medium', 'campaign', 'term', 'content', 'campaign_id', 'gclid', 'dclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']
const PERSONAL = ['email', 'phone', 'name']

export function gaEvent(name, props = {}) {
  const out = {}
  for (const [k, v] of Object.entries(props || {})) {
    if (PERSONAL.includes(k)) continue
    out[TRAFFIC_KEYS.includes(k) ? `site_${k}` : k] = v
  }
  return { name: RESERVED_EVENTS[name] || name, params: out }
}
