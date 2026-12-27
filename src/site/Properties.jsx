// "הנכסים שלנו": category tabs, a row of filters, the cards. A card is a real link to the property's page (/p/<id>); a plain click opens
// the property over the site. The filters live here, so choosing one re-renders this section only.
import { memo, useMemo, useState } from 'react'
import { TR, sortByOrder, useFavs, toggleFav, thumbImg, imgFallback, bookText, fmtT, sqmPrice } from '../App.jsx'
import { CATS, cityLabel, typeLabel, isDone, isRental, priceNum, priceText, placeText, factLine, flags, photosOf } from '../../lib/prop-view.js'
import { Ar, Heart, useT } from './kit.jsx'
import { Book } from './Shell.jsx'
import { Hd } from './Sections.jsx'

const PAGE = typeof window !== 'undefined' && window.matchMedia?.('(max-width:820px)').matches ? 6 : 9
const PRICES = [2e6, 3e6, 4e6, 5e6, 7e6, 1e7, 1.5e7]
const created = p => Date.parse(p.createdAt || '') || Number(p.createdAt) || 0

export const Card = memo(function Card({ prop, onOpen, eager }) {
  const { lang, en, tx } = useT(), t = TR[lang] || TR.he, fav = useFavs().has(String(prop.id))
  const pics = useMemo(() => photosOf(prop).map(thumbImg), [prop]), [i, setI] = useState(0), [bad, setBad] = useState(false)
  const src = pics[i % (pics.length || 1)], sqm = prop.category && prop.category !== 'land' ? sqmPrice(prop).value : 0
  const open = e => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); onOpen(prop) }
  const go = d => { setBad(false); setI(x => (x + d + pics.length) % pics.length) }
  return (
    <article className={`pc${isDone(prop) ? ' done' : ''}`}>
      <div className="pc-i">
        {src && !bad ? <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" onError={e => { if (e.currentTarget.dataset.fellBack) setBad(true); else imgFallback(e) }}/> : <span className="pc-n">{tx('תמונות בקרוב', 'Photos coming soon')}</span>}
        <div className="pc-f">{flags(prop, lang).map(f => <span key={f}>{f}</span>)}</div>
        <button type="button" className="pc-b pc-h" aria-pressed={fav} aria-label={`${fav ? t.favRemove : t.favAdd}: ${prop.title}`} onClick={() => toggleFav(prop.id)}><Heart on={fav}/></button>
        {pics.length > 1 && <><button type="button" className="pc-b pc-p" aria-label={tx('התמונה הקודמת', 'Previous photo')} onClick={() => go(-1)}><span className="bk"><Ar/></span></button><button type="button" className="pc-b pc-x" aria-label={tx('התמונה הבאה', 'Next photo')} onClick={() => go(1)}><Ar/></button></>}
      </div>
      <div className="pc-t">
        <h3><a href={`/p/${prop.id}${en ? '?lang=en' : ''}`} onClick={open}>{prop.title}</a></h3>
        <p className="l">{[placeText(prop, lang), typeLabel(prop.type, lang)].filter(Boolean).join(' · ')}</p>
        <p className="x">{factLine(prop, lang).join(' · ')}</p>
        <div className="pc-r"><strong>{priceText(prop, lang)}</strong>{sqm > 0 && !isDone(prop) && <span>₪{sqm.toLocaleString('en-US')} {isRental(prop) ? tx('למ״ר לחודש', 'per m² a month') : t.perSqm}</span>}</div>
      </div>
    </article>
  )
})

