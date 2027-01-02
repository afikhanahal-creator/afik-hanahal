// "סוכן הקידום": the rules of the agent that works on the site's place in Google and in AI answers by itself (pure, tested in
// lib/seo-pilot.test.mjs; the work is lib/seo-pilot-server.js, the screen src/SeoPilot.jsx). It reads what was measured (Search
// Console, the crawl, Google's index, the AI check), writes recommendations, and may do three things to a content page:
//   snippet  another title / description for Google, on a page that is seen and not clicked; measured after 30 days, taken back if it did worse
//   links    a link to a page Google doesn't show yet, from related pages that it does
//   answer   one more question in the page's own FAQ, for a search the page nearly answers; waits for a person unless the office lets it go alone
// It never makes pages, never changes a page's own text, prices or facts, and never buys or asks for links.
const ORIGIN = 'https://www.afikhanahal.co.il', DAY = 864e5
export const TYPES = { services: 'service', areas: 'area', guides: 'guide', glossary: 'glossary', tools: 'tool' }
const HUB = Object.fromEntries(Object.entries(TYPES).map(([h, t]) => [t, h]))
export const LIMITS = { title: 60, descMin: 70, descMax: 155, q: 110, aMin: 80, aMax: 700 }
export const MEASURE_DAYS = 30            // the 28 days Google reports + its two days of delay: all of them after the change
export const PER_WEEK = { snippet: 2, links: 3, answer: 2 }, MAX_WAITING = 4
const REST = { snippet: 60, links: 30, answer: 45 }   // days a page is left alone after the agent touched it, by kind
export const ACTIVE = ['queued', 'live', 'worked', 'same']   // what the site shows

