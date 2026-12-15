// The office computer's doorbell: Windows runs it every 5 minutes (agent/install-watch.ps1). It asks the CRM one small question, with no AI and no
// credits. Only when a person's request is really due, and Chrome is open, does it start Claude once, with the prompt in queue-task.md.
// State and log: ~/.afik/queue-watch.json / .log. `--dry` shows the decision and starts nothing.
import { execFile, spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, appendFileSync, readdirSync, statSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { VERSION, post } from './market-agent.mjs'

export const HOURS = [8, 22], RUNS_MAX = 6, FAILS_MAX = 2, REST_MS = 60 * 60e3, RUN_MS = 30 * 60e3, LOGIN_MS = 60 * 60e3
const DIR = join(homedir(), '.afik'), STATE = join(DIR, 'queue-watch.json'), LOG = join(DIR, 'queue-watch.log'), HERE = dirname(fileURLToPath(import.meta.url))

/** may Claude be started now? A run that did nothing rests for an hour, and after two of those it waits for tomorrow: credits are never burned in a loop */
export function decide({ ready = {}, chrome = false, login = false, state = {}, now = Date.now() }) {
  if (!ready.ready || ready.simulation) return { go: false, why: ready.reason || 'אין משימות שהגיע זמנן' }
  if (!chrome) return { go: false, why: 'Chrome סגור' }
  if (!login) return { go: false, why: 'צריך להתחבר ל-Claude פעם אחת במחשב' }
  if ((state.fails || 0) >= FAILS_MAX) return { go: false, why: 'שתי הפעלות היום לא הצליחו. ינסה שוב מחר' }
  if ((state.runs || 0) >= RUNS_MAX) return { go: false, why: 'הגענו למספר ההפעלות ליום' }
  if (now < (state.rest || 0)) return { go: false, why: 'מנוחה אחרי הפעלה שלא הצליחה' }
  return { go: true, why: '' }
}
/** the day's counters start again every morning */
export const today = (s, day) => (s?.day === day ? s : { day, runs: 0, fails: 0, rest: 0, loginAt: s?.loginAt || 0, login: !!s?.login })
export const after = (s, worked, now = Date.now()) => ({ ...s, runs: (s.runs || 0) + 1, fails: worked ? 0 : (s.fails || 0) + 1, rest: worked ? 0 : now + REST_MS })

/** the newest Claude the desktop app brought with it; its folder's name changes with every update */
export function claudePath(root = join(process.env.APPDATA || '', 'Claude', 'claude-code')) {
  const found = []
  const look = (d, deep) => { for (const f of existsSync(d) ? readdirSync(d, { withFileTypes: true }) : []) { const p = join(d, f.name); if (f.isDirectory() && deep) look(p, deep - 1); else if (f.name === 'claude.exe') found.push(p) } }
  look(root, 2)
  return found.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] || ''
}
const run = (file, args) => new Promise(done => execFile(file, args, { windowsHide: true, timeout: 20000 }, (e, out) => done(e && !out ? '' : String(out))))
const say = t => appendFileSync(LOG, `${new Date().toISOString()} ${t}\n`)

/** only what the job needs: this folder's two scripts, its own log and work files, and Chrome. Anything else is refused, not asked. */
export const args = prompt => ['-p', prompt, '--chrome', '--model', 'claude-sonnet-5-5', '--allowedTools', 'mcp__claude-in-chrome__*', 'ToolSearch', 'Read', 'Bash(node market-agent.mjs:*)', 'Bash(python afik.py:*)', 'Write(./work/**)', 'Edit(./work/**)', 'Edit(./log.md)']

async function main() {
  const now = Date.now(), d = new Date(), day = d.toLocaleDateString('en-CA'), dry = process.argv.includes('--dry')
  if (!dry && (d.getHours() < HOURS[0] || d.getHours() >= HOURS[1])) return
  const { token } = JSON.parse(readFileSync(join(DIR, 'market-agent.json'), 'utf8'))
  let s = today(existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {}, day)
  const save = () => writeFileSync(STATE, JSON.stringify(s)), exe = claudePath(), chrome = /chrome\.exe/i.test(await run('tasklist', ['/FI', 'IMAGENAME eq chrome.exe', '/NH']))
  if (!s.login || now - s.loginAt > LOGIN_MS) { s.login = !!exe && /"loggedIn":\s*true/.test(await run(exe, ['auth', 'status'])); s.loginAt = now }
  const ask = () => post('market-agent-ready', { version: VERSION, chrome: chrome ? 'ok' : 'closed', runner: s.login ? 'ok' : 'login' }, token)
  const ready = await ask(), can = decide({ ready, chrome, login: s.login, state: s, now })
  if (dry) return console.log(JSON.stringify({ ...can, ready, chrome, login: s.login, runs: s.runs }))
  save()
  if (!can.go) { if (ready.ready) say(`waits: ${can.why}`); return }
  mkdirSync(join(HERE, 'work'), { recursive: true })
  say(`start: ${ready.action} ${ready.id}`)
  const code = await new Promise(done => {
    const p = spawn(exe, args(readFileSync(join(HERE, 'queue-task.md'), 'utf8')), { cwd: HERE, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }), t = setTimeout(() => p.kill(), RUN_MS)
    let out = ''
    p.stdout.on('data', x => { out = (out + x).slice(-600) }); p.on('error', () => done(-1)); p.on('close', c => { clearTimeout(t); say(out.replace(/\s+/g, ' ').trim()); done(c) })
  })
  // it worked only if the CRM no longer offers the same job
  const left = await ask().catch(() => ready), worked = code === 0 && left.id !== ready.id
  s = after(s, worked); save(); say(worked ? 'done' : `did nothing (${code})`)
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { try { say(`error: ${e.message}`) } catch {} })
