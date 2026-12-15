// The admin's login screen (2026-12-06 — the office: "it won't let me in, improve the login").
// The password is checked on the server only (lib/admin-auth.js); what was typed is forgiven spaces, the keyboard left
// on Hebrew and Caps Lock (lib/admin-login.js), and the screen says so while typing. When the password is lost or
// refused: "send a login link" — a one-time link to the office's own WhatsApp line and Gmail (20 minutes, one use).
// A link opened (…/admin-panel?login=<code>) logs in by itself.
import { useEffect, useRef, useState } from 'react'
import { adminLogin, adminLoginWithLink, requestLoginLink, changePassword } from './adminAuth.js'

const CSS = `
.lgn-wrap{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:16px;
  background:rgba(12,13,20,.78);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);font-family:Rubik,Arial,sans-serif;direction:rtl;
  --lg-bg:#FBFAF7;--lg-card:#FFFFFF;--lg-line:rgba(46,40,32,.14);--lg-text:#1B1D2A;--lg-mute:#6B6658;--lg-brand:#2F3A8F;--lg-brand-t:#2F3A8F;
  --lg-red:#B4453F;--lg-red-bg:rgba(180,69,63,.08);--lg-amber:#8A5A12;--lg-amber-bg:rgba(192,138,46,.12);--lg-green:#2F7A52;--lg-green-bg:rgba(47,138,95,.1)}
.lgn-dash{background:var(--lg-bg)}
@media (prefers-color-scheme:dark){.lgn-wrap{--lg-bg:#0C0D14;--lg-card:#15161F;--lg-line:rgba(236,232,222,.14);--lg-text:#ECE8DE;--lg-mute:#A8A396;
  --lg-brand:#4B57AE;--lg-brand-t:#A9B1E6;--lg-red:#E08A84;--lg-red-bg:rgba(224,138,132,.1);--lg-amber:#E2B86A;--lg-amber-bg:rgba(226,184,106,.1);--lg-green:#7CC29E;--lg-green-bg:rgba(124,194,158,.1)}
  .lgn-logo{filter:invert(1)}}
html[data-admin-theme="light"] .lgn-wrap{--lg-bg:#FBFAF7;--lg-card:#FFFFFF;--lg-line:rgba(46,40,32,.14);--lg-text:#1B1D2A;--lg-mute:#6B6658;--lg-brand:#2F3A8F;--lg-brand-t:#2F3A8F}
html[data-admin-theme="light"] .lgn-logo{filter:none}
.lgn-card{width:100%;max-width:400px;background:var(--lg-card);border:1px solid var(--lg-line);border-radius:18px;padding:28px 26px 22px;
  box-shadow:0 24px 70px rgba(0,0,0,.28);color:var(--lg-text)}
.lgn-head{display:flex;flex-direction:column;align-items:center;gap:10px;margin-bottom:20px;text-align:center}
.lgn-logo{width:54px;height:54px;border-radius:12px;border:1px solid var(--lg-line);background:#fff;padding:6px;box-sizing:border-box}
.lgn-title{font-size:20px;font-weight:600;margin:0;letter-spacing:-.01em}
.lgn-sub{font-size:13.5px;color:var(--lg-mute);margin:0;line-height:1.55}
.lgn-label{display:block;font-size:13px;font-weight:500;margin:0 0 6px}
.lgn-opt{font-weight:400;color:var(--lg-mute);font-size:12px}
.lgn-rules{margin:8px 0 0;padding:0;list-style:none;font-size:12.5px;color:var(--lg-mute);display:flex;flex-wrap:wrap;gap:4px 12px}
.lgn-rules li.ok{color:var(--lg-green)}
.lgn-field{display:flex;align-items:center;border:1px solid var(--lg-line);border-radius:11px;background:transparent;transition:border-color .15s, box-shadow .15s}
.lgn-field:focus-within{border-color:var(--lg-brand-t);box-shadow:0 0 0 3px rgba(75,87,174,.22)}
.lgn-field.bad{border-color:var(--lg-red)}
.lgn-wrap .lgn-field input{flex:1;width:0;min-width:0;border:0!important;outline:none!important;box-shadow:none!important;background:transparent;color:var(--lg-text);
  font:inherit;font-size:16px!important;padding:13px 14px;border-radius:11px;direction:ltr;text-align:right;min-height:48px}
.lgn-wrap .lgn-field input::placeholder{color:var(--lg-mute);direction:rtl}
.lgn-eye{flex:0 0 auto;width:44px;height:44px;margin-inline-end:2px;border:0;background:transparent;color:var(--lg-mute);cursor:pointer;border-radius:9px;display:grid;place-items:center;min-height:0}
.lgn-eye:hover{color:var(--lg-text)}
.lgn-hint{display:flex;gap:8px;align-items:flex-start;font-size:12.8px;line-height:1.5;border-radius:9px;padding:8px 10px;margin-top:8px}
.lgn-hint.warn{background:var(--lg-amber-bg);color:var(--lg-amber)}
.lgn-hint.err{background:var(--lg-red-bg);color:var(--lg-red)}
.lgn-hint.ok{background:var(--lg-green-bg);color:var(--lg-green)}
.lgn-btn{width:100%;min-height:48px;margin-top:16px;border:0;border-radius:11px;background:var(--lg-brand);color:#fff;font:inherit;font-size:15.5px;font-weight:600;cursor:pointer}
.lgn-btn[disabled]{opacity:.6;cursor:default}
.lgn-row{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:14px;flex-wrap:wrap}
.lgn-link{background:none;border:0;padding:6px 0;color:var(--lg-brand-t);font:inherit;font-size:13.5px;cursor:pointer;text-decoration:underline;text-underline-offset:3px;min-height:0}
.lgn-link.mute{color:var(--lg-mute);text-decoration:none}
.lgn-box{margin-top:16px;border-top:1px solid var(--lg-line);padding-top:14px;font-size:13.5px;line-height:1.6;color:var(--lg-mute)}
.lgn-box b{color:var(--lg-text);font-weight:600}
.lgn-btn2{width:100%;min-height:44px;margin-top:10px;border:1px solid var(--lg-line);border-radius:11px;background:transparent;color:var(--lg-text);font:inherit;font-size:14.5px;font-weight:500;cursor:pointer}
.lgn-spin{width:28px;height:28px;border-radius:50%;border:3px solid var(--lg-line);border-top-color:var(--lg-brand-t);animation:lgn-s .8s linear infinite;margin:6px auto}
@keyframes lgn-s{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.lgn-spin{animation:none}}
`

