// "מרקטפלייס" — Marketplace Control Center, stage 1 (/admin-panel/marketplace): the Facebook accounts and their last real check, the last
// sync and whether it was full, the ads nobody tied to a property, the properties without an ad, and every ad that was found.
// Rules: lib/market-sync.js · server: lib/market-sync-server.js. A number that isn't available says so — it is never shown as 0.
import MarketClicks from './MarketClicks.jsx'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { adminToken } from './adminAuth.js'
import { BIcon } from './brandIcons.jsx'
import MarketAds from './MarketAds.jsx'
import MarketPersonal from './MarketPersonal.jsx'
import MarketBoard from './MarketBoard.jsx'
import { SinceTable } from './MarketSince.jsx'
import { LEAD_HOW } from '../lib/market-leads.js'
import { RepliesDialog } from './MarketCopy.jsx'
import FilterBar, { useStoredFilter } from './MarketFilters.jsx'
import { filterItems } from '../lib/market-filter.js'
import { PIPELINE } from './lib/pipelineStages.js'
import { ACCOUNT_STATUS, CHECKS, LISTING_STATUS, HOW, isOpen } from '../lib/market-sync.js'
import { adUrl } from '../lib/market-now.js'
import { adRef } from '../lib/market-leads.js'
import { adminUser } from './adminAuth.js'

