// Green API's webhook deliveries (POST /api/meta/green-hook) → rows of public.wa_messages (server/wa-messages-migration.sql).
// Pure; tested in green-hook.test.mjs. Every message of the line arrives here as it happens: incomingMessageReceived (the lead
// wrote), outgoingAPIMessageReceived (the system sent), outgoingMessageReceived (sent from the office phone) and
// outgoingMessageStatus (sent / delivered / read / failed). Groups, statuses (stories) and calls are ignored. This is also
// where the future chatbot will hear an incoming message first.

const phoneOf = chatId => (/^(\d{8,15})@c\.us$/.exec(String(chatId || '')) || [])[1] || ''
const clip = (s, n) => (s == null ? null : String(s).slice(0, n))

/** A message with buttons as text, for the office's chat screens */
export const buttonsBody = ({ body, footer, buttons = [] }) => [body, '', ...buttons.map(b => `▫️ ${b.text}`), ...(footer ? ['', footer] : [])].join('\n').trim()

/** The button a person tapped → { id, text, on } or null. The name of the notice depends on the phone (iOS, Android, Web) */
export function tappedButton(md = {}) {
  if (md?.typeMessage === 'pollUpdateMessage') {   // a choice in a poll; none chosen = the person took it back
    const v = (md.pollMessageData?.votes || []).find(x => x?.optionVoters?.length)
    return v ? { id: '', text: clip(v.optionName, 200), on: md.pollMessageData.stanzaId || null, poll: true } : null
  }
  if (!['interactiveButtonsResponse', 'templateButtonsReplyMessage', 'buttonsResponseMessage'].includes(md?.typeMessage)) return null
  const r = md.interactiveButtonsResponse || md.templateButtonReplyMessage || md.templateButtonsReplyMessage || md.buttonsResponseMessage || {}
  const id = r.selectedId ?? r.selectedButtonId, text = r.selectedDisplayText ?? r.selectedButtonText
  return id == null && text == null ? null : { id: clip(id ?? '', 100), text: clip(text ?? '', 200), on: r.stanzaId || null }
}

/** messageData → { type, body, file_url, file_name, mime, quoted } */
export function messageParts(md = {}) {
  const type = md.typeMessage || 'textMessage'
  const file = md.fileMessageData || {}
  const ext = md.extendedTextMessageData || {}
  let body = md.textMessageData?.textMessage ?? ext.text ?? file.caption ?? null
  if (type === 'locationMessage' || type === 'liveLocationMessage') {
    const l = md.locationMessageData || md.liveLocationMessageData || {}
    body = [l.nameLocation, l.address].filter(Boolean).join(' · ') || null
  }
  if (type === 'contactMessage') body = md.contactMessageData?.displayName || null
  if (type === 'reactionMessage') body = ext.text || null
  if (type === 'pollMessage' && md.pollMessageData) body = buttonsBody({ body: md.pollMessageData.name || '', buttons: (md.pollMessageData.options || []).map(o => ({ text: o.optionName })) }) || null
  const tap = tappedButton(md)
  if (tap) body = tap.text || body
  const shown = md.interactiveButtonsReply || md.interactiveButtons
  if ((type === 'interactiveButtonsReply' || type === 'interactiveButtons') && shown) body = buttonsBody({ body: shown.contentText, footer: shown.footerText, buttons: (shown.buttons || []).map(b => ({ text: b.buttonText })) })
  if (type === 'listResponseMessage') body = md.listResponseMessage?.title || body
  const q = md.quotedMessage || ext.quotedMessage || null
  return {
    type,
    body: clip(body, 8000),
    file_url: clip(file.downloadUrl, 1000),
    file_name: clip(file.fileName, 300),
    mime: clip(file.mimeType, 120),
    quoted: q ? { id: q.stanzaId || null, text: clip(q.textMessage || q.caption || q.text || '', 400), out: q.participant ? undefined : undefined } : null,
  }
}

/**
 * One delivery → what to store:
 *   { kind: 'message', row }               a new message (upsert by id)
 *   { kind: 'status', id, status, phone }  a delivery status of one of ours
 *   { kind: 'state', state }               the line connected / disconnected
 *   { kind: 'ignore', why }
 */
export function parseGreenHook(b) {
  if (!b || typeof b !== 'object') return { kind: 'ignore', why: 'empty' }
  const t = b.typeWebhook
  if (t === 'outgoingMessageStatus') {
    const phone = phoneOf(b.chatId)
    if (!b.idMessage || !phone) return { kind: 'ignore', why: 'status without a chat' }
    return { kind: 'status', id: String(b.idMessage), status: String(b.status || ''), phone }
  }
  if (t === 'stateInstanceChanged') return { kind: 'state', state: String(b.stateInstance || '') }
  if (!['incomingMessageReceived', 'outgoingMessageReceived', 'outgoingAPIMessageReceived'].includes(t)) return { kind: 'ignore', why: t || 'no type' }
  const s = b.senderData || {}
  const phone = phoneOf(s.chatId)
  if (!phone) return { kind: 'ignore', why: 'not a private chat' }      // groups, status broadcasts
  if (!b.idMessage) return { kind: 'ignore', why: 'no id' }
  const incoming = t === 'incomingMessageReceived'
  const p = messageParts(b.messageData)
  const button = incoming ? tappedButton(b.messageData) : null
  const ts = Number(b.timestamp) > 0 ? new Date(Number(b.timestamp) * 1000) : new Date()
  return {
    kind: 'message',
    ...(button ? { button } : {}),
    row: {
      id: String(b.idMessage), phone, direction: incoming ? 'in' : 'out', ...p,
      sender_name: incoming ? clip(s.senderContactName || s.senderName || s.chatName || '', 200) : null,
      status: incoming ? null : 'sent', by_api: incoming ? null : t === 'outgoingAPIMessageReceived',
      ts: ts.toISOString(),
    },
  }
}

