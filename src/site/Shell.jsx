// The site's frame: the header of the content pages, the bar that comes in once it is gone, the menu, the footer, the phone's foot bar and
// the contact window. Section links are real addresses (lib/site-routes.js); a plain click scrolls (navClick in App.jsx).
import { memo, useEffect, useRef, useState } from 'react'
import { TR, OFFICE, NAV_LINKS, HUB_LINKS, LAND_LINKS, hubHref, bookHref, bookText, trackEvent } from '../App.jsx'
import { sectionPath } from '../../lib/site-routes.js'
import { factLine, placeText, priceText } from '../../lib/prop-view.js'
import { Ar, X, LeadForm, useDialog, useT, waHref } from './kit.jsx'

const LOGO = '/img/logo-afik-hanachal.svg'
const BAR = ['services', 'areas', 'guides', 'glossary', 'company']   // the hubs of the top bar; everything is in the menu
const tel = 'tel:+972559811814'
const PROJECTS = [['605-Havatzelet-HaSharon-Netanya', 'מגרש 605, חבצלת השרון', 'Plot 605, Havatzelet HaSharon'], ['Isaacson-Medical-Center-Hod-HaSharon', 'מרכז רפואי איזקסון', 'Isaacson Medical Center']]
const Book = ({ src, className, children }) => { const { lang } = useT(); return <a href={bookHref(src, lang)} className={className} onClick={() => trackEvent('booking_click', { src })}>{children || bookText('cta', lang)}</a> }
const Wa = ({ src, className, children }) => <a href={waHref()} target="_blank" rel="noopener noreferrer" className={className} onClick={() => trackEvent('whatsapp_click', { src })}>{children}</a>
export { Book, Wa }

function Nav({ navClick, bar }) {
  const { lang } = useT(), t = TR[lang] || TR.he
  return <nav className="main" aria-label={(lang === 'en' ? 'Main' : 'ראשי') + (bar ? (lang === 'en' ? ', top bar' : ', סרגל עליון') : '')}><a href={sectionPath('properties', lang)} onClick={navClick('properties')}>{t.nav.properties}</a>{HUB_LINKS.filter(([h]) => BAR.includes(h)).map(([h, k]) => <a key={h} href={hubHref(lang, h)}>{t[k]}</a>)}</nav>
}
const Lang = ({ setLang }) => { const { en } = useT(); return <button type="button" className="btn small" lang={en ? 'he' : 'en'} aria-label={en ? 'עברית' : 'English'} onClick={() => setLang(en ? 'he' : 'en')}>{en ? 'עב' : 'EN'}</button> }

export const Header = memo(function Header({ navClick, setLang, openMenu }) {
  const { lang, tx } = useT(), bar = useRef(null)
  const alt = tx('אפיק הנחל – ייזום שיווק ותיווך', 'Afik Hanahal – Real Estate')
  // the slim bar comes in when the header has scrolled away: a class on the element, so scrolling never re-renders the page
  useEffect(() => {
    let raf = 0, was = null
    const go = () => { raf = 0; const on = window.scrollY > 420; if (on !== was) { was = on; bar.current?.classList.toggle('on', on) } }
    const f = () => { if (!raf) raf = requestAnimationFrame(go) }
    go(); window.addEventListener('scroll', f, { passive: true })
    return () => { window.removeEventListener('scroll', f); cancelAnimationFrame(raf) }
  }, [])
  const tools = src => <div className="topcta"><Lang setLang={setLang}/><Wa src={src} className="btn btn-wa small">{tx('וואטסאפ', 'WhatsApp')}</Wa><button type="button" className="btn small h-mb" aria-haspopup="dialog" aria-label={tx('תפריט', 'Menu')} onClick={openMenu}><i/><span>{tx('תפריט', 'Menu')}</span></button></div>
  const brand = <a className="brand" href={sectionPath('home', lang)} onClick={navClick('home')}><img src={LOGO} alt={alt} width="96" height="92"/></a>
  return <>
    <header className="top"><div className="w topbar">{brand}<Nav navClick={navClick}/>{tools('header')}</div></header>
    <div className="h-bar" ref={bar} role="region" aria-label={tx('סרגל עליון', 'Top bar')}><div className="w">{brand}<Nav navClick={navClick} bar/>{tools('bar')}</div></div>
  </>
})