async function api(path, body) {
  const headers = { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' }
  const r = await fetch(`/api/meta/${path}`, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || d.error) throw new Error(d.error || `שגיאה ${r.status}`)
  return d
}
const at = iso => (iso ? new Date(iso).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' }) : '')
const day = d => (d ? d.split('-').reverse().join('.') : '')
const money = n => (n == null ? 'לא זמין' : `₪${Number(n).toLocaleString('he-IL')}`)
const thumb = u => (u ? `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=120&h=90&fit=cover&output=webp` : '')
const STAGE = Object.fromEntries(PIPELINE.map(s => [s.id, s.he || s.label || s.id]))
const PAIR = code => `node "$HOME\\.claude\\scheduled-tasks\\afik-marketplace-agent\\market-agent.mjs" pair ${code}`
// five tabs (2026-12-30; there were eight, and three of them told the same thing): the numbers, the leads and the full table are the three sides of one
const TABS = [['ads', 'המודעות'], ['plan', 'לוח זמנים'], ['personal', 'פריטים אישיים'], ['perf', 'ביצועים'], ['settings', 'חיבור והגדרות']]
const PERF = [['board', 'נתונים'], ['leads', 'לידים'], ['table', 'טבלה מלאה']]
const VIEWS = new Set(['ads', 'plan', 'personal', 'settings', ...PERF.map(x => x[0])])
// the open tab is in the address, so a refresh, Back from another screen and a shared link keep it
const viewOf = () => { const v = new URLSearchParams(location.search).get('view') || ''; return VIEWS.has(v) ? v : 'ads' }
const TYPE = { profile: 'פרופיל אישי', page: 'עמוד עסקי' }
// a street without a house number is kept as "… 0" in the record
const pname = p => (p ? [String(p.street || '').replace(/\s+0$/, ''), p.city].filter(Boolean).join(', ') || p.title : '')
const ageOf = iso => { const d = (Date.now() - Date.parse(iso)) / 864e5; return !(d >= 0) ? 'old' : d <= 7 ? 'w' : d <= 30 ? 'm' : d <= 90 ? 'q' : 'old' }
const leadFields = prop => [
  { key: 'when', label: 'מתי', of: x => ageOf(x.at), labels: { w: 'בשבוע האחרון', m: 'בחודש האחרון', q: 'ב-3 החודשים האחרונים', old: 'לפני יותר' }, order: ['w', 'm', 'q', 'old'] },
  { key: 'how', label: 'איך שויך', of: x => x.how || 'none', labels: { link: LEAD_HOW.link, person: LEAD_HOW.person, none: LEAD_HOW[''] }, order: ['link', 'person', 'none'] },
  { key: 'stage', label: 'שלב', of: x => x.stage, labels: STAGE, order: PIPELINE.map(s => s.id) },
  { key: 'good', label: 'איכות', of: x => (x.good ? 'yes' : 'no'), labels: { yes: 'איכותי', no: 'עוד לא' }, order: ['yes', 'no'] },
  { key: 'prop', label: 'נכס', of: x => pname(prop[x.pid]) || 'לא ידוע' },
]
const tableFields = prop => [
  { key: 'prop', label: 'נכס', of: l => (l.kind === 'personal' ? 'לא של העסק' : pname(prop[l.pid]) || 'לא משויכת') },
  { key: 'status', label: 'מצב', of: l => l.status, labels: LISTING_STATUS, order: Object.keys(LISTING_STATUS) },
  { key: 'link', label: 'קישור מעקב', of: l => (l.kind === 'personal' ? '' : l.linkIn ? 'yes' : 'no'), labels: { yes: 'נמצא במודעה', no: 'עוד לא' }, order: ['yes', 'no'] },
  { key: 'leads', label: 'לידים', of: l => (l.kind === 'personal' ? '' : !l.leads ? 'na' : l.leads.total ? 'yes' : 'no'), labels: { yes: 'הביאה לידים', no: 'בלי לידים', na: 'לא זמין' }, order: ['yes', 'no', 'na'] },
]
const TABLE_SORTS = [['new', 'החדשות קודם'], ['clicks', 'הכי הרבה קליקים'], ['low', 'הכי מעט קליקים'], ['price', 'המחיר הגבוה קודם'], ['prop', 'לפי נכס']]

const CSS = `
.mk{direction:rtl;display:flex;flex-direction:column;gap:16px;color:var(--au-text);font-size:14px}.mk h2{margin:0;font-size:21px;font-weight:700}.mk h3{margin:0;font-size:15px;font-weight:700}.mk p{margin:0;line-height:1.55}
.mk-mute{color:var(--au-text2);font-size:13px}.mk-tabn{display:inline-block;margin-inline-start:6px;min-width:20px;padding:1px 6px;border-radius:999px;background:rgba(var(--ov),.08);color:var(--au-text2);font-size:11.5px;font-weight:700;font-variant-numeric:tabular-nums;line-height:17px}[aria-selected=true] .mk-tabn{background:rgba(var(--brand-rgb),.14);color:var(--au-brand-text)}.mk-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.mk-sp{flex:1}
.mk-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:0 14px;border-radius:10px;border:1px solid var(--au-line2);background:var(--au-s1);color:var(--au-text);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}
.mk-btn.sm{min-height:32px;padding:0 10px;font-size:12.5px}.mk-chk{display:flex;gap:5px;align-items:center;white-space:nowrap;margin-top:5px}.mk-btn:disabled{opacity:.5;cursor:not-allowed}.mk-btn.pri{background:var(--au-brand);border-color:transparent;color:#fff}.mk-btn:focus-visible,.mk-in:focus-visible{outline:2px solid var(--au-brand);outline-offset:2px}
.mk-card{border:1px solid var(--au-line);border-radius:14px;background:var(--au-s1);padding:14px 16px;display:flex;flex-direction:column;gap:11px;min-width:0}
.mk-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}.mk-kpi{border:1px solid var(--au-line);border-radius:12px;background:var(--au-s1);padding:11px 13px}.mk-kpi b{display:block;font-size:23px;font-weight:700;font-variant-numeric:tabular-nums}.mk-kpi span{font-size:12.5px;color:var(--au-text2)}
.mk-tag{display:inline-block;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;white-space:nowrap;background:rgba(var(--ov),.08);color:var(--au-text2)}.mk-tag.green{background:rgba(47,138,95,.14);color:var(--au-green-text,#2F8A5F)}.mk-tag.amber{background:rgba(192,138,46,.15);color:var(--au-amber-text,#8A5A12)}.mk-tag.red{background:rgba(180,69,63,.13);color:var(--au-red-text,#9A3A35)}
.mk-note{border-radius:12px;padding:11px 14px;border:1px solid rgba(192,138,46,.4);background:rgba(192,138,46,.09);line-height:1.55}.mk-note.red{border-color:rgba(180,69,63,.45);background:rgba(180,69,63,.08)}
.mk-in{min-height:38px;border-radius:10px;border:1px solid var(--au-line2);background:var(--au-s2,var(--au-s1));color:var(--au-text);padding:0 10px;font:inherit;font-size:14px;max-width:100%}
.mk-tabs{display:flex;gap:2px;-webkit-mask-image:linear-gradient(to left,#000 90%,transparent);mask-image:linear-gradient(to left,#000 90%,transparent);border-bottom:1px solid var(--au-line);overflow-x:auto;scrollbar-width:none}.mk-tabs::-webkit-scrollbar{display:none}.mk-tabs button{border:0;border-bottom:3px solid transparent;background:none;color:var(--au-text2);font:inherit;font-size:14.5px;font-weight:600;padding:0 14px;min-height:44px;cursor:pointer;white-space:nowrap;flex:none}.mk-tabs button[aria-selected=true]{color:var(--au-text);border-color:var(--au-brand)}
.mk-checks{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:13px}.mk-checks .no{color:var(--au-red-text,#9A3A35);font-weight:700}.mk-checks .un{color:var(--au-text3)}
.mk-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:11px 0;border-top:1px solid var(--au-line)}.mk-item:first-of-type{border-top:0}.mk-item b,.mk-tbl b{overflow-wrap:anywhere}
.mk-wrap{overflow-x:auto}.mk-tbl{width:100%;border-collapse:collapse;min-width:1060px}.mk-tbl th{font-size:12.5px;text-align:right;color:var(--au-text2);font-weight:600;padding:8px}.mk-tbl td{padding:10px 8px;border-top:1px solid var(--au-line);vertical-align:middle}.mk-num{font-variant-numeric:tabular-nums;white-space:nowrap}
.mk-prop{display:flex;gap:9px;align-items:center}.mk-prop img{width:46px;height:36px;border-radius:7px;object-fit:cover;flex:none}.mk-code{direction:ltr;text-align:left;font-family:ui-monospace,monospace;font-size:13px;padding:10px 12px;border-radius:10px;border:1px solid var(--au-line2);overflow-wrap:anywhere;user-select:all}
.mk-seg{display:inline-flex;align-self:flex-start;gap:3px;padding:3px;border-radius:12px;background:rgba(var(--ov),.06)}.mk-seg button{border:0;border-radius:9px;min-height:38px;padding:0 16px;background:transparent;color:var(--au-text2);font:inherit;font-size:14px;font-weight:600;cursor:pointer}.mk-seg button[aria-pressed=true]{background:var(--au-pop);color:var(--au-text);box-shadow:0 1px 3px rgba(0,0,0,.12)}.mk-seg button:focus-visible{outline:2px solid var(--au-brand);outline-offset:2px}
/* the site's own stylesheet takes the native look off every field (App.jsx), so a checkbox was invisible and a list had no arrow */
.mk input[type=checkbox]{appearance:auto;-webkit-appearance:checkbox;width:18px;height:18px;min-height:0;margin:0;padding:0;flex:none;border-radius:4px;accent-color:var(--au-brand);cursor:pointer}.mk select,.mk input[type=date],.mk input[type=time]{appearance:auto;-webkit-appearance:auto}
@media(max-width:640px){.mk-item{grid-template-columns:minmax(0,1fr)}.mk-in{font-size:16px}.mk-item .mk-in{width:100%}}
`

export default function MarketTab() {
  const [d, setD] = useState(null)
  const [replies, setReplies] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState('')
  const [code, setCode] = useState('')
  const [tab, setTabRaw] = useState(viewOf)
  const setTab = useCallback(v => { setTabRaw(v); try { const u = new URL(location.href); v === 'ads' ? u.searchParams.delete('view') : u.searchParams.set('view', v); history.replaceState(history.state, '', u) } catch { /* the tab still changes */ } }, [])
  const [focus, setFocus] = useState(''), focused = useCallback(() => setFocus(''), [])
  const openAd = l => { setFocus(adRef(l)); setTab('ads'); window.scrollTo(0, 0) }
  const [show, setShow] = useState('open')
  const [acc, setAcc] = useState('')
  const [lf, setLf] = useStoredFilter('leads', leadFields({}))
  const [tf, setTf] = useStoredFilter('table', tableFields({}), ['sort'], { sort: 'new' })
  const [copied, setCopied] = useState('')
  const copy = async (key, text) => { try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(''), 2500) } catch { setErr('ההעתקה נחסמה בדפדפן. אפשר לסמן את הטקסט ולהעתיק ידנית.') } }
  const load = useCallback(async () => { try { setD(await api('market')); setErr('') } catch (e) { setErr(e.message) } }, [])
  useEffect(() => { load() }, [load])
  const run = async (key, fn) => { setBusy(key); setErr(''); try { await fn(); await load() } catch (e) { setErr(e.message) } finally { setBusy('') } }
  const action = (key, body) => run(key, () => api('market-action', body))
  // a personal ad: "הקפצה" = Facebook's own Renew, asked through the queue (the office's computer does it, under the day's limit)
  const role = adminUser()?.role, canBump = !role || role === 'admin' || role === 'manager'
  const [bumped, setBumped] = useState({}), [note, setNote] = useState('')
  const bump = l => run(`bump:${adRef(l)}`, async () => {
    const r = await api('market-refresh-now', { kind: 'renew', items: [{ pid: '', ref: adRef(l) }] })
    if (r?.error) throw new Error(r.error)
    setBumped(b => ({ ...b, [adRef(l)]: true })); setNote(`"${String(l.title).slice(0, 60)}" נכנסה לתור. המחשב במשרד יקפיץ אותה בביקור הבא, בתוך המגבלה היומית`)
  })
  const prop = useMemo(() => Object.fromEntries((d?.properties || []).map(p => [p.id, p])), [d])
  const name = pname
  const tFields = useMemo(() => tableFields(prop), [prop]), lFields = useMemo(() => leadFields(prop), [prop])
  const tText = l => `${l.title} ${name(prop[l.pid])}`, base = useMemo(() => (d?.listings || []).filter(l => (show === 'all' || (show === 'open' ? isOpen(l) && l.kind !== 'personal' : show === 'closed' ? !isOpen(l) && l.kind !== 'personal' : l.kind === 'personal')) && (!acc || l.account === acc)), [d, show, acc])
  const TSORT = { new: (a, b) => String(b.listedAt || '').localeCompare(String(a.listedAt || '')), clicks: (a, b) => (b.clicks ?? -1) - (a.clicks ?? -1), low: (a, b) => (a.clicks ?? 1e9) - (b.clicks ?? 1e9), price: (a, b) => (b.price ?? -1) - (a.price ?? -1), prop: (a, b) => name(prop[a.pid]).localeCompare(name(prop[b.pid]), 'he') }
  const rows = filterItems(base, tFields, tf, tText).sort(TSORT[tf.sort] || TSORT.new)
  const people = d?.leads?.people || [], lText = x => `${x.name} ${name(prop[x.pid])}`, shownPeople = filterItems(people, lFields, lf, lText)

  if (!d) return <div className="mk"><style>{CSS}</style>{err ? <div className="mk-note red" role="alert">{err} <button className="mk-btn" onClick={load}>ניסיון חוזר</button></div> : <p role="status">טוען את המודעות והחשבונות…</p>}</div>
  const r = d.report, last = d.runs[0], full = d.runs.find(x => x.complete), s = d.settings
  const loose = d.listings.filter(l => r.unassigned.includes(l.key))
  const accName = id => d.accounts.find(a => a.id === id)?.name || id

  return (
    <div className="mk">
      <style>{CSS}</style>{replies && <RepliesDialog l={replies} p={d.properties.find(x => x.id === replies.pid)} api={api} onClose={() => setReplies(null)}/>}
      <div className="mk-row">
        <div className="adm-intro" style={{ flex: '1 1 340px' }}><h2>מרקטפלייס</h2><p className="mk-mute">הסוכן מפרסם ומרענן את המודעות בפייסבוק, וכאן רואים מה הוא עושה ומה זה מביא.</p></div>
      </div>
      <div className="mk-tabs" role="tablist" aria-label="מרקטפלייס">{TABS.map(([k, he]) => { const n = k === 'personal' ? d.listings.filter(l => l.kind === 'personal' && isOpen(l)).length : 0, on = tab === k || (k === 'perf' && PERF.some(x => x[0] === tab)); return <button key={k} role="tab" aria-selected={on} onClick={() => setTab(k === 'perf' ? (on ? tab : 'board') : k)}>{he}{n > 0 && <span className="mk-tabn">{n}</span>}</button> })}</div>
      {PERF.some(x => x[0] === tab) && <div className="mk-seg" role="group" aria-label="ביצועים">{PERF.map(([k, he]) => <button type="button" key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{he}{k === 'leads' && !!d.leads?.total && <span className="mk-tabn">{d.leads.total}</span>}</button>)}</div>}
      {err && <div className="mk-note red" role="alert">{err}</div>}
      {note && !err && <div className="mk-note" role="status">{note} <button className="mk-btn sm" onClick={() => setNote('')}>סגירה</button></div>}
      {last && !last.ok && <div className="mk-note red" role="alert"><b>הסנכרון האחרון נכשל</b> ({at(last.at)}): {last.note}</div>}
      {last?.ok && last.partial && <div className="mk-note" role="alert"><b>הסנכרון האחרון היה חלקי</b> ({at(last.at)}): {last.note || 'הרשימה לא נקראה עד הסוף'}. מודעות שלא נקראו לא סומנו כחסרות.</div>}

      {!d.runs.length ? <div className="mk-note">עוד לא בוצע סנכרון, ולכן אין כאן נתונים. {d.agent.paired ? 'המחשב מחובר, והסוכן יקרא את המודעות בכניסה הבאה שלו.' : 'מתחילים בחיבור המחשב, בלשונית "חיבור והגדרות".'}</div> : tab === 'board' && <div className="mk-kpis">
        <div className="mk-kpi"><b>{r.verified}/{r.accounts}</b><span>חשבונות מאומתים</span></div>
        <div className="mk-kpi"><b>{r.found - r.personal}</b><span>מודעות נדל"ן שנמצאו</span></div>
        <div className="mk-kpi"><b>{r.live}</b><span>מהן פעילות</span></div>
        <div className="mk-kpi"><b>{r.properties}</b><span>נכסים עם מודעה</span></div>
        <div className="mk-kpi"><b>{r.without.length}</b><span>נכסים בשיווק בלי מודעה</span></div>
        <div className="mk-kpi"><b>{r.unassigned.length}</b><span>מודעות לא משויכות</span></div>
        <div className="mk-kpi"><b>{d.leads ? d.leads.total : 'לא זמין'}</b><span>לידים ממרקטפלייס{d.leads?.loose ? `, ${d.leads.loose} בלי מודעה` : ''}</span></div>
      </div>}

      {['ads', 'plan'].includes(tab) && !!d.runs.length && <MarketAds view={tab} api={api} d={d} name={name} reload={load} focus={focus} onFocused={focused} onSettings={() => setTab('settings')} onView={t => { setTab(t); window.scrollTo(0, 0) }}/>}

      {tab === 'personal' && <MarketPersonal api={api} d={d} reload={load}/>}

      {tab === 'board' && !!d.runs.length && <MarketClicks d={d} name={name} api={api} onOpen={openAd}/>}

      {tab === 'board' && !!d.runs.length && d.since && <SinceTable rows={d.since} name={name} prop={prop}/>}

      {tab === 'board' && !!d.runs.length && d.board && <MarketBoard d={d} name={name}/>}

      {tab === 'settings' && <div className="mk-card"><h3>חשבונות וערוצי פרסום</h3>
        {!d.accounts.length && <p className="mk-mute">עוד לא אומת אף חשבון.</p>}
        {d.accounts.map(a => <div key={a.id} className="mk-item"><div>
          <div className="mk-row"><b><bdi>{a.name}</bdi></b><span className={`mk-tag ${ACCOUNT_STATUS[a.shown].tone}`}>{ACCOUNT_STATUS[a.shown].he}</span>{a.isDefault && <span className="mk-tag">ברירת מחדל לפרסום</span>}</div>
          <p className="mk-mute">{TYPE[a.type]} · {a.listings} מודעות · {a.properties} נכסים · נבדק {at(a.checkedAt)}</p>
          <div className="mk-checks">{CHECKS.map(([k, he]) => <span key={k} className={a.checks?.[k] === true ? '' : a.checks?.[k] === false ? 'no' : 'un'}>{a.checks?.[k] === true ? '✓' : a.checks?.[k] === false ? '✕' : '?'} {he}</span>)}</div>
          {a.note && a.shown !== 'connected' && <p className="mk-mute">{a.note}</p>}
          {a.insights && <p className="mk-mute">כל החשבון, {a.insights.days} ימים אחרונים: {a.insights.clicks ?? 'לא זמין'} קליקים, {a.insights.saves ?? 'לא זמין'} שמירות, {a.insights.shares ?? 'לא זמין'} שיתופים (פייסבוק, {at(a.insights.at)}). כולל פריטים אישיים.</p>}
        </div>{!a.isDefault && <button className="mk-btn" disabled={!!busy} onClick={() => action('default', { op: 'default', account: a.id })}>קביעה כברירת מחדל</button>}</div>)}
        <div className="mk-item"><div><b>המחשב המקומי</b><p className="mk-mute">{!d.agent.paired ? 'לא מחובר' : d.agent.online ? `פעיל, נראה ${at(d.agent.at)}` : d.agent.at ? `לא פעיל עכשיו, נראה לאחרונה ${at(d.agent.at)}` : 'חובר, עוד לא דיווח'}</p></div>
          <div className="mk-row"><button className="mk-btn" disabled={!!busy} onClick={() => { if (!d.agent.paired || window.confirm('לחבר מחשב במקום הנוכחי? המחשב הקודם יתנתק אחרי החיבור החדש.')) run('pair', async () => setCode((await api('market-settings', { pair: true })).code)) }}>{d.agent.paired ? 'חיבור מחשב אחר' : 'חיבור מחשב'}</button>
            {d.agent.paired && <button className="mk-btn" disabled={!!busy} onClick={() => { if (window.confirm('לנתק את המחשב? הסנכרון ייעצר עד חיבור מחדש.')) run('unpair', () => api('market-settings', { unpair: true })) }}>ניתוק</button>}</div></div>
        {code && <div className="mk-note"><p>הקוד תקף ל-10 דקות ולשימוש אחד. במחשב המשרד פותחים PowerShell (או את לוח Terminal באפליקציית Claude), מדביקים את השורה ולוחצים Enter. כשמופיע "המחשב חובר ל-CRM", לוחצים "סיימתי".</p><div className="mk-code">{PAIR(code)}</div><div className="mk-row" style={{ marginTop: 8 }}><button className="mk-btn pri" onClick={() => copy('pair', PAIR(code))}>{copied === 'pair' ? 'הועתק' : 'העתקת השורה'}</button><button className="mk-btn" onClick={() => { setCode(''); load() }}>סיימתי</button></div></div>}
        <label className="mk-row mk-mute">תדירות הסנכרון <select className="mk-in" value={s.every} disabled={!!busy} onChange={e => run('every', () => api('market-settings', { every: Number(e.target.value) }))}><option value={4}>בכל ביקור של הסוכן, 3 פעמים ביום</option><option value={24}>פעם ביום</option><option value={12}>כל 12 שעות</option><option value={0}>ידני בלבד</option></select></label>
      </div>}

      {tab === 'ads' && !!loose.length && <div className="mk-card"><h3>מודעות לא משויכות ({loose.length})</h3><p className="mk-mute">לא נמצא נכס אחד שמתאים בוודאות. השיוך שתבחרו נשמר גם בסנכרונים הבאים.</p>
        {loose.map(l => <div className="mk-item" key={`${l.account}:${l.key}`}><div><b dir="auto" style={{ display: 'block', textAlign: 'right' }}>{l.title}</b><p className="mk-mute">{money(l.price)} · {LISTING_STATUS[l.status]} · {day(l.listedAt)}{l.rental ? ' · מפורסמת כהשכרה' : ''}</p></div><Assign l={l} properties={d.properties} name={name} busy={!!busy} onPick={b => action('assign', { op: 'assign', account: l.account, key: l.key, ...b })}/></div>)}</div>}

      {tab === 'board' && !!d.runs.length && !!r.without.length && <div className="mk-card"><h3>נכסים בשיווק בלי מודעה פעילה</h3>{!full && <p className="mk-mute">עוד לא היה סנכרון מלא, אז ייתכן שלחלק מהם יש מודעה שלא נקראה.</p>}
        {r.without.map(w => <div className="mk-item" key={w.pid}><div className="mk-prop">{prop[w.pid]?.image && <img src={thumb(prop[w.pid].image)} alt=""/>}<div><b>{name(prop[w.pid])}</b>{!!w.missing.length && <p className="mk-mute">אי אפשר לפרסם עדיין, חסר: {w.missing.join(', ')}</p>}</div></div></div>)}</div>}

      {tab === 'board' && !!(r.duplicates.length || r.priceGaps.length || r.offMarket.length) && <div className="mk-card"><h3>לבדיקה</h3>
        {r.offMarket.map(k => { const l = d.listings.find(x => x.key === k); return <p key={`o${k}`}><span className="mk-tag red">לא בשיווק</span> <bdi>{l.title}</bdi>: הנכס כבר לא בשיווק, והמודעה עוד פתוחה</p> })}
        {r.priceGaps.map(k => { const l = d.listings.find(x => x.key === k); return <p key={`p${k}`}><span className="mk-tag amber">מחיר שונה</span> <bdi>{l.title}</bdi>: במודעה {money(l.price)}, במערכת {money(prop[l.pid]?.price)}</p> })}
        {r.duplicates.map(x => <p key={`d${x.pid}`}><span className="mk-tag">כמה מודעות</span> {name(prop[x.pid])}: {x.n} מודעות פתוחות</p>)}</div>}

      {tab === 'leads' && !!d.runs.length && <div className="mk-card"><h3>לידים ממרקטפלייס{d.leads ? ` (${d.leads.total})` : ''}</h3>
        <p className="mk-mute">ליד נספר רק אם נכנס דרך קישור המעקב של המודעה, או אם בחרתם את המודעה בכרטיס הליד. שיחות במסנג'ר של פייסבוק לא נכנסות למערכת כלידים.</p>
        {!d.leads ? <div className="mk-note red" role="alert">הלידים לא נקראו, ולכן המספרים לא זמינים. <button className="mk-btn" onClick={load}>ניסיון חוזר</button></div> : !d.leads.total ? <p className="mk-mute">עוד אין לידים עם מקור ודאי. כשקונה פונה בצ'אט, לוחצים "העתקת תשובה" ליד המודעה, מדביקים ושולחים. מי שמשאיר פרטים דרך הקישור נרשם כאן.</p> : <><FilterBar items={people} fields={lFields} f={lf} setF={setLf} text={lText} placeholder="חיפוש לפי שם או נכס" shown={shownPeople.length} total={people.length} noun="לידים"/>{!shownPeople.length && <p className="mk-mute">אין לידים שמתאימים לסינון.</p>}{shownPeople.slice(0, 50).map(x => { const l = d.listings.find(y => `${y.account}:${y.key}` === x.ref); return <div className="mk-item" key={x.id}><div><b><a href={`/admin-panel/leads?lead=${encodeURIComponent(x.id)}`} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit' }}><bdi>{x.name || 'ליד בלי שם'}</bdi></a></b>
          <p className="mk-mute">{l ? <bdi>{l.title}</bdi> : x.ref ? 'מודעה שכבר לא ברשימה' : `לא ידוע מאיזו מודעה${prop[x.pid] ? `, נכנס לדף של ${name(prop[x.pid])}` : ''}`}</p><p className="mk-mute">{at(x.at)} · {LEAD_HOW[x.how]}</p></div><div className="mk-row"><span className="mk-tag">{STAGE[x.stage] || x.stage}</span>{x.good && <span className="mk-tag green">איכותי</span>}</div></div> })}</>}
        {shownPeople.length > 50 && <p className="mk-mute">מוצגים 50 האחרונים מתוך {shownPeople.length}.</p>}</div>}

      {tab === 'table' && !!d.listings.length && <div className="mk-card">
        <h3>כל המודעות</h3>
        <FilterBar items={base} fields={tFields} f={tf} setF={setTf} text={tText} placeholder="חיפוש לפי כותרת או נכס" sorts={TABLE_SORTS} shown={rows.length} total={base.length} noun="מודעות" lead={<div className="mk-row">
          <select className="mk-in" value={show} onChange={e => setShow(e.target.value)} aria-label="אילו מודעות"><option value="open">נדל"ן, פתוחות</option><option value="closed">נדל"ן, סגורות</option><option value="personal">פריטים אישיים (יש להם לשונית משלהם)</option><option value="all">הכול</option></select>
          {d.accounts.length > 1 && <select className="mk-in" value={acc} onChange={e => setAcc(e.target.value)} aria-label="חשבון"><option value="">כל החשבונות</option>{d.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>}
          </div>}/>
        <div className="mk-wrap"><table className="mk-tbl"><thead><tr><th>מודעה</th><th>נכס</th><th>מחיר</th><th>מצב</th><th>פורסמה</th><th title="פייסבוק: כמה פעמים נצפה דף המודעה ב-14 הימים האחרונים">קליקים, 14 ימים</th><th>תשובה וקישור</th><th>לידים</th></tr></thead>
          <tbody>{rows.map(l => <tr key={`${l.account}:${l.key}`}>
            <td><b dir="auto" style={{ display: 'block', textAlign: 'right' }}>{l.title}</b>{d.accounts.length > 1 && <div className="mk-mute">{accName(l.account)}</div>}</td>
            <td>{l.pid ? <>{name(prop[l.pid])}<div className="mk-mute">{HOW[l.how]}</div></> : <span className="mk-mute">{l.kind === 'personal' ? 'לא של העסק' : 'לא משויכת'}</span>}{l.how === 'person' ? <button className="mk-btn" style={{ minHeight: 30, padding: '0 9px', fontSize: 12.5 }} disabled={!!busy} onClick={() => action('assign', { op: 'assign', account: l.account, key: l.key })}>ביטול השיוך</button> : l.kind === 'personal' && <button className="mk-btn" style={{ minHeight: 30, padding: '0 9px', fontSize: 12.5 }} disabled={!!busy} onClick={() => action('assign', { op: 'assign', account: l.account, key: l.key, kind: 'unassigned' })}>זה של העסק</button>}</td>
            <td className="mk-num">{money(l.price)}</td><td><span className={`mk-tag ${l.status === 'active' ? 'green' : l.status === 'pending' ? 'amber' : ''}`}>{LISTING_STATUS[l.status]}</span></td><td className="mk-num">{day(l.listedAt) || 'לא זמין'}</td>
            <td className="mk-num">{l.clicks ?? 'לא זמין'}<div className="mk-mute">{at(l.seenAt)}</div></td>
            <td>{l.kind === 'personal' ? <div className="mk-row" style={{ flexWrap: 'nowrap' }}>
              <a className="mk-btn sm" href={adUrl(l)} target="_blank" rel="noopener noreferrer" aria-label={`פתיחה בפייסבוק: ${l.title}`}>פתיחה</a>
              {l.status === 'active' && <button className="mk-btn sm pri" disabled={!canBump || busy === `bump:${adRef(l)}` || bumped[adRef(l)]} title={canBump ? 'החידוש של פייסבוק: המודעה חוזרת לראש הרשימה. נכנס לתור של המחשב במשרד' : 'פתוח למנהלים בלבד'}
                onClick={() => bump(l)}>{bumped[adRef(l)] ? 'בתור' : busy === `bump:${adRef(l)}` ? 'שולח…' : 'הקפצה'}</button>}
            </div> : <>{isOpen(l) && l.pid && <button className="mk-btn sm" style={{ marginBottom: 6 }} onClick={() => openAd(l)} aria-label={`פתיחה ועריכה: ${l.title}`}><BIcon name="pencil" size={13}/> פתיחה ועריכה</button>}{!l.link ? <div className="mk-mute">אחרי שיוך לנכס</div> : <><div className="mk-row" style={{ flexWrap: 'nowrap' }}>{isOpen(l) && prop[l.pid]?.onMarket && <button className="mk-btn sm pri" onClick={() => setReplies(l)} aria-label={`תבניות תשובה לצ'אט, ${l.title}`}>תבניות תשובה</button>}<button className="mk-btn sm" onClick={() => copy(l.key, l.link)} aria-label={`העתקת קישור המעקב של ${l.title}`}>{copied === l.key ? 'הועתק' : 'קישור'}</button></div>{r.priceGaps.includes(l.key) && <div className="mk-tag amber" style={{ marginTop: 5 }}>המחיר באתר שונה</div>}<label className="mk-mute mk-chk"><input type="checkbox" checked={l.linkIn} disabled={!!busy || (l.linkIn && !l.linkedAt)} onChange={e => action('linked', { op: 'linked', account: l.account, key: l.key, on: e.target.checked })}/> נמצא במודעה</label>{l.linkIn && <div className="mk-mute">{l.linkClicks == null ? 'קליקים: לא זמין' : `${l.linkClicks} קליקים בקישור`}</div>}</>}</>}</td>
            <td className="mk-num">{l.kind === 'personal' ? '' : !l.leads ? 'לא זמין' : l.leads.total ? <><b>{l.leads.total}</b><div className="mk-mute">{l.leads.qualified} איכותיים</div><div className="mk-mute">{[l.leads.link && `${l.leads.link} מהקישור`, l.leads.person && `${l.leads.person} ידנית`].filter(Boolean).join(', ')}</div></> : l.linkIn ? 0 : <span className="mk-mute">לא נמדד</span>}</td></tr>)}</tbody></table></div>
        {!rows.length && <p className="mk-mute">אין מודעות בסינון הזה.</p>}
        <p className="mk-mute">"לא נמדד": עוד לא נכנסו דרך קישור המעקב של המודעה, ולא סומן שהוא נמצא בה, אז אי אפשר לדעת אם הגיעו ממנה לידים. קישור בתוך טקסט של מודעה לא לחיץ בפייסבוק במחשב, ולכן שולחים אותו בצ'אט. קליק בקישור הוא כניסה לדף הנכס באתר, ולא אותו דבר כמו קליק בפייסבוק.</p>
        <p className="mk-mute">הקליקים נקראו מפייסבוק, שמגדירה אותם כצפיות בדף המודעה ב-14 הימים האחרונים, ולא מאז הפרסום. חשיפות לא מוצגות בפייסבוק למודעה.{s.chats ? ` שיחות: ${s.chats.total} נספרו ב-${at(s.chats.at)}${s.chats.complete ? '' : ' (ספירה חלקית)'}, בלי שמות ובלי תוכן.` : ''}</p>
      </div>}


      {tab === 'settings' && !!d.runs.length && <div className="mk-card"><h3>היסטוריית סנכרונים</h3>{d.runs.map((x, i) => <p key={i} className="mk-mute"><span className={`mk-tag ${!x.ok ? 'red' : x.complete ? 'green' : 'amber'}`}>{!x.ok ? 'נכשל' : x.complete ? 'מלא' : 'חלקי'}</span> {at(x.at)}{x.ok ? ` · נקראו ${x.read}${x.skipped ? `, לא נקראו ${x.skipped}` : ''} · חדשות ${x.added} · השתנו ${x.changed} · נעלמו ${x.gone}${x.stats != null ? ` · סטטיסטיקה ל-${x.stats} מודעות${x.statsSkipped ? `, ${x.statsSkipped} שורות לא זוהו` : ''}` : ''}` : ''}{x.note ? ` · ${x.note}` : ''}</p>)}</div>}
    </div>
  )
}

function Assign({ l, properties, name, busy, onPick }) {
  const first = l.options || []
  const list = [...properties].sort((a, b) => Number(first.includes(b.id)) - Number(first.includes(a.id)))
  return <select className="mk-in" defaultValue="" disabled={busy} aria-label={`שיוך ${l.title}`} onChange={e => { const v = e.target.value; if (v) onPick(v === 'x' ? { kind: 'personal' } : { pid: v }) }}><option value="">שיוך לנכס…</option>{list.map(p => <option key={p.id} value={p.id}>{name(p)}{p.onMarket ? '' : ` (${p.status})`}</option>)}<option value="x">לא של העסק</option></select>
}