/** A stored row → the shape Green's getChatHistory returns (so the chats' normalizeGreenMsg reads it as is) */
export function rowToGreen(r) {
  const file = r.file_url || r.file_name
  return {
    idMessage: r.id, chatId: `${r.phone}@c.us`, type: r.direction === 'in' ? 'incoming' : 'outgoing',
    typeMessage: r.type, timestamp: Math.floor(Date.parse(r.ts) / 1000),
    ...(file ? { caption: r.body || '', downloadUrl: r.file_url || '', fileName: r.file_name || '', mimeType: r.mime || '' } : { textMessage: r.body || '' }),
    ...(r.type === 'reactionMessage' ? { reactedTo: r.quoted?.id || null } : r.quoted?.text ? { quotedMessage: { textMessage: r.quoted.text } } : {}),
    ...(r.direction === 'out' && r.status ? { statusMessage: r.status } : {}),
    ...(r.sender_name ? { senderName: r.sender_name } : {}),
  }
}

/** Green's history + our stored rows for one chat: one list by id, newest last; a stored status that moved further wins */
const RANK = { failed: -1, sent: 1, delivered: 2, read: 3, played: 4 }
export function mergeHistory(green = [], stored = []) {
  const byId = new Map()
  for (const m of green) if (m?.idMessage) byId.set(m.idMessage, m)
  for (const r of stored) {
    const g = rowToGreen(r), have = byId.get(g.idMessage)
    if (!have) byId.set(g.idMessage, g)
    // Green's history keeps a reaction's emoji / target where the chats don't read them: the stored row has both
    else if (g.typeMessage === 'reactionMessage' && (!have.textMessage || !have.reactedTo)) byId.set(g.idMessage, { ...have, textMessage: have.textMessage || g.textMessage, reactedTo: have.reactedTo || g.reactedTo })
    // a message with buttons, or a tap on one: Green's history has no text for it, the stored row does
    else if (g.textMessage && !(have.textMessage || have.caption || have.extendedTextMessage?.text || have.extendedTextMessageData?.text) && /button|poll/i.test(have.typeMessage || '')) byId.set(g.idMessage, { ...have, textMessage: g.textMessage, ...(g.statusMessage && (RANK[g.statusMessage] || 0) > (RANK[have.statusMessage] || 0) ? { statusMessage: g.statusMessage } : {}) })
    else if (g.statusMessage && (RANK[g.statusMessage] || 0) > (RANK[have.statusMessage] || 0)) byId.set(g.idMessage, { ...have, statusMessage: g.statusMessage })
  }
  return [...byId.values()].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
}

/**
 * A message of Green's getChatHistory → a wa_messages row (null when it can't be one). Every chat read through Green fills
 * in what our table missed (messages from before the webhook, one it dropped), so the next open — any screen, any device —
 * is complete from our own database in milliseconds.
 */
export function historyToRow(m, phone) {
  if (!m || typeof m !== 'object' || !m.idMessage || !/^\d{8,15}$/.test(String(phone || ''))) return null
  const t = Number(m.timestamp)
  if (!(t > 0)) return null
  const out = m.type === 'outgoing'
  const type = m.typeMessage || 'textMessage'
  const ext = m.extendedTextMessage || m.extendedTextMessageData || {}
  const q = m.quotedMessage || ext.quotedMessage || null
  const reaction = type === 'reactionMessage'
  const reactedTo = reaction ? (m.reactedTo || q?.stanzaId || ext.stanzaId || null) : null
  let body = m.textMessage ?? ext.text ?? m.caption ?? null
  if (type === 'locationMessage' || type === 'liveLocationMessage') body = [m.nameLocation || m.location?.nameLocation, m.address || m.location?.address].filter(Boolean).join(' · ') || body
  if (type === 'contactMessage') body = m.contact?.displayName || body
  if (body == null && /button|poll/i.test(type)) body = messageParts(m).body
  return {
    id: String(m.idMessage), phone: String(phone), direction: out ? 'out' : 'in', type,
    body: clip(body, 8000), file_url: clip(m.downloadUrl || null, 1000), file_name: clip(m.fileName || null, 300), mime: clip(m.mimeType || null, 120),
    quoted: reaction ? (reactedTo ? { id: reactedTo, text: '' } : null) : q ? { id: q.stanzaId || null, text: clip(q.textMessage || q.caption || q.text || '', 400) } : null,
    sender_name: out ? null : clip(m.senderName || m.senderContactName || '', 200) || null,
    status: out ? (m.statusMessage || 'sent') : null, by_api: out ? !!m.sendByApi : null,
    ts: new Date(t * 1000).toISOString(),
  }
}