export function Menu({ onClose, navClick, openCalc }) {
  const { lang, tx } = useT(), t = TR[lang] || TR.he, ref = useDialog(onClose)
  return (
    <div className="h-menu" role="dialog" aria-modal="true" aria-label={tx('תפריט האתר', 'Site menu')} ref={ref} tabIndex={-1}>
      <div className="w topbar"><a className="brand" href={sectionPath('home', lang)} onClick={navClick('home')}><img src={LOGO} alt={tx('אפיק הנחל, לראש העמוד', 'Afik Hanahal, back to top')} width="96" height="92"/></a><button type="button" className="btn small" onClick={onClose} data-first><X/>{tx('סגירה', 'Close')}</button></div>
      <div className="w h-mg">
        <nav aria-label={t.quickNav}><h2>{tx('בעמוד הזה', 'On this page')}</h2><div className="h-big">{NAV_LINKS.filter(n => n.id !== 'home').map(({ id }) => <a key={id} href={sectionPath(id, lang)} onClick={navClick(id)}>{t.nav[id]}<Ar/></a>)}</div></nav>
        <nav aria-label={t.knowledge}><h2>{t.knowledge}</h2><ul className="h-sm">{HUB_LINKS.map(([h, k]) => <li key={h}><a href={hubHref(lang, h)}>{t[k]}</a></li>)}<li><button type="button" onClick={openCalc}>{t.heroCTA3}</button></li></ul></nav>
        <div><h2>{t.talkToUs}</h2><ul className="h-sm"><li><a className="h-tel" href={tel} onClick={() => trackEvent('phone_click', { src: 'menu' })}>{OFFICE.phone}</a></li><li><Wa src="menu">{t.waTitle}</Wa></li><li><Book src="mobile_menu"/></li><li><a href={'mailto:' + OFFICE.email}>{OFFICE.email}</a></li><li><a href={OFFICE.facebook} target="_blank" rel="noopener noreferrer">{tx('פייסבוק', 'Facebook')}</a></li><li><a href={OFFICE.instagram} target="_blank" rel="noopener noreferrer">{tx('אינסטגרם', 'Instagram')}</a></li></ul></div>
      </div>
    </div>
  )
}

export const Footer = memo(function Footer({ navClick, onPrivacy, onContact, onLock }) {
  const { lang, tx } = useT(), t = TR[lang] || TR.he, pre = lang === 'en' ? 'en/' : ''
  return (
    <footer className="site"><div className="w">
      <div className="fgrid">
        <div><img src={LOGO} alt="" width="100" height="96" loading="lazy"/><a className="tel" href={tel} onClick={() => trackEvent('phone_click', { src: 'footer' })}>{OFFICE.phone}</a><Wa src="footer">{t.waTitle}</Wa><a href={'mailto:' + OFFICE.email}>{OFFICE.email}</a><Book src="footer"/><button type="button" onClick={() => onContact()}>{t.sendMsg}</button><div style={{ marginTop: 14 }}>{t.footerDesc}</div><div style={{ marginTop: 10 }}>{t.sunToThurs}</div><div>{t.friday}</div></div>
        <div><h3>{t.quickNav}</h3>{NAV_LINKS.map(({ id }) => <a key={id} href={sectionPath(id, lang)} onClick={navClick(id)}>{t.nav[id]}</a>)}</div>
        <div><h3>{t.landTitle}</h3>{LAND_LINKS.map(([p, k]) => <a key={p} href={hubHref(lang, p)}>{t[k]}</a>)}</div>
        <div><h3>{t.knowledge}</h3>{HUB_LINKS.map(([h, k]) => <a key={h} href={hubHref(lang, h)}>{t[k]}</a>)}<a href={hubHref(lang, 'sitemap')}>{tx('מפת האתר', 'All pages')}</a></div>
        <div><h3>{tx('פרויקטים', 'Projects')}</h3>{PROJECTS.map(([p, he, en]) => <a key={p} href={`/${p}/${pre}`}>{tx(he, en)}</a>)}<a href={OFFICE.facebook} target="_blank" rel="noopener noreferrer">{tx('פייסבוק', 'Facebook')}</a><a href={OFFICE.instagram} target="_blank" rel="noopener noreferrer">{tx('אינסטגרם', 'Instagram')}</a></div>
      </div>
      <div className="h-leg"><span>{t.copyright}</span><a href="/accessibility" target="_blank" rel="noopener">{t.accessibility}</a><button type="button" onClick={onPrivacy}>{t.privacy}</button><button type="button" className="lk" onClick={onLock} aria-label="כניסת מנהל" title="כניסת מנהל"><svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M4 9h12v8H4zM7 9V6a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg></button></div>
    </div></footer>
  )
})