/** An address of a content page → "guide/how-to-sell-land/he", else '' (sections, hubs, properties and projects are never touched) */
export function pageKey(url) {
  const m = /^https?:\/\/(?:www\.)?afikhanahal\.co\.il\/(en\/)?(services|areas|guides|glossary|tools)\/([a-z0-9-]+)\/?(?:[?#].*)?$/.exec(String(url || ''))
  return m ? `${TYPES[m[2]]}/${m[3]}/${m[1] ? 'en' : 'he'}` : ''
}
export const keyPath = k => { const [t, slug, l] = String(k).split('/'); return HUB[t] && slug ? `${l === 'en' ? '/en' : ''}/${HUB[t]}/${slug}/` : '' }
export const keyUrl = k => ORIGIN + keyPath(k)

export function cleanSettings(s = {}) {
  return { on: s.on !== false, answers: s.answers === 'auto' ? 'auto' : 'ask', notify: s.notify !== false }
}

// A usual share of clicks by place in the results. Only for choosing what to work on first: never shown as a number
const CURVE = [0, .25, .13, .09, .065, .05, .04, .03, .025, .022, .02]
export const usualCtr = p => (p >= 1 && p <= 10 ? CURVE[Math.round(p)] : p <= 20 ? .008 : .002)
const LAND = /מגרש|קרקע|דונם|חקלאי|הפשר|זכויות בני|plot|land\b|acre|dunam/i
const OURS = /אפיק\s*ה?נחל|afik\s*-?\s*ha?\s*-?\s*na[ch]*hal/i
const STOP = new Set('של על את עם או גם מה איך זה זו הוא היא לא כל יש אין בין לפי עד אחרי לפני כמה למה האם אני אתם מי the a an of in to for and or is are how what do does with your you from on by at israel israeli ישראל אפיק הנחל afik hanahal מדריך המדריך המלא נכס נכסים נדלן שאלות הבדל ההבדל מול השוואה אפשר כדאי בודקים בוחרים guide complete difference between real estate property properties'.split(' '))
/** The words that carry a text's subject */
export function words(s) {
  const out = new Set()
  for (const w of String(s || '').toLowerCase().replace(/["'״׳]/g, '').split(/[^\p{L}\p{N}]+/u)) {
    if (w.length < 3 || STOP.has(w)) continue
    out.add(w)
  }
  return out
}
// with or without one Hebrew prefix letter: "בקרקע" meets "קרקע", "שמוכרים" meets "מוכרים"
const forms = w => (w.length > 3 && /^[ובלהמכש][א-ת]/.test(w) ? [w, w.slice(1)] : [w])
const shared = (a, b) => { const have = new Set([...b].flatMap(forms)); let n = 0; for (const w of a) if (forms(w).some(f => have.has(f))) n++; return n }

/** Google's rows per page → one row per content page, the bare domain and www together */
export function byKey(rows = []) {
  const m = new Map()
  for (const r of rows) {
    const k = pageKey(r.key); if (!k) continue
    const o = m.get(k) || { key: k, clicks: 0, impressions: 0, w: 0 }
    o.clicks += r.clicks || 0; o.impressions += r.impressions || 0; o.w += (r.position || 0) * (r.impressions || 0); m.set(k, o)
  }
  for (const o of m.values()) { o.position = o.impressions ? +(o.w / o.impressions).toFixed(1) : 0; o.ctr = o.impressions ? +(o.clicks / o.impressions * 100).toFixed(2) : 0; delete o.w }
  return m
}
const queriesOf = (gsc, key) => (gsc.queries || []).filter(q => pageKey(q.page) === key).sort((a, b) => b.impressions - a.impressions)

/** May the agent touch this page now? It rests after every change (a link to it moves its place, not its text, so links don't count), and pages whose text was just written by hand keep their month */
export function resting(items, kind, key, now, hold = {}) {
  if (hold[key] && now < Date.parse(hold[key])) return true
  return items.some(i => i.key === key && (i.kind === kind || (kind !== 'links' && i.kind !== 'links')) && now - Date.parse(i.at) < REST[i.kind] * DAY && i.status !== 'dismissed')
    || items.some(i => i.key === key && i.kind === kind && ['dismissed', 'undone'].includes(i.status) && now - Date.parse(i.doneAt || i.at) < 90 * DAY)
}
export const roomFor = (items, kind, now) => PER_WEEK[kind] - items.filter(i => i.kind === kind && ACTIVE.concat('reverted').includes(i.status) && now - Date.parse(i.sentAt || i.at) < 7 * DAY).length

export function snippetTargets(gsc, items = [], now = Date.now(), hold = {}) {
  return [...byKey(gsc.pages).values()].filter(p => p.impressions >= 100 && p.position <= 20 && p.ctr / 100 < usualCtr(p.position) * .5 && !resting(items, 'snippet', p.key, now, hold))
    .map(p => ({ ...p, gain: p.impressions * (usualCtr(p.position) - p.ctr / 100), queries: queriesOf(gsc, p.key).slice(0, 8) }))
    .sort((a, b) => b.gain - a.gain)
}
export function answerTargets(gsc, { ai = [], crawl = [], items = [], now = Date.now(), hold = {} } = {}) {
  const out = []
  for (const q of gsc.queries || []) {
    const key = pageKey(q.page)
    if (!key || q.impressions < 15 || q.position < 4 || q.position > 30 || OURS.test(q.key) || resting(items, 'answer', key, now, hold)) continue
    out.push({ key, query: q.key, impressions: q.impressions, clicks: q.clicks, position: q.position, from: 'google', gain: q.impressions * (q.position <= 20 ? 1.5 : 1) * (LAND.test(q.key) ? 1.8 : 1) })
  }
  // a question an AI engine answered without us: the page of ours that is nearest to it, if one really is
  for (const a of ai.filter(x => x.summary && !x.summary.mentioned)) {
    const w = words(a.summary.q), he = /[א-ת]/.test(a.summary.q)
    const best = crawl.map(p => ({ key: pageKey(p.u), n: shared(w, words(`${p.t} ${p.h1}`)) })).filter(p => p.key && p.key.endsWith(he ? '/he' : '/en')).sort((x, y) => y.n - x.n)[0]
    if (best?.n >= 2 && !resting(items, 'answer', best.key, now, hold)) out.push({ key: best.key, query: a.summary.q, from: 'ai', impressions: 0, clicks: 0, position: 0, gain: 60 })
  }
  const seen = new Set()
  return out.sort((a, b) => b.gain - a.gain).filter(t => !seen.has(t.key) && seen.add(t.key))
}
/** A page Google doesn't show (or shows on the second page) → the pages of ours it does show, on the same subject */
export function linkTargets(gsc, { crawl = [], index = [], items = [], now = Date.now() } = {}) {
  const perf = byKey(gsc.pages), rows = crawl.map(p => ({ key: pageKey(p.u), w: words(`${p.t} ${p.h1}`) })).filter(p => p.key)
  const busy = new Map(); for (const i of items) if (i.kind === 'links' && ACTIVE.includes(i.status)) for (const f of i.text.from) busy.set(f, (busy.get(f) || 0) + 1)
  const want = [...index.filter(r => ['unknown', 'discovered', 'crawled'].includes(r.g)).map(r => ({ key: pageKey(r.u), why: 'index' })),
    ...[...perf.values()].filter(p => p.position > 10 && p.position <= 30 && p.impressions >= 40).sort((a, b) => b.impressions - a.impressions).map(p => ({ key: p.key, why: 'near', position: p.position }))]
  const out = []
  for (const t of want) {
    const me = rows.find(r => r.key === t.key)
    if (!me || out.some(o => o.key === t.key) || resting(items, 'links', t.key, now)) continue
    const lang = t.key.slice(-2)
    const from = rows.filter(r => r.key !== t.key && r.key.endsWith(lang) && (perf.get(r.key)?.impressions || 0) >= 30 && (busy.get(r.key) || 0) < 2)
      .map(r => ({ key: r.key, n: shared(me.w, r.w), imp: perf.get(r.key).impressions })).filter(r => r.n >= Math.min(2, me.w.size)).sort((a, b) => b.n - a.n || b.imp - a.imp).slice(0, 6).map(r => r.key)
    if (from.length) out.push({ ...t, from, gain: (t.why === 'index' ? 50 : 30) * (LAND.test([...me.w].join(' ')) ? 1.8 : 1) })
  }
  return out.sort((a, b) => b.gain - a.gain)
}

// ── what may reach the site ──────────────────────────────────────────────────────────────────────────────────────────
const NEVER = [/מספר\s*(1|אחד|אחת)\b/, /הכי (טוב|זול|מהיר)/, /מובטח|מבטיח|בטוח(ה)? ב-?100|ללא סיכון|השקעה בטוחה/, /קבוצת? רכישה/, /\b(best|no\.? ?1|#1|cheapest|guaranteed?|risk[- ]free)\b/i, /הזדמנות (נדירה|של פעם)|פנינה|מושלמ?ת?\b/, /https?:|www\.|<|\[|@/]
const digits = s => (String(s).match(/\d[\d,.]*/g) || []).map(x => x.replace(/[,.]+$/, '').replace(/,/g, '')).filter(Boolean)
/** Words nobody may publish, and every number that the page itself doesn't say */
export function textProblems(text, source) {
  const have = new Set(digits(source)), out = []
  const bad = NEVER.map(r => r.exec(text)?.[0]).filter(Boolean)
  if (bad.length) out.push(`ניסוח שלא מפרסמים: ${bad.join(', ')}`)
  const extra = digits(text).filter(n => !have.has(n)); if (extra.length) out.push(`מספר שלא מופיע בעמוד: ${extra.join(', ')}`)
  return out
}
const langOk = (text, lang) => (lang === 'en' ? !/[א-ת]/.test(text) : /[א-ת]/.test(text))
export function checkSnippet({ title = '', desc = '' }, { lang, source = '', query = '', was = {} }) {
  const p = textProblems(`${title} ${desc}`, `${source} ${was.title || ''} ${was.desc || ''}`)
  if (title.length < 20 || title.length > LIMITS.title) p.push(`כותרת של 20 עד ${LIMITS.title} תווים (${title.length})`)
  if (desc.length < LIMITS.descMin || desc.length > LIMITS.descMax) p.push(`תיאור של ${LIMITS.descMin} עד ${LIMITS.descMax} תווים (${desc.length})`)
  if (!langOk(title, lang) || !langOk(desc, lang)) p.push('השפה לא מתאימה לעמוד')
  if (query && !shared(words(query), words(title))) p.push('הכותרת לא מזכירה את החיפוש')
  if (title === was.title && desc === was.desc) p.push('אותו נוסח')
  return p
}
export function checkAnswer({ q = '', a = '' }, { lang, source = '', faq = [] }) {
  const p = textProblems(`${q} ${a}`, source)
  if (q.length < 10 || q.length > LIMITS.q) p.push(`שאלה של 10 עד ${LIMITS.q} תווים (${q.length})`)
  if (a.length < LIMITS.aMin || a.length > LIMITS.aMax) p.push(`תשובה של ${LIMITS.aMin} עד ${LIMITS.aMax} תווים (${a.length})`)
  if (!langOk(q, lang) || !langOk(a, lang)) p.push('השפה לא מתאימה לעמוד')
  const w = words(q); if (faq.some(x => { const o = words(x); return w.size && shared(w, o) >= Math.max(w.size, o.size) })) p.push('השאלה כבר בעמוד')
  return p
}

// ── did it help ─────────────────────────────────────────────────────────────────────────────────────────────────────
export const daysLeft = (item, now = Date.now()) => (item.liveAt ? Math.max(0, Math.ceil((Date.parse(item.liveAt) + MEASURE_DAYS * DAY - now) / DAY)) : MEASURE_DAYS)
/** The 28 days before the change against the 28 after it. Small numbers prove nothing, so "no clear difference" is a real answer */
export function verdict(kind, before, after) {
  const b = before || { clicks: 0, impressions: 0, position: 0 }, a = after || { clicks: 0, impressions: 0, position: 0 }
  if (kind !== 'snippet') {
    const up = (b.position && a.position && b.position - a.position >= 3 && a.impressions >= 20) || a.clicks - b.clicks >= 3 || (!b.impressions && a.impressions >= 20)
    return { status: up ? 'worked' : 'same' }
  }
  if (a.impressions < 50) return { status: 'same', few: true }
  const rate = x => (x.impressions ? x.clicks / x.impressions / usualCtr(x.position) : 0), due = rate(b) * usualCtr(a.position) * a.impressions
  if (a.clicks - due >= 2 && rate(a) >= rate(b) * 1.3) return { status: 'worked' }
  if ((due - a.clicks >= 3 && rate(a) <= rate(b) * .6) || (b.impressions >= 100 && a.position - b.position >= 8)) return { status: 'reverted' }
  return { status: 'same' }
}

// ── the site's side (scripts/build-content.mjs reads this at every deploy) ──────────────────────────────────────────
export function liveFile(items = []) {
  const on = items.filter(i => ACTIVE.includes(i.status)).sort((a, b) => String(a.at).localeCompare(String(b.at))), out = { snippets: {}, faq: {}, links: {} }
  for (const i of on) {
    if (i.kind === 'snippet') out.snippets[i.key] = { title: i.text.title, desc: i.text.desc }
    if (i.kind === 'answer') (out.faq[i.key] ||= []).push({ q: i.text.q, a: i.text.a, on: String(i.sentAt || i.at).slice(0, 10) })
    if (i.kind === 'links') for (const f of i.text.from) (out.links[f] ||= []).push(i.key)
  }
  return out
}
/** Puts the agent's additions on the pages' data. Anything that doesn't fit is left out: the agent never breaks a build */
export function applyLive(pages, live = {}) {
  const by = new Map(pages.map(p => [`${p.type}/${p.slug}`, p])), done = { snippets: {}, faq: 0, links: 0 }
  const at = k => { const [t, s, l] = String(k).split('/'); const p = by.get(`${t}/${s}`); return p?.[l] ? [p, l] : [] }
  for (const [k, v] of Object.entries(live.snippets || {})) if (at(k)[0] && v?.title && v.title.length <= LIMITS.title && v.desc?.length >= LIMITS.descMin && v.desc.length <= LIMITS.descMax) done.snippets[k] = v
  for (const [k, l] of Object.entries(live.faq || {})) {
    const [p, lang] = at(k); if (!p || !Array.isArray(l)) continue
    for (const f of l.slice(0, 4)) if (f?.q && f?.a && !(p[lang].faq || []).some(x => x.q === f.q)) { p[lang].faq = [...(p[lang].faq || []), { q: String(f.q), a: String(f.a) }]; done.faq++; if (/^\d{4}-\d\d-\d\d$/.test(f.on || '') && f.on > (p.updated || '')) p.updated = f.on }
  }
  for (const [k, l] of Object.entries(live.links || {})) {
    const [p] = at(k); if (!p || !Array.isArray(l)) continue
    for (const to of l.slice(0, 2)) {
      const [q] = at(to), hub = q && HUB[q.type]; if (!q || q === p) continue
      const r = (p.related ||= {}), have = r[hub] || []
      if (!have.includes(q.slug)) { r[hub] = hub === 'glossary' ? [q.slug, ...have] : [...have, q.slug]; done.links++ }
    }
  }
  return done
}

// ── where we stand ──────────────────────────────────────────────────────────────────────────────────────────────────
/** One day's picture: how many searches show us in the first three, on page one, on page two and after */
export function standing(gsc, { index, ai = [], now = Date.now() } = {}) {
  const b = { top3: 0, page1: 0, page2: 0, rest: 0 }
  for (const q of gsc.queries || []) b[q.position <= 3 ? 'top3' : q.position <= 10 ? 'page1' : q.position <= 20 ? 'page2' : 'rest']++
  return { d: new Date(now).toISOString().slice(0, 10), ...b, clicks: gsc.totals?.clicks ?? null, impressions: gsc.totals?.impressions ?? null, position: gsc.totals?.position ?? null,
    indexed: index?.checked ? index.in : null, pages: index?.total ?? null, aiYes: ai.length ? ai.filter(x => x.summary?.mentioned).length : null, aiAll: ai.length || null }
}
export const addDay = (history = [], day) => [...history.filter(h => h.d !== day.d), day].sort((a, b) => a.d.localeCompare(b.d)).slice(-400)

// ── recommendations ─────────────────────────────────────────────────────────────────────────────────────────────────
const nf = n => Number(n || 0).toLocaleString('en-US')
const PR = { P0: 5000, P1: 90, P2: 45, P3: 20 }
/** Everything worth doing, the best first. who: agent (it does it) · you (a person) · site (a change in the site, ask for it). Every number is measured */
export function recommend({ gsc = {}, crawl = [], issues = [], rules = {}, index = {}, ai = [], keywords = [], links = [], items = [], ideas = [], marks = {}, now = Date.now(), hold = {} }) {
  const out = [], name = k => { const u = keyUrl(k); return (crawl.find(p => p.u === u)?.h1 || keyPath(k)).slice(0, 80) }
  const add = (id, gain, who, he, en, more = {}) => { const m = marks[id]; if (m && now - Date.parse(m.at) < (m.as === 'done' ? 60 : 180) * DAY) return; out.push({ id, gain: Math.round(gain), who, he, en, ...more }) }
  const groups = new Map(); for (const i of issues) if (i.sev === 'P0' || i.sev === 'P1') groups.set(i.code, { sev: i.sev, n: (groups.get(i.code)?.n || 0) + 1 })
  for (const [c, g] of groups) { const r = rules[c] || {}; add(`issue:${c}`, PR[g.sev], 'site', { t: r.he || c, why: `נמצא ב-${g.n} עמודים בבדיקה האחרונה.`, do: r.fix || '' }, { t: r.en || c, why: `Found on ${g.n} pages in the last check.`, do: r.fixEn || '' }, { view: 'issues' }) }
  for (const p of snippetTargets(gsc, items, now, hold).slice(0, 5)) add(`snippet:${p.key}`, p.gain * 6, 'agent',
    { t: `כותרת טובה יותר בגוגל: ${name(p.key)}`, why: `גוגל הציג את העמוד ${nf(p.impressions)} פעמים במיקום ${p.position}, והיו ${p.clicks} קליקים.`, do: 'הסוכן כותב כותרת ותיאור חדשים לתוצאה בגוגל, מודד 30 יום, ומחזיר את הקודמים אם ירד.' },
    { t: `A better title on Google: ${name(p.key)}`, why: `Google showed the page ${nf(p.impressions)} times at position ${p.position}, with ${p.clicks} clicks.`, do: 'The agent writes a new title and description for the result, measures 30 days, and puts the old ones back if it did worse.' }, { key: p.key })
  for (const a of answerTargets(gsc, { ai, crawl, items, now, hold }).slice(0, 6)) add(`answer:${a.key}:${a.query}`, a.gain, 'agent',
    { t: `לענות על "${a.query}"`, why: a.from === 'ai' ? 'מנוע AI ענה על השאלה הזו בלי להזכיר אתכם.' : `החיפוש הציג אתכם ${nf(a.impressions)} פעמים במיקום ${a.position}.`, do: `הסוכן מכין תשובה קצרה לעמוד "${name(a.key)}", רק ממה שכתוב בו, ומחכה לאישור שלכם.` },
    { t: `Answer "${a.query}"`, why: a.from === 'ai' ? 'An AI engine answered this question without mentioning you.' : `This search showed you ${nf(a.impressions)} times at position ${a.position}.`, do: `The agent prepares a short answer for "${name(a.key)}", only from what the page says, and waits for your approval.` }, { key: a.key })
  const c = index.counts || {}, missing = c.checked ? c.checked - c.in : 0
  if (missing > 0) add('index', 70 + Math.min(80, missing), 'you', { t: `לבקש מגוגל להכניס ${missing} עמודים`, why: `${c.in} מתוך ${c.checked} העמודים שנבדקו נמצאים בגוגל.`, do: 'גוגל מקבל בקשות רק ידנית, כ-10 ביום. הרשימה מסודרת לפי חשיבות.' }, { t: `Ask Google for ${missing} pages`, why: `${c.in} of the ${c.checked} checked pages are on Google.`, do: 'Google takes requests only by hand, about 10 a day. The list is in order of worth.' }, { view: 'index' })
  for (const q of (gsc.queries || []).filter(q => q.prevPosition && q.prevPosition <= 20 && q.position - q.prevPosition >= 4 && q.impressions >= 30 && !OURS.test(q.key)).sort((a, b) => b.impressions - a.impressions).slice(0, 3))
    add(`fall:${q.key}`, q.impressions * .8, 'site', { t: `לעצור את הירידה ב"${q.key}"`, why: `המיקום ירד מ-${q.prevPosition} ל-${q.position}, עם ${nf(q.impressions)} הופעות.`, do: 'לבדוק מה עלה במקומנו בגוגל, ולעדכן את העמוד בהתאם.' }, { t: `Stop the fall of "${q.key}"`, why: `The position went from ${q.prevPosition} to ${q.position}, with ${nf(q.impressions)} impressions.`, do: 'See what rose above us on Google and update the page.' }, { url: q.page || '' })
  for (const s of (gsc.split || []).slice(0, 3)) { const u = s.pages.slice(0, 2).map(p => p.page.replace(ORIGIN, '')); add(`split:${s.key}`, 30 + s.pages.reduce((n, p) => n + p.impressions, 0) * .2, 'site', { t: `להחליט על עמוד אחד ל"${s.key}"`, why: `שני עמודים שלנו מתחרים על אותו חיפוש: ${u.join(' וגם ')}`, do: 'לבחור עמוד ראשי, ולקשר אליו מהשני.' }, { t: `Choose one page for "${s.key}"`, why: `Two of our pages compete for the same search: ${u.join(' and ')}`, do: 'Pick the main page and link to it from the other.' }) }
  const who = new Map(); for (const a of ai) if (!a.summary?.mentioned) for (const d of new Set(a.summary?.competitors || [])) who.set(d, (who.get(d) || 0) + 1)
  for (const [d, n] of [...who].filter(x => x[1] >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3)) { const l = links.find(x => x.site === d); add(`ai:${d}`, 30 + n * 8, 'you', { t: `להופיע גם ב-${d}`, why: `מנוע ה-AI ציטט אותו ב-${n} שאלות שבהן לא הזכיר אתכם.`, do: l?.action || 'לבדוק אם אפשר להירשם, לפרסם נכס או להציע להם תוכן מקצועי. לא לשלם על קישורים.' }, { t: `Appear on ${d} too`, why: `The AI engine cited it in ${n} questions where it did not mention you.`, do: l?.en?.action || 'See whether you can register, list a property or offer professional content. Never pay for links.' }, { url: `https://${d}` }) }
  for (const l of links) if (!out.some(r => r.id === `ai:${l.site}`)) add(`link:${l.site}`, PR[l.pr] || 20, 'you', { t: l.site, why: l.why, do: l.action }, { t: l.site, why: l.en?.why || '', do: l.en?.action || '' })
  for (const k of keywords.filter(x => x.status === 'gap')) add(`gap:${k.kw}`, PR[k.pr] || 20, 'site', { t: `עמוד חדש ל"${k.kw}"`, why: 'אין באתר עמוד שעונה על החיפוש הזה.', do: k.note || 'לכתוב עמוד, ולפרסם אחרי אישור שלכם.' }, { t: `A new page for "${k.kw}"`, why: 'No page on the site answers this search.', do: k.noteEn || 'Write a page and publish it after your approval.' })
  for (const i of ideas.filter((x, k) => ideas.findIndex(y => y.title === x.title) === k)) add(`idea:${i.id}`, 55, i.who === 'site' ? 'site' : 'you', { t: i.title, why: i.why, do: i.do }, { t: i.title, why: i.why, do: i.do }, { idea: true })
  return out.sort((a, b) => b.gain - a.gain).slice(0, 40)
}
/** The weekly word to the office, text only */
export function weeklyText({ items = [], recs = [], history = [], now = Date.now() }) {
  const week = i => now - Date.parse(i) < 7 * DAY, n = s => items.filter(s).length
  const sent = n(i => i.sentAt && week(i.sentAt)), worked = n(i => i.status === 'worked' && week(i.doneAt)), back = n(i => i.status === 'reverted' && week(i.doneAt)), wait = n(i => i.status === 'waiting')
  const h = history[history.length - 1], p = history.filter(x => Date.parse(x.d) <= now - 7 * DAY).pop()
  const top = recs.filter(r => r.who === 'you').slice(0, 2)
  return [`*סוכן הקידום, סיכום שבועי*`, '', `שינויים שעלו לאתר: ${sent}`, worked ? `שינויים שעזרו: ${worked}` : '', back ? `שינויים שהוחזרו: ${back}` : '',
    h ? `חיפושים בעמוד הראשון של גוגל: ${h.top3 + h.page1}${p ? ` (לפני שבוע ${p.top3 + p.page1})` : ''}` : '', wait ? `\n*מחכים לאישור שלכם: ${wait}*` : '', top.length ? `\n*מה כדאי לכם לעשות השבוע*\n${top.map(r => `- ${r.he.t}`).join('\n')}` : '', `\n${ORIGIN}/admin-panel/seo?view=pilot`].filter((x, i) => x || i === 1).join('\n')
}
