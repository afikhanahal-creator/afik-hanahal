// Small shared parts of the public site (src/site/*): the arrow, the dialog behaviour, the lead form.
import { useEffect, useRef, useState } from 'react'
import { useTheme, OFFICE, trackEvent, sendLead, bookHref, bookText } from '../App.jsx'

export const Ar = () => <svg className="ar" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>
export const X = () => <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" fill="none" stroke="currentColor" strokeWidth="1.7"/></svg>
export const Heart = ({ on }) => <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M12 20.3S3.5 15.4 3.5 9.2A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.6c0 6.2-8.5 11.1-8.5 11.1z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7"/></svg>
export const useT = () => { const { lang } = useTheme(); return { lang, en: lang === 'en', tx: (he, en) => (lang === 'en' ? en : he) } }
export const waHref = text => `https://wa.me/${OFFICE.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ''}`

/** Keeps the focus inside an open window, closes on Esc, gives the focus back, holds the page behind still. */
export function useDialog(onClose, { active = true } = {}) {
  const ref = useRef(null), close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!active) return
    const el = ref.current, was = document.activeElement
    const items = () => [...(el?.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,summary,iframe,[tabindex="0"]') || [])].filter(x => x.offsetParent !== null || x === document.activeElement)
    if (el && !el.contains(document.activeElement)) (el.querySelector('[data-first]') || el).focus({ preventScroll: true })
    const key = e => {
      if (!el || !el.isConnected) return
      const top = [...document.querySelectorAll('.sx [aria-modal=true]')].pop()
      if (top && top !== el) return   // another window is open on top of this one
      if (e.key === 'Escape') { e.preventDefault(); close.current() }
      if (e.key !== 'Tab') return
      const f = items(); if (!f.length) return
      const a = document.activeElement
      if (!el.contains(a)) { e.preventDefault(); f[0].focus() }
      else if (e.shiftKey && (a === f[0] || a === el)) { e.preventDefault(); f[f.length - 1].focus() }
      else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
    }
    const n = +(document.body.dataset.dlg || 0) + 1
    document.body.dataset.dlg = n; document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
      const m = +(document.body.dataset.dlg || 1) - 1
      document.body.dataset.dlg = m; if (m <= 0) document.body.style.overflow = ''
      if (was && was.focus && was.isConnected) was.focus({ preventScroll: true })
    }
  }, [active])
  return ref
}

