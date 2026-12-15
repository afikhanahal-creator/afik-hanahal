// Afik Hanahal Marketplace AI — phase 1, the server (rules in lib/ads.js). Storage = app_settings, no new table:
//   mad:<property id>:<platform>  one row per ad (its versions, cycle, insights, the prepared refresh)
//   adclk:<code>                  the clicks of a tracking link (by day)
//   mkt_ads_settings              { paused, defaultRefresh, notify, backfilled }
// Every publish / manual mark of the Marketing Center and the publishing agent goes through Mkt.record → registerPublish() here,
// so an ad is in the table the moment it goes out. The Meta calls (publish, delete a page post, insights) and the office's
// WhatsApp notice are passed in from api/meta.js (`deps`), next to the Graph helpers they reuse.
import { AD_CHANNELS, AD_CHANNEL_IDS, adCode, parseCode, clicksByBase, isBot, addClick, applyPublish, cleanAdSettings, cleanAdsSettings, refreshDue, refreshChecks, nextMedia, nextAngle, dueNotice, leadsByCode, adMetrics, adsTotals, recommendations, stopReason, versionOf, adLink, DAY } from './ads.js'
import { fullText, angleToContent, angleText, factSheet } from './marketing.js'

const SET_KEY = 'mkt_ads_settings'
const rowKey = (pid, platform) => `mad:${String(pid).replace(/\D/g, '')}:${platform}`
async function put(client, key, value) {
  const { error } = await client.from('app_settings').upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' })
  if (error) throw new Error(error.message)
}
async function get(client, key) { return (await client.from('app_settings').select('value').eq('key', key).maybeSingle()).data?.value || null }
export async function getSettings(client) { return cleanAdsSettings((await get(client, SET_KEY)) || {}) }
export async function saveSettings(client, patch = {}) { const s = cleanAdsSettings({ ...(await getSettings(client)), ...patch }); await put(client, SET_KEY, s); return s }
export async function readAds(client) {
  const { data, error } = await client.from('app_settings').select('key,value').like('key', 'mad:%')
  if (error) throw new Error(error.message)
  return (data || []).map(r => r.value).filter(a => a && a.key && AD_CHANNEL_IDS.includes(a.platform))
}
export async function readAd(client, key) { const [pid, platform] = String(key || '').split(':'); return pid && platform ? get(client, rowKey(pid, platform)) : null }
const saveAd = (client, ad) => put(client, rowKey(ad.pid, ad.platform), ad)
async function readClicks(client) {
  const { data } = await client.from('app_settings').select('key,value').like('key', 'adclk:%')
  return clicksByBase(Object.fromEntries((data || []).map(r => [r.key.slice(6), r.value])))
}
async function readLeads(client) {
  const { data } = await client.from('contacts').select('id,created_at,utm:crm_data->origin->utm->>utm_content').like('crm_data->origin->utm->>utm_content', 'ad-%').limit(2000)
  return leadsByCode((data || []).map(r => ({ id: r.id, created_at: r.created_at, utm_content: r.utm })))
}

/** Mkt.record → the registry (a real publish or a manual mark; never a test, never the site / WhatsApp messages) */
export async function registerPublish(client, pid, platform, entry, property = null, extra = {}) {
  if (!AD_CHANNEL_IDS.includes(platform)) return null
  if (!['published', 'manual-published'].includes(entry?.status) || entry?.action === 'test') return null
  const cur = await get(client, rowKey(pid, platform))
  const settings = cur ? null : await getSettings(client).catch(() => ({}))
  let ad = applyPublish(cur, { pid, platform, entry, property, refresh: !!extra.refresh, angle: extra.angle || '' })
  if (!cur && settings?.defaultRefresh) ad = { ...ad, refreshDays: settings.defaultRefresh }
  await saveAd(client, ad)
  return ad
}

/** a click on /m/<code> (api/properties.js) — straight through PostgREST, no client library: read the row, add, write */
export async function countClickRest({ supaUrl, supaKey }, code, ua = '') {
  const c = parseCode(code)
  if (!c || !supaUrl || !supaKey) return null
  const h = { apikey: supaKey, Authorization: `Bearer ${supaKey}`, 'Content-Type': 'application/json' }
  const key = `adclk:${c.code}`
  const r = await fetch(`${supaUrl}/rest/v1/app_settings?key=eq.${encodeURIComponent(key)}&select=value`, { headers: h, signal: AbortSignal.timeout(5000) })
  const cur = r.ok ? (await r.json())[0]?.value || {} : {}
  const next = addClick(cur, Date.now(), isBot(ua))
  await fetch(`${supaUrl}/rest/v1/app_settings?on_conflict=key`, { method: 'POST', headers: { ...h, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ key, value: next, updated_at: new Date().toISOString() }), signal: AbortSignal.timeout(5000) })
  return next
}

