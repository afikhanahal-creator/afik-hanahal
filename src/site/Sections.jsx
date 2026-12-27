// The homepage's sections (all but the listings: Properties.jsx), in page order. Every text comes from content/home.json through TR /
// HOME in App.jsx, so the admin's content editor and its live preview keep working. Styles: lib/app-style.js.
import { memo, useEffect, useState } from 'react'
import { TR, HOME, OFFICE, SERVICES, PROCESS_STEPS, TESTIMONIALS_DATA, FAQS, TYPEWRITER_HE, TYPEWRITER_EN, hubHref, bookText, useMotionPaused, useRotatingNews, useOGImage, cloudImg, imgFallback, trackEvent } from '../App.jsx'
import { areaMap } from '../../lib/area-map.js'
import { factLine, placeText, priceText, photosOf } from '../../lib/prop-view.js'
import { Ar, LeadForm, useT } from './kit.jsx'
import { Book, Wa } from './Shell.jsx'

const pick = (o, k, en) => (en && o[`en_${k}`]) || o[k]
/** a section's head: the headline on one side, "badge. sentence" on the other */
export const Hd = ({ id, lines, badge, desc, children }) => (
  <div className="h-hd"><h2 id={id}>{lines.filter(Boolean).map((l, i) => <span key={i}>{l}</span>)}</h2><div><p>{badge && <b>{badge}. </b>}{desc}</p>{children}</div></div>
)

/** One line that changes every few seconds; stands still when motion is off (system setting / accessibility menu). */
function Rotator({ items }) {
  const [i, setI] = useState(0), paused = useMotionPaused()
  useEffect(() => {
    if (paused || items.length < 2) { setI(0); return }
    const t = setInterval(() => { if (!document.hidden) setI(x => (x + 1) % items.length) }, 3600)
    return () => clearInterval(t)
  }, [paused, items.length])
  return <p className="h-rot"><span className="sr">{items.join(' · ')}</span>{items.map((x, k) => <span key={x} aria-hidden="true" className={k === i ? 'on' : ''}>{x}</span>)}</p>
}

export const Hero = memo(function Hero({ prop, stats, navClick, openCalc, onContact, onOpen }) {
  const { lang, en, tx } = useT(), t = TR[lang] || TR.he
  const [lead, ...rest] = String(t.heroDesc || '').split(' | ')
  const photo = prop && photosOf(prop)[0]
  const open = e => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); onOpen(prop) }
  return (
    <section id="home" className="h-hero" aria-labelledby="hero-h">
      <div className="h-hero-w"><div className="w h-hero-g">
        <div className="h-hero-t">
          <h1 id="hero-h"><span>{t.heroH1line1}</span> <span>{t.heroH1line2}</span></h1>
          <Rotator items={[t.heroBadge, ...(en ? TYPEWRITER_EN : TYPEWRITER_HE)].filter(Boolean)}/>
          <p className="st">{rest.length ? <><b>{lead}.</b> {rest.join(' ')}</> : lead}</p>
          <div className="h-cta"><a className="btn btn-g" href="#properties" onClick={navClick('properties')}>{t.heroCTA1}<Ar/></a><button type="button" className="btn" onClick={() => onContact()}>{t.heroCTA2}</button></div>
          <div className="h-lnk"><Book src="hero" className="go">{bookText('cta', lang)}</Book><button type="button" className="go" onClick={openCalc}>{t.heroCTA3}</button></div>
        </div>
      </div>
      {prop
        ? <a className="h-feat" href={`/p/${prop.id}${en ? '?lang=en' : ''}`} onClick={open} aria-label={`${prop.title}, ${priceText(prop, lang)}`}>
            <img src={cloudImg(photo, 1200)} alt="" fetchPriority="high" onError={imgFallback}/>
            <span className="h-cap"><b>{prop.title}</b><span>{[placeText(prop, lang), ...factLine(prop, lang, 2)].filter(Boolean).join(' · ')}</span><strong>{priceText(prop, lang)}</strong><Ar/></span>
          </a>
        : <div className="h-feat" aria-hidden="true"><img src="/img/hod-hasharon.webp" alt=""/></div>}</div>
      <div className="h-stw"><dl className="w h-st" aria-label={tx('אפיק הנחל במספרים', 'Afik Hanahal in numbers')}>{stats.map(s => <div key={s.key || s.label}><dt>{pick(s, 'label', en)}</dt><dd>{Number(s.value).toLocaleString('en-US')}{s.suffix}</dd></div>)}</dl></div>
    </section>
  )
})