const F = {
  he: { want: 'מה מעניין אתכם?', name: 'שם מלא', phone: 'טלפון', email: 'אימייל', opt: 'לא חובה', msg: 'משהו שכדאי שנדע?', more: 'להוסיף אימייל או הודעה', send: 'שלחו ונחזור אליכם', sending: 'שולח…',
    nameErr: 'כתבו שם, כדי שנדע אל מי לחזור.', phoneErr: 'מספר הטלפון לא שלם. למשל: 050‑000‑0000', emailErr: 'כתובת האימייל לא שלמה.', fail: 'השליחה לא הצליחה. נסו שוב, או התקשרו אלינו.', priv: 'הפרטים נשמרים אצלנו בלבד ומשמשים לחזרה אליכם.',
    done: 'קיבלנו! נחזור אליכם בהקדם.', ex: '050-000-0000', intents: { buy: 'לקנות נכס', sell: 'למכור נכס', land: 'יש לי קרקע', invest: 'להשקיע', rent: 'להשכיר נכס', consult: 'שאלה אחרת' } },
  en: { want: 'What are you looking for?', name: 'Full name', phone: 'Phone', email: 'Email', opt: 'optional', msg: 'Anything we should know?', more: 'Add an email or a message', send: 'Send, and we will get back to you', sending: 'Sending…',
    nameErr: 'Please add your name, so we know who to call.', phoneErr: 'This phone number is not complete. For example: 050‑000‑0000', emailErr: 'This email address is not complete.', fail: 'It was not sent. Please try again, or call us.', priv: 'Your details stay with us and are used only to get back to you.',
    done: 'Got it! We will be in touch shortly.', ex: '050-000-0000', intents: { buy: 'Buy a property', sell: 'Sell a property', land: 'I own land', invest: 'Invest', rent: 'Rent out a property', consult: 'Something else' } },
}
/** The lead form: name and phone; the rest is optional. id = a prefix for the fields (the form can be on the page and in a window at once). */
export function LeadForm({ id = 'c', prop = null, about: asked = '', src = 'contact_form', first = false }) {
  const { lang, tx } = useT(), t = F[lang] || F.he
  const [f, setF] = useState({ name: '', phone: '', email: '', msg: '', want: '' })
  const [err, setErr] = useState({}), [st, setSt] = useState(''), doneRef = useRef(null)
  const set = k => e => { const v = e.target.value; setF(x => ({ ...x, [k]: v })); if (err[k]) setErr(x => ({ ...x, [k]: check(k, v) })) }
  const check = (k, v) => (k === 'name' ? (v.trim().length > 1 ? '' : t.nameErr) : k === 'phone' ? (/^\D*(\d\D*){9,15}$/.test(v) ? '' : t.phoneErr) : k === 'email' && v.trim() ? (/\S+@\S+\.\S+/.test(v) ? '' : t.emailErr) : '')
  useEffect(() => { if (st === 'done') doneRef.current?.focus() }, [st])
  const submit = async e => {
    e.preventDefault()
    if (st === 'busy') return
    const bad = { name: check('name', f.name), phone: check('phone', f.phone), email: check('email', f.email) }
    setErr(bad)
    const k = ['name', 'phone', 'email'].find(x => bad[x])
    if (k) { document.getElementById(`${id}-${k}`)?.focus(); return }
    setSt('busy')
    const about = prop ? `${tx('אני מעוניין בנכס', 'I am interested in the property')}: ${[prop.title, prop.location].filter(Boolean).join(', ')}` : asked || t.intents[f.want] || ''
    const ok = await sendLead({ name: f.name.trim(), phone: f.phone, email: f.email.trim(), msg: [about, f.msg.trim()].filter(Boolean).join(' · '), propTitle: prop?.title || '', propLocation: prop?.location || '', source: prop ? 'property_form' : src, lang })
    if (ok) { trackEvent('contact_form', { propTitle: prop?.title || '', hasEmail: !!f.email, email: f.email, phone: f.phone, name: f.name }); setSt('done') } else setSt('fail')
  }
  if (st === 'done') return (
    <div className="ok" role="status"><svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><path d="M3 24a21 21 0 1 0 42 0 21 21 0 1 0-42 0M14 25l7 7 14-16" fill="none" stroke="#3f4eb0" strokeWidth="2.4"/></svg>
      <h3 ref={doneRef} tabIndex={-1}>{t.done}</h3><p>{bookText('after', lang)} <a href={bookHref(prop ? `contact_sent_prop-${prop.id}` : 'contact_sent', lang)} onClick={() => trackEvent('booking_click', { src: 'contact_sent' })}>{bookText('cta', lang)}</a></p></div>
  )
  const field = (k, label, input) => <div className="f"><label htmlFor={`${id}-${k}`}>{label}</label>{input}{k !== 'msg' && <p className="fe" id={`${id}-${k}-e`}>{err[k] || ''}</p>}</div>
  const inp = (k, more) => <input id={`${id}-${k}`} name={k} value={f[k]} onChange={set(k)} aria-invalid={!!err[k]} aria-describedby={`${id}-${k}-e`} {...more}/>
  return (
    <form className="form" noValidate onSubmit={submit}>
      {!prop && !asked && <fieldset><legend>{t.want}</legend><div className="its">{Object.entries(t.intents).map(([k, v]) => <label key={k}><input type="radio" name={`${id}-want`} value={k} checked={f.want === k} onChange={set('want')}/><span>{v}</span></label>)}</div></fieldset>}
      <div className="row2">{field('name', t.name, inp('name', { autoComplete: 'name', required: true, 'data-first': first || undefined }))}{field('phone', t.phone, inp('phone', { type: 'tel', inputMode: 'tel', dir: 'ltr', autoComplete: 'tel', required: true, placeholder: t.ex }))}</div>
      <details className="more"><summary>{t.more} <i>({t.opt})</i></summary><div>{field('email', t.email, inp('email', { type: 'email', dir: 'ltr', autoComplete: 'email' }))}{field('msg', t.msg, <textarea id={`${id}-msg`} rows={2} value={f.msg} onChange={set('msg')}/>)}</div></details>
      <div className="snd"><button type="submit" className="btn btn-s" disabled={st === 'busy'}>{st === 'busy' ? t.sending : t.send}</button><p className="priv">{t.priv}</p></div>
      <p className="msg" role="alert">{st === 'fail' ? t.fail : ''}</p>
    </form>
  )
}