const Eye = ({ off }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>{off && <path d="M3 3l18 18"/>}
  </svg>
)
const HE = /[א-ת]/

export default function AdminLogin({ onSuccess, onClose, dashboard = false, mustChange = false }) {
  const [pw, setPw] = useState('')
  const [user, setUser] = useState(() => { try { return localStorage.getItem('afik_admin_last_user') || '' } catch { return '' } })
  const [choose, setChoose] = useState(mustChange)   // a team member's first login: pick a personal password
  const [show, setShow] = useState(false)
  const [caps, setCaps] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)          // { kind, left, waitMin }
  const [link, setLink] = useState(null)        // null · 'asking' · { sent… } · { error }
  const [linkLogin, setLinkLogin] = useState(() => { try { return new URLSearchParams(location.search).get('login') || '' } catch { return '' } })
  const inputRef = useRef(null)

  // a login link opened → log in with it, then drop it from the address
  useEffect(() => {
    if (!linkLogin) return
    let live = true
    adminLoginWithLink(linkLogin).then(r => {
      if (!live) return
      try { const u = new URL(location.href); u.searchParams.delete('login'); history.replaceState(history.state, '', u.pathname + u.search + u.hash) } catch {}
      if (r.ok && r.mustChange) { setLinkLogin(''); setChoose(true) }
      else if (r.ok) onSuccess()
      else { setLinkLogin(''); setErr({ kind: r.error === 'link' ? `link-${r.why}` : r.error }) }
    })
    return () => { live = false }
  }, [linkLogin]) // eslint-disable-line

  const attempt = async e => {
    e?.preventDefault()
    if (busy) return
    if (!pw) { setErr({ kind: 'empty' }); inputRef.current?.focus(); return }
    setBusy(true); setErr(null)
    const r = await adminLogin(pw, user)
    setBusy(false)
    try { if (user.trim()) localStorage.setItem('afik_admin_last_user', user.trim()); else localStorage.removeItem('afik_admin_last_user') } catch {}
    if (r.ok && r.mustChange) { setChoose(true); setPw(''); return }
    if (r.ok) { onSuccess(); return }
    setErr({ kind: r.error, left: r.left, waitMin: r.waitMin })
    inputRef.current?.select()
  }
  const askLink = async () => {
    setLink('asking')
    const r = await requestLoginLink()
    setLink(r)
  }
  const keyState = e => { try { setCaps(!!e.getModifierState?.('CapsLock')) } catch {} }
  const hebrew = HE.test(pw)

  const errText = (() => {
    if (!err) return ''
    switch (err.kind) {
      case 'empty': return 'הקלידו את הסיסמה.'
      case 'wrong': return `${user.trim() ? 'שם המשתמש או הסיסמה לא נכונים' : 'הסיסמה לא נכונה'}.${err.left != null && err.left <= 5 ? ` נשארו ${err.left} ניסיונות לפני המתנה של רבע שעה.` : ''} אפשר לקבל קישור כניסה לוואטסאפ של המשרד (למטה).`
      case 'too_many': return `יותר מדי ניסיונות מהמחשב הזה. נסו שוב בעוד ${err.waitMin || 15} דקות, או היכנסו עם קישור כניסה לוואטסאפ של המשרד.`
      case 'network': return 'אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.'
      case 'link-used': return 'הקישור הזה כבר שימש לכניסה. אפשר לבקש קישור חדש.'
      case 'link-expired': return 'תוקף הקישור עבר (20 דקות). אפשר לבקש קישור חדש.'
      case 'link-unknown': return 'הקישור לא תקין. אפשר לבקש קישור חדש.'
      default: return 'השרת לא הצליח לבדוק את הכניסה כרגע. נסו שוב בעוד דקה, או בקשו קישור כניסה.'
    }
  })()

  return (
    <div className={`lgn-wrap${dashboard ? ' lgn-dash' : ''}`} role="dialog" aria-modal="true" aria-labelledby="lgn-title">
      <style>{CSS}</style>
      <div className="lgn-card">
        <div className="lgn-head">
          <img className="lgn-logo" src="/favicon.svg" alt="" width="54" height="54"/>
          <h1 className="lgn-title" id="lgn-title">כניסה למערכת הניהול</h1>
          <p className="lgn-sub">אפיק הנחל · לצוות המשרד בלבד</p>
        </div>

        {choose ? <ChoosePassword onDone={onSuccess}/> : linkLogin ? (
          <div style={{ textAlign: 'center', padding: '8px 0 14px' }} role="status">
            <div className="lgn-spin"/>
            <p className="lgn-sub" style={{ marginTop: 10 }}>נכנסים עם קישור הכניסה…</p>
          </div>
        ) : (
          <form onSubmit={attempt} noValidate>
            <label className="lgn-label" htmlFor="lgn-user">שם משתמש <span className="lgn-opt">(המנהל הראשי משאיר ריק)</span></label>
            <div className="lgn-field" style={{ marginBottom: 12 }}>
              <input id="lgn-user" type="text" name="username" autoComplete="username" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                value={user} placeholder="למשל: dana" onChange={e => { setUser(e.target.value); setErr(null) }} dir="ltr"/>
            </div>
            <label className="lgn-label" htmlFor="lgn-pw">סיסמה</label>
            <div className={`lgn-field${err && err.kind !== 'network' ? ' bad' : ''}`}>
              <input id="lgn-pw" ref={inputRef} type={show ? 'text' : 'password'} name="password" autoComplete="current-password"
                autoCapitalize="off" autoCorrect="off" spellCheck={false} autoFocus={!user} value={pw} placeholder="הקלידו את הסיסמה"
                aria-invalid={!!err} aria-describedby="lgn-msg"
                onChange={e => { setPw(e.target.value); if (err?.kind !== 'too_many') setErr(null) }}
                onKeyDown={keyState} onKeyUp={keyState}/>
              <button type="button" className="lgn-eye" onClick={() => { setShow(s => !s); inputRef.current?.focus() }}
                aria-label={show ? 'הסתרת הסיסמה' : 'הצגת הסיסמה'} title={show ? 'הסתרת הסיסמה' : 'הצגת הסיסמה'}><Eye off={show}/></button>
            </div>
            <div id="lgn-msg" aria-live="polite">
              {hebrew && !err && <div className="lgn-hint warn">המקלדת על עברית. זה בסדר: נבדוק גם את האותיות באנגלית שעל אותם מקשים.</div>}
              {caps && !err && <div className="lgn-hint warn">Caps Lock דלוק.</div>}
              {err && <div className="lgn-hint err">{errText}</div>}
            </div>
            <button className="lgn-btn" type="submit" disabled={busy}>{busy ? 'בודקים…' : 'כניסה'}</button>
          </form>
        )}

        <div className="lgn-box">
          {link === null && <>
            <b>לא מצליחים להיכנס?</b> נשלח קישור כניסה חד-פעמי לוואטסאפ ולמייל של המשרד. פותחים אותו במכשיר שבו רוצים להיכנס.
            <button type="button" className="lgn-btn2" onClick={askLink}>שליחת קישור כניסה למשרד</button>
          </>}
          {link === 'asking' && <div role="status"><div className="lgn-spin"/></div>}
          {link && link !== 'asking' && link.ok && (
            <div className="lgn-hint ok" role="status">
              נשלח קישור כניסה {link.whatsapp && link.email ? 'לוואטסאפ ולמייל של המשרד' : link.whatsapp ? 'לוואטסאפ של המשרד' : 'למייל של המשרד'}. הוא תקף ל-{link.minutes} דקות ופותח את המערכת פעם אחת.
            </div>
          )}
          {link && link !== 'asking' && !link.ok && (
            <div className="lgn-hint err" role="alert">
              {link.error === 'wait' ? `קישור נשלח לפני רגע. אפשר לבקש עוד אחד בעוד ${Math.max(1, link.waitSec)} שניות.`
                : link.error === 'day' ? 'נשלחו היום יותר מדי קישורים. נסו מחר, או הזינו את הסיסמה.'
                : link.error === 'too_many' ? `יותר מדי ניסיונות. נסו שוב בעוד ${link.waitMin || 15} דקות.`
                : link.error === 'network' ? 'אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.'
                : 'לא הצלחנו לשלוח את הקישור (וואטסאפ ומייל לא זמינים כרגע).'}
              {link.error !== 'day' && <> <button type="button" className="lgn-link" onClick={() => setLink(null)}>לנסות שוב</button></>}
            </div>
          )}
        </div>

        <BookmarkHint/>
        <div className="lgn-row">
          <span className="lgn-sub" style={{ fontSize: 12.5 }}>הכניסה נשמרת במכשיר הזה ל-30 יום</span>
          {onClose && <button type="button" className="lgn-link mute" onClick={onClose}>חזרה לאתר</button>}
        </div>
      </div>
    </div>
  )
}

