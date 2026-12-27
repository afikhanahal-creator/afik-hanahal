// A property, opened over the site: gallery, facts, description, plans, calculator, maps, similar properties; the price and the ways to reach
// the office stay beside it. The page at /p/<id> (lib/share-page.js) is the same design without JavaScript.
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { TR, OFFICE, ALL_AMENITIES, GovMapWidget, SectionBoundary, useFavs, toggleFav, cloudImg, imgFallback, propertyUrl, toMapsEmbed, getVideoThumbnail, optimizeVideoUrl, sqmPrice, sendLead, trackEvent, LIGHT_C } from '../App.jsx'
import { sqmBasisText } from '../../lib/price-sqm.js'
import { typeLabel, isRental, isDone, priceNum, priceText, placeText, iso, flags, photosOf } from '../../lib/prop-view.js'
import { Ar, X, Heart, useDialog, useT, waHref } from './kit.jsx'
import { Book } from './Shell.jsx'
import { Card } from './Properties.jsx'

const AMEN_EN = { elevator: 'Elevator', accessible: 'Wheelchair access', tornadoAC: 'Tornado A/C', airCon: 'Air conditioning', balcony: 'Balcony', storage: 'Storage room', parking: 'Parking', pool: 'Pool', garden: 'Garden', safeRoom: 'Safe room', furnished: 'Furnished', renovated: 'Renovated', solarBoiler: 'Solar water heater', bars: 'Window bars', kosher: 'Kosher kitchen', unit: 'Separate unit', doorman: 'Doorman', boiler: 'Electric boiler', cameras: 'Security cameras', alarm: 'Alarm', conferenceRoom: 'Meeting room', kitchenette: 'Kitchenette', openSpace: 'Open space', loadingDock: 'Loading dock', wifi: 'Fast internet', commRoom: 'Server room', mamak: 'Floor safe room' }
const num = v => Number(String(v ?? '').replace(/[^\d.]/g, '')) || 0
const absUrl = u => { const v = String(u || '').trim(); return !v ? '' : /^(https?:)?\/\//i.test(v) ? v : /^[\w-]+(\.[\w-]+)+/.test(v) ? `https://${v}` : '' }
const youtube = u => (/youtube\.com|youtu\.be/.test(u) ? u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^&\n?#]+)/)?.[1] || '' : '')
const videosOf = p => { const ok = u => typeof u === 'string' && u.length > 4 && !u.startsWith('blob:'), v = (p.videos || []).filter(x => ok(x?.url)); return ok(p.videoUrl) && !v.some(x => x.url === p.videoUrl) ? [...v, { url: p.videoUrl }] : v }

/** Photos and videos, big. A video's file is asked for only when the visitor presses play. */
function Viewer({ media, start, title, loop, onClose }) {
  const { tx, en } = useT(), ref = useDialog(onClose), [i, setI] = useState(start), [play, setPlay] = useState(false), x0 = useRef(null), strip = useRef(null)
  const go = d => { setPlay(false); setI(k => (k + d + media.length) % media.length) }
  useEffect(() => {
    const f = e => { if (e.target.closest?.('video,iframe')) return; if (e.key === 'ArrowLeft') go(en ? -1 : 1); if (e.key === 'ArrowRight') go(en ? 1 : -1) }
    document.addEventListener('keydown', f); return () => document.removeEventListener('keydown', f)
  }, [en]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { strip.current?.children[i]?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [i])
  const m = media[i], yt = m.video ? youtube(m.url) : ''
  return (
    <div className="vw" role="dialog" aria-modal="true" aria-label={tx(`תמונות: ${title}`, `Photos: ${title}`)} ref={ref} tabIndex={-1}
      onTouchStart={e => { x0.current = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null }}
      onTouchEnd={e => { if (!x0.current || media.length < 2 || (window.visualViewport?.scale || 1) > 1.05) return; const dx = e.changedTouches[0].clientX - x0.current[0], dy = e.changedTouches[0].clientY - x0.current[1]; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.3) go((dx > 0) === en ? -1 : 1) }}>
      <div className="vw-t"><span aria-live="polite"><bdi>{i + 1} / {media.length}</bdi></span><button type="button" className="xb" data-first aria-label={tx('סגירה', 'Close')} onClick={onClose}><X/></button></div>
      <div className="vw-s">
        {!m.video ? <img key={i} src={cloudImg(m.url, 1600)} alt={`${title}, ${i + 1}`} onError={imgFallback}/>
          : !play ? <button type="button" className="pl2" key={i} onClick={() => setPlay(true)}>{m.still && <img src={m.still} alt="" onError={imgFallback}/>}<span>{tx('הפעלת הסרטון', 'Play the video')}</span></button>
            : yt ? <iframe key={i} src={`https://www.youtube.com/embed/${yt}?autoplay=1&mute=1${loop ? `&loop=1&playlist=${yt}` : ''}`} title={title} allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"/>
              : <video key={i} src={optimizeVideoUrl(m.url)} poster={m.still || undefined} controls autoPlay playsInline loop={loop} preload="auto"/>}
        {media.length > 1 && <><button type="button" className="vw-b vw-p" aria-label={tx('הקודמת', 'Previous')} onClick={() => go(-1)}><Ar/></button><button type="button" className="vw-b vw-n" aria-label={tx('הבאה', 'Next')} onClick={() => go(1)}><Ar/></button></>}
      </div>
      <div className="vw-th" ref={strip}>{media.length > 1 && media.map((x, k) => <button key={k} type="button" aria-label={`${k + 1}`} aria-current={k === i || undefined} onClick={() => { setPlay(false); setI(k) }}>{(x.video ? x.still : x.url) && <img src={x.video ? x.still : cloudImg(x.url, 200)} alt="" loading="lazy"/>}</button>)}</div>
    </div>
  )
}

function Mortgage({ price }) {
  const { tx } = useT(), [own, setOwn] = useState(() => Math.round(price * 0.25 / 10000) * 10000), [years, setYears] = useState(25)
  const rate = 5.07, r = rate / 1200, m = years * 12, loan = Math.max(0, price - own), pay = Math.round(loan * r * (1 + r) ** m / ((1 + r) ** m - 1)), f = v => Math.round(v).toLocaleString('en-US')
  return (
    <div className="pw-mo"><div className="pw-mo-r">
      <label>{tx('הון עצמי', 'Your own money')} <b>{f(own)} ₪</b><input type="range" min={Math.round(price * 0.1)} max={Math.round(price * 0.8)} step="10000" value={own} onChange={e => setOwn(+e.target.value)}/></label>
      <label>{tx('שנים', 'Years')} <b>{years}</b><input type="range" min="5" max="30" value={years} onChange={e => setYears(+e.target.value)}/></label>
    </div><div className="pw-mo-o" aria-live="polite"><strong>{f(pay)} ₪</strong><span>{tx(`לחודש, הלוואה של ${f(loan)} ₪ בריבית ${rate}%. הערכה בלבד.`, `a month, on a loan of ₪${f(loan)} at ${rate}%. An estimate only.`)}</span></div></div>
  )
}

/** a plan: the name and the phone once, then the file */
function Pdf({ pdf, prop, i }) {
  const { lang, tx } = useT(), key = `pdf_lead_${prop.id}_${pdf.name}`
  const [open, setOpen] = useState(false), [done, setDone] = useState(() => { try { return !!localStorage.getItem(key) } catch { return false } }), [f, setF] = useState({ name: '', phone: '' }), [err, setErr] = useState('')
  const name = pdf.name || tx('מסמך PDF', 'PDF document')
  const submit = e => {
    e.preventDefault()
    if (f.name.trim().length < 2 || f.phone.replace(/\D/g, '').length < 9) { setErr(tx('כתבו שם ומספר טלפון מלא.', 'Please add your name and a full phone number.')); return }
    sendLead({ name: f.name.trim(), phone: f.phone, propTitle: prop.title || '', propLocation: prop.location || '', msg: `הורדת PDF: ${pdf.name}`, source: 'pdf_download', lang })
    try { localStorage.setItem(key, '1') } catch {}
    setDone(true); setOpen(false); window.open(pdf.url, '_blank', 'noopener')
  }
  if (done) return <a href={pdf.url} target="_blank" rel="noopener noreferrer"><b>{name}</b><Ar/></a>
  return (
    <div><b>{name}</b><button type="button" className="btn small" aria-expanded={open} onClick={() => setOpen(o => !o)}>{tx('הורדה', 'Download')}</button>
      {open && <form className="form" onSubmit={submit} noValidate><div className="row2">
        <div className="f"><label htmlFor={`pd${i}n`}>{tx('שם מלא', 'Full name')}</label><input id={`pd${i}n`} autoComplete="name" value={f.name} onChange={e => setF({ ...f, name: e.target.value })}/></div>
        <div className="f"><label htmlFor={`pd${i}p`}>{tx('טלפון', 'Phone')}</label><input id={`pd${i}p`} type="tel" dir="ltr" autoComplete="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })}/></div>
      </div><p className="fe" role="alert">{err}</p><button type="submit" className="btn btn-p">{tx('שליחה והורדה', 'Send and download')}</button></form>}
    </div>
  )
}

export function PropertyWindow({ prop, properties = [], onClose, onContact, onSelect, govmapToken }) {
  const { lang, en, tx } = useT(), t = TR[lang] || TR.he, ref = useDialog(onClose), fav = useFavs().has(String(prop.id))
  const [view, setView] = useState(-1), [copied, setCopied] = useState(false), [at, setAt] = useState(1)
  useLayoutEffect(() => { ref.current?.scrollTo({ top: 0, behavior: 'instant' }) }, [prop.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const photos = photosOf(prop), videos = videosOf(prop)
  const media = useMemo(() => [...photosOf(prop).map(url => ({ url })), ...videosOf(prop).map(v => ({ video: true, url: v.url, still: getVideoThumbnail(v.url, v.thumbnail) || (photosOf(prop)[0] ? cloudImg(photosOf(prop)[0], 1200) : '') }))], [prop])
  // on a wide screen five frames; a video always gets one of them
  const shown = photos.length > 4 && videos.length ? [...media.slice(0, 4), media[photos.length]] : media.slice(0, 5)
  const phone = typeof window !== 'undefined' && window.matchMedia?.('(max-width:900px)').matches
  const tiles = phone ? media : shown
  const rent = isRental(prop), sqm = sqmPrice(prop, { anyCategory: true }).value, price = priceNum(prop), done = isDone(prop)
  const m2 = v => (en ? `${v} m²` : `${v} מ״ר`), shekel = v => (en ? `₪${num(v).toLocaleString('en-US')}` : `${num(v).toLocaleString('en-US')} ₪`)
  const key = [[tx('חדרים', 'Rooms'), num(prop.rooms) && prop.rooms], [tx('מ״ר', 'm²'), num(prop.size) && prop.size], [tx('מ״ר מרפסת', 'm² balcony'), num(prop.balconySqm)], [tx('מ״ר מגרש', 'm² plot'), num(prop.plotSqm)], [tx('דונם', 'Dunams'), num(prop.dunams)], [tx('קומה', 'Floor'), prop.floor && `${prop.floor}${prop.totalFloors ? ` / ${prop.totalFloors}` : ''}`]].filter(x => x[1]).slice(0, 5)
  const facts = [
    [tx('סוג העסקה', 'Deal'), rent ? tx('השכרה', 'For rent') : tx('מכירה', 'For sale')], [tx('סוג הנכס', 'Type'), typeLabel(prop.type, lang)], [tx('מצב הנכס', 'Condition'), prop.condition], [tx('שטח בנוי', 'Built area'), num(prop.buildSqm || prop.size) && m2(prop.buildSqm || prop.size)],
    [tx('גינה', 'Garden'), num(prop.gardenSqm) && m2(prop.gardenSqm)], [tx('גג', 'Roof'), num(prop.roofSqm) && m2(prop.roofSqm)], [tx('קומות בבניין', 'Floors in the building'), prop.totalFloors], [tx('חניות', 'Parking spaces'), prop.parkingCount],
    [rent ? tx('שכירות למ״ר לחודש', 'Rent per m² a month') : tx('מחיר למ״ר', 'Price per m²'), sqm && shekel(sqm), sqm && num(prop.balconySqm) ? sqmBasisText(prop, lang) : ''], [tx('תאריך כניסה', 'Entry'), prop.entryDate], [tx('שנת בנייה', 'Built in'), prop.buildYear], [tx('כיוון', 'Facing'), prop.direction],
    [tx('ייעוד', 'Zoning'), prop.zoning], [tx('זכויות בנייה', 'Building rights'), prop.buildingRights], [tx('ארנונה לחודש', 'Municipal tax a month'), num(prop.propertyTax) && shekel(prop.propertyTax)], [tx('ועד בית לחודש', 'Building fee a month'), num(prop.houseCommittee) && shekel(prop.houseCommittee)],
  ].filter(x => x[1])
  const amen = prop.category === 'land' ? [] : ALL_AMENITIES.filter(a => prop[a.key])
  const maps = absUrl(prop.mapsUrl), embed = toMapsEmbed(maps), landing = absUrl(prop.landingPageUrl)
  const place = [placeText(prop, lang), !prop.hideAddress && iso(prop.street, lang)].filter(Boolean).join(', '), url = propertyUrl(prop), text = `${prop.title}, ${placeText(prop, lang)}`
  const copy = () => navigator.clipboard?.writeText(`${text}\n${url}`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2200) }).catch(() => {})
  const share = ch => { trackEvent('share_property', { id: prop.id, title: prop.title, ...(ch ? { channel: ch } : {}) }); if (navigator.share && !ch) navigator.share({ title: prop.title, text, url }).catch(() => {}); else copy() }
  const others = properties.filter(p => p.published !== false && !isDone(p) && String(p.id) !== String(prop.id))
  const similar = [...others.filter(p => p.category === prop.category), ...others.filter(p => p.category !== prop.category)].slice(0, 3)
  const wa = waHref(tx(`שלום, אשמח לפרטים על ${text}\n${url}`, `Hello, I would like details about ${text}\n${url}`)), waOn = () => trackEvent('whatsapp_click', { src: 'property', id: prop.id })
  const say = tx('השאירו פרטים', 'Leave your details')
  return <>
    <div className="pw" role="dialog" aria-modal="true" aria-labelledby="pw-h" ref={ref} tabIndex={-1}>
      <div className="pw-top"><div className="w">
        <button type="button" className="go" onClick={onClose}><Ar/>{tx('חזרה לנכסים', 'Back to the listings')}</button><b aria-hidden="true">{prop.title}</b>
        <button type="button" className="ib" aria-pressed={fav} aria-label={fav ? t.favRemove : t.favAdd} onClick={() => toggleFav(prop.id)}><Heart on={fav}/></button>
        <button type="button" className="ib" aria-label={tx('סגירה', 'Close')} onClick={onClose}><X/></button>
      </div></div>
      {tiles.length ? <div className="pw-gw"><div className="pw-g" data-n={Math.min(5, tiles.length)} onScroll={phone ? e => setAt(Math.round(Math.abs(e.currentTarget.scrollLeft) / e.currentTarget.clientWidth) + 1) : undefined}>
        {tiles.map((m, i) => <button key={i} type="button" className={m.video ? 'v' : ''} aria-label={m.video ? tx('הפעלת הסרטון', 'Play the video') : tx(`תמונה ${i + 1}, הגדלה`, `Photo ${i + 1}, enlarge`)} onClick={() => setView(media.indexOf(m))}>{(m.video ? m.still : m.url) && <img src={m.video ? m.still : cloudImg(m.url, i ? 600 : 1200)} alt="" loading={i > 1 ? 'lazy' : 'eager'} onError={imgFallback}/>}</button>)}
        </div>{media.length > shown.length && <button type="button" className="btn pw-all" onClick={() => setView(0)}>{tx(`כל ${media.length} התמונות`, `All ${media.length} photos`)}</button>}{phone && media.length > 1 && <span className="pw-ct"><bdi>{at} / {media.length}</bdi></span>}</div>
        : <div className="pw-0">{tx('תמונות בקרוב', 'Photos coming soon')}</div>}
      <div className="w pw-m">
        <div>
          <p className="pw-kd">{flags(prop, lang).map(f => <b key={f}>{f}</b>)}<span>{prop.type ? `${typeLabel(prop.type, lang)}, ` : ""}{rent ? tx('להשכרה', 'for rent') : tx('למכירה', 'for sale')}</span></p>
          <h1 id="pw-h">{prop.title}</h1><p className="pw-pl">{place}</p>
          {key.length > 0 && <dl className="pw-k">{key.map(([l, v]) => <div key={l}><dt>{l}</dt><dd><bdi>{v}</bdi></dd></div>)}</dl>}
          {prop.description && <section className="pw-s"><h2>{tx('על הנכס', 'About the property')}</h2><div className="pw-d" dir="auto">{prop.description}</div></section>}
          <section className="pw-s"><h2>{tx('הפרטים', 'The details')}</h2><dl className="pw-f">{facts.map(([l, v, note]) => <div key={l}><dt>{l}</dt><dd>{v}{note && <small>{note}</small>}</dd></div>)}</dl></section>
          {amen.length > 0 && <section className="pw-s"><h2>{tx('מה יש כאן', 'What it has')}</h2><ul className="pw-a">{amen.map(a => <li key={a.key}>{en ? AMEN_EN[a.key] || a.label : a.label}</li>)}</ul></section>}
          {(prop.pdfs?.length > 0 || landing) && <section className="pw-s"><h2>{tx('תוכניות ומסמכים', 'Plans and documents')}</h2><div className="pw-x">{landing && <a href={landing} target="_blank" rel="noopener noreferrer"><b>{tx('עמוד הפרויקט', 'The project page')}</b><Ar/></a>}{(prop.pdfs || []).map((p, i) => <Pdf key={i} pdf={p} prop={prop} i={i}/>)}</div></section>}
          {price > 0 && !rent && !done && prop.category !== 'land' && <section className="pw-s"><h2>{tx('כמה זה לחודש במשכנתה?', 'What would the mortgage cost a month?')}</h2><Mortgage price={price}/></section>}
          {(embed || maps || prop.gush) && <section className="pw-s"><h2>{tx('איפה זה', 'Where it is')}</h2>
            {embed && <div className="pw-map"><iframe src={embed} title={tx('מיקום הנכס', 'Property location')} loading="lazy" allowFullScreen referrerPolicy="no-referrer-when-downgrade"/></div>}
            {maps && <p className="pw-ml"><a className="go" href={maps} target="_blank" rel="noopener noreferrer">{tx('פתיחה במפות Google', 'Open in Google Maps')}</a></p>}
            {prop.gush && <><p className="pw-gh">{tx('גוש', 'Block')} {prop.gush}{prop.helka && <>, {tx('חלקה', 'parcel')} {prop.helka}</>}{prop.subHelka && <>, {tx('תת חלקה', 'sub-parcel')} {prop.subHelka}</>}</p><SectionBoundary fallback={<p>{t.mapUnavailable}</p>}><Suspense fallback={<div className="pw-0" role="status">{tx('טוען מפה…', 'Loading the map…')}</div>}><GovMapWidget gush={prop.gush} helka={prop.helka} subHelka={prop.subHelka} token={govmapToken} C={LIGHT_C} isDark={false}/></Suspense></SectionBoundary></>}
          </section>}
        </div>
        <aside className="pw-side" aria-label={tx('מחיר ויצירת קשר', 'Price and contact')}>
          {prop.logo && <img className="pw-lg" src={cloudImg(prop.logo, 600)} alt={tx('לוגו הפרויקט', 'Project logo')} onError={imgFallback}/>}
          <div className="pw-pr">{priceText(prop, lang)}</div>
          {prop.priceNegotiable && !done && <p>{tx('המחיר נתון למשא ומתן', 'The price is negotiable')}</p>}
          {done && <p>{tx('הנכס כבר לא פנוי. נשמח להציע לכם נכסים דומים.', 'This property is no longer available. We will gladly offer similar ones.')}</p>}
          <button type="button" className="btn btn-g hm" onClick={() => onContact(prop)}>{say}</button><a className="btn hm" href={wa} target="_blank" rel="noopener noreferrer" onClick={waOn}>{tx('לשאול בוואטסאפ', 'Ask on WhatsApp')}</a><a className="btn hm" href="tel:+972559811814" onClick={() => trackEvent('phone_click', { src: 'property', id: prop.id })}><bdi dir="ltr">{OFFICE.phone}</bdi></a>
          <div className="pw-sh"><Book src={`prop-${prop.id}`}/><button type="button" onClick={() => share()}>{t.shareProp}</button><button type="button" onClick={() => share('copy')} aria-live="polite">{copied ? t.linkCopied : t.copyLink}</button></div>
        </aside>
      </div>
      {similar.length > 0 && <div className="pw-sim"><div className="w"><h2>{tx('עוד נכסים שכדאי לראות', 'More properties to see')}</h2><div className="h-grid">{similar.map(p => <Card key={p.id} prop={p} onOpen={onSelect}/>)}</div></div></div>}
      <div className="pw-bar"><a className="btn" href={wa} target="_blank" rel="noopener noreferrer" onClick={waOn}>{tx('וואטסאפ', 'WhatsApp')}</a><button type="button" className="btn btn-g" onClick={() => onContact(prop)}>{say}</button></div>
    </div>
    {view >= 0 && <Viewer media={media} start={view} title={prop.title} loop={!!prop.videoAutoplay} onClose={() => setView(-1)}/>}
  </>
}
