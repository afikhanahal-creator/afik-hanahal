// The pipeline's stages in board order, with their default names and colors (the office can rename them — `stageLabels`).
// Shared by the Lead Center and the chats tab's stage menu.
export const PIPELINE = [
  { id: 'new', he: 'ליד חדש', en: 'New Leads', color: '#3D6E99' },
  { id: 'contacted', he: 'נוצר קשר', en: 'Contacted', color: '#B98A3E' },
  { id: 'discovery', he: 'גילוי', en: 'Discovery', color: '#7A5FAE' },
  { id: 'meeting', he: 'נקבעה פגישה', en: 'Meeting set', color: '#4B57AE' },
  { id: 'negotiating', he: 'במו"מ', en: 'In Negotiation', color: '#B8693A' },
  { id: 'won', he: 'סגירה', en: 'Closed Won', color: '#2F8A5F' },
  // partners, not clients: brokers, developers, suppliers we work with (2026-12-15)
  { id: 'partner', he: 'שיתופי פעולה', en: 'Partnerships', color: '#9A4F82' },
  { id: 'lost', he: 'ללא מענה', en: 'No Answer', color: '#8E8A80' },
  { id: 'irrelevant', he: 'לא רלוונטי', en: 'Not relevant', color: '#5F5B54' },
  { id: 'nurture', he: 'לחזור בעוד כמה חודשים', en: 'Nurture (later)', color: '#3E8E9C' },
]
export function stageLabel(st, lang = 'he', stageLabels = {}) {
  const o = stageLabels?.[st.id] || {}
  return (lang === 'en' ? o.en : o.label) || st[lang === 'en' ? 'en' : 'he']
}
/** The note a conversation summary leaves on the lead (crm_data.notes, kind 'wa') */
export function summaryNote(sum = {}, lang = 'he') {
  const en = lang === 'en'
  const lines = [`${en ? 'AI chat summary' : 'סיכום שיחה (AI)'}: ${String(sum.summary || '').trim()}`]
  if (sum.leadWants) lines.push(`${en ? 'Wants' : 'מה רוצים'}: ${sum.leadWants}`)
  if (sum.agreed?.length) lines.push(`${en ? 'Agreed' : 'סוכם'}: ${sum.agreed.join(' · ')}`)
  if (sum.openQuestions?.length) lines.push(`${en ? 'Open' : 'פתוח'}: ${sum.openQuestions.join(' · ')}`)
  if (sum.nextStep) lines.push(`${en ? 'Next step' : 'הצעד הבא'}: ${sum.nextStep}`)
  return lines.join('\n')
}
