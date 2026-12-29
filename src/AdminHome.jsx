// Admin home ("סקירה כללית"): greeting, business KPIs, live system status, pipeline and recent activity.
import { onSite } from '../lib/prop-view.js'
import { useState, useEffect, useMemo, useRef } from 'react'
import { BIcon, BrandTile, bi } from './brandIcons.jsx'
const FaArrowLeft = bi('arrowLeft'), FaArrowRight = bi('arrowRight')
import { T } from './automationsUI.jsx'
import WaFace from './WaFace.jsx'
import TodayQueue from './TodayQueue.jsx'
import { requestCreate } from './lib/createBus.js'

const TR = {
  he: {
    morning: 'בוקר טוב', noon: 'צהריים טובים', evening: 'ערב טוב', night: 'לילה טוב', sub: 'זה מה שקורה היום באפיק הנחל',
    active: 'נכסים באוויר', of: n => `מתוך ${n} נכסים`, drafts: 'טיוטות', draftsSub: 'ממתינות לפרסום', leads: 'לידים', week: n => `${n} ב-7 הימים האחרונים`,
    today: 'לידים היום', yday: n => `${n} אתמול`, intake: 'נכסים שנקלטו', intakeSub: 'ממתינים לבדיקה', hot: 'לידים חמים', hotSub: 'לפי ציון AI',
    metaT: 'לידים מפייסבוק (Meta)', metaOk: 'מחובר · לידים נכנסים למערכת', metaToken: 'הטוקן של Meta לא תקף — צריך טוקן חדש', metaSub: 'העמוד לא רשום לקבלת לידים', metaErr: 'לא ניתן לבדוק',
    status: 'מצב המערכת', stOk: 'פועלים כרגיל', opsAll: 'כל מה שקורה מאחורי הקלעים', opsLine: a => `היום: ${a.leads.today ?? '—'} לידים חדשים · ${a.waIn.today ?? '—'} הודעות נכנסות · ${a.autoSent.today ?? '—'} הודעות אוטומטיות`, stAllOk: 'כל המערכות פועלות כרגיל', stShow: 'הצגת הכל', stHide: 'הצגת מה שדורש טיפול בלבד', stChecking: n => `בודק ${n}…`, wa: 'WhatsApp (Green API)', ga: 'Google Analytics', auto: 'אוטומציות', site: 'האתר', feed: 'שרת הנכסים (Render)',
    feedTable: (n, up) => `פעיל · ${n} נכסים מהמסד (Supabase)${up ? '' : ' · Render לא זמין — פרסום ועריכה עובדים'}`,
    feedOk: n => `פעיל · ${n} נכסים`, feedSnap: (n, ago) => `מושעה — האתר מגיש עותק שמור (${n} נכסים, ${ago})`, feedStatic: n => `מושעה — האתר מגיש את רשימת הפריסה האחרונה (${n})`,
    feedNone: 'מושעה ואין עותק שמור — האתר לא מציג נכסים! הפעילו את השרת ב-Render', feedSleep: 'מתעורר… (שרת חינמי)',
    bw: 'רוחב פס Render (5 GB בחודש)', bwUse: (mb, n) => `${mb} MB נשלחו דרך האתר החודש · ${n} בקשות`, bwHeavy: kb => `רשימת הנכסים שוקלת ${kb} KB — כבדה`, bwInline: n => `${n} תמונות שמורות בתוך הנכס (base64) — העלו אותן מחדש`, bwNone: 'אין נתונים עדיין', slimming: 'מעביר תמונות לאחסון…', slimDone: n => `${n} תמונות הועברו אוטומטית לאחסון — האתר נבנה מחדש`,
    ok: 'מחובר', off: 'לא מחובר', setup: 'דורש חיבור', on: 'פעילות', paused: 'מושהות', checking: 'בודק…', live: n => `${n} גולשים עכשיו`, online: 'באוויר', unread: n => `${n} הודעות שלא נקראו`,
    pipeline: 'צינור המכירות', pipelineSub: 'לידים לפי שלב', recentLeads: 'לידים אחרונים', recentProps: 'נכסים אחרונים', all: 'לכל הלידים', manage: 'לניהול נכסים',
    noLeads: 'אין לידים עדיין', noProps: 'אין נכסים עדיין', published: 'פורסם', draft: 'טיוטה', newProp: 'נכס חדש', viewSite: 'צפה באתר', noName: 'ללא שם',
    ago: { now: 'עכשיו', m: n => `לפני ${n} דק׳`, h: n => `לפני ${n} שע׳`, d: n => (n === 1 ? 'אתמול' : `לפני ${n} ימים`) },
    src: { contact_form: 'טופס באתר', meta: 'פייסבוק', whatsapp: 'WhatsApp', manual: 'ידני', phone: 'טלפון' },
  },
  en: {
    morning: 'Good morning', noon: 'Good afternoon', evening: 'Good evening', night: 'Good night', sub: 'Here is what is happening at Afik Hanahal today',
    active: 'Live properties', of: n => `of ${n} properties`, drafts: 'Drafts', draftsSub: 'Waiting to be published', leads: 'Leads', week: n => `${n} in the last 7 days`,
    today: 'Leads today', yday: n => `${n} yesterday`, intake: 'Submitted properties', intakeSub: 'Waiting for review', hot: 'Hot leads', hotSub: 'By AI score',
    metaT: 'Facebook leads (Meta)', metaOk: 'Connected · leads flow into the system', metaToken: 'The Meta token is no longer valid — a new one is needed', metaSub: 'The page is not subscribed to leads', metaErr: 'Could not check',
    status: 'System status', wa: 'WhatsApp (Green API)', ga: 'Google Analytics', auto: 'Automations', site: 'Website', feed: 'Property server (Render)',
    feedTable: (n, up) => `Up · ${n} properties from the database (Supabase)${up ? '' : ' · Render down — publishing and editing still work'}`,
    feedOk: n => `Up · ${n} properties`, feedSnap: (n, ago) => `Down — the site serves a saved copy (${n} properties, ${ago})`, feedStatic: n => `Down — the site serves the last deploy's list (${n})`,
    feedNone: 'Down with no saved copy — the site shows no properties! Resume the server on Render', feedSleep: 'Waking up… (free tier)',
    bw: 'Render bandwidth (5 GB / month)', bwUse: (mb, n) => `${mb} MB sent through the site this month · ${n} requests`, bwHeavy: kb => `the property list weighs ${kb} KB — heavy`, bwInline: n => `${n} photos stored inside the property (base64) — re-upload them`, bwNone: 'No data yet', slimming: 'Moving photos to storage…', slimDone: n => `${n} photos moved to storage automatically — the site is rebuilding`,
    ok: 'Connected', off: 'Not connected', setup: 'Needs setup', on: 'Running', paused: 'Paused', checking: 'Checking…', live: n => `${n} visitors now`, online: 'Online', unread: n => `${n} unread messages`,
    stOk: 'Working normally', opsAll: 'Everything behind the scenes', opsLine: a => `Today: ${a.leads.today ?? '—'} new leads · ${a.waIn.today ?? '—'} messages in · ${a.autoSent.today ?? '—'} automatic messages`, stAllOk: 'Every system is working normally', stShow: 'Show all', stHide: 'Show only what needs attention', stChecking: n => `Checking ${n}…`, pipeline: 'Sales pipeline', pipelineSub: 'Leads by stage', recentLeads: 'Recent leads', recentProps: 'Recent properties', all: 'All leads', manage: 'Manage properties',
    noLeads: 'No leads yet', noProps: 'No properties yet', published: 'Published', draft: 'Draft', newProp: 'New property', viewSite: 'View site', noName: 'No name',
    ago: { now: 'just now', m: n => `${n} min ago`, h: n => `${n} h ago`, d: n => (n === 1 ? 'yesterday' : `${n} days ago`) },
    src: { contact_form: 'Website form', meta: 'Facebook', whatsapp: 'WhatsApp', manual: 'Manual', phone: 'Phone' },
  },
}
const STAGES = [
  { id: 'new', he: 'ליד חדש', en: 'New', color: '#3D6E99' },
  { id: 'contacted', he: 'נוצר קשר', en: 'Contacted', color: '#B98A3E' },
  { id: 'discovery', he: 'גילוי', en: 'Discovery', color: '#7A5FAE' },
  { id: 'meeting', he: 'נקבעה פגישה', en: 'Meeting set', color: '#4B57AE' },
  { id: 'negotiating', he: 'במו״מ', en: 'Negotiating', color: '#B8693A' },
  { id: 'won', he: 'סגירה', en: 'Won', color: '#2F8A5F' },
  { id: 'partner', he: 'שיתופי פעולה', en: 'Partnerships', color: '#9A4F82' },
  { id: 'lost', he: 'ללא מענה', en: 'No answer', color: '#8E8A80' },
  { id: 'irrelevant', he: 'לא רלוונטי', en: 'Not relevant', color: '#5F5B54' },
  { id: 'nurture', he: 'לחזור בהמשך', en: 'Nurture', color: '#3E8E9C' },
]
const CSS = `
  .ah-kpi{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}
  .ah-2{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:14px;align-items:start}
  .ah-status{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
  .ah-st-sum{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--au-text2);margin-top:2px;line-height:1.5}.ah-status+.ah-st-sum{margin-top:12px}
  .ah-ops{list-style:none;margin:0 0 12px;padding:0}.ah-ops li{display:flex;align-items:center;gap:10px;font-size:13.5px;min-height:32px;color:var(--au-text)}.ah-ops button{background:none;border:0;padding:4px 0;min-height:32px;min-width:0;font:inherit;color:inherit;text-align:start;cursor:pointer}.ah-ops button:hover{text-decoration:underline}.ah-ops-dot{width:8px;height:8px;border-radius:50%;flex:none;background:var(--au-amber-text)}.ah-ops-dot.bad{background:var(--au-red-text)}
.ah-st-dot{width:7px;height:7px;border-radius:50%;background:#2F8A5F;flex-shrink:0}
  .ah-row{transition:background .12s}.ah-row:hover{background:rgba(var(--brand-rgb),.07)}
  .ah-card{transition:border-color .15s,transform .15s}.ah-card:hover{border-color:rgba(var(--brand-rgb),.32)!important}
  .ah-home button{min-height:0}
  @media (max-width:1280px){.ah-kpi{grid-template-columns:repeat(3,minmax(0,1fr))}}
  @media (max-width:1000px){.ah-2{grid-template-columns:1fr}.ah-status{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media (max-width:640px){.ah-acts{display:none!important}.ah-kpi{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.ah-status{grid-template-columns:1fr}
    .ah-home{gap:12px!important}.ah-sub{display:none}
    .ah-k{padding:12px 12px 11px!important;gap:6px!important;border-radius:14px!important;box-shadow:none!important}
    .ah-k-ic{display:none}.ah-k-v{font-size:22px!important}.ah-k-l{font-size:12px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ah-k-s{font-size:11px!important}}
  @media (max-width:380px){.ah-k-s{display:none}}
  @media (max-width:640px){.ah-status{gap:6px}.ah-st{padding:9px 12px!important;gap:10px!important}.ah-st-ic{transform:scale(.84);margin:-3px}}
`
const leadTs = l => l.ts || Date.parse(l.created_at || l.createdAt || '') || 0
function ago(ts, t) {
  const m = Math.floor((Date.now() - ts) / 60000)
  if (m < 1) return t.ago.now
  if (m < 60) return t.ago.m(m)
  if (m < 1440) return t.ago.h(Math.floor(m / 60))
  return t.ago.d(Math.floor(m / 1440))
}
const srcLabel = (l, t) => {
  const s = String(l.source || '')
  if (/meta|facebook|fb_/i.test(s) || l.leadgen_id) return t.src.meta
  if (/whatsapp/i.test(s)) return t.src.whatsapp
  if (/^page_|contact|form|^site$|^website$/i.test(s)) return t.src.contact_form
  return t.src[s] || s || ''
}

