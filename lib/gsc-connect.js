// Google Search Console connected in one click from the admin ("SEO וחשיפה" → Google → "חיבור Search Console"): the office logs in with
// the Google account that already owns the property and approves — no service account to add by hand.
// The same Google OAuth client and callback address as the calendar and Drive (lib/google-calendar.js); the state carries ".gsc." so
// the shared callback knows whose code it is. The refresh token lives in app_settings.google_search_console (service role only).
// The official Search Console API is the permanent way in: Google's own MCP address (searchconsole.googleapis.com/mcp) reads the same
// data, but Google said in December 2026 that it isn't an official server and will be taken down.
import { getSetting, putSetting } from './automations.js'
import { sign, tokenCall, emailOf, REDIRECT_URI, oauthReady } from './google-calendar.js'

export const GSC_KEY = 'google_search_console'
// Not the read-only scope: handing Google the sitemap (lib/index-status.js) needs it. Nothing else is ever written.
export const GSC_SCOPE = 'https://www.googleapis.com/auth/webmasters'
export const makeState = (now = Date.now()) => `${now}.gsc.${sign(`gsc.${now}`)}`
export const isGscState = s => /^\d+\.gsc\./.test(String(s || ''))
export function stateValid(state, now = Date.now()) {
  const [t, kind, sig] = String(state || '').split('.')
  if (kind !== 'gsc' || !t || !sig || sig !== sign(`gsc.${t}`)) return false
  return now - Number(t) < 20 * 60e3
}
export function authUrl() {
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_OAUTH_CLIENT_ID || '', redirect_uri: REDIRECT_URI(), response_type: 'code', scope: `${GSC_SCOPE} openid email`,
    access_type: 'offline', prompt: 'consent select_account', state: makeState(),   // the person picks the account that owns the property
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`
}
export async function connect(code) {
  const d = await tokenCall({ code, grant_type: 'authorization_code', redirect_uri: REDIRECT_URI() })
  if (!/webmasters/.test(d.scope || '')) throw Object.assign(new Error('ההרשאה ל-Search Console לא אושרה. חברו שוב וסמנו את הגישה לנתוני Search Console.'), { result: 'no_scope' })
  if (!d.refresh_token) throw Object.assign(new Error('Google לא החזיר הרשאה קבועה. נסו שוב.'), { result: 'no_refresh' })
  const email = emailOf(d.id_token) || ''
  await putSetting(GSC_KEY, { refresh_token: d.refresh_token, email, connectedAt: new Date().toISOString(), error: null })
  cache = { rt: d.refresh_token, token: d.access_token, exp: Date.now() + (d.expires_in || 3000) * 1000 - 60e3 }
  return { email }
}
/** How the last press of "חיבור Search Console" ended: started · ok · api_off · no_site · denied · old_link · no_scope · no_refresh · error. No personal
 *  detail, so the agent's public log can say it. Never fails the login itself. */
export const TRY_KEY = 'google_search_console_try'
export const noteTry = result => putSetting(TRY_KEY, { at: new Date().toISOString(), result }).catch(() => {})
export const lastTry = async () => (await getSetting(TRY_KEY)).value || null
/** Only forgets the token here. Revoking it at Google would also cut the calendar and Drive: they share the same OAuth client. */
export async function disconnect() { await putSetting(GSC_KEY, null); cache = null }

let cache = null
/** → null (not connected) · { token, email } · { expired: true, email } when Google no longer accepts it */
export async function access() {
  const r = await getSetting(GSC_KEY), s = r.value
  if (r.error) throw new Error('the stored login could not be read')
  if (!s?.refresh_token) return null
  if (cache && cache.rt === s.refresh_token && cache.exp > Date.now()) return { token: cache.token, email: s.email || '' }
  try {
    const d = await tokenCall({ refresh_token: s.refresh_token, grant_type: 'refresh_token' })
    cache = { rt: s.refresh_token, token: d.access_token, exp: Date.now() + (d.expires_in || 3000) * 1000 - 60e3 }
    return { token: cache.token, email: s.email || '' }
  } catch (e) {
    if (e.code === 'invalid_grant') return { expired: true, email: s.email || '' }
    throw e
  }
}
export { oauthReady }