const MAP_COPY = { he: { map: 'מפה סכמטית', sea: 'הים התיכון', km: 'ק״מ' }, en: { map: 'Sketch map', sea: 'Mediterranean', km: 'km' } }
export const LandHub = memo(function LandHub() {
  const { lang, en } = useT(), h = HOME.landHub
  if (!h?.links?.length) return null
  const v = x => (x ? (en ? x.en : x.he) : '')
  const cols = [['area', h.areasTitle], ['service', h.servicesTitle], ['guide', h.guidesTitle]].map(([g, title]) => [g, title, h.links.filter(l => l.group === g)]).filter(c => c[2].length)
  const map = areaMap('hub', { lang, href: s => hubHref(lang, `areas/${s}`), copy: MAP_COPY[lang], title: en ? 'Sketch map of the Sharon' : 'מפה סכמטית של השרון' })
  return (
    <section id="land" className="h-sec" aria-labelledby="land-h"><div className="w">
      <Hd id="land-h" lines={[v(h.title)]} badge={v(h.badge)} desc={v(h.desc)}/>
      <div className="h-land"><div className="h-map" dangerouslySetInnerHTML={{ __html: map }}/>
        <div className="h-cols">{cols.map(([g, title, links]) => <nav key={g} aria-label={v(title)}><h3>{v(title)}</h3><ul>{links.map(l => <li key={l.path}><a href={hubHref(lang, l.path)}>{v(l.label)}<Ar/></a></li>)}</ul></nav>)}</div>
      </div>
    </div></section>
  )
})

export const Services = memo(function Services({ onContact }) {
  const { lang, en } = useT(), t = TR[lang] || TR.he
  return (
    <section id="services" className="h-sec h-t2" aria-labelledby="srv-h"><div className="w">
      <Hd id="srv-h" lines={[t.servicesH1line1, t.servicesH1line2]} badge={t.servicesBadge} desc={t.servicesDesc}/>
      <ul className="h-svc">{SERVICES.map(s => <li key={s.title}><h3>{pick(s, 'title', en)}</h3><p>{pick(s, 'desc', en)}</p></li>)}</ul>
    </div>
      <div className="h-green"><div className="w"><div><h3>{t.haveProperty}</h3><p>{t.propertyDesc}</p></div><button type="button" className="btn btn-p" onClick={() => onContact()}>{t.contactUsBtn.replace(/\s*[←→]\s*$/, '')}<Ar/></button></div></div>
    </section>
  )
})

export const Process = memo(function Process() {
  const { lang, en } = useT(), t = TR[lang] || TR.he
  return (
    <section id="process" className="h-sec h-per" aria-labelledby="prc-h"><div className="w">
      <Hd id="prc-h" lines={[t.processH1]} badge={t.processBadge} desc={t.processDesc}/>
      <ol className="h-steps">{PROCESS_STEPS.map(s => <li key={s.num}><h3>{pick(s, 'title', en)}</h3><p>{pick(s, 'desc', en)}</p></li>)}</ol>
      <div className="h-rdy"><b>{t.processReadyTitle}</b><span>{t.processReadyDesc}</span><Book src="process" className="btn btn-p"/></div>
    </div></section>
  )
})

export const Ceo = memo(function Ceo() {
  const { lang, tx } = useT(), t = TR[lang] || TR.he
  return (
    <section id="ceo" className="h-ceo" aria-labelledby="ceo-h">
      <div className="h-ceo-p"><img src={HOME.ceo.photo || '/img/ceo.webp'} alt={t.ceoName} width="900" height="900" loading="lazy" decoding="async"/></div>
      <div className="h-ceo-t">
        <h2 id="ceo-h" className="h-h2">{t.ceoH2}</h2>
        <blockquote>{t.ceoOpeningQuotePre} <mark>{t.ceoOpeningQuoteHighlight}</mark> {t.ceoOpeningQuotePost}</blockquote>
        <div className="h-ceo-b">{t.ceoParagraphs.map((p, i) => <p key={i}>{p}</p>)}</div>
        <div className="h-sig"><img src="/img/signature.webp" alt="" loading="lazy" width="150" height="100"/><div><b>{t.ceoName}</b><span>{t.ceoRole}</span></div><Book src="ceo" className="go">{tx('לדבר עם המשרד', 'Talk to the office')}<Ar/></Book></div>
      </div>
    </section>
  )
})