function Card({ children, style, className = '' }) {
  return <div className={`ah-card ${className}`} style={{ background: T.cardGrad, boxShadow: T.cardShadow, border: `1px solid ${T.s1Line}`, borderRadius: 16, padding: 18, minWidth: 0, ...style }}>{children}</div>
}
function Head({ title, sub, action }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 12 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 800, color: T.text }}>{title}</h3>
        {sub && <div style={{ fontSize: 12, color: T.text3, marginTop: 2 }}>{sub}</div>}
      </div>
      {action}
    </div>
  )
}
function LinkBtn({ children, onClick, Arrow }) {
  return <button type="button" onClick={onClick} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', color: T.brandText, fontFamily: 'inherit', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', padding: '6px 4px', minHeight: 32, minWidth: 0 }}>{children}{Arrow && <Arrow size={10}/>}</button>
}

function Kpi({ icon: Ic, color, label, value, sub, onClick }) {
  return (
    <button type="button" onClick={onClick} className="ah-card ah-k" style={{ textAlign: 'start', fontFamily: 'inherit', cursor: onClick ? 'pointer' : 'default', background: T.cardGrad, boxShadow: T.cardShadow, border: `1px solid ${T.s1Line}`, borderRadius: 16, padding: '16px 16px 14px', display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0, color: T.text }}>
      <span className="ah-k-ic"><BrandTile name={Ic} size={38} tone={color}/></span>
      <span className="ah-k-v" style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-.02em', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span className="ah-k-l" style={{ fontSize: 13, fontWeight: 700, color: T.text2 }}>{label}</span>
        <span className="ah-k-s" style={{ fontSize: 11.5, color: T.text3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sub}</span>
      </span>
    </button>
  )
}

function StatusTile({ icon: Ic, label, state, detail, onClick }) {
  const tone = state === 'ok' ? '#2F8A5F' : state === 'warn' ? '#C08A2E' : state === 'bad' ? '#B4453F' : T.grey
  return (
    <button type="button" onClick={onClick} className="ah-card ah-st" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 14, background: 'rgba(var(--ov),.025)', border: `1px solid ${T.s1Line}`, cursor: onClick ? 'pointer' : 'default', fontFamily: 'inherit', textAlign: 'start', color: T.text, minWidth: 0 }}>
      <span className="ah-st-ic" style={{ display: 'flex' }}><BrandTile name={Ic} size={36} tone="var(--au-text2)"/></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 13, fontWeight: 700 }}>{label}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: T.text3, marginTop: 2 }}>
          <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: '50%', background: tone, flexShrink: 0 }}/><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{detail}</span>
        </span>
      </span>
    </button>
  )
}