/** the first look: every earlier publish in the Marketing Center's history becomes an ad (once) */
export async function backfill(client, { getProperty }) {
  const { data } = await client.from('app_settings').select('key,value').like('key', 'mkt:%:history')
  let made = 0
  for (const r of data || []) {
    const pid = r.key.split(':')[1]
    const entries = (Array.isArray(r.value) ? r.value : []).filter(e => AD_CHANNEL_IDS.includes(e.platform) && ['published', 'manual-published'].includes(e.status) && e.action !== 'test')
    if (!entries.length) continue
    const property = await getProperty(pid).catch(() => null)
    const by = {}
    for (const e of entries) (by[e.platform] ||= []).push(e)
    for (const [platform, list] of Object.entries(by)) {
      if (await get(client, rowKey(pid, platform))) continue
      let ad = null
      for (const e of list.sort((a, b) => String(a.at).localeCompare(String(b.at)))) ad = applyPublish(ad, { pid, platform, entry: e, property, now: Date.parse(e.at) || Date.now() })
      if (ad) { await saveAd(client, ad); made++ }
    }
  }
  await saveSettings(client, { backfilled: true })
  return made
}

/** everything the screen needs: the ads with their numbers, the totals, the recommendations, the settings */
export async function list(client, { getProperty, propertyId = '' } = {}) {
  let settings = await getSettings(client)
  if (!settings.backfilled) { await backfill(client, { getProperty }).catch(() => 0); settings = await getSettings(client) }
  const [ads, clicks, leads] = await Promise.all([readAds(client), readClicks(client), readLeads(client).catch(() => ({}))])
  const shown = propertyId ? ads.filter(a => a.pid === String(propertyId)) : ads
  const pids = [...new Set(shown.map(a => a.pid))]
  const props = Object.fromEntries(await Promise.all(pids.map(async id => [id, await getProperty(id).catch(() => null)])))
  const now = Date.now()
  const rows = shown.map(ad => ({ ad, property: props[ad.pid] || null, m: adMetrics(ad, { clicks: clicks[adCode(ad.pid, ad.platform)] || null, leads: leads[adCode(ad.pid, ad.platform)] || [], now }) }))
  const slim = p => (p ? { id: p.id, title: p.title || '', price: Number(p.price) || 0, status: p.status || '', published: p.published !== false, image: (p.images || []).find(u => /^https:/.test(u)) || '', city: p.city || '' } : null)
  return {
    settings, totals: adsTotals(rows), recommendations: recommendations(rows, { now }),
    ads: rows.map(({ ad, property, m }) => ({ ...ad, versions: ad.versions.map(v => ({ ...v, text: v.text.slice(0, 1200) })), m, property: slim(property), stop: stopReason(property), due: refreshDue(ad, now), trackUrl: m.tracked || m.linkMissing ? adLink(`https://www.afikhanahal.co.il/p/${ad.pid}`, ad.platform, ad.pid) : '' })),
    channels: Object.fromEntries(Object.entries(AD_CHANNELS).filter(([k]) => AD_CHANNEL_IDS.includes(k)).map(([k, v]) => [k, { he: v.he, short: v.short, api: v.api, tracked: v.tracked, removable: v.removable }])),
  }
}

/** the refresh package: new photos, the next angle (if the Marketing Center wrote angles) or the main text, the tracking link */
export async function prepare(client, ad, { getProperty, mktState, makeAngles = null } = {}, { ai = false } = {}) {
  const st = await mktState(ad.pid)
  const property = st?.property || await getProperty(ad.pid)
  if (!property) throw new Error('הנכס לא נמצא')
  const doc = st?.docs?.[ad.platform] || {}
  const sheet = st?.sheet || factSheet(property)
  const link = sheet.published ? adLink(sheet.link, ad.platform, ad.pid) : ''
  let angles = doc.angles?.items || []
  let angle = nextAngle(ad, angles)
  // new wording by Claude only when a person asked for it (it costs) — never in the tick
  if (!angle && ai && makeAngles) { const r = await makeAngles(ad.pid, ad.platform).catch(() => null); angles = r?.angles?.items || r?.items || angles; angle = nextAngle(ad, angles) }
  let text = ''
  if (angle) text = ad.platform === 'fb_page' || ad.platform === 'instagram' || ad.platform === 'gbp' ? angleText(angle, { link }) : fullText(ad.platform, angleToContent(ad.platform, angle, doc.content || {}), { link })
  else if (doc.content) text = fullText(ad.platform, doc.content, { link, variant: (ad.versions.length || 0) % 3 })
  if (!text) text = ad.versions[ad.versions.length - 1]?.text || ''
  const media = nextMedia(ad, sheet.images || property.images || [], ad.platform === 'gbp' ? 1 : 10)
  const checks = refreshChecks(ad, { property, ads: await readAds(client), settings: await getSettings(client) })
  const prepared = { at: new Date().toISOString(), text, media, angle: angle?.angle || '', angleLabel: angle?.label || '', checks, fields: ad.platform === 'fb_market' || ad.platform === 'yad2' ? { title: doc.content?.title || '', price: property.price || 0 } : null }
  const next = { ...ad, prepared }
  await saveAd(client, next)
  return next
}

