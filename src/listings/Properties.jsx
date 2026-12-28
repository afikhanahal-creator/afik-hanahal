// "הנכסים שלנו", built the way people already read listings in Israel (2026-12-27, the office: "no less good than Yad2"), in the site's own
// look: projects first, categories, one bar of filters, how many were found and how to sort them, and the same listings as cards, as rows
// or on a map. A phone starts with large cards that swipe sideways (Swipe; the office, 2026-12-28: "not in a column"), filters and sorting in a sheet. A card is a real link to the property's page (/p/<id>); a plain click opens
// the property over the site. What a card says is lib/prop-view.js cardOf(); lib/listings-static.js draws the same card in the HTML.
import { Suspense, lazy, memo, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { TR, sortByOrder, useFavs, toggleFav, thumbImg, imgFallback } from '../App.jsx'
import { CATS, AMENITIES, builtSqm, cardOf, cityLabel, typeLabel, isDone, isNew, onSite, photosOf, priceNum, projectStrip } from '../../lib/prop-view.js'
import { Ar, Camera, Heart, Ls, Tune, X, useDialog, useT } from './kit.jsx'

const ListingsMap = lazy(() => import('./ListingsMap.jsx'))
const PAGE = 12
const PRICES = [2e6, 3e6, 4e6, 5e6, 7e6, 1e7, 1.5e7]
const NONE = { type: '', city: '', min: '', max: '', rooms: '', roomsTo: '', size: '', has: [], fav: false }
const WANT = ['safeRoom', 'elevator', 'parking', 'balcony', 'garden', 'pool', 'storage', 'renovated', 'accessible']
const created = p => Date.parse(p.createdAt || '') || Number(p.createdAt) || 0
const plain = e => !(e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
const store = k => { try { return window[k] } catch { return null } }   // a private window can refuse even the look
const keep = { get: (s, k, d) => { try { return JSON.parse(store(s).getItem(k)) ?? d } catch { return d } }, set: (s, k, v) => { try { store(s).setItem(k, JSON.stringify(v)) } catch { /* private window */ } } }
const has = (p, k) => (k === 'parking' ? p.parking || p.coveredParking || p.undergroundParking || Number(p.parkingCount) > 0 : k === 'garden' ? p.garden || p.gardenPrivate || Number(p.gardenSqm) > 0 : k === 'balcony' ? p.balcony || p.roofTerrace || Number(p.balconySqm) > 0 : p[k])
const hrefOf = (p, en) => `/p/${p.id}${en ? '?lang=en' : ''}`

export const Card = memo(function Card({ prop, onOpen, eager }) {
  const { lang, en, tx } = useT(), t = TR[lang] || TR.he, fav = useFavs().has(String(prop.id)), c = useMemo(() => cardOf(prop, lang), [prop, lang])
  const pics = useMemo(() => photosOf(prop).map(u => thumbImg(u)), [prop]), [i, setI] = useState(0), [bad, setBad] = useState(false)
  const src = pics[i % (pics.length || 1)], go = d => { setBad(false); setI(x => (x + d + pics.length) % pics.length) }
  const name = [c.head, c.sub].filter(Boolean).join(', '), fresh = isNew(prop)
  return (
    <article className={`pc${isDone(prop) ? ' done' : ''}`}>
      <div className="pc-i">
        {src && !bad ? <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" onError={e => { if (e.currentTarget.dataset.fellBack) setBad(true); else imgFallback(e) }}/> : <span className="pc-n">{tx('תמונות בקרוב', 'Photos coming soon')}</span>}
        <div className="pc-f">{c.flags.map((f, k) => <span key={f} className={fresh && !k ? 'nw' : undefined}>{f}</span>)}</div>
        {pics.length > 1 && <><span className="pc-c"><Camera/><bdi>{i ? `${i + 1} / ${pics.length}` : pics.length}</bdi></span><button type="button" className="pc-b pc-p" aria-label={tx(`התמונה הקודמת: ${name}`, `Previous photo: ${name}`)} onClick={() => go(-1)}><span className="bk"><Ar/></span></button><button type="button" className="pc-b pc-x" aria-label={tx(`התמונה הבאה: ${name}`, `Next photo: ${name}`)} onClick={() => go(1)}><Ar/></button></>}
      </div>
      <div className="pc-t">
        <h3><a href={hrefOf(prop, en)} onClick={e => { if (plain(e)) { e.preventDefault(); onOpen(prop) } }}>{c.head}</a></h3>
        <p className="l">{c.sub}</p>
        <p className="x">{c.facts.map(f => <span key={f}>{f}</span>)}</p>
        {c.tags.length > 0 && <p className="q">{c.tags.map(f => <span key={f}>{f}</span>)}</p>}
        <div className="pc-r"><strong>{c.price}</strong>{c.drop && <em>{c.drop}</em>}{c.sqm && <span>{c.sqm}</span>}<i className="pc-g" aria-hidden="true">{tx('לפרטים', 'Details')}</i></div>
      </div>
      <button type="button" className="pc-b pc-h" aria-pressed={fav} aria-label={`${fav ? t.favRemove : t.favAdd}: ${name}`} onClick={() => toggleFav(prop.id)}><Heart on={fav}/></button>
    </article>
  )
})

/** a phone's listings: one large card, the next one peeking in; arrows and how far along underneath */
export function Swipe({ total, all, children }) {
  const { tx } = useT(), ref = useRef(null), [i, setI] = useState(0)
  const step = el => (el.children[1] ? Math.abs(el.children[1].offsetLeft - el.children[0].offsetLeft) : el.clientWidth) || 1
  const read = () => { const el = ref.current, x = Math.abs(el.scrollLeft); setI(x >= el.scrollWidth - el.clientWidth - 4 ? total - 1 : Math.min(total - 1, Math.round(x / step(el)))) }
  const go = d => { const el = ref.current, k = Math.max(0, Math.min(total - 1, i + d)); el.scrollTo({ left: (getComputedStyle(el).direction === 'rtl' ? -1 : 1) * k * step(el), behavior: window.matchMedia?.('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }) }
  return <>
    <div className="ls-grid" data-v="cards" ref={ref} onScroll={read}>{children}</div>
    {total > 1 && <div className="ls-pg">
      <button type="button" className="ib" aria-label={tx('הנכס הקודם', 'Previous property')} disabled={!i} onClick={() => go(-1)}><Ar/></button>
      <div><p>{tx(<><b>{i + 1}</b> מתוך {total}</>, <><b>{i + 1}</b> of {total}</>)}</p><span aria-hidden="true"><i style={{ width: `${100 / total}%`, transform: `translateX(${(document.documentElement.dir === 'ltr' ? 1 : -1) * i * 100}%)` }}/></span></div>
      <button type="button" className="ib nx" aria-label={tx('הנכס הבא', 'Next property')} disabled={i >= total - 1} onClick={() => go(1)}><Ar/></button>
    </div>}
    {all && total > 2 && <button type="button" className="btn ls-all" onClick={all}>{tx(`כל ${total} הנכסים ברשימה`, `All ${total} properties in a list`)}</button>}
  </>
}

function Strip({ list, onOpen }) {
  const { lang, en, tx } = useT(), a = projectStrip(list)
  if (!a.length) return null
  return <div className="ls-prj"><h3>{tx('פרויקטים בשיווק', 'Projects on the market')}</h3><ul>{a.map(p => { const c = cardOf(p, lang); return <li key={p.id}><a href={hrefOf(p, en)} onClick={e => { if (plain(e)) { e.preventDefault(); onOpen(p) } }}><img src={thumbImg(photosOf(p)[0])} alt="" loading="lazy" decoding="async" onError={imgFallback}/><b>{c.head}</b><span>{c.sub}</span><strong>{c.price}</strong></a></li> })}</ul></div>
}

const Sel = ({ id, label, value, set, all, items, show, wide }) => <div className={`f${wide ? ' w2' : ''}`}><label className={show ? '' : 'sr'} htmlFor={`pf-${id}`}>{label}</label><select id={`pf-${id}`} className={value ? 'on' : ''} value={value} onChange={e => set(e.target.value)}><option value="">{all}</option>{items.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
const VIEW = { cards: 'M3 3h6v6H3zM11 3h6v6h-6zM3 11h6v6H3zM11 11h6v6h-6z', list: 'M3 4h4v4H3zM10 6h7M3 12h4v4H3zM10 14h7', map: 'M10 18s6-5.6 6-10a6 6 0 1 0-12 0c0 4.4 6 10 6 10zM10 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z' }

/** the phone's filters: a sheet with everything in it and a button that says how many are left */
function Sheet({ title, onClose, foot, children }) {
  const ref = useDialog(onClose), { tx } = useT()
  return createPortal(<Ls><div className="sh" onClick={e => { if (e.target === e.currentTarget) onClose() }}><div className="sh-b" role="dialog" aria-modal="true" aria-label={title} ref={ref} tabIndex={-1}>
    <div className="sh-h"><h3>{title}</h3><button type="button" className="ib" aria-label={tx('סגירה', 'Close')} onClick={onClose}><X/></button></div>
    <div className="sh-c">{children}</div><div className="sh-f">{foot}</div>
  </div></div></Ls>, document.body)
}

export const Properties = memo(function Properties({ list, unavailable, onOpen, onContact }) {
  const { lang, tx } = useT(), t = TR[lang] || TR.he, favs = useFavs()
  const [f, setF] = useState(() => ({ cat: '', sort: '', ...NONE, ...keep.get('sessionStorage', 'afik_listings_f', {}) })), [n, setN] = useState(PAGE), [more, setMore] = useState(false)
  const [phone, setPhone] = useState(() => !!window.matchMedia?.('(max-width:820px)').matches), [view, setV] = useState(() => keep.get('localStorage', 'afik_listings_view2', '') || 'cards')
  useEffect(() => { const m = window.matchMedia?.('(max-width:820px)'), h = () => { setPhone(m.matches); setMore(false) }; m?.addEventListener?.('change', h); return () => m?.removeEventListener?.('change', h) }, [])
  useEffect(() => { keep.set('sessionStorage', 'afik_listings_f', f) }, [f])
  const setView = v => { setV(v); keep.set('localStorage', 'afik_listings_view2', v) }
  const set = k => v => { setF(x => ({ ...x, [k]: v, ...(k === 'cat' ? { type: '' } : {}) })); setN(PAGE) }
  const live = useMemo(() => sortByOrder(list).filter(onSite), [list])
  const inCat = f.cat ? live.filter(p => p.category === f.cat) : live
  const count = key => [...inCat.reduce((m, p) => { const k = String(p[key] || '').trim(); return k ? m.set(k, (m.get(k) || 0) + 1) : m }, new Map())].sort((a, b) => b[1] - a[1])
  const cities = count('location'), types = count('type'), homes = f.cat !== 'land' && f.cat !== 'commercial'
  const amen = k => AMENITIES.find(a => a[0] === k)[lang === 'en' ? 2 : 1]
  const feats = homes ? WANT.map(k => [k, amen(k), inCat.filter(p => has(p, k)).length]).filter(x => f.has.includes(x[0]) || (x[2] && x[2] < inCat.length)) : []
  const pass = p => { const pr = priceNum(p), r = Number(p.rooms) || parseFloat(p.rooms) || 0, z = builtSqm(p)
    return (!f.type || p.type === f.type) && (!f.min || pr >= +f.min) && (!f.max || (pr && pr <= +f.max)) && (!f.rooms || r >= +f.rooms) && (!f.roomsTo || (r && r <= +f.roomsTo)) && (!f.size || z >= +f.size) && f.has.every(k => has(p, k)) && (!f.fav || favs.has(String(p.id))) }
  const anywhere = inCat.filter(pass)   // the map keeps every town, whichever is chosen
  let shown = f.city ? anywhere.filter(p => String(p.location || '').trim() === f.city) : anywhere
  if (f.sort === 'new') shown = [...shown].sort((a, b) => created(b) - created(a))
  if (f.sort === 'up') shown = [...shown].sort((a, b) => (priceNum(a) || Infinity) - (priceNum(b) || Infinity))
  if (f.sort === 'down') shown = [...shown].sort((a, b) => priceNum(b) - priceNum(a))
  if (f.sort === 'big') shown = [...shown].sort((a, b) => builtSqm(b) - builtSqm(a))
  const clear = () => { setF(x => ({ ...x, ...NONE })); setN(PAGE) }
  const mil = v => (lang === 'en' ? `₪${v / 1e6}M` : `${v / 1e6} מיליון ₪`)
  // what is being filtered, in words: the chips over the list, and what goes with the lead so the office knows what to call about
  const on = [
    f.city && ['city', cityLabel(f.city, lang)], f.type && ['type', typeLabel(f.type, lang)], f.min && ['min', tx(`ממחיר ${mil(+f.min)}`, `from ${mil(+f.min)}`)], f.max && ['max', tx(`עד ${mil(+f.max)}`, `up to ${mil(+f.max)}`)],
    f.rooms && ['rooms', tx(`${f.rooms} חדרים ומעלה`, `${f.rooms}+ rooms`)], f.roomsTo && ['roomsTo', tx(`עד ${f.roomsTo} חדרים`, `up to ${f.roomsTo} rooms`)], f.size && ['size', tx(`${f.size} מ״ר ומעלה`, `${f.size}+ m²`)],
    ...f.has.map(k => ['has', amen(k), k]), f.fav && ['fav', t.favorites],
  ].filter(Boolean)
  const drop = ([k, , v]) => set(k)(k === 'has' ? f.has.filter(x => x !== v) : NONE[k])
  const wish = [f.cat && CATS[f.cat][lang], ...on.filter(x => x[0] !== 'fav').map(x => x[1])].filter(Boolean).join(', ')
  const inMore = [f.min, f.roomsTo, f.size, ...f.has].filter(Boolean).length
  const nText = k => (k === 1 ? tx('נכס אחד', '1 property') : tx(`${k} נכסים`, `${k} properties`))
  const S = {   // every filter once; show = with its label (the panel, the phone's sheet)
    city: show => cities.length > 1 && <Sel show={show} wide={show} id="city" label={t.cityLabel} value={f.city} set={set('city')} all={t.allCities} items={cities.map(([v, c]) => [v, `${cityLabel(v, lang)} (${c})`])}/>,
    type: show => types.length > 1 && <Sel show={show} wide={show} id="type" label={tx('סוג הנכס', 'Type')} value={f.type} set={set('type')} all={t.allTypes} items={types.map(([v]) => [v, typeLabel(v, lang)])}/>,
    max: show => <Sel show={show} id="max" label={tx('מחיר עד', 'Price up to')} value={f.max} set={set('max')} all={show ? tx('הכל', 'Any') : tx('מחיר עד', 'Price up to')} items={PRICES.map(v => [String(v), tx(`עד ${mil(v)}`, `Up to ${mil(v)}`)])}/>,
    rooms: show => homes && <Sel show={show} id="rooms" label={tx('חדרים מ־', 'Rooms from')} value={f.rooms} set={set('rooms')} all={show ? tx('הכל', 'Any') : t.roomsLabel} items={[3, 4, 5, 6].map(v => [String(v), tx(`${v} חדרים ומעלה`, `${v}+ rooms`)])}/>,
    min: () => <Sel show id="min" label={tx('מחיר מ־', 'Price from')} value={f.min} set={set('min')} all={tx('הכל', 'Any')} items={PRICES.map(v => [String(v), mil(v)])}/>,
    to: () => homes && <Sel show id="rto" label={tx('חדרים עד', 'Rooms up to')} value={f.roomsTo} set={set('roomsTo')} all={tx('הכל', 'Any')} items={[3, 4, 5, 6, 7].map(v => [String(v), tx(`${v} חדרים`, `${v} rooms`)])}/>,
    size: wide => <Sel show wide={wide} id="size" label={tx('שטח מ־', 'Size from')} value={f.size} set={set('size')} all={tx('הכל', 'Any')} items={[80, 100, 130, 160, 200, 300].map(v => [String(v), tx(`${v} מ״ר`, `${v} m²`)])}/>,
    has: () => feats.length > 0 && <fieldset className="ls-has"><legend>{tx('חייב להיות', 'Must have')}</legend>{feats.map(([k, l]) => <label key={k}><input type="checkbox" checked={f.has.includes(k)} onChange={() => set('has')(f.has.includes(k) ? f.has.filter(x => x !== k) : [...f.has, k])}/><span>{l}</span></label>)}</fieldset>,
    sort: show => <Sel show={show} wide={show} id="sort" label={t.sortLabel} value={f.sort} set={set('sort')} all={tx('מיון: הנבחרים שלנו', 'Sort: our picks')} items={[['new', t.sortNewest], ['up', t.sortPriceAsc], ['down', t.sortPriceDesc], ['big', tx('שטח: מהגדול לקטן', 'Size: largest first')]]}/>,
    fav: () => <button type="button" className="chip ls-fav" aria-pressed={f.fav} onClick={() => set('fav')(!f.fav)}><Heart on={f.fav}/>{t.favorites}{favs.size > 0 && <b>{favs.size}</b>}</button>,
  }
  const swipe = phone && view !== 'list'   // a phone swipes through everything that was found
  const vw = <div className="ls-vw" role="group" aria-label={tx('איך להציג', 'Show as')}>{[['cards', tx('כרטיסים', 'Cards')], ['list', tx('רשימה', 'List')], ['map', tx('מפה', 'Map')]].map(([k, l]) => <button key={k} type="button" aria-pressed={view === k} aria-label={l} title={l} onClick={() => setView(k)}><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d={VIEW[k]} fill="none" stroke="currentColor" strokeWidth="1.6"/></svg><span>{l}</span></button>)}</div>
  const cards = (swipe ? shown : shown.slice(0, n)).map((p, i) => <Card key={p.id} prop={p} onOpen={onOpen} eager={i < 4}/>)
  return (
    <Ls>
      {live.length > 0 && <>
        {!phone && <Strip list={live} onOpen={onOpen}/>}
        <div className="ls-tabs" role="group" aria-label={tx('סוג נכס', 'Property type')}>{[['', t.allProperties, live.length], ...Object.entries(CATS).map(([k, v]) => [k, v[lang] || v.he, live.filter(p => p.category === k).length]).filter(x => x[2])].map(([k, l, c]) => <button key={k} type="button" aria-pressed={f.cat === k} onClick={() => set('cat')(k)}>{l}<i>{c}</i></button>)}</div>
        {phone
          ? <div className="ls-bar"><p className={swipe ? 'sr' : 'ls-cnt'} role="status">{nText(shown.length)}</p><button type="button" className="chip ls-flt" aria-haspopup="dialog" aria-expanded={more} aria-label={tx('סינון ומיון', 'Filter and sort')} onClick={() => setMore(true)}><Tune/>{swipe ? tx('סינון ומיון', 'Filter and sort') : tx('סינון', 'Filters')}{on.length > 0 && <b>{on.length}</b>}</button>{vw}</div>
          : <><div className="ls-fil">{S.city()}{S.type()}{S.max()}{S.rooms()}<button type="button" className="chip ls-flt" aria-expanded={more} aria-controls="pf-more" onClick={() => setMore(x => !x)}><Tune/>{tx('סינון נוסף', 'More filters')}{inMore > 0 && <b>{inMore}</b>}</button>{S.fav()}</div>
            {more && <div className="ls-mor" id="pf-more">{S.min()}{S.to()}{S.size()}{S.has()}</div>}</>}
        {phone && more && <Sheet title={tx('סינון ומיון', 'Filter and sort')} onClose={() => setMore(false)} foot={<><button type="button" className="btn" onClick={clear}>{tx('ניקוי', 'Clear')}</button><button type="button" className="btn btn-p" onClick={() => setMore(false)}>{tx(`הצגת ${nText(shown.length)}`, `Show ${nText(shown.length)}`)}</button></>}>
          {S.sort(true)}{S.city(true)}{S.type(true)}{S.min()}{S.max(true)}{S.rooms(true)}{S.to()}{S.size(true)}{S.has()}<div className="w2">{S.fav()}</div></Sheet>}
        {!phone && <div className="ls-tol">
          <p className="ls-cnt" role="status">{nText(shown.length)}</p>
          {S.sort()}
          {vw}
        </div>}
        {on.length > 0 && <div className="ls-on">{on.map(x => <button key={x[0] + (x[2] || '')} type="button" aria-label={tx(`הסרת הסינון: ${x[1]}`, `Remove filter: ${x[1]}`)} onClick={() => drop(x)}>{x[1]}<X/></button>)}<button type="button" className="cl" onClick={clear}>{t.clearFilters}</button></div>}
      </>}
      {!live.length && !unavailable && <div className="ls-grid" data-v={view === 'map' ? 'cards' : view} aria-hidden="true">{[0, 1, 2, 3].map(k => <div key={k} className="pc sk"><div className="pc-i"/><div className="pc-t"/></div>)}</div>}
      {!live.length && unavailable && <div className="ls-non"><p>{t.propsUnavailable}</p><button type="button" className="btn" onClick={() => window.location.reload()}>{t.propsRetry}</button></div>}
      {live.length > 0 && <div className={view === 'map' ? 'ls-lm' : undefined}>
        {view === 'map' && <Suspense fallback={<div className="map sk" style={{ aspectRatio: '1' }}/>}><ListingsMap list={anywhere} city={f.city} onCity={set('city')}/></Suspense>}
        {shown.length > 0 ? (swipe ? <Swipe key={JSON.stringify(f)} total={shown.length} all={() => setView('list')}>{cards}</Swipe> : <div className="ls-grid" data-v={view === 'map' ? 'cards' : view}>{cards}</div>)
          : <div className="ls-non"><p>{f.fav && !favs.size ? t.noFavs : t.noProperties}</p><button type="button" className="btn" onClick={clear}>{t.clearFilters}</button></div>}
      </div>}
      {!swipe && shown.length > n && <div className="ls-more"><button type="button" className="btn btn-p" onClick={() => setN(999)}>{tx(`עוד ${shown.length - n} נכסים`, `${shown.length - n} more`)}</button></div>}
      {live.length > 0 && <div className="ls-al"><div><b>{tx('רוצים לדעת ראשונים?', 'Want to know first?')}</b><span>{wish ? tx(`נעדכן אתכם כשנכנס נכס כזה: ${wish}`, `We will tell you when one like this comes in: ${wish}`) : tx('השאירו פרטים ונעדכן אתכם כשנכנס נכס שמתאים לכם.', 'Leave your details and we will tell you when a match comes in.')}</span></div><button type="button" className="btn btn-g" onClick={() => onContact({ alert: true, text: wish })}>{tx('עדכנו אותי', 'Keep me posted')}</button></div>}
    </Ls>
  )
})