const TOWN = { 'הרצליה': ['herzliya', '/img/herzliya.webp'], 'כפר סבא': ['kfar-saba', '/img/kfar-saba.webp'], 'רעננה': ['raanana', '/img/raanana.webp'], 'הוד השרון': ['hod-hasharon', '/img/hod-hasharon.webp'] }
export const Story = memo(function Story({ sharonData, onContact }) {
  const { lang, en } = useT(), t = TR[lang] || TR.he
  return (
    <section id="story" className="h-sec h-sand" aria-labelledby="sto-h"><div className="w">
      <Hd id="sto-h" lines={[t.storyH1line1, t.storyH1line2]} badge={t.storyBadge} desc={t.storyDesc}/>
      <div className="h-sto"><div className="h-tw-w"><h3 className="h-sub">{t.sharonExclusive}</h3>
        <div className="h-tw">{sharonData.map(h => {
          const [slug, img] = TOWN[String(h.city).trim()] || [], name = pick(h, 'city', en)
          const inner = <><span className="im">{img && <img src={img} alt="" loading="lazy" decoding="async"/>}</span><b>{name}</b><small>{h.count} {pick(h, 'type', en)}</small></>
          return slug ? <a key={h.city} href={hubHref(lang, `areas/${slug}`)}>{inner}</a> : <div key={h.city}>{inner}</div>
        })}</div></div>
        <div><div className="h-sto-b">{t.storyParas.map((p, i) => <p key={i}>{p}</p>)}</div>
          <blockquote>{t.storyBlockquote}</blockquote>
          <button type="button" className="btn btn-p h-own" onClick={() => onContact()}>{t.storyContactBtn}</button></div>
      </div>
      <ul className="h-fea">{[...t.storyFeatures, { title: t.nationwideTitle, desc: t.nationwideDesc }].map(f => <li key={f.title}><b>{f.title}</b><span>{f.desc}</span></li>)}</ul>
    </div></section>
  )
})

export const Reviews = memo(function Reviews() {
  const { lang, en, tx } = useT(), t = TR[lang] || TR.he, [i, setI] = useState(0)
  const r = TESTIMONIALS_DATA[i] || TESTIMONIALS_DATA[0]
  if (!r) return null
  const by = x => [pick(x, 'designation', en), pick(x, 'firm', en)].filter(Boolean).join(', ')
  return (
    <section id="testimonials" className="h-sec h-per" aria-labelledby="rev-h"><div className="w">
      <Hd id="rev-h" lines={[t.testimonialsH2]} badge={t.testimonialsBadge} desc={t.testimonialsDesc}/>
      <div className="h-rv">
        <ul className="h-rv-n" aria-label={tx('בחירת לקוח', 'Choose a client')}>{TESTIMONIALS_DATA.map((x, k) => <li key={x.name}><button type="button" aria-pressed={k === i} onClick={() => setI(k)}><b>{pick(x, 'name', en)}</b><span>{by(x)}</span></button></li>)}</ul>
        <figure aria-live="polite"><blockquote key={`q${i}`}><p>{pick(r, 'quote', en)}</p></blockquote>{r.src && <div className="ph" key={`p${i}`}><img src={r.src} alt={pick(r, 'name', en)} loading="lazy" decoding="async" style={{ objectPosition: r.imgPos || '50% 0' }}/></div>}<figcaption>{pick(r, 'name', en)}</figcaption></figure>
      </div>
    </div></section>
  )
})

