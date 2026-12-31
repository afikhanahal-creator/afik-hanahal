import { getTemplate, templateImages, leadProperty, templateFiles, CATEGORIES, sameProject, TEMPLATE_FILES_MAX } from './automations-shared.js'
import { givenName } from './hebrew-names.js'
// Turning an edited WhatsApp message back into a template, and saving a template edit into the automations config.
// Pure and shared by the browser (the chat's "save in place of the template") and the tests.
//
// The message in the box was rendered for one lead ("היי אמיר, … זרובבל 15"). Saving that text as is would send "אמיר" to
// everyone. So the render is marked (renderTemplate(…, { keys: true }) → keyvalue), the edited text is
// aligned with the rendered one character by character, and every filled-in value that survived the edit unchanged goes
// back to its placeholder ({name}, {property}…). A value the user rewrote stays as the user wrote it.

const OPEN = '', SEP = '', CLOSE = ''

/** marked render → { plain, spans: [{ start, end, key }] } */
export function parseMarked(marked = '') {
  let plain = ''
  const spans = []
  const re = new RegExp(`${OPEN}(\\w+)${SEP}([\\s\\S]*?)${CLOSE}`, 'g')
  let last = 0, m
  while ((m = re.exec(marked))) {
    plain += marked.slice(last, m.index)
    spans.push({ start: plain.length, end: plain.length + m[2].length, key: m[1] })
    plain += m[2]
    last = re.lastIndex
  }
  plain += marked.slice(last)
  return { plain, spans }
}

// LCS alignment: for every character of a, its index in b (or -1)
function align(a, b) {
  const n = a.length, m = b.length
  const W = m + 1
  const dp = new Uint16Array((n + 1) * W)
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    dp[i * W + j] = a[i] === b[j] ? dp[(i + 1) * W + j + 1] + 1 : Math.max(dp[(i + 1) * W + j], dp[i * W + j + 1])
  }
  const map = new Array(n).fill(-1)
  let i = 0, j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) { map[i] = j; i++; j++ }
    else if (dp[(i + 1) * W + j] >= dp[i * W + j + 1]) i++
    else j++
  }
  return map
}

/** edited message + the marked render it came from → template text with placeholders back */
export function untemplate(edited = '', marked = '') {
  const { plain, spans } = parseMarked(marked)
  if (!spans.length) return edited
  let repl = []
  if (plain.length * edited.length <= 4e6) {
    const map = align(plain, edited)
    for (const sp of spans) {
      const idx = []
      for (let k = sp.start; k < sp.end; k++) idx.push(map[k])
      const whole = idx.every((v, k) => v >= 0 && (k === 0 || v === idx[k - 1] + 1))
      if (whole) repl.push({ from: idx[0], to: idx[idx.length - 1] + 1, key: sp.key })
    }
  } else {
    // a very long text: the first occurrence of each value that is long enough to be unambiguous
    for (const sp of spans) {
      const val = plain.slice(sp.start, sp.end)
      const at = val.length >= 3 ? edited.indexOf(val) : -1
      if (at >= 0 && !repl.some(r => at < r.to && at + val.length > r.from)) repl.push({ from: at, to: at + val.length, key: sp.key })
    }
  }
  repl = repl.sort((x, y) => y.from - x.from)
  let out = edited
  for (const r of repl) out = out.slice(0, r.from) + `{${r.key}}` + out.slice(r.to)
  return out
}

