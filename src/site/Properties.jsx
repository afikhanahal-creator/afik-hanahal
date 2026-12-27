// "הנכסים שלנו", built the way people already read listings in Israel (2026-12-27, the office: "exactly like Yad2, more homes on a screen,
// sold ones away"): category tabs, one row of filters with more behind a button, how many were found and how to sort them, and the same
// listings as cards, as rows or on a map. A phone starts with rows. A card is a real link to the property's page (/p/<id>); a plain click
// opens the property over the site. What a card says is lib/prop-view.js cardOf(); lib/site-static.js draws the same card in the HTML.
import { Suspense, lazy, memo, useEffect, useMemo, useState } from 'react'
import { TR, sortByOrder, useFavs, toggleFav, thumbImg, imgFallback, bookText } from '../App.jsx'
import { CATS, AMENITIES, builtSqm, cardOf, cityLabel, typeLabel, isDone, onSite, photosOf, priceNum, projectStrip } from '../../lib/prop-view.js'
import { Ar, Heart, useT } from './kit.jsx'
import { Book } from './Shell.jsx'
import { Hd } from './Sections.jsx'

const ListingsMap = lazy(() => import('./ListingsMap.jsx'))
const PAGE = 12
const PRICES = [2e6, 3e6, 4e6, 5e6, 7e6, 1e7, 1.5e7]
const NONE = { type: '', city: '', min: '', max: '', rooms: '', roomsTo: '', size: '', has: [], fav: false }
const WANT = ['safeRoom', 'elevator', 'parking', 'balcony', 'garden', 'pool', 'storage', 'renovated', 'accessible']
const created = p => Date.parse(p.createdAt || '') || Number(p.createdAt) || 0
const plain = e => !(e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
const keep = { get: (s, k, d) => { try { return JSON.parse(s.getItem(k)) ?? d } catch { return d } }, set: (s, k, v) => { try { s.setItem(k, JSON.stringify(v)) } catch { /* private window */ } } }
const has = (p, k) => (k === 'parking' ? p.parking || p.coveredParking || p.undergroundParking || Number(p.parkingCount) > 0 : k === 'garden' ? p.garden || p.gardenPrivate || Number(p.gardenSqm) > 0 : k === 'balcony' ? p.balcony || p.roofTerrace || Number(p.balconySqm) > 0 : p[k])

export const Card = memo(function Card({ prop, onOpen, eager }) {
  const { lang, en, tx } = useT(), t = TR[lang] || TR.he, fav = useFavs().has(String(prop.id)), c = useMemo(() => cardOf(prop, lang), [prop, lang])
  const pics = useMemo(() => photosOf(prop).map(thumbImg), [prop]), [i, setI] = useState(0), [bad, setBad] = useState(false)
  const src = pics[i % (pics.length || 1)], go = d => { setBad(false); setI(x => (x + d + pics.length) % pics.length) }
  const name = [c.head, c.sub].filter(Boolean).join(', ')
  return (
    <article className={`pc${isDone(prop) ? ' done' : ''}`}>
      <div className="pc-i">
        {src && !bad ? <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" onError={e => { if (e.currentTarget.dataset.fellBack) setBad(true); else imgFallback(e) }}/> : <span className="pc-n">{tx('תמונות בקרוב', 'Photos coming soon')}</span>}
        <div className="pc-f">{c.flags.map(f => <span key={f}>{f}</span>)}</div>
        {pics.length > 1 && <><button type="button" className="pc-b pc-p" aria-label={tx(`התמונה הקודמת: ${name}`, `Previous photo: ${name}`)} onClick={() => go(-1)}><span className="bk"><Ar/></span></button><button type="button" className="pc-b pc-x" aria-label={tx(`התמונה הבאה: ${name}`, `Next photo: ${name}`)} onClick={() => go(1)}><Ar/></button></>}
      </div>
      <div className="pc-t">
        <h3><a href={`/p/${prop.id}${en ? '?lang=en' : ''}`} onClick={e => { if (plain(e)) { e.preventDefault(); onOpen(prop) } }}>{c.head}</a></h3>
        <p className="l">{c.sub}</p>
        <p className="x">{c.facts.map(f => <span key={f}>{f}</span>)}</p>
        {c.tags.length > 0 && <p className="q">{c.tags.map(f => <span key={f}>{f}</span>)}</p>}
        <div className="pc-r"><strong>{c.price}</strong>{c.drop && <em>{c.drop}</em>}{c.sqm && <span>{c.sqm}</span>}</div>
      </div>
      <button type="button" className="pc-b pc-h" aria-pressed={fav} aria-label={`${fav ? t.favRemove : t.favAdd}: ${name}`} onClick={() => toggleFav(prop.id)}><Heart on={fav}/></button>
    </article>
  )
})

function Strip({ list, onOpen }) {
  const { lang, en, tx } = useT(), a = projectStrip(list)
  if (!a.length) return null
  return <div className="h-prj"><h3>{tx('פרויקטים בשיווק', 'Projects on the market')}</h3><ul>{a.map(p => { const c = cardOf(p, lang); return <li key={p.id}><a href={`/p/${p.id}${en ? '?lang=en' : ''}`} onClick={e => { if (plain(e)) { e.preventDefault(); onOpen(p) } }}><img src={thumbImg(photosOf(p)[0])} alt="" loading="lazy" decoding="async" onError={imgFallback}/><b>{c.head}</b><span>{c.sub}</span><strong>{c.price}</strong></a></li> })}</ul></div>
}

const Sel = ({ id, label, value, set, all, items, show }) => <div className="f"><label className={show ? '' : 'sr'} htmlFor={`pf-${id}`}>{label}</label><select id={`pf-${id}`} className={value ? 'on' : ''} value={value} onChange={e => set(e.target.value)}><option value="">{all}</option>{items.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
const VIEW = { cards: 'M3 3h6v6H3zM11 3h6v6h-6zM3 11h6v6H3zM11 11h6v6h-6z', list: 'M3 4h4v4H3zM10 6h7M3 12h4v4H3zM10 14h7', map: 'M10 18s6-5.6 6-10a6 6 0 1 0-12 0c0 4.4 6 10 6 10zM10 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z' }

export const Properties = memo(function Properties({ list, unavailable, onOpen, onContact }) {
  const { lang, tx } = useT(), t = TR[lang] || TR.he, favs = useFavs()
  const [f, setF] = useState(() => ({ cat: '', sort: '', ...NONE, ...keep.get(window.sessionStorage, 'afik_listings_f', {}) })), [n, setN] = useState(PAGE), [more, setMore] = useState(false)
  const [phone] = useState(() => !!window.matchMedia?.('(max-width:820px)').matches), [view, setV] = useState(() => keep.get(window.localStorage, 'afik_listings_view', '') || (phone ? 'list' : 'cards'))
  useEffect(() => { keep.set(window.sessionStorage, 'afik_listings_f', f) }, [f])
  const setView = v => { setV(v); keep.set(window.localStorage, 'afik_listings_view', v) }
  const set = k => v => { setF(x => ({ ...x, [k]: v, ...(k === 'cat' ? { type: '' } : {}) })); setN(PAGE) }
  const live = useMemo(() => sortByOrder(list).filter(onSite), [list])
  const inCat = f.cat ? live.filter(p => p.category === f.cat) : live
  const count = key => [...inCat.reduce((m, p) => { const k = String(p[key] || '').trim(); return k ? m.set(k, (m.get(k) || 0) + 1) : m }, new Map())].sort((a, b) => b[1] - a[1])
  const cities = count('location'), types = count('type'), homes = f.cat !== 'land' && f.cat !== 'commercial'
  const feats = homes ? WANT.map(k => [k, AMENITIES.find(a => a[0] === k)[lang === 'en' ? 2 : 1], inCat.filter(p => has(p, k)).length]).filter(x => x[2] && x[2] < inCat.length) : []
  const pass = p => { const pr = priceNum(p), r = Number(p.rooms) || parseFloat(p.rooms) || 0, z = builtSqm(p)
    return (!f.type || p.type === f.type) && (!f.min || pr >= +f.min) && (!f.max || (pr && pr <= +f.max)) && (!f.rooms || r >= +f.rooms) && (!f.roomsTo || (r && r <= +f.roomsTo)) && (!f.size || z >= +f.size) && f.has.every(k => has(p, k)) && (!f.fav || favs.has(String(p.id))) }
  const anywhere = inCat.filter(pass)   // the map keeps every town, whichever is chosen
  let shown = f.city ? anywhere.filter(p => String(p.location || '').trim() === f.city) : anywhere
  if (f.sort === 'new') shown = [...shown].sort((a, b) => created(b) - created(a))
  if (f.sort === 'up') shown = [...shown].sort((a, b) => (priceNum(a) || Infinity) - (priceNum(b) || Infinity))
  if (f.sort === 'down') shown = [...shown].sort((a, b) => priceNum(b) - priceNum(a))
  if (f.sort === 'big') shown = [...shown].sort((a, b) => builtSqm(b) - builtSqm(a))
  const inMore = [f.min, f.roomsTo, f.size, ...f.has].filter(Boolean).length, on = !!(f.type || f.city || f.max || f.rooms || f.fav || inMore)
  const clear = () => { setF(x => ({ ...x, ...NONE })); setN(PAGE) }
  const mil = v => (lang === 'en' ? `₪${v / 1e6}M` : `${v / 1e6} מיליון ₪`), rm = v => tx(`${v} חדרים`, `${v} rooms`)
  // what they are looking for, in words: goes with the lead, so the office knows what to call about
  const wish = [f.cat && CATS[f.cat][lang], f.type && typeLabel(f.type, lang), f.city && cityLabel(f.city, lang), f.min && tx(`ממחיר ${mil(+f.min)}`, `from ${mil(+f.min)}`), f.max && tx(`עד ${mil(+f.max)}`, `up to ${mil(+f.max)}`), f.rooms && tx(`${f.rooms} חדרים ומעלה`, `${f.rooms}+ rooms`), f.roomsTo && tx(`עד ${f.roomsTo} חדרים`, `up to ${f.roomsTo} rooms`), f.size && tx(`${f.size} מ״ר ומעלה`, `${f.size}+ m²`), ...f.has.map(k => AMENITIES.find(a => a[0] === k)[lang === 'en' ? 2 : 1])].filter(Boolean).join(', ')
  const alertMe = () => onContact({ alert: true, text: wish })
  const cards = shown.slice(0, n).map((p, i) => <Card key={p.id} prop={p} onOpen={onOpen} eager={i < 4}/>)
  return (
    <section id="properties" className="h-sec" aria-labelledby="prp-h"><div className="w">
      <Hd id="prp-h" lines={[t.propertiesH2]} badge={t.propertiesTitle} desc={t.propertiesDesc}/>
      {live.length > 0 && <>
        <Strip list={live} onOpen={onOpen}/>
        <div className="h-tabs" role="group" aria-label={tx('סוג נכס', 'Property type')}>{[['', t.allProperties, live.length], ...Object.entries(CATS).map(([k, v]) => [k, v[lang] || v.he, live.filter(p => p.category === k).length]).filter(x => x[2])].map(([k, l, c]) => <button key={k} type="button" aria-pressed={f.cat === k} onClick={() => set('cat')(k)}>{l}<i>{c}</i></button>)}</div>
        <div className="h-fil">
          {cities.length > 1 && <Sel id="city" label={t.cityLabel} value={f.city} set={set('city')} all={t.allCities} items={cities.map(([v, c]) => [v, `${cityLabel(v, lang)} (${c})`])}/>}
          {types.length > 1 && <Sel id="type" label={tx('סוג', 'Type')} value={f.type} set={set('type')} all={t.allTypes} items={types.map(([v]) => [v, typeLabel(v, lang)])}/>}
          <Sel id="max" label={t.maxPriceLabel} value={f.max} set={set('max')} all={tx('מחיר עד', 'Price up to')} items={PRICES.map(v => [String(v), tx(`עד ${mil(v)}`, `Up to ${mil(v)}`)])}/>
          {homes && <Sel id="rooms" label={t.roomsLabel} value={f.rooms} set={set('rooms')} all={t.roomsLabel} items={[3, 4, 5, 6].map(v => [String(v), tx(`${v} חדרים ומעלה`, `${v}+ rooms`)])}/>}
          <button type="button" className="btn h-fav h-mof" aria-expanded={more} aria-controls="pf-more" onClick={() => setMore(x => !x)}>{tx('סינון נוסף', 'More filters')}{inMore > 0 && ` (${inMore})`}</button>
          <button type="button" className="btn h-fav" aria-pressed={f.fav} onClick={() => set('fav')(!f.fav)}><Heart on={f.fav}/>{t.favorites}{favs.size > 0 && ` (${favs.size})`}</button>
          {on && <button type="button" className="h-clr" onClick={clear}>{t.clearFilters}</button>}
        </div>
        {more && <div className="h-mor" id="pf-more">
          <Sel show id="min" label={tx('מחיר מ־', 'Price from')} value={f.min} set={set('min')} all={tx('הכל', 'Any')} items={PRICES.map(v => [String(v), mil(v)])}/>
          {homes && <Sel show id="rto" label={tx('חדרים עד', 'Rooms up to')} value={f.roomsTo} set={set('roomsTo')} all={tx('הכל', 'Any')} items={[3, 4, 5, 6, 7].map(v => [String(v), rm(v)])}/>}
          <Sel show id="size" label={tx('שטח מ־', 'Size from')} value={f.size} set={set('size')} all={tx('הכל', 'Any')} items={[80, 100, 130, 160, 200, 300].map(v => [String(v), tx(`${v} מ״ר`, `${v} m²`)])}/>
          {feats.length > 0 && <fieldset><legend>{tx('חייב להיות', 'Must have')}</legend>{feats.map(([k, l]) => <label key={k}><input type="checkbox" checked={f.has.includes(k)} onChange={() => set('has')(f.has.includes(k) ? f.has.filter(x => x !== k) : [...f.has, k])}/><span>{l}</span></label>)}</fieldset>}
        </div>}
        <div className="h-tol">
          <p className="h-cnt" role="status">{shown.length === 1 ? tx('נכס אחד', '1 property') : tx(`${shown.length} נכסים`, `${shown.length} properties`)}</p>
          <Sel id="sort" label={t.sortLabel} value={f.sort} set={set('sort')} all={tx('הנבחרים שלנו', 'Our picks')} items={[['new', t.sortNewest], ['up', t.sortPriceAsc], ['down', t.sortPriceDesc], ['big', tx('שטח: מהגדול לקטן', 'Size: largest first')]]}/>
          <div className="h-vw" role="group" aria-label={tx('איך להציג', 'Show as')}>{[['cards', tx('כרטיסים', 'Cards')], ['list', tx('רשימה', 'List')], ['map', tx('מפה', 'Map')]].map(([k, l]) => <button key={k} type="button" aria-pressed={view === k} aria-label={l} title={l} onClick={() => setView(k)}><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d={VIEW[k]} fill="none" stroke="currentColor" strokeWidth="1.5"/></svg><span>{l}</span></button>)}</div>
        </div>
      </>}
      {!live.length && !unavailable && <div className="h-grid" aria-hidden="true">{[0, 1, 2, 3].map(k => <div key={k} className="pc sk"><div className="pc-i"/><div className="pc-t"/></div>)}</div>}
      {!live.length && unavailable && <div className="h-non"><p>{t.propsUnavailable}</p><button type="button" className="btn" onClick={() => window.location.reload()}>{t.propsRetry}</button></div>}
      {live.length > 0 && <div className={view === 'map' ? 'h-lm' : undefined}>
        {view === 'map' && <Suspense fallback={<div className="map sk"/>}><ListingsMap list={anywhere} city={f.city} onCity={set('city')}/></Suspense>}
        {shown.length > 0 ? <div className="h-grid" data-v={view === 'map' ? 'list' : view}>{cards}</div>
          : <div className="h-non"><p>{f.fav && !favs.size ? t.noFavs : t.noProperties}</p><button type="button" className="btn" onClick={clear}>{t.clearFilters}</button></div>}
      </div>}
      {shown.length > n && <div className="h-more"><button type="button" className="btn btn-p" onClick={() => setN(999)}>{tx(`עוד ${shown.length - n} נכסים`, `${shown.length - n} more`)}</button></div>}
      {live.length > 0 && <p className="h-al"><span>{tx('רוצים לדעת ראשונים?', 'Want to know first?')}</span><button type="button" className="go" onClick={alertMe}>{tx('עדכנו אותי כשנכנס נכס מתאים', 'Tell me when a match comes in')}<Ar/></button></p>}
      <div className="h-band"><div><h3>{bookText('bandTitle', lang)}</h3><p>{bookText('bandDesc', lang)}</p></div><Book src="properties_end" className="btn btn-g"/></div>
    </div></section>
  )
})
