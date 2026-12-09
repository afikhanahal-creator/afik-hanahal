// The language a person is written to (2026-12-09 — the office: "the templates must be in Hebrew, with an option to switch
// them to English when we talk to an English speaker"). The admin itself is always Hebrew; the MESSAGE language is per
// person: leadLang() (the office's choice saved on the lead as msgLang, else the English site, else Hebrew), and a choice
// made in any templates window is remembered for that person — on the CRM lead (afik:lead-msg-lang → the admin's
// updateLead, so the automations write to them in that language too) and in this browser by phone (a chat that isn't a lead).
import { useEffect, useState } from 'react'
import { leadLang } from '../../lib/automations-shared.js'

const KEY = 'afik_msg_lang_v1'
const subs = new Set()
const tail = (p) => String(p || '').replace(/\D/g, '').slice(-9)
function readMap() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch { return {} } }

export function msgLangOf(lead) {
  const own = lead?.msgLang || lead?.crm_data?.msgLang
  if (own === 'en' || own === 'he') return own
  const t = tail(lead?.phone || lead?.crm_data?.phone)
  const m = t ? readMap()[t] : ''
  return m === 'en' || m === 'he' ? m : leadLang(lead)
}

export function setMsgLang(lead, lang) {
  if (lang !== 'en' && lang !== 'he') return
  const t = tail(lead?.phone || lead?.crm_data?.phone)
  if (t) { const m = readMap(); m[t] = lang; try { localStorage.setItem(KEY, JSON.stringify(m)) } catch {} }
  const id = lead?.id
  if (id != null) {   // the admin saves it only on a lead it has (a chat that isn't a lead keeps it in this browser)
    try { window.dispatchEvent(new CustomEvent('afik:lead-msg-lang', { detail: { id, lang } })) } catch {}
  }
  subs.forEach(fn => { try { fn() } catch {} })
}

// [lang, setLang] for one person; every open window showing the same person follows a change
export function useMsgLang(lead) {
  const key = tail(lead?.phone || lead?.crm_data?.phone) || String(lead?.id || '')
  const [lang, set] = useState(() => msgLangOf(lead))
  useEffect(() => { set(msgLangOf(lead)) }, [key, lead?.msgLang, lead?.crm_data?.msgLang]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const fn = () => set(msgLangOf(lead)); subs.add(fn); return () => subs.delete(fn) }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return [lang, (l) => { set(l); setMsgLang(lead, l) }]
}