/** A template edit into the automations config (same shape the templates tab saves). Returns a new config. */
export function withTemplate(cfg = {}, tpl = {}, patch = {}) {
  const next = JSON.parse(JSON.stringify(cfg || {}))
  const id = patch.id || tpl.id
  const merged = { cat: tpl.cat || 'general', he: tpl.he || '', en: tpl.en || '', he_title: tpl.he_title || '', en_title: tpl.en_title || '', image: tpl.image || '', project: tpl.project || '', files: tpl.files || [], ...patch }
  delete merged.id
  // image = the template's picture (an https URL); none = no key at all
  const image = typeof merged.image === 'string' && /^https:\/\//i.test(merged.image.trim()) ? merged.image.trim() : ''
  const project = typeof merged.project === 'string' ? merged.project.trim().slice(0, 80) : ''
  const files = templateFiles(merged)
  // a picture per project + the project the main picture belongs to (lib/automations-shared.js templateImage)
  const images = templateImages(patch.images !== undefined ? { images: patch.images } : tpl)
  const imageProject = String((patch.imageProject !== undefined ? patch.imageProject : tpl.imageProject) || '').replace(/\s+/g, ' ').trim().slice(0, 80)
  next.templates = { ...(next.templates || {}), [id]: { cat: merged.cat, he: merged.he, en: merged.en, he_title: merged.he_title, en_title: merged.en_title, ...(image ? { image } : {}), ...(project ? { project } : {}), ...(files.length ? { files } : {}),
    ...(!id.startsWith('pt_') && /^\d{1,20}$/.test(String(patch.pid ?? tpl.pid ?? '')) ? { pid: String(patch.pid ?? tpl.pid) } : {}),
    ...(Object.keys(images).length ? { images } : {}), ...(image && imageProject ? { imageProject } : {}) } }
  next.deletedTemplates = (next.deletedTemplates || []).filter(d => d !== id)
  return next
}

/** Files sent in a chat → kept on a template (sent again in one click): added after its own files, a link it already has is
 *  skipped, up to TEMPLATE_FILES_MAX → { next, added, skipped, dropped } (dropped = over the limit) */
export function addFilesToTemplate(cfg = {}, tpl = {}, files = []) {
  const have = templateFiles(tpl)
  const seen = new Set(have.map(f => f.url))
  if (tpl.image) seen.add(tpl.image)
  const fresh = templateFiles({ files: (files || []).filter(f => f?.url && !seen.has(f.url) && (seen.add(f.url), true)) })
  const room = Math.max(0, TEMPLATE_FILES_MAX - have.length)
  const take = fresh.slice(0, room)
  const skipped = (files || []).length - fresh.length
  return { next: withTemplate(cfg, tpl, { files: [...have, ...take] }), added: take.length, skipped: Math.max(0, skipped), dropped: fresh.length - take.length }
}

/** Back to the built-in wording: drops the office's override of a built-in template */
export function withoutOverride(cfg = {}, id) {
  const next = JSON.parse(JSON.stringify(cfg || {}))
  if (next.templates) delete next.templates[id]
  return next
}

export const newTemplateId = () => `c_${Date.now().toString(36)}`

/** A message from a chat → a template that fits every lead: the lead's project / listing becomes {property} and their first
 *  name {name} (whole words only — "רון" inside "ירון" stays). */
export function messageToTemplate(text = '', lead = {}) {
  let out = String(text || '')
  const esc = v => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const word = v => new RegExp(`(^|[^\\p{L}\\p{N}])${esc(v)}(?=$|[^\\p{L}\\p{N}])`, 'gu')
  const prop = String(leadProperty(lead) || '').trim()
  if (prop.length >= 2) out = out.replace(word(prop), (m, pre) => `${pre}{property}`)
  const first = String(givenName(lead?.name || '') || '').trim()
  if (first.length >= 2) out = out.replace(word(first), (m, pre) => `${pre}{name}`)
  return out
}

/** A short name from the message itself: the project, then its first words without the greeting ("זרובבל 15 · מצרפים את המחירון") */
export function autoTitle(project = '', text = '') {
  let x = String(text || '').replace(/\{property\}/g, String(project || '').trim()).replace(/\{[a-z]+\}/g, '').replace(/^\s*(היי|שלום|הי|hi|hello|hey)(?=[\s,.!?]|$)/i, '')
    .replace(/^[\s,.!?:;\-–]+/, '').replace(/\s+([,.!?;:])/g, '$1').replace(/\s+/g, ' ').trim()
  if (x.length > 34) x = `${x.slice(0, 34).replace(/\s+\S*$/, '')}…`
  const p = String(project || '').trim()
  if (p && x.startsWith(p)) x = x.slice(p.length).replace(/^[\s,.!?:;\-–·]+/, '')
  return [p, x].filter(Boolean).join(' · ')
}

