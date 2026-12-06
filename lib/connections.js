// Every outside connection the system depends on, in one plan the office can follow without a developer (2026-12-06 — the office:
// "make sure all our pages are connected; if a permission is missing send me clear, easy steps with links — plug and play").
// Pure: facts in (what the server measured: the Meta token, the pages it reaches, Green, Google) → a list of items, each with its
// state and, when something is missing, numbered steps with direct links and the one-click action the screen can run.

/** What each feature needs from the Meta token (a System User token of the office's business) */
export const META_NEEDS = {
  leads: { he: 'לידים מפייסבוק ואינסטגרם', scopes: ['leads_retrieval', 'pages_show_list', 'pages_read_engagement', 'pages_manage_metadata', 'ads_read'] },
  inbox: { he: 'תיבת ההודעות (מסנג׳ר)', scopes: ['pages_messaging', 'pages_manage_metadata'] },
  igInbox: { he: 'הודעות אינסטגרם', scopes: ['instagram_basic', 'instagram_manage_messages'] },
  publishPage: { he: 'פרסום פוסטים בעמוד', scopes: ['pages_manage_posts', 'pages_read_engagement'] },
  publishIg: { he: 'פרסום באינסטגרם', scopes: ['instagram_basic', 'instagram_content_publish'] },
}
export const ALL_SCOPES = [...new Set(Object.values(META_NEEDS).flatMap(n => n.scopes)), 'business_management']

export const LINKS = {
  systemUsers: 'https://business.facebook.com/settings/system-users',
  pages: 'https://business.facebook.com/settings/pages',
  igAccounts: 'https://business.facebook.com/settings/instagram-account-v2s',
  igProfessional: 'https://help.instagram.com/502981923235522',
  appReview: 'https://developers.facebook.com/apps/',
  green: 'https://console.green-api.com/',
}

const S = (text, link = '', label = '') => ({ text, ...(link ? { link, label: label || 'פתיחה' } : {}) })

/** The steps to make a new System User token with every permission the system uses, and paste it here */
export function tokenSteps(missing = ALL_SCOPES) {
  return [
    S('נכנסים להגדרות העסק ב-Meta, לעמוד "משתמשי מערכת" (System users).', LINKS.systemUsers, 'משתמשי מערכת'),
    S('בוחרים את משתמש המערכת של האתר (afik-api), ולוחצים "Generate new token" (יצירת טוקן חדש).'),
    S('בוחרים את האפליקציה של האתר, תוקף "Never" (ללא תפוגה), ומסמנים את ההרשאות:', '', ''),
    { scopes: missing },
    S('לוחצים "Generate token", מעתיקים את הטוקן, ומדביקים אותו כאן למטה בתיבה "טוקן חדש של Meta". המערכת בודקת אותו ושומרת אותו בשרת בלבד.'),
  ]
}

const pageLabel = p => p.name || `עמוד ${p.id}`

/**
 * facts → { items: [{ id, group, title, ok, level: ok | warn | bad, summary, steps?, action? }], counts }
 * facts: { meta: { source, valid, error, expiresAt, scopes, pages: [{ id, name, ig, tasks, inbox, leads, messages, leadgen, error }],
 *          unassigned: [{ id, name }] }, green: { configured, state, phone, error }, drive: { connected, error, errorLink },
 *          calendar: { connected, oauthReady }, ga4: { configured } }
 */