/**
 * The actions on one ad (or several — `keys`): settings · pause / resume · prepare (the next version) · publish (the prepared
 * version: on an API channel it goes out through `deps.publish`, never past a stop or an unapproved price change) · mark (a person
 * re-published it on a manual channel — the prepared version becomes the live one) · remove (a page post is deleted on Facebook;
 * elsewhere it is marked removed, with a copy kept) · restore.
 */
export async function act(client, { key, op, patch = {}, approve = false, url = '' }, deps) {
  const ad = await readAd(client, key)
  if (!ad) return { ok: false, error: 'המודעה לא נמצאה' }
  const settings = await getSettings(client)
  const ch = AD_CHANNELS[ad.platform]
  if (op === 'settings') { const next = cleanAdSettings(ad, patch); await saveAd(client, next); return { ok: true, ad: next } }
  if (op === 'pause' || op === 'resume') { const next = cleanAdSettings(ad, { paused: op === 'pause' }); await saveAd(client, next); return { ok: true, ad: next } }
  if (op === 'prepare') return { ok: true, ad: await prepare(client, ad, deps, { ai: !!patch.ai }) }
  if (op === 'publish' || op === 'mark') {
    let cur = ad.prepared ? ad : await prepare(client, ad, deps)
    const property = await deps.getProperty(ad.pid).catch(() => null)
    const checks = refreshChecks(cur, { property, ads: await readAds(client), settings })
    if (checks.stop.length) return { ok: false, error: checks.stop.join(' · '), code: 'stop', ad: cur }
    if (checks.approve.length && !approve) return { ok: false, error: checks.approve.join(' · '), code: 'approve', ad: cur }
    const p = cur.prepared
    if (op === 'publish') {
      if (!ch.api) return { ok: false, error: `${ch.he}: אין פרסום ישיר. מעתיקים את הגרסה, מפרסמים ב${ch.short} ומסמנים "פרסמתי מחדש".`, code: 'manual' }
      const r = await deps.publish(ad.pid, ad.platform, { text: p.text, media: p.media })
      if (!r?.ok) return { ok: false, error: r?.error || 'הפרסום נכשל', code: r?.code || '', ad: cur }
      const entry = { at: new Date().toISOString(), status: 'published', action: 'refresh', text: p.text, media: p.media, externalId: r.id || '', url: r.url || '', by: 'agent' }
      await deps.record(ad.pid, ad.platform, entry).catch(() => {})
      const next = applyPublish(await readAd(client, key) || cur, { pid: ad.pid, platform: ad.platform, entry, property, refresh: true, angle: p.angle })
      await saveAd(client, next)
      return { ok: true, ad: next, url: r.url || '' }
    }
    const entry = { at: new Date().toISOString(), status: 'manual-published', action: 'refresh', text: p.text, media: p.media, url: /^https?:\/\//.test(url) ? url : '', by: 'admin' }
    await deps.record(ad.pid, ad.platform, entry).catch(() => {})
    const next = applyPublish(await readAd(client, key) || cur, { pid: ad.pid, platform: ad.platform, entry, property, refresh: true, angle: p.angle })
    await saveAd(client, next)
    return { ok: true, ad: next }
  }
  if (op === 'remove') {
    const done = []
    if (ad.platform === 'fb_page' && ad.externalId && deps.removePost) {
      const r = await deps.removePost(ad.externalId).catch(e => ({ ok: false, error: e.message }))
      if (!r?.ok) return { ok: false, error: `הפוסט לא נמחק בפייסבוק: ${r?.error || ''}`.trim() }
      done.push('הפוסט נמחק מעמוד הפייסבוק')
    } else done.push(`סומנה כהוסרה. ${ch.api ? '' : `צריך להוריד אותה גם ב${ch.short} עצמו.`}`.trim())
    const next = { ...ad, status: 'removed', removedAt: new Date().toISOString(), prepared: null }
    await saveAd(client, next)
    await deps.record(ad.pid, ad.platform, { action: 'remove', status: 'removed', text: done.join(' '), by: 'admin' }).catch(() => {})
    return { ok: true, ad: next, done }
  }
  if (op === 'restore') { const next = { ...ad, status: 'live', removedAt: null }; await saveAd(client, next); return { ok: true, ad: next } }
  return { ok: false, error: 'פעולה לא מוכרת' }
}
/** a bulk action: the same op on several ads, one after another; each one's own result */
export async function actMany(client, { keys = [], op, patch = {}, approve = false }, deps, { budgetMs = 45000 } = {}) {
  const t0 = Date.now(), results = []
  for (const key of keys.slice(0, 60)) {
    if (Date.now() - t0 > budgetMs) { results.push({ key, ok: false, error: 'נגמר הזמן, נסו שוב לשאר' }); continue }
    const r = await act(client, { key, op, patch, approve }, deps).catch(e => ({ ok: false, error: e.message }))
    results.push({ key, ok: !!r.ok, error: r.error || '', code: r.code || '' })
  }
  return { ok: results.every(r => r.ok), results }
}

/**
 * The tick (auto-tick, every run): a sold / hidden property's live ads → "stop" (and the office hears once); an ad whose cycle came →
 * "due" with its next version prepared (no AI spent — the angles the Marketing Center wrote, else the main text with other photos);
 * an `auto` ad on an API channel with clean checks goes out by itself; the office gets one text notice for what waits. Meta's numbers
 * for page / Instagram posts are read at most every 6 hours, a few ads a run. Nothing happens while everything is paused.
 */
export async function tick(client, deps, { budgetMs = 20000 } = {}) {
  const t0 = Date.now(), out = { stopped: 0, due: 0, auto: 0, insights: 0, notified: 0 }
  const settings = await getSettings(client)
  if (settings.paused) return { ...out, paused: true }
  if (!settings.backfilled) await backfill(client, deps).catch(() => 0)
  const ads = await readAds(client)
  const fresh = []
  for (const ad of ads) {
    if (Date.now() - t0 > budgetMs) break
    if (!['live', 'due'].includes(ad.status)) continue
    const property = await deps.getProperty(ad.pid).catch(() => null)
    const why = stopReason(property)
    if (why) { await saveAd(client, { ...ad, status: 'stop', stopWhy: why, stopAt: new Date().toISOString() }); out.stopped++; fresh.push({ ...ad, why }); continue }
    if (refreshDue(ad) && ad.status !== 'due') {
      let next = await prepare(client, ad, deps).catch(() => null)
      if (!next) continue
      if (next.auto && AD_CHANNELS[ad.platform].api && next.prepared.checks.ok) {
        const r = await act(client, { key: ad.key, op: 'publish' }, deps).catch(() => null)
        if (r?.ok) { out.auto++; continue }
        // the account's hour / day isn't free yet, or another post is going out: the ad stays live and the next tick tries again
        if (['gap', 'quota', 'busy'].includes(r?.code)) { out.waiting = (out.waiting || 0) + 1; continue }
      }
      next = { ...next, status: 'due', dueSince: new Date().toISOString() }
      await saveAd(client, next); out.due++; fresh.push(next)
    }
  }
  // Meta's numbers for page / Instagram posts (a few a run, each at most every 6 h)
  if (deps.insights) {
    const want = ads.filter(a => ['live', 'due'].includes(a.status) && ['fb_page', 'instagram'].includes(a.platform) && a.externalId && (!a.insights?.at || Date.now() - Date.parse(a.insights.at) > 6 * 3600e3)).slice(0, 4)
    for (const ad of want) {
      if (Date.now() - t0 > budgetMs) break
      const ins = await deps.insights(ad.platform, ad.externalId).catch(e => ({ error: e.message }))
      const cur = await readAd(client, ad.key)
      if (cur) { await saveAd(client, { ...cur, insights: { ...(cur.insights || {}), ...ins, at: new Date().toISOString() } }); out.insights++ }
    }
  }
  if (fresh.length && settings.notify && deps.notify) {
    const due = fresh.filter(a => !a.why), stop = fresh.filter(a => a.why)
    const text = [dueNotice(due), stop.length ? `⛔ ${stop.length === 1 ? 'מודעה של נכס שכבר לא בשיווק' : `${stop.length} מודעות של נכסים שכבר לא בשיווק`}:\n${stop.slice(0, 6).map(a => `• ${a.title || a.pid} · ${AD_CHANNELS[a.platform].short} (${a.why})`).join('\n')}\nלהוריד אותן: https://www.afikhanahal.co.il/admin-panel/ads` : ''].filter(Boolean).join('\n\n')
    if (text) { await deps.notify(text).catch(() => {}); out.notified = 1 }
  }
  return out
}
export { DAY, versionOf }