/** The projects / groups a template can belong to: the templates' own (most used first), then the leads' projects */
export function knownProjects(tpls = [], leads = [], max = 30) {
  const seen = []
  const add = (name, n = 1) => {
    const v = String(name || '').replace(/\s+/g, ' ').trim()
    if (!v || v.length > 80) return
    const hit = seen.find(x => sameProject(x.name, v))
    if (hit) hit.n += n; else seen.push({ name: v, n, tpl: 0 })
  }
  for (const t of tpls) if (t?.project) { add(t.project); const h = seen.find(x => sameProject(x.name, t.project)); if (h) h.tpl++ }
  for (const l of leads) add(leadProperty(l || {}))
  return seen.sort((a, b) => b.tpl - a.tpl || b.n - a.n).slice(0, max).map(x => ({ name: x.name, templates: x.tpl, leads: x.n - x.tpl }))
}

/** Name ideas for a template — "<category> · <project>", "<project> · <first words>", the first words — none already taken */
export function titleIdeas({ project = '', cat = '', text = '', lang = 'he', taken = [] } = {}) {
  const p = String(project || '').trim()
  const c = CATEGORIES.find(x => x.id === cat)
  const short = c ? (lang === 'en' ? c.en_short : c.short) : ''
  const used = new Set(taken.map(x => String(x || '').trim()).filter(Boolean))
  const free = name => { if (!used.has(name)) return name; for (let i = 2; i < 50; i++) if (!used.has(`${name} ${i}`)) return `${name} ${i}`; return name }
  const raw = [p && short && `${short} · ${p}`, p && autoTitle(p, text), autoTitle('', text), p]
  const out = []
  for (const r of raw) { const v = String(r || '').trim(); if (v && v !== p + ' · ' && !out.includes(free(v))) out.push(free(v)) }
  return out.slice(0, 4)
}

/** "שמירת תבנית" in a chat: the message in the box (written for one lead, then edited) → the template's new wording.
 *  · every value of this lead that survived the edit is a placeholder again (untemplate over the marked render);
 *  · a name / project typed again by hand becomes one too — unless the template itself has those very words (a project's own
 *    template says its project in words; a template may be signed by someone with the lead's first name);
 *  · what this lead's message didn't show because a detail was missing (a [[ … ]] part, an unknown name) stays in the
 *    template, next to the words it followed; a part the person deleted stays deleted. */
export function savedWording(tpl = {}, lang = 'he', edited = '', marked = '', lead = {}) {
  const src = String((lang === 'en' ? (tpl.en || tpl.he) : (tpl.he || tpl.en)) || '')
  let out = untemplate(String(edited || '').trim(), marked)
  // a value found inside a longer word ("יניב" in "יניבה") was never that value; one Hebrew prefix letter is fine ("ליניב")
  const values = {}
  { const p = parseMarked(marked); for (const s of p.spans) values[s.key] ??= p.plain.slice(s.start, s.end) }
  out = out.replace(/([\p{L}\p{N}]*)\{(\w+)\}([\p{L}\p{N}]*)/gu, (m, pre, key, post) =>
    (values[key] == null || src.includes(m) || (!post && /^[ובלכמשה]?$/.test(pre)) ? m : `${pre}${values[key]}${post}`))
  const esc = v => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const back = (value, key) => {
    const v = String(value || '').trim()
    // "לרונן", "ורונן" too, for a name long enough not to be the end of another word
    const word = new RegExp(`((?:^|[^\\p{L}\\p{N}])${v.length >= 3 ? '[לו]?' : ''})${esc(v)}(?=$|[^\\p{L}\\p{N}])`, 'gu')
    if (v.length >= 2 && !word.test(src)) out = out.replace(new RegExp(word.source, 'gu'), (m, pre) => `${pre}{${key}}`)
  }
  const filled = new Set(Object.keys(values))
  if (!String(tpl.project || '').trim()) back(leadProperty(lead), 'property')
  back(values.name ?? givenName(lead?.name || ''), 'name')

  const putBack = (raw, at) => {
    const before = src.slice(0, at).split(/\n|\}|\]\]/).pop()
    const ctx = before.trimEnd().slice(-24)
    if (ctx.trim().length < 2 || out.split(ctx).length !== 2) return
    const i = out.indexOf(ctx) + ctx.length
    out = out.slice(0, i) + before.slice(before.trimEnd().length) + raw + out.slice(i)
  }
  for (const m of src.matchAll(/\[\[([\s\S]*?)\]\]|\{(\w+)\}/g)) {
    if (m[2]) { if (!filled.has(m[2]) && !out.includes(m[0])) putBack(m[0], m.index); continue }
    const keys = [...m[1].matchAll(/\{(\w+)\}/g)].map(x => x[1])
    const inner = m[1].trim()
    if (inner && out.includes(inner) && !out.includes(m[0])) out = out.replace(inner, () => m[0].replace(m[1], inner))
    else if (keys.some(k => !filled.has(k)) && !out.includes(m[0])) putBack(m[0], m.index)
  }
  return out
}