export function connectionPlan(facts = {}, { now = Date.now() } = {}) {
  const items = []
  const m = facts.meta || {}
  const scopes = new Set(m.scopes || [])
  const missingOf = need => need.scopes.filter(s => !scopes.has(s))

  // 1 · the token itself
  if (!m.source || m.source === 'none') {
    items.push({ id: 'meta-token', group: 'meta', title: 'החיבור ל-Meta (פייסבוק ואינסטגרם)', ok: false, level: 'bad', summary: 'אין טוקן של Meta במערכת.', steps: tokenSteps(), action: 'token' })
  } else if (m.valid === false || m.error) {
    items.push({ id: 'meta-token', group: 'meta', title: 'החיבור ל-Meta (פייסבוק ואינסטגרם)', ok: false, level: 'bad', summary: `הטוקן של Meta לא עובד${m.error ? `: ${m.error}` : ''}. בלעדיו לא נכנסים לידים, הודעות ופרסומים.`, steps: tokenSteps(), action: 'token' })
  } else if (m.source === 'code') {
    items.push({ id: 'meta-token', group: 'meta', title: 'החיבור ל-Meta (פייסבוק ואינסטגרם)', ok: false, level: 'bad', summary: 'הטוקן הנוכחי כתוב בקוד של האתר, והקוד ציבורי. צריך ליצור טוקן חדש (הישן יבוטל) ולהדביק אותו כאן.', steps: tokenSteps(), action: 'token' })
  } else {
    const exp = m.expiresAt ? Number(m.expiresAt) * 1000 : 0
    const soon = exp && exp - now < 14 * 864e5
    items.push({ id: 'meta-token', group: 'meta', title: 'החיבור ל-Meta (פייסבוק ואינסטגרם)', ok: !soon, level: soon ? 'warn' : 'ok', summary: soon ? `הטוקן פג ב-${new Date(exp).toLocaleDateString('he-IL')}. כדאי ליצור טוקן חדש ללא תפוגה.` : `מחובר${m.source === 'system' ? ' (טוקן שהודבק במערכת)' : ''}${exp ? '' : ' · ללא תפוגה'}.`, ...(soon ? { steps: tokenSteps(), action: 'token' } : {}) })
  }

  // 2 · permissions per feature (only when the token answers)
  if (m.valid !== false && !m.error && m.source && m.source !== 'none') {
    for (const [id, need] of Object.entries(META_NEEDS)) {
      const miss = missingOf(need)
      items.push({ id: `scope-${id}`, group: 'meta', title: need.he, ok: !miss.length, level: miss.length ? 'warn' : 'ok', summary: miss.length ? `חסרות הרשאות: ${miss.join(', ')}` : 'כל ההרשאות קיימות.', ...(miss.length ? { steps: tokenSteps(ALL_SCOPES.filter(s => !scopes.has(s))), action: 'token', missing: miss } : {}) })
    }
  }

  // 3 · every page the token reaches
  for (const p of m.pages || []) {
    const probs = [], steps = []
    let action = null
    if (p.error) probs.push(`לא נקרא: ${p.error}`)
    if (!p.inbox) { probs.push('לא מחובר לתיבת ההודעות'); action = 'page-on' }
    else if (p.messages === false) { probs.push('לא מקבל הודעות מסנג׳ר'); action = 'page-on' }
    if (p.leads && p.leadgen === false) { probs.push('לא מקבל לידים מהטפסים'); action = 'page-on' }
    const tasks = new Set(p.tasks || [])
    if (tasks.size && !tasks.has('CREATE_CONTENT') && !tasks.has('MANAGE')) {
      probs.push('אין הרשאה לפרסם פוסטים בעמוד')
      steps.push(S('בהגדרות העסק → משתמשי מערכת → afik-api → "Assign assets" (הקצאת נכסים).', LINKS.systemUsers, 'משתמשי מערכת'), S(`בוחרים "Pages" → ${pageLabel(p)} → מסמנים "Full control" (שליטה מלאה) → Save.`), S('חוזרים לכאן ולוחצים "בדיקה מחדש".'))
    }
    if (!p.ig) {
      steps.push(S(`כדי לפרסם ולקבל הודעות באינסטגרם, מקשרים חשבון אינסטגרם מקצועי לעמוד ${pageLabel(p)}: בהגדרות העסק → "Instagram accounts" → Add → מתחברים לחשבון.`, LINKS.igAccounts, 'חשבונות אינסטגרם'), S('החשבון חייב להיות מקצועי (עסקי או יוצר). באפליקציית אינסטגרם: הגדרות → סוג חשבון → מעבר לחשבון מקצועי.', LINKS.igProfessional, 'איך עושים'), S('אחר כך: בהגדרות העסק → משתמשי מערכת → afik-api → Assign assets → Instagram accounts → החשבון → Full control.', LINKS.systemUsers, 'משתמשי מערכת'))
    }
    if (action === 'page-on') steps.unshift(S('לוחצים "חיבור בלחיצה" — המערכת מוסיפה את העמוד לתיבה ומחברת אותו להודעות וללידים.'))
    const ok = !probs.length
    items.push({ id: `page-${p.id}`, group: 'pages', pageId: p.id, title: pageLabel(p), ok, level: ok ? (p.ig ? 'ok' : 'warn') : probs.some(x => /לידים|לא נקרא/.test(x)) ? 'bad' : 'warn', summary: ok ? `מחובר${p.inbox ? ' · בתיבת ההודעות' : ''}${p.leads ? ' · לידים' : ''}${p.ig ? ` · אינסטגרם @${p.ig.username || p.ig}` : ' · אין אינסטגרם מקושר'}` : probs.join(' · '), ig: p.ig || null, ...(steps.length ? { steps } : {}), ...(action ? { action, name: p.name || '' } : {}) })
  }
  // a page in our lists that the token doesn't reach (never given to the System User, or removed)
  for (const p of m.unassigned || []) {
    items.push({ id: `page-${p.id}`, group: 'pages', pageId: p.id, title: pageLabel(p), ok: false, level: 'bad', summary: 'העמוד מופיע אצלנו אבל משתמש המערכת לא מקבל אליו גישה.', steps: [
      S('בהגדרות העסק → Accounts → Pages: אם העמוד לא ברשימה, לוחצים "Add" → "Add a Page" (עמוד שלכם) או "Request access" (עמוד של מישהו אחר — הוא יאשר).', LINKS.pages, 'עמודים'),
      S(`משתמשי מערכת → afik-api → "Assign assets" → Pages → ${pageLabel(p)} → "Full control" → Save.`, LINKS.systemUsers, 'משתמשי מערכת'),
      S('חוזרים לכאן ולוחצים "בדיקה מחדש", ואז "חיבור בלחיצה".'),
    ] })
  }
  if (m.valid !== false && !m.error && m.source && m.source !== 'none') {
    items.push({ id: 'page-add', group: 'pages', title: 'עמוד נוסף (למשל עמוד של פרויקט או של שותף)', ok: true, level: 'info', summary: 'כדי לחבר עמוד שעוד לא כאן:', steps: [
      S('בהגדרות העסק → Pages → "Add" → "Add a Page" או "Request access".', LINKS.pages, 'עמודים'),
      S('משתמשי מערכת → afik-api → "Assign assets" → Pages → העמוד → "Full control" → Save.', LINKS.systemUsers, 'משתמשי מערכת'),
      S('חוזרים לכאן ולוחצים "בדיקה מחדש" — העמוד יופיע ברשימה עם "חיבור בלחיצה".'),
    ] })
  }

  // 4 · WhatsApp (Green API)
  const g = facts.green || {}
  if (!g.configured) items.push({ id: 'green', group: 'whatsapp', title: 'וואטסאפ של המשרד', ok: false, level: 'bad', summary: 'הקו לא מוגדר.', steps: [S('ב-Green API → Instances → ה-instance של המשרד → מעתיקים את idInstance ו-apiTokenInstance.', LINKS.green, 'Green API'), S('ב-Vercel → הפרויקט → Settings → Environment Variables: WA_GREENAPI_INSTANCE ו-WA_GREENAPI_TOKEN → Redeploy.')] })
  else if (g.state !== 'authorized') items.push({ id: 'green', group: 'whatsapp', title: 'וואטסאפ של המשרד', ok: false, level: 'bad', summary: g.state === 'notAuthorized' ? 'הקו התנתק מהטלפון.' : `מצב הקו: ${g.state || 'לא ידוע'}${g.error ? ` (${g.error})` : ''}.`, steps: [S('ב-Green API → ה-instance → "Scan QR code".', LINKS.green, 'Green API'), S('בטלפון של המשרד: וואטסאפ → הגדרות → מכשירים מקושרים → קישור מכשיר → סורקים את הקוד.'), S('חוזרים לכאן ולוחצים "בדיקה מחדש".')] })
  else items.push({ id: 'green', group: 'whatsapp', title: 'וואטסאפ של המשרד', ok: true, level: 'ok', summary: `מחובר${g.phone ? ` · ${g.phone}` : ''}.` })

  // 5 · Google
  const d = facts.drive || {}, c = facts.calendar || {}
  items.push(d.connected && !d.error
    ? { id: 'drive', group: 'google', title: 'Google Drive (גיבוי מדיה ומסמכים)', ok: true, level: 'ok', summary: `מחובר${d.email ? ` · ${d.email}` : ''}.` }
    : { id: 'drive', group: 'google', title: 'Google Drive (גיבוי מדיה ומסמכים)', ok: false, level: 'warn', summary: d.error ? `מחובר עם תקלה: ${d.error}` : 'לא מחובר.', steps: [...(d.errorLink ? [S('מפעילים את Google Drive API בפרויקט של גוגל.', d.errorLink, 'הפעלת ה-API')] : []), S('במסך "מדיה וגיבוי בענן" לוחצים "חיבור Google Drive" ומאשרים עם afik.hanahal@gmail.com.', '/admin-panel/assets', 'למסך')] })
  items.push(c.connected
    ? { id: 'calendar', group: 'google', title: 'יומן Google (תיאום פגישות)', ok: true, level: 'ok', summary: `מחובר${c.email ? ` · ${c.email}` : ''}.` }
    : { id: 'calendar', group: 'google', title: 'יומן Google (תיאום פגישות)', ok: false, level: 'warn', summary: 'לא מחובר — פגישות נשמרות במערכת בלבד.', steps: [S('במסך "תיאום פגישות" לוחצים "חבר יומן" ומאשרים עם afik.hanahal@gmail.com.', '/admin-panel/bookings', 'למסך')] })
  if (facts.ga4) items.push(facts.ga4.configured ? { id: 'ga4', group: 'google', title: 'Google Analytics', ok: true, level: 'ok', summary: 'מחובר.' } : { id: 'ga4', group: 'google', title: 'Google Analytics', ok: false, level: 'warn', summary: 'לא מחובר.', steps: [S('במסך "אנליטיקס" מופיעים שלבי החיבור.', '/admin-panel/analytics', 'למסך')] })

  const counts = { ok: items.filter(i => i.level === 'ok').length, warn: items.filter(i => i.level === 'warn').length, bad: items.filter(i => i.level === 'bad').length }
  return { items, counts }
}

/** A token pasted by the office → a clean string or an error in words (never stored if it doesn't look like a Meta token) */
export function cleanMetaToken(t) {
  const s = String(t || '').replace(/\s+/g, '')
  if (!s) return { error: 'הדביקו את הטוקן' }
  if (!/^EA[A-Za-z0-9]{40,}$/.test(s)) return { error: 'זה לא נראה כמו טוקן של Meta (מתחיל ב-EA…)' }
  return { token: s }
}
