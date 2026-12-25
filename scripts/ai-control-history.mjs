#!/usr/bin/env node
// One-off: send Afik's stored daily AI usage (the last 60 days) to the AI control center in the kurkoos-group admin.
//   node scripts/ai-control-history.mjs --dry    show what would be sent, send nothing
//   node scripts/ai-control-history.mjs          send
// It asks for the Afik admin password (typed hidden, kept nowhere) and reads the report from the site. The control center's
// secret comes from AI_CONTROL_SECRET or ~/.ai-control/config.json (the file of the office computer's collector).
// Safe to run again: each day + feature has a fixed key, so it replaces and never doubles; calls the site already sent live are
// left out, and live calls that failed to arrive are included (lib/ai-control.js, historyEvents). Numbers only.
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'
import { controlSecret, historyEvents, sendEvents } from '../lib/ai-control.js'

const SITE = 'https://www.afikhanahal.co.il'
const DRY = process.argv.includes('--dry')
const stop = msg => { console.error(msg); process.exit(1) }

function askHidden(question) {
  return new Promise(resolve => {
    process.stdout.write(question)
    const rl = createInterface({ input: process.stdin, output: new Writable({ write: (_c, _e, cb) => cb() }), terminal: true })
    rl.question('', a => { rl.close(); process.stdout.write('\n'); resolve(a) })
  })
}

function secretOf() {
  const fromEnv = controlSecret()
  if (fromEnv) return fromEnv
  const file = join(homedir(), '.ai-control', 'config.json')
  try { return existsSync(file) ? String(JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, '')).secret || '').trim() : '' } catch { return '' }
}

const secret = secretOf()
if (!secret && !DRY) stop('חסר AI_CONTROL_SECRET (לא נמצא גם בקובץ .ai-control/config.json)')

const password = await askHidden('סיסמת האדמין של אפיק הנחל: ')
const login = await fetch(`${SITE}/api/meta/admin-login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }), signal: AbortSignal.timeout(20000) }).then(r => r.json()).catch(() => null)
if (!login?.token) stop('הכניסה נכשלה: בדקו את הסיסמה ונסו שוב')

const res = await fetch(`${SITE}/api/meta/ai-usage?days=60`, { headers: { Authorization: `Bearer ${login.token}` }, signal: AbortSignal.timeout(20000) }).catch(() => null)
const report = res?.ok ? await res.json().catch(() => null) : null
if (!Array.isArray(report?.days)) stop('לא הצלחתי לקרוא את נתוני השימוש מהאתר')

const events = historyEvents(report.days)
const usd = events.reduce((s, e) => s + (e.cost_usd || 0), 0)
console.log(`ימים שמורים: ${report.days.length}. שורות לשליחה: ${events.length}. קריאות: ${events.reduce((s, e) => s + e.calls, 0)}. עלות: $${usd.toFixed(2)}`)
for (const e of events) console.log(`  ${e.dedupe.slice(5).padEnd(34)} ${String(e.calls).padStart(5)}  ${e.cost_usd == null ? '?' : '$' + e.cost_usd.toFixed(4)}`)
if (DRY) { console.log('בדיקה בלבד: לא נשלח כלום'); process.exit(0) }

for (let i = 0; i < events.length; i += 100) {
  const s = await sendEvents(events.slice(i, i + 100), { secret, timeoutMs: 60000 })
  if (s !== 'sent') stop(`השליחה לא הושלמה (${s}). אפשר להריץ שוב: שום דבר לא ייספר פעמיים`)
}
console.log('נשלח בהצלחה')