/** the phone's foot bar: steps aside while the contact form is on screen */
export const FootBar = memo(function FootBar({ onContact }) {
  const { tx } = useT(), ref = useRef(null)
  useEffect(() => {
    const el = document.getElementById('contact')
    if (!el || !('IntersectionObserver' in window)) return
    const o = new IntersectionObserver(([e]) => ref.current?.classList.toggle('off', e.isIntersecting || e.boundingClientRect.top < 0))
    o.observe(el); return () => o.disconnect()
  }, [])
  return <div className="sticky-cta" ref={ref} role="region" aria-label={tx('יצירת קשר', 'Contact')}><Wa src="foot_bar" className="btn btn-wa">{tx('וואטסאפ', 'WhatsApp')}</Wa><button type="button" className="btn btn-p" onClick={() => onContact()}>{tx('השאירו פרטים', 'Leave your details')}</button></div>
})

export function ContactDialog({ prop, onClose }) {
  const { lang, tx } = useT(), t = TR[lang] || TR.he, ref = useDialog(onClose), down = useRef(false)
  const alert = prop?.alert ? prop : null, of = alert ? null : prop
  const [title] = useState(() => (alert ? tx('נעדכן אתכם כשנכנס נכס מתאים', 'We will tell you when a match comes in') : prop ? tx('נחזור אליכם עם הפרטים', 'We will get back to you') : t.talkToUs))
  return (
    <div className="dlg" onPointerDown={e => { down.current = e.target === e.currentTarget }} onClick={e => { if (e.target === e.currentTarget && down.current) onClose() }}>
      <div className="dlg-b" role="dialog" aria-modal="true" aria-labelledby="dlg-h" ref={ref} tabIndex={-1}>
        <button type="button" className="xb" onClick={onClose} aria-label={tx('סגירה', 'Close')}><X/></button>
        <h2 id="dlg-h">{title}</h2>
        {alert?.text && <div className="of"><b>{tx('מה שחיפשתם', 'What you searched for')}</b><span>{alert.text}</span></div>}
        {of && <div className="of"><b>{prop.title}</b><span>{[placeText(prop, lang), ...factLine(prop, lang, 2), priceText(prop, lang)].filter(Boolean).join(' · ')}</span></div>}
        <LeadForm id="d" prop={of} about={alert ? `${tx('לעדכן אותי על נכסים חדשים', 'Tell me about new listings')}${alert.text ? `: ${alert.text}` : ''}` : ''} first/>
        <p className="dct"><span>{tx('מעדיפים לדבר עכשיו?', 'Prefer to talk now?')}</span><a href={tel} onClick={() => trackEvent('phone_click', { src: 'contact_modal' })}><bdi dir="ltr">{OFFICE.phone}</bdi></a><Wa src="contact_modal">{tx('וואטסאפ', 'WhatsApp')}</Wa><Book src={of ? `contact_form_prop-${prop.id}` : 'contact_form'}/></p>
      </div>
    </div>
  )
}