export function NewsItem({ a, i }) {
  const { lang } = useT(), [bad, setBad] = useState(false)
  const og = useOGImage(a.link || a.url, !!a.image, i * 400), src = !bad && (a.image || og)
  const day = a.date instanceof Date && a.date.getTime() > 0 ? a.date.toLocaleDateString(lang === 'en' ? 'en-GB' : 'he-IL', { day: 'numeric', month: 'long' }) : ''
  return <a href={a.link} target="_blank" rel="noopener noreferrer"><span className="im">{src && <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)}/>}</span><small>{[a.source, day].filter(Boolean).join(' · ')}</small><b lang="he" dir="auto">{a.title}</b></a>
}
export const News = memo(function News({ onArchive }) {
  const { lang } = useT(), t = TR[lang] || TR.he, { articles, loading, error, reload } = useRotatingNews()
  return (
    <section id="news" className="h-sec" aria-labelledby="new-h"><div className="w">
      <div className="h-hd"><h2 id="new-h">{t.newsH2}</h2><div><button type="button" className="btn" onClick={onArchive}>{t.newsArchiveBtn}</button></div></div>
      {loading && <div className="h-nw" aria-hidden="true">{[0, 1, 2, 3].map(k => <div key={k} className="sk"><span className="im"/></div>)}</div>}
      {error && !loading && <div className="h-non"><p>{t.newsErrorMsg}. {t.newsErrorSub}.</p><button type="button" className="btn" onClick={reload}>{t.newsRetry}</button></div>}
      {!loading && !error && articles.length > 0 && <><div className="h-nw">{articles.map((a, i) => <NewsItem key={a.id} a={a} i={i}/>)}</div><p className="h-fine">{t.newsDisclaimer}</p></>}
    </div></section>
  )
})

export const Faq = memo(function Faq() {
  const { lang, en } = useT(), t = TR[lang] || TR.he
  return (
    <section id="faq" className="h-sec h-t2" aria-labelledby="faq-h"><div className="w h-qa">
      <div className="h-qa-t"><h2 id="faq-h" className="h-h2">{t.faqH2}</h2><p>{t.faqDesc}</p><Book src="faq" className="btn btn-p"/></div>
      <div className="faq">{FAQS.map((f, i) => <details key={f.q} open={i === 0 || undefined}><summary>{pick(f, 'q', en)}</summary><div className="a">{en ? f.en_a || f.a : f.a}</div></details>)}</div>
    </div></section>
  )
})

export const About = memo(function About() {
  const { lang } = useT(), t = TR[lang] || TR.he
  return (
    <section id="about" className="h-sec" aria-labelledby="abt-h"><div className="w">
      <div className="h-ab"><h2 id="abt-h" className="h-h2">{t.aboutH2}</h2><p>{t.aboutDesc}</p></div>
      <ul className="h-pts">{t.aboutPoints.map(p => <li key={p}>{p}</li>)}</ul>
    </div></section>
  )
})

export const Contact = memo(function Contact() {
  const { lang, tx } = useT(), t = TR[lang] || TR.he
  return (
    <section id="contact" className="ask h-ask" aria-labelledby="con-h"><div className="ask-g">
      <div className="cta"><h2 id="con-h">{t.talkToUs}</h2><p>{bookText('bandDesc', lang)}</p>
        <LeadForm id="c"/>
        <div className="h-of"><div><a className="t" href="tel:+972559811814" onClick={() => trackEvent('phone_click', { src: 'contact' })}><bdi dir="ltr">{OFFICE.phone}</bdi></a><Wa src="contact">{tx('לכתוב בוואטסאפ', 'Write on WhatsApp')}</Wa><a href={'mailto:' + OFFICE.email}>{OFFICE.email}</a></div><div><span>{t.sunToThurs}</span><span>{t.friday}</span><span>{t.areaServed}</span></div></div>
      </div>
      <div className="who" aria-hidden="true"><img src="/img/booking-portrait-2.webp" alt="" width="900" height="874" loading="lazy" decoding="async"/></div>
    </div></section>
  )
})

export const Playlist = memo(function Playlist() {
  const { en } = useT(), p = HOME.playlist
  if (!p || p.visible === false) return null
  const v = x => (en ? x.en : x.he)
  return <section id="playlist" aria-labelledby="ply-h"><div className="w h-pl"><div><h2 id="ply-h">{v(p.title)}</h2><p>{v(p.desc)}</p></div><iframe src={p.url} title={v(p.label)} loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"/></div></section>
})