const Sel = ({ label, value, set, all, items }) => <div className="f"><label className="sr" htmlFor={`pf-${label}`}>{label}</label><select id={`pf-${label}`} className={value ? 'on' : ''} value={value} onChange={e => set(e.target.value)}><option value="">{all}</option>{items.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>

export const Properties = memo(function Properties({ list, unavailable, onOpen }) {
  const { lang, tx } = useT(), t = TR[lang] || TR.he, favs = useFavs()
  const [f, setF] = useState({ cat: '', type: '', city: '', max: '', rooms: '', fav: false, sort: '' }), [n, setN] = useState(PAGE)
  const set = k => v => { setF(x => ({ ...x, [k]: v, ...(k === 'cat' ? { type: '' } : {}) })); setN(PAGE) }
  const live = useMemo(() => sortByOrder(list).filter(p => p.published !== false), [list])
  const inCat = f.cat ? live.filter(p => p.category === f.cat) : live
  const count = key => [...inCat.reduce((m, p) => { const k = String(p[key] || '').trim(); return k ? m.set(k, (m.get(k) || 0) + 1) : m }, new Map())].sort((a, b) => b[1] - a[1])
  const cities = count('location'), types = f.cat ? count('type') : []
  let shown = inCat.filter(p => (!f.type || p.type === f.type) && (!f.city || String(p.location || '').trim() === f.city) && (!f.max || (priceNum(p) && priceNum(p) <= +f.max)) && (!f.rooms || Number(p.rooms) >= +f.rooms) && (!f.fav || favs.has(String(p.id))))
  if (f.sort === 'new') shown = [...shown].sort((a, b) => created(b) - created(a))
  if (f.sort === 'up') shown = [...shown].sort((a, b) => (priceNum(a) || Infinity) - (priceNum(b) || Infinity))
  if (f.sort === 'down') shown = [...shown].sort((a, b) => priceNum(b) - priceNum(a))
  const on = f.type || f.city || f.max || f.rooms || f.fav || f.sort
  const clear = () => { setF(x => ({ cat: x.cat, type: '', city: '', max: '', rooms: '', fav: false, sort: '' })); setN(PAGE) }
  const mil = v => (lang === 'en' ? `Up to ₪${v / 1e6}M` : `עד ${v / 1e6} מיליון ₪`)
  return (
    <section id="properties" className="h-sec" aria-labelledby="prp-h"><div className="w">
      <Hd id="prp-h" lines={[t.propertiesH2]} badge={t.propertiesTitle} desc={t.propertiesDesc}/>
      {live.length > 0 && <>
        <div className="h-tabs" role="group" aria-label={tx('סוג נכס', 'Property type')}>{[['', t.allProperties, live.length], ...Object.entries(CATS).map(([k, v]) => [k, v[lang] || v.he, live.filter(p => p.category === k).length]).filter(x => x[2])].map(([k, l, c]) => <button key={k} type="button" aria-pressed={f.cat === k} onClick={() => set('cat')(k)}>{l}<i>{c}</i></button>)}</div>
        <div className="h-fil">
          {types.length > 1 && <Sel label={tx('סוג', 'Type')} value={f.type} set={set('type')} all={t.allTypes} items={types.map(([v]) => [v, typeLabel(v, lang)])}/>}
          {cities.length > 1 && <Sel label={t.cityLabel} value={f.city} set={set('city')} all={t.allCities} items={cities.map(([v, c]) => [v, `${cityLabel(v, lang)} (${c})`])}/>}
          <Sel label={t.maxPriceLabel} value={f.max} set={set('max')} all={tx('כל המחירים', 'Any price')} items={PRICES.map(v => [String(v), mil(v)])}/>
          {f.cat !== 'land' && f.cat !== 'commercial' && <Sel label={t.roomsLabel} value={f.rooms} set={set('rooms')} all={tx('כל מספר חדרים', 'Any rooms')} items={[3, 4, 5, 6].map(v => [String(v), tx(`${v} חדרים ומעלה`, `${v}+ rooms`)])}/>}
          <Sel label={t.sortLabel} value={f.sort} set={set('sort')} all={tx('הסדר שלנו', 'Our order')} items={[['new', t.sortNewest], ['up', t.sortPriceAsc], ['down', t.sortPriceDesc]]}/>
          <button type="button" className="btn h-fav" aria-pressed={f.fav} onClick={() => set('fav')(!f.fav)}><Heart on={f.fav}/>{t.favorites}{favs.size > 0 && ` (${favs.size})`}</button>
          {on && <button type="button" className="h-clr" onClick={clear}>{t.clearFilters}</button>}
          <span className="h-cnt" role="status">{fmtT(t.showingOf, { shown: Math.min(n, shown.length), total: shown.length })}</span>
        </div>
      </>}
      {!live.length && !unavailable && <div className="h-grid" aria-hidden="true">{[0, 1, 2].map(k => <div key={k} className="pc sk"><div className="pc-i"/><div className="pc-t"/></div>)}</div>}
      {!live.length && unavailable && <div className="h-non"><p>{t.propsUnavailable}</p><button type="button" className="btn" onClick={() => window.location.reload()}>{t.propsRetry}</button></div>}
      {live.length > 0 && !shown.length && <div className="h-non"><p>{f.fav && !favs.size ? t.noFavs : t.noProperties}</p><button type="button" className="btn" onClick={clear}>{t.clearFilters}</button></div>}
      {shown.length > 0 && <div className="h-grid">{shown.slice(0, n).map((p, i) => <Card key={p.id} prop={p} onOpen={onOpen} eager={i < 3}/>)}</div>}
      {shown.length > n && <div className="h-more"><button type="button" className="btn btn-p" onClick={() => setN(x => x + PAGE)}>{t.loadMoreProps}</button><button type="button" className="btn" onClick={() => setN(999)}>{fmtT(t.showAllProps, { total: shown.length })}</button></div>}
      <div className="h-band"><div><h3>{bookText('bandTitle', lang)}</h3><p>{bookText('bandDesc', lang)}</p></div><Book src="properties_end" className="btn btn-g"/></div>
    </div></section>
  )
})
