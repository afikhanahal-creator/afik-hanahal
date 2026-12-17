// The office's "new lead" email (website forms in api/contacts.js, Meta leads in api/meta.js). Pure; tested in
// lead-email.test.mjs. A wide card that uses the whole width: contact details as short rows, then the message on its own
// full-width block — a form's "question: answer · question: answer" text becomes one line per answer, and every piece of
// text the visitor typed is escaped and gets dir="auto", so an English message reads left-to-right inside the Hebrew mail.

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const toIntl = raw => { const d = String(raw || '').replace(/\D/g, ''); return !d ? '' : d.startsWith('972') ? d : d.startsWith('0') ? '972' + d.slice(1) : d }
const ADMIN = 'https://www.afikhanahal.co.il/admin-panel'
// one font everywhere: Gmail and Outlook drop <body> styles, so every element carries its own font-family
const FONT = "font-family:Arial,'Helvetica Neue',Helvetica,sans-serif;"
const clean = s => String(s ?? '').replace(/_/g, ' ').replace(/\s+/g, ' ').replace(/^[\s?¿؟]+|[\s?¿؟]+$/g, '').trim()

/** The form answers worth showing: [{ q, a }] with Meta's "3_חדרים" / "?כמה_חדרים" written as words, links and junk left out */
export function cleanAnswers(answers) {
  return (Array.isArray(answers) ? answers : [])
    .map(x => ({ q: clean(x?.q), a: clean(x?.a) }))
    .filter(x => x.a && !/^https?:\/\//i.test(x.a) && !/inbox url|^<test lead/i.test(`${x.q} ${x.a}`))
    .slice(0, 20)
}

/** "I own land · City / area: Hof HaSharon · When?: Exploring" → [{ a: 'I own land' }, { q: 'City / area', a: 'Hof HaSharon' }, …] */
export function messageParts(message) {
  const text = String(message || '').trim()
  if (!text) return []
  return text.split(/\s+·\s+|\n+/).map(s => s.trim()).filter(Boolean).map(seg => {
    const i = seg.indexOf(': ')
    return i > 0 && i <= 60 ? { q: seg.slice(0, i).trim(), a: seg.slice(i + 2).trim() } : { a: seg }
  })
}

/** page_service_land → "עמוד באתר · שירות · land"; other codes as they are */
const PAGE_TYPES = { service: 'שירות', project: 'פרויקט', area: 'אזור', guide: 'מדריך', glossary: 'מילון', tool: 'מחשבון', company: 'החברה', home: 'דף הבית', section: 'אזור באתר' }
export function sourceText(source) {
  const s = String(source || '')
  const m = /^page_([a-z]+)_(.+)$/.exec(s)
  return m ? `עמוד באתר · ${PAGE_TYPES[m[1]] || m[1]} · ${m[2]}` : s
}

/** 0506855656 → 050-685-5656 · 037001234 → 03-700-1234 (anything else as it came) */
export function phoneDisplay(local) {
  const d = String(local || '').replace(/\D/g, '')
  if (/^05\d{8}$/.test(d) || /^07\d{8}$/.test(d)) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`
  if (/^0[2-9]\d{7}$/.test(d)) return `${d.slice(0, 2)}-${d.slice(2, 5)}-${d.slice(5)}`
  return String(local || '')
}

// Palette: the admin's own (the AH indigo, warm neutrals) — the email reads as part of the same system
const INK = '#1B1E33', SUB = '#5E6275', MUTED = '#8A8E9E', LINE = '#ECE9E2', PANEL = '#F8F6F1', BRAND = '#2F3A8F', BRAND_DEEP = '#252E73'

export function buildLeadEmailHtml({ name, phone, email, message, propTitle, source, campaign, interest, answers, ts, badge, leadId, openUrl }) {
  const intl = toIntl(phone)
  const local = intl.startsWith('972') ? '0' + intl.slice(3) : String(phone || '')
  const shown = phoneDisplay(local)
  const tel = intl ? `tel:+${intl}` : `tel:${esc(phone)}`
  const wa = intl ? `https://wa.me/${intl}` : ''
  const open = openUrl || (leadId ? `${ADMIN}/leads?lead=${encodeURIComponent(leadId)}` : ADMIN)
  const about = interest || propTitle || ''
  const preview = [name, phone ? shown : '', about, ...cleanAnswers(answers).slice(0, 2).map(x => x.a)].filter(Boolean).join(' · ')

  const row = (label, value) => `
            <tr>
              <td class="lbl" style="padding:13px 0;border-bottom:1px solid ${LINE};color:${MUTED};font-size:13px;white-space:nowrap;width:104px;vertical-align:top;text-align:right">${label}</td>
              <td style="padding:13px 0;border-bottom:1px solid ${LINE};font-size:15px;line-height:1.5;color:${INK};text-align:right;vertical-align:top">${value}</td>
            </tr>`
  const rows = [
    email && row('אימייל', `<a href="mailto:${esc(email)}" style="color:${BRAND};text-decoration:none" dir="ltr">${esc(email)}</a>`),
    interest && propTitle && propTitle !== interest && row('נכס / עמוד', `<span dir="auto">${esc(propTitle)}</span>`),
    campaign && row('קמפיין', `<span dir="auto" style="color:${SUB}">${esc(campaign)}</span>`),
    source && row('מקור', `<span dir="auto" style="color:${SUB}">${esc(sourceText(source))}</span>`),
    ts && row('התקבל', `<span dir="ltr" style="color:${SUB};unicode-bidi:embed">${esc(ts)}</span>`),
  ].filter(Boolean).join('')
  const rowsBlock = rows ? `
          <tr><td class="px" style="padding:6px 28px 0">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}
            </table>
          </td></tr>` : ''

  // what they filled in the form (Meta's questions), one row per question — the reason the lead wrote
  const qa = cleanAnswers(answers)
  const qaBlock = qa.length ? `
          <tr><td class="px" style="padding:8px 28px 4px">
            <div style="font-size:13px;font-weight:700;color:${SUB};margin:16px 0 8px;text-align:right">מה מילאו בשאלון</div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PANEL};border:1px solid ${LINE};border-radius:12px">
              ${qa.map((x, i) => `
              <tr>
                <td dir="auto" style="padding:12px 16px 12px 8px;${i ? `border-top:1px solid ${LINE};` : ''}color:${MUTED};font-size:13px;vertical-align:top;text-align:right;width:42%">${esc(x.q)}</td>
                <td dir="auto" style="padding:12px 8px 12px 16px;${i ? `border-top:1px solid ${LINE};` : ''}color:${INK};font-size:15px;font-weight:700;vertical-align:top;text-align:right">${esc(x.a)}</td>
              </tr>`).join('')}
            </table>
          </td></tr>` : ''

  const parts = messageParts(message)
  const msgBlock = parts.length ? `
          <tr><td class="px" style="padding:8px 28px 4px">
            <div style="font-size:13px;font-weight:700;color:${SUB};margin:16px 0 8px;text-align:right">ההודעה</div>
            <div style="background:${PANEL};border:1px solid ${LINE};border-radius:12px;padding:4px 16px">
              ${parts.map((p, i) => `
              <div style="padding:11px 0;${i ? `border-top:1px solid ${LINE};` : ''}">
                ${p.q ? `<div dir="auto" style="font-size:12.5px;color:${MUTED};margin-bottom:3px">${esc(p.q)}</div>` : ''}
                <div dir="auto" style="font-size:15px;line-height:1.65;color:${INK};${p.q && p.a.length <= 60 ? 'font-weight:700;' : ''}white-space:pre-wrap">${esc(p.a)}</div>
              </div>`).join('')}
            </div>
          </td></tr>` : ''

  // the one thing to do with a new lead: call back. A big number and two big buttons (side by side; stacked on a phone)
  const btn = (href, text, bg, fg) => `<a href="${href}" class="btn" style="display:block;background:${bg};color:${fg};font-size:16px;font-weight:700;text-decoration:none;text-align:center;padding:15px 12px;border-radius:12px;line-height:1.2">${text}</a>`
  const callBlock = phone ? `
          <tr><td class="px" style="padding:24px 28px 8px">
            <div style="font-size:13px;color:${MUTED};text-align:right;margin-bottom:4px">טלפון לחזרה</div>
            <a href="${tel}" dir="ltr" style="display:inline-block;font-size:30px;font-weight:700;letter-spacing:.01em;color:${INK};text-decoration:none;line-height:1.2">${esc(shown)}</a>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px">
              <tr>
                <td class="bc" width="50%" style="padding:0 0 0 6px;vertical-align:top">${btn(tel, `התקשרו ל${name ? esc(String(name).trim().split(/\s+/)[0]) : 'לקוח'}`, BRAND, '#FFFFFF')}</td>
                ${wa ? `<td class="bc" width="50%" style="padding:0 6px 0 0;vertical-align:top">${btn(wa, 'וואטסאפ', '#25D366', '#06301A')}</td>` : ''}
              </tr>
            </table>
          </td></tr>` : ''

  const html = `<!DOCTYPE html>
<html dir="rtl" lang="he">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only">
<style>
  @media (max-width:560px){
    .px{padding-left:18px!important;padding-right:18px!important}
    .hd{padding:20px 18px!important}
    .bc{display:block!important;width:100%!important;padding:0 0 10px 0!important}
    .lbl{width:84px!important}
  }
</style></head>
<body style="margin:0;padding:0;background:#F1EFEA;direction:rtl">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(preview)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F1EFEA;padding:24px 10px">
    <tr><td align="center">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%">
        <tr><td class="hd" style="background:${BRAND_DEEP};border-radius:16px 16px 0 0;padding:24px 28px;text-align:right">
          <div style="color:#C9CEF5;font-size:13px;font-weight:700;margin-bottom:6px">${esc(badge || 'ליד חדש התקבל')} · אפיק הנחל</div>
          <div dir="auto" style="color:#FFFFFF;font-size:24px;font-weight:700;line-height:1.3">${esc(name || 'ליד ללא שם')}</div>
          ${about ? `<div style="color:#DDE1FA;font-size:15px;margin-top:6px">התעניינו ב<span dir="auto" style="color:#FFFFFF;font-weight:700">${esc(about)}</span></div>` : ''}
        </td></tr>
        <tr><td style="background:#FFFFFF;border-radius:0 0 16px 16px;border:1px solid ${LINE};border-top:0">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${callBlock}${qaBlock}${msgBlock}${rowsBlock}
            <tr><td class="px" style="padding:22px 28px 26px;text-align:center">
              <a href="${open}" style="display:inline-block;border:1px solid ${BRAND};color:${BRAND};font-size:14px;font-weight:700;text-decoration:none;padding:11px 26px;border-radius:999px">פתיחת הליד במערכת הניהול</a>
            </td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:16px 0 0;text-align:center;font-size:12px;color:${MUTED}">נשלח אוטומטית ממערכת ה-CRM של אפיק הנחל</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
  return html.replace(/style="/g, `style="${FONT}`)
}