// the short address to keep: www.afikhanahal.co.il/admin (vercel.json redirects it to /admin-panel) — copy it, or the phone's own steps
export const ADMIN_SHORT = 'https://www.afikhanahal.co.il/admin'
function BookmarkHint() {
  const [copied, setCopied] = useState(false)
  const ios = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent)
  const phone = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 640px)').matches
  const copy = async () => { try { await navigator.clipboard.writeText(ADMIN_SHORT); setCopied(true); setTimeout(() => setCopied(false), 2200) } catch {} }
  return (
    <div className="lgn-hint" style={{ display: "block", marginTop: 14, fontSize: 13, lineHeight: 1.6 }}>
      <b>הכתובת לכניסה:</b> <bdi dir="ltr" style={{ fontWeight: 600 }}>afikhanahal.co.il/admin</bdi>{' '}
      <button type="button" className="lgn-link" onClick={copy}>{copied ? 'הועתק' : 'העתקה'}</button>
      <div>{phone ? (ios ? 'שמרו אותה במסך הבית: כפתור השיתוף בספארי ← "הוספה למסך הבית".' : 'שמרו אותה במסך הבית: התפריט ⋮ בכרום ← "הוספה למסך הבית".') : 'שמרו אותה במועדפים: Ctrl+D (במק ⌘+D).'}</div>
    </div>
  )
}