export default function AdminHome({ properties = [], leads = [], setTab, autoCfg, chatsUnread = 0, intakeNew = 0, token, lang = 'he', thumbImg = x => x, imgFallback, onNewProperty, onOpenLead, onOpenChat, onUpdateLead }) {
  const t = TR[lang] || TR.he
  const Arrow = lang === 'en' ? FaArrowRight : FaArrowLeft
  const [stAll, setStAll] = useState(false)   // "מצב המערכת": everything, or only what needs attention
  const [wa, setWa] = useState(null)       // 'authorized' | other state | 'error'
  const [ops, setOps] = useState(null)     // /api/meta/ops → what the system did today and what needs a person
  const [ga, setGa] = useState(null)       // { configured, activeUsers } | { error }
  const [feed, setFeed] = useState(null)   // /api/properties?health=1 → { serving, render, snapshot, static }
  const [meta, setMeta] = useState(null)   // /api/meta/connect?quick=1 → { ok, meta: { token, pageChecks } }

  useEffect(() => {
    const H = { Authorization: `Bearer ${token}` }
    fetch('/api/meta/chat-status', { headers: H, signal: AbortSignal.timeout(12000) }).then(r => r.json()).then(d => setWa(d.state || 'error')).catch(() => setWa('error'))
    fetch('/api/meta/ops', { headers: H, signal: AbortSignal.timeout(25000) }).then(r => r.json()).then(d => setOps(d?.activity ? d : null)).catch(() => {})
    fetch('/api/meta/ga4?realtime=1', { headers: H, signal: AbortSignal.timeout(20000) }).then(r => r.json()).then(setGa).catch(() => setGa({ error: true }))
    fetch('/api/properties?health=1', { signal: AbortSignal.timeout(15000) }).then(r => r.json()).then(setFeed).catch(() => setFeed({ error: true }))
    fetch('/api/meta/connect?quick=1', { headers: H, signal: AbortSignal.timeout(20000) }).then(r => r.json()).then(setMeta).catch(() => setMeta({ error: true }))
  }, [token])
  const metaTile = !meta ? { state: 'idle', detail: t.checking }
    : meta.error || !meta.meta ? { state: 'warn', detail: t.metaErr }
    : !meta.meta.token?.ok ? { state: 'bad', detail: meta.meta.token?.reason === 'invalid_token' ? t.metaToken : t.metaErr }
    : (meta.meta.pageChecks || []).some(p => p.leadgenSubscribed === false) ? { state: 'warn', detail: t.metaSub }
    : { state: 'ok', detail: t.metaOk }
  const feedTile = useMemo(() => {
    if (!feed) return { state: 'idle', detail: t.checking }
    if (feed.error) return { state: 'warn', detail: t.setup }
    if (feed.serving === 'table') return { state: 'ok', detail: t.feedTable(feed.table?.count ?? 0, !!feed.render?.ok) }
    if (feed.serving === 'render') return { state: 'ok', detail: t.feedOk(feed.render?.count ?? 0) }
    const asleep = feed.render?.routing === 'timeout' || feed.render?.routing === 'no-server'
    if (feed.serving === 'snapshot') return { state: asleep ? 'ok' : 'warn', detail: asleep ? t.feedSleep : t.feedSnap(feed.snapshot?.count ?? 0, feed.snapshot?.at ? ago(new Date(feed.snapshot.at).getTime(), t) : '') }
    if (feed.serving === 'static') return { state: 'warn', detail: t.feedStatic(feed.static?.count ?? 0) }
    return { state: 'bad', detail: t.feedNone }
  }, [feed, t])
  const [slimming, setSlimming] = useState(false)
  const [slimResult, setSlimResult] = useState(null)
  // Automatic: as soon as the health check shows photos stored inline, move them (once per page load)
  const slimTried = useRef(false)
  useEffect(() => {
    if (!feed?.list?.inlineImages || slimTried.current) return
    slimTried.current = true
    slimPhotos()
  }, [feed?.list?.inlineImages])   // eslint-disable-line react-hooks/exhaustive-deps
  // Move photos stored inline (base64) into Supabase Storage — a few per call until none remain (see api/properties.js ?slim=1)
  const slimPhotos = async () => {
    if (slimming) return
    setSlimming(true)
    let moved = 0, errors = []
    try {
      for (let i = 0; i < 12; i++) {
        const r = await fetch('/api/properties?slim=1', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
        const d = await r.json().catch(() => null)
        if (!r.ok || !d) { errors.push(d?.error || `HTTP ${r.status}`); break }
        moved += d.uploaded || 0; errors = errors.concat(d.errors || [])
        if (!d.remaining || !d.uploaded) break
      }
      setSlimResult({ moved, errors })
      fetch('/api/properties?health=1', { signal: AbortSignal.timeout(15000) }).then(r => r.json()).then(setFeed).catch(() => {})
    } finally { setSlimming(false) }
  }
  const bwTile = useMemo(() => {
    if (!feed) return { state: 'idle', detail: t.checking }
    if (feed.error || !feed.traffic) return { state: 'idle', detail: t.bwNone }
    const mb = Math.round((feed.traffic.bytes || 0) / 1048576)
    const inline = feed.list?.inlineImages || 0, kb = Math.round((feed.list?.bytes || 0) / 1024)
    if (inline) return { state: 'warn', detail: t.bwInline(inline) }
    if (kb > 600) return { state: 'warn', detail: t.bwHeavy(kb) }
    return { state: mb > 3500 ? 'bad' : mb > 1500 ? 'warn' : 'ok', detail: t.bwUse(mb, feed.traffic.requests || 0) }
  }, [feed, t])

  const now = new Date(), hr = now.getHours()
  const greet = hr < 5 ? t.night : hr < 12 ? t.morning : hr < 17 ? t.noon : hr < 22 ? t.evening : t.night
  const dateStr = now.toLocaleDateString(lang === 'en' ? 'en-GB' : 'he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  const stats = useMemo(() => {
    const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0)
    const d0 = dayStart.getTime(), d1 = d0 - 864e5, w = Date.now() - 7 * 864e5
    const byStage = Object.fromEntries(STAGES.map(s => [s.id, 0]))
    leads.forEach(l => { const s = l.leadStatus || 'new'; byStage[s] = (byStage[s] || 0) + 1 })
    return {
      live: properties.filter(onSite).length,
      drafts: properties.filter(p => p.published === false).length,
      today: leads.filter(l => leadTs(l) >= d0).length,
      yday: leads.filter(l => leadTs(l) >= d1 && leadTs(l) < d0).length,
      week: leads.filter(l => leadTs(l) >= w).length,
      hot: leads.filter(l => l.enrichment?.intent === 'hot').length,
      byStage,
    }
  }, [properties, leads])
  const recent = useMemo(() => [...leads].sort((a, b) => leadTs(b) - leadTs(a)).slice(0, 6), [leads])
  const autoOn = autoCfg ? autoCfg.config?.enabled !== false : null
  const maxStage = Math.max(...Object.values(stats.byStage), 1)

  return (
    <div className="ah-home" style={{ display: 'flex', flexDirection: 'column', gap: 16, color: T.text }}>
      <style>{CSS}</style>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <div style={{ fontSize: 12.5, color: T.text3, fontWeight: 600 }}>{dateStr}</div>
          <h1 style={{ margin: '4px 0 0', fontSize: 24, fontWeight: 800, letterSpacing: '-.015em', color: T.text }}>{greet}</h1>
          <div className="ah-sub" style={{ fontSize: 13, color: T.text2, marginTop: 4 }}>{t.sub}</div>
        </div>
        <div className="ah-acts" style={{ display: 'flex', gap: 8 }}>
          <button type="button" onClick={() => window.open('/', '_blank')} style={{ height: 36, padding: '0 14px', borderRadius: 10, border: '1px solid rgba(var(--ink),.16)', background: 'transparent', color: T.text2, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 7 }}><BIcon name="globe" size={15}/>{t.viewSite}</button>
          {onNewProperty && <button type="button" onClick={onNewProperty} style={{ height: 36, padding: '0 16px', borderRadius: 10, border: 'none', background: 'var(--au-brand)', color: '#fff', fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 7 }}><BIcon name="plus" size={15}/>{t.newProp}</button>}
        </div>
      </div>

      <TodayQueue leads={leads} lang={lang} onOpen={onOpenLead} onChat={onOpenChat} onUpdate={onUpdateLead} onChats={() => setTab('chats')} onFollowUps={() => { setTab('leads'); requestCreate('followups') }}/>

      <div className="ah-kpi">
        <Kpi icon="people" color="var(--au-brand-text)" label={t.leads} value={leads.length} sub={t.week(stats.week)} onClick={() => setTab('leads')}/>
        <Kpi icon="bolt" color="var(--au-accent)" label={t.today} value={stats.today} sub={t.yday(stats.yday)} onClick={() => setTab('leads')}/>
        <Kpi icon="building" color="var(--au-brand-text)" label={t.active} value={stats.live} sub={t.of(properties.length)} onClick={() => setTab('live')}/>
        <Kpi icon="doc" color="var(--au-accent)" label={t.drafts} value={stats.drafts} sub={t.draftsSub} onClick={() => setTab('props')}/>
        <Kpi icon="intake" color="var(--au-brand-text)" label={t.intake} value={intakeNew} sub={t.intakeSub} onClick={() => setTab('sellers')}/>
        <Kpi icon="chat" color="var(--au-green-text)" label="WhatsApp" value={chatsUnread} sub={t.unread(chatsUnread)} onClick={() => setTab('chats')}/>
      </div>


      <div className="ah-2">
        <Card>
          <Head title={t.recentLeads} action={<LinkBtn onClick={() => setTab('leads')} Arrow={Arrow}>{t.all}</LinkBtn>}/>
          {recent.length ? recent.map((l, i) => {
            const st = STAGES.find(s => s.id === (l.leadStatus || 'new')) || STAGES[0]
            const src = srcLabel(l, t)
            return (
              <button type="button" key={l.id || i} className="ah-row" onClick={() => onOpenLead(l)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 8px', border: 'none', borderBottom: i < recent.length - 1 ? `1px solid ${T.divider}` : 'none', background: 'transparent', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'start', color: T.text, borderRadius: 8 }}>
                <WaFace phone={l.phone} lead={l} name={l.name} size={36} lang={lang} zoom={false}>
                <span style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(var(--brand-rgb),.16)', color: T.brandText, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 800, flexShrink: 0 }}>{[...(l.name || '?').trim()][0] || '?'}</span>
                </WaFace>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 13.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.name || t.noName}</span>
                  <span style={{ display: 'block', fontSize: 12, color: T.text3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{[src, leadTs(l) ? ago(leadTs(l), t) : ''].filter(Boolean).join(' · ')}</span>
                </span>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: st.color, background: `${st.color}1f`, borderRadius: 20, padding: '3px 9px', whiteSpace: 'nowrap', flexShrink: 0 }}>{st[lang] || st.he}</span>
              </button>
            )
          }) : <div style={{ fontSize: 13, color: T.text3, padding: '18px 0', textAlign: 'center' }}>{t.noLeads}</div>}
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          <Card>
            <Head title={t.pipeline} sub={t.pipelineSub}/>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {STAGES.map(s => (
                <div key={s.id} style={{ display: 'grid', gridTemplateColumns: '84px minmax(0,1fr) 32px', alignItems: 'center', gap: 10, fontSize: 12.5 }}>
                  <span style={{ color: T.text2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s[lang] || s.he}</span>
                  <span style={{ height: 8, borderRadius: 5, background: 'rgba(var(--ov),.05)', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${(stats.byStage[s.id] / maxStage) * 100}%`, background: s.color, borderRadius: 5, transition: 'width .4s' }}/></span>
                  <b style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums', color: T.text }}>{stats.byStage[s.id] || 0}</b>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <Head title={t.recentProps} action={<LinkBtn onClick={() => setTab('props')} Arrow={Arrow}>{t.manage}</LinkBtn>}/>
            {properties.length ? [...properties].reverse().slice(0, 4).map((p, i) => (
              <div key={p.id || i} className="ah-row" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 6px', borderRadius: 8 }}>
                <span style={{ width: 44, height: 34, borderRadius: 8, overflow: 'hidden', background: 'rgba(var(--brand-rgb),.1)', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                  {p.images?.[0] ? <img src={thumbImg(p.images[0])} onError={imgFallback} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }}/> : <BIcon name="building" size={15} style={{ color: T.brand }}/>}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title || t.noName}</span>
                  <span style={{ display: 'block', fontSize: 11.5, color: T.text3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.location}</span>
                </span>
                <span style={{ fontSize: 11, fontWeight: 700, borderRadius: 20, padding: '2px 8px', background: p.published !== false ? 'rgba(47,138,95,.14)' : 'rgba(201,165,74,.14)', color: p.published !== false ? '#2F8A5F' : '#C9A54A' }}>{p.published !== false ? t.published : t.draft}</span>
              </div>
            )) : <div style={{ fontSize: 13, color: T.text3, padding: '14px 0', textAlign: 'center' }}>{t.noProps}</div>}
          </Card>
        </div>
      </div>

      {(() => {
        // what needs attention first; the systems working normally fold into one line ("הצגת הכל" opens them)
        const tiles = [<StatusTile icon="chat" label={t.wa} onClick={() => setTab('chats')}
            state={wa === null ? 'idle' : wa === 'authorized' ? 'ok' : 'bad'} detail={wa === null ? t.checking : wa === 'authorized' ? t.ok : t.off}/>,
          <StatusTile icon="bars" label={t.ga} onClick={() => setTab('analytics')}
            state={ga === null ? 'idle' : ga.configured && !ga.error ? 'ok' : 'warn'} detail={ga === null ? t.checking : ga.configured && !ga.error ? t.live(ga.activeUsers || 0) : t.setup}/>,
          <StatusTile icon="flow" label={t.auto} onClick={() => setTab('automations')}
            state={autoOn === null ? 'idle' : autoOn ? 'ok' : 'warn'} detail={autoOn === null ? t.checking : autoOn ? t.on : t.paused}/>,
          <StatusTile icon="funnel" label={t.metaT} onClick={() => (metaTile.state === 'bad' ? window.open('https://business.facebook.com/settings/system-users', '_blank') : setTab('meta'))} state={metaTile.state} detail={metaTile.detail}/>,
          <StatusTile icon="server" label={t.feed} onClick={() => window.open('https://dashboard.render.com', '_blank')} state={feedTile.state} detail={feedTile.detail}/>,
          <StatusTile icon="gauge" label={t.bw} onClick={() => (feed?.list?.inlineImages ? slimPhotos() : window.open('https://dashboard.render.com/billing', '_blank'))} state={bwTile.state} detail={slimming ? t.slimming : slimResult && slimResult.moved ? t.slimDone(slimResult.moved) : bwTile.detail}/>,
          <StatusTile icon="globe" label={t.site} onClick={() => window.open('/', '_blank')} state="ok" detail={`${t.online} · afikhanahal.co.il`}/>].map((el, k) => ({ ...el, key: String(k) }))
        const bad = tiles.filter(e => e.props.state === 'bad' || e.props.state === 'warn')
        const ok = tiles.filter(e => e.props.state === 'ok'), checking = tiles.filter(e => e.props.state !== 'ok' && e.props.state !== 'bad' && e.props.state !== 'warn')
        const shown = stAll ? tiles : bad
        return (
          <Card style={{ padding: 16 }}>
            <Head title={t.status} sub={ops ? t.opsLine(ops.activity) : undefined} action={<LinkBtn onClick={() => setStAll(v => !v)} Arrow={null}>{stAll ? t.stHide : t.stShow}</LinkBtn>}/>
            {ops?.attention?.length > 0 && <ul className="ah-ops">{ops.attention.slice(0, 3).map((a, k) => <li key={k}><span aria-hidden="true" className={`ah-ops-dot ${a.level}`}/>{a.tab ? <button type="button" onClick={() => setTab(a.tab)}>{lang === 'en' ? a.en : a.he}</button> : <span>{lang === 'en' ? a.en : a.he}</span>}</li>)}</ul>}
            {shown.length > 0 && <div className="ah-status">{shown}</div>}
            {!stAll && <div className="ah-st-sum" role="status">
              <span aria-hidden="true" className="ah-st-dot"/>
              <span>{bad.length ? `${t.stOk}: ` : `${t.stAllOk} · `}{ok.map(e => e.props.label).join(' · ')}{checking.length ? ` · ${t.stChecking(checking.length)}` : ''}</span>
            </div>}
            <div style={{ marginTop: 10 }}><LinkBtn onClick={() => setTab('behind')} Arrow={Arrow}>{t.opsAll}</LinkBtn></div>
          </Card>
        )
      })()}

    </div>
  )
}