/** One template's wording in one language, over the freshest config → { next, prev } (prev = what undo puts back; null = the
 *  built-in as it came). Its picture, files, name, project and the other language stay. */
export function overwriteWording(cfg = {}, tpl = {}, lang = 'he', text = '') {
  return { next: withTemplate(cfg, tpl, { [lang === 'en' ? 'en' : 'he']: text }), prev: cfg?.templates?.[tpl.id] || null }
}
export function undoOverwrite(cfg = {}, id = '', prev = null) {
  if (!prev) return withoutOverride(cfg, id)
  return { ...cfg, templates: { ...(cfg.templates || {}), [id]: prev } }
}

/** a phrase of stored wordings replaced, nothing else of the template: list = [{ id, l: 'he' | 'en', from, to }]. The phrase must be
 *  there exactly once, otherwise that text stays as it is and is reported. → { cfg, done: [id:l], skipped: [id:l], before: { id: { l: text } } } */
export function swapWording(cfg, list = []) {
  const templates = { ...(cfg?.templates || {}) }, done = [], skipped = [], before = {}
  for (const w of Array.isArray(list) ? list : []) {
    const key = `${w?.id}:${w?.l}`, t = templates[w?.id], text = ['he', 'en'].includes(w?.l) ? t?.[w.l] : ''
    const from = String(w?.from || ''), to = String(w?.to || '').trim()
    if (typeof text !== 'string' || !text || !from || !to || text.split(from).length !== 2) { skipped.push(key); continue }
    before[w.id] = { ...before[w.id], [w.l]: before[w.id]?.[w.l] ?? text }
    templates[w.id] = { ...t, [w.l]: text.split(from).join(to) }
    done.push(key)
  }
  return { cfg: { ...cfg, templates }, done, skipped, before }
}

/** a project's own opening = the template its leads' box and the automatic welcome start with (rules.welcome.byProject). Its other names give way,
 *  `drop` takes the ready answer it replaces out of the lists, `types` = what the messages call a property → { cfg } | { error } */
export function setOpening(cfg = {}, { opening = {}, drop = [], types = {} } = {}) {
  for (const id of Object.values(opening)) if (!getTemplate(cfg, id)) return { error: `no such template: ${id}` }
  const w = cfg.rules?.welcome || {}, by = Object.fromEntries(Object.entries(w.byProject || {}).filter(([p]) => !Object.keys(opening).some(o => sameProject(o, p))))
  return { cfg: { ...cfg, rules: { ...(cfg.rules || {}), welcome: { ...w, byProject: { ...by, ...opening } } },
    deletedTemplates: [...new Set([...(cfg.deletedTemplates || []), ...drop.map(String).filter(id => /^pt_\d+_[a-z]+$/.test(id))])],
    propertyTypes: { ...(cfg.propertyTypes || {}), ...Object.fromEntries(Object.entries(types).filter(([id, v]) => /^\d+$/.test(id) && String(v || '').trim()).map(([id, v]) => [id, String(v).trim().slice(0, 40)])) } } }
}