// a team member's first login (an invitation link, or a password the admin reset): pick a personal password
function ChoosePassword({ onDone }) {
  const [a, setA] = useState(''), [b, setB] = useState(''), [show, setShow] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const rules = [['לפחות 8 תווים', a.length >= 8], ['אותיות וגם ספרות', /[a-zA-Z\u05D0-\u05EA]/.test(a) && /\d/.test(a)], ['שתי הפעמים זהות', !!a && a === b]]
  const go = async e => {
    e.preventDefault()
    if (busy) return
    if (!rules.every(r => r[1])) { setErr('הסיסמה עוד לא עומדת בכל התנאים.'); return }
    setBusy(true); setErr('')
    const r = await changePassword(a)
    setBusy(false)
    if (r.ok) onDone(); else setErr(r.error || 'השמירה נכשלה')
  }
  return (
    <form onSubmit={go} noValidate>
      <p className="lgn-sub" style={{ margin: '0 0 14px', textAlign: 'right' }}>ברוכים הבאים. לפני שממשיכים, בוחרים סיסמה אישית. רק אתם תדעו אותה.</p>
      <input type="text" name="username" autoComplete="username" hidden readOnly value=""/>
      <label className="lgn-label" htmlFor="lgn-new">סיסמה חדשה</label>
      <div className="lgn-field" style={{ marginBottom: 10 }}>
        <input id="lgn-new" type={show ? 'text' : 'password'} autoComplete="new-password" autoFocus value={a} onChange={e => { setA(e.target.value); setErr('') }}/>
        <button type="button" className="lgn-eye" onClick={() => setShow(s => !s)} aria-label={show ? 'הסתרת הסיסמה' : 'הצגת הסיסמה'}><Eye off={show}/></button>
      </div>
      <label className="lgn-label" htmlFor="lgn-new2">שוב, לאימות</label>
      <div className="lgn-field">
        <input id="lgn-new2" type={show ? 'text' : 'password'} autoComplete="new-password" value={b} onChange={e => { setB(e.target.value); setErr('') }}/>
      </div>
      <ul className="lgn-rules" aria-label="תנאי הסיסמה">{rules.map(([t, ok]) => <li key={t} className={ok ? 'ok' : ''}>{ok ? '✓' : '○'} {t}</li>)}</ul>
      {err && <div className="lgn-hint err" role="alert">{err}</div>}
      <button className="lgn-btn" type="submit" disabled={busy}>{busy ? 'שומרים…' : 'שמירה וכניסה'}</button>
    </form>
  )
}
