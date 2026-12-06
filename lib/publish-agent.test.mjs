import test from 'node:test'
import assert from 'node:assert/strict'
import { AGENT_PLATFORMS, readiness, newJob, jobProgress, jobStatus, jobReport, idemKey, samePost, cleanAgentSettings, stepActions } from './publish-agent.js'
import { start, advance, action, getJob, listJobs, tick } from './publish-agent-server.js'

test('methods are honest: direct only where an official API is connected; Marketplace / Yad2 / Google are guided manual', () => {
  assert.deepEqual(Object.entries(AGENT_PLATFORMS).filter(([, v]) => v.method === 'direct').map(([k]) => k).sort(), ['fb_page', 'instagram', 'site', 'whatsapp'])
  assert.match(AGENT_PLATFORMS.yad2.how, /אוסרים/)
})

test('readiness: invented numbers stop until approved, Instagram needs a photo, a missing city stops, nothing is filled in', () => {
  const sheet = { rows: [{ key: 'city' }, { key: 'price' }] }
  assert.equal(readiness('fb_page', { doc: { content: {}, checks: { numbers: ['999'] } }, sheet }).stop.length, 1)
  assert.equal(readiness('fb_page', { doc: { content: {}, checks: { numbers: ['999'] } }, sheet, approvedWarnings: true }).stop.length, 0)
  assert.match(readiness('instagram', { doc: { content: {} }, sheet, media: [] }).stop[0], /תמונה/)
  assert.match(readiness('site', { doc: { content: {} }, sheet: { rows: [] } }).stop[0], /עיר/)
  assert.match(readiness('fb_page', { doc: {}, sheet }).warn[0], /יכתוב/)
  assert.match(readiness('fb_page', { doc: { content: {} }, sheet, account: { ok: false, reason: 'חסרה הרשאה' } }).stop[0], /הרשאה/)
})

test('jobs: order from the settings, batch = approved upfront, progress and report, idempotency keys, same post', () => {
  const j = newJob({ id: 'j1', propertyId: 5, platforms: ['whatsapp', 'site', 'nope'], mode: 'batch' })
  assert.deepEqual(j.platforms, ['site', 'whatsapp'])
  assert.equal(j.steps.site.approved, true)
  assert.equal(newJob({ id: 'j2', propertyId: 5, platforms: ['site'] }).steps.site.approved, false)
  j.steps.site.status = 'done'
  assert.equal(jobProgress(j), 50)
  j.steps.whatsapp.status = 'manual'
  assert.equal(jobStatus(j), 'manual-left')
  assert.equal(jobReport(j).published, 1)
  assert.notEqual(idemKey(5, 'fb_page', 'a', []), idemKey(5, 'fb_page', 'b', []))
  assert.ok(samePost('טקסט  ארוך\nhttps://x.co/p/1', 'טקסט ארוך'))
  assert.deepEqual(cleanAgentSettings({ order: ['yad2', 'x'] }).order.slice(0, 2), ['yad2', 'site'])
  assert.deepEqual(stepActions({ status: 'manual' }), ['manual-done'])
})

// ── the engine with an in-memory app_settings and fake platforms ──
function fakeDb() {
  const rows = new Map()
  const q = { key: null }
  const api = {
    from() { return { select() { return { eq(_, k) { return { maybeSingle: async () => ({ data: rows.has(k) ? { value: structuredClone(rows.get(k)) } : null }) } } } }, upsert: async r => { rows.set(r.key, structuredClone(r.value)); return { error: null } } } },
    rows,
  }
  return api
}
function fakeDeps({ fbFail = false, fbExisting = null, numbers = [] } = {}) {
  const posted = [], recorded = [], verified = []
  const content = { fb_page: { versions: [{ style: 'direct', hook: 'שלום', body: numbers.length ? 'דירה של 999 מטר' : 'דירה של 4 חדרים', highlights: [], cta: '', hashtags: [] }] }, site: { headline: 'h', lead: '', description: 'd', highlights: [], seoTitle: '', seoDescription: '' }, yad2: { title: 'כותרת', description: 'תיאור' } }
  const deps = {
    state: async pid => ({ property: { id: pid, title: 'דירה בהוד השרון', location: 'הוד השרון', price: 3000000, rooms: 4 }, sheet: { rows: [{ key: 'city' }, { key: 'price' }], images: ['https://x.co/1.jpg', 'https://x.co/2.jpg'], link: 'https://site/p/1', published: true }, docs: Object.fromEntries(Object.entries(content).map(([k, c]) => [k, { content: c, checks: { numbers: k === 'fb_page' ? numbers : [] } }])), ai: true }),
    generate: async (pid, p) => ({ doc: { content: { messages: [{ kind: 'new', text: 'הודעה' }] } } }),
    record: async (...a) => { recorded.push(a) },
    accounts: async () => ({ site: { ok: true, name: 'האתר' }, fb_page: { ok: true, name: 'אפיק הנחל' }, whatsapp: { ok: true, name: 'הקו' }, yad2: { ok: null } }),
    reachable: async () => true,
    connectors: {
      site: { publish: async () => ({ id: '1', url: 'https://site/p/1', did: ['הנכס כבר מפורסם'] }), verify: async () => ({ ok: true, checks: [{ he: 'העמוד עונה', ok: true }] }) },
      fb_page: {
        find: async () => fbExisting,
        publish: async ({ text, test }) => { if (fbFail) return { error: 'Graph error' }; posted.push({ text, test }); return { id: 'post1', url: 'https://fb/post1', did: ['פרסמתי'] } },
        verify: async ({ id }) => { verified.push(id); return { ok: true, checks: [{ he: 'הפוסט קיים', ok: true }], url: 'https://fb/post1' } },
        cleanup: async () => ({ did: 'מחקתי את פוסט הבדיקה' }),
      },
      whatsapp: { publish: async () => ({ id: 'm1', did: ['שלחתי לקו של המשרד'] }), verify: async () => ({ ok: true, checks: [{ he: 'נשמרה', ok: true }] }) },
    },
  }
  return { deps, posted, recorded, verified }
}

test('assisted: prepares, waits for approval, publishes once, verifies, records; manual platforms get a package', async () => {
  const db = fakeDb(); const { deps, posted, recorded } = fakeDeps()
  const { job } = await start(db, '1', { platforms: ['site', 'fb_page', 'yad2', 'whatsapp'], mode: 'assisted', showPrice: 'show' }, deps)
  let r = await advance(db, job.id, deps)
  assert.equal(r.job.steps.site.status, 'awaiting')
  assert.equal(r.job.steps.fb_page.status, 'awaiting')
  assert.equal(r.job.steps.yad2.status, 'manual')
  assert.ok(r.job.steps.yad2.package.fields.length > 0)
  assert.equal(r.job.steps.whatsapp.status, 'awaiting', 'missing WhatsApp content was written first')
  assert.ok(r.job.log.some(l => /כתבתי את התוכן/.test(l.text)))
  assert.equal(posted.length, 0, 'nothing is published before approval')
  await action(db, job.id, 'fb_page', 'approve', {}, deps)
  r = await advance(db, job.id, deps)
  assert.equal(r.job.steps.fb_page.status, 'done')
  assert.equal(r.job.steps.fb_page.result.id, 'post1')
  assert.equal(posted.length, 1)
  assert.equal(recorded.length, 1)
  assert.ok(r.job.log.some(l => /אומת/.test(l.text)))
  // a retry of a verified step never publishes again
  await action(db, job.id, 'fb_page', 'retry', {}, deps)
  r = await advance(db, job.id, deps)
  assert.equal(posted.length, 1)
  await action(db, job.id, 'yad2', 'manual-done', { url: 'https://www.yad2.co.il/item/abc' }, { ...deps, checkUrl: async () => ({ ok: false }) })
  r = { job: await getJob(db, job.id) }
  assert.equal(r.job.steps.yad2.status, 'manual-done')
  assert.match(r.job.steps.yad2.verify.checks[0].he, /לא מאפשרת לאמת/)
  assert.equal((await listJobs(db, '1')).length, 1)
})

test('batch: one approval; an existing identical post is not published twice; a failure does not stop the others', async () => {
  const db = fakeDb(); const a = fakeDeps({ fbExisting: { id: 'old', url: 'https://fb/old' } })
  let { job } = await start(db, '1', { platforms: ['site', 'fb_page'], mode: 'batch', showPrice: 'show' }, a.deps)
  let r = await advance(db, job.id, a.deps)
  assert.equal(r.job.steps.fb_page.status, 'done'); assert.equal(r.job.steps.fb_page.result.id, 'old'); assert.equal(a.posted.length, 0)
  assert.ok(r.job.log.some(l => /כבר קיים/.test(l.text)))
  assert.equal(r.job.status, 'done')
  const b = fakeDeps({ fbFail: true })
  job = (await start(db, '1', { platforms: ['fb_page', 'site'], mode: 'batch', showPrice: 'show' }, b.deps)).job
  r = await advance(db, job.id, b.deps)
  assert.equal(r.job.steps.fb_page.status, 'failed')
  assert.equal(r.job.steps.site.status, 'done', 'the site went on')
})

test('invented numbers stop the step until the office approves them; test mode cleans up and publishes nothing public', async () => {
  const db = fakeDb(); const a = fakeDeps({ numbers: ['999'] })
  let { job } = await start(db, '1', { platforms: ['fb_page'], mode: 'batch', showPrice: 'show' }, a.deps)
  let r = await advance(db, job.id, a.deps)
  assert.equal(r.job.steps.fb_page.status, 'attention')
  assert.ok(r.job.steps.fb_page.warnNumbers)
  await action(db, job.id, 'fb_page', 'approve-warnings', {}, a.deps)
  r = await advance(db, job.id, a.deps)
  assert.equal(r.job.steps.fb_page.status, 'done')
  const t = fakeDeps()
  job = (await start(db, '1', { platforms: ['fb_page', 'whatsapp'], test: true, showPrice: 'show' }, t.deps)).job
  r = await advance(db, job.id, t.deps)
  assert.equal(r.job.steps.fb_page.status, 'tested')
  assert.equal(t.posted[0].test, true)
  assert.ok(r.job.log.some(l => /מחקתי את פוסט הבדיקה/.test(l.text)))
  assert.equal(t.recorded.length, 0, 'a test is not recorded as a publication')
  const tk = await tick(db, t.deps)
  assert.ok(Array.isArray(tk.jobs))
})

test('the price choice is required, and a text that carries the price is written again without it (never published as is)', async () => {
  const db = fakeDb(); const a = fakeDeps()
  assert.match((await start(db, '1', { platforms: ['fb_page'] }, a.deps)).error, /עם מחיר או בלי מחיר/)
  let saved = ''
  a.deps.setPriceMode = async (pid, v) => { saved = v }
  // the stored Facebook text carries the price (₪3,000,000) — "without the price" was chosen
  const st0 = a.deps.state
  let gens = 0
  a.deps.state = async pid => { const s = await st0(pid); s.docs.fb_page.content.versions[0].body = 'דירה של 4 חדרים, 3,000,000 ₪'; return s }
  a.deps.generate = async (pid, p) => { gens++; return { doc: { content: { versions: [{ style: 'direct', hook: 'שלום', body: 'דירה של 4 חדרים, מחיר בפנייה', highlights: [], cta: '', hashtags: [] }] }, checks: { numbers: [] } } } }
  const { job } = await start(db, '1', { platforms: ['fb_page', 'yad2'], mode: 'batch', showPrice: 'hide' }, a.deps)
  assert.equal(saved, 'hide')
  assert.equal(job.showPrice, 'hide')
  const r = await advance(db, job.id, a.deps)
  assert.equal(gens, 1)
  assert.ok(r.job.log.some(l => /כותב אותו מחדש בלי המחיר/.test(l.text)))
  assert.equal(r.job.steps.fb_page.status, 'done')
  assert.doesNotMatch(a.posted[0].text, /3,000,000/)
  assert.match(r.job.steps.yad2.package.fields.find(f => f[0] === 'מחיר')[1], /בלי מחיר/)
  // "with the price" on a property without one is refused
  const b = fakeDeps(); b.deps.state = async pid => { const s = await fakeDeps().deps.state(pid); s.property.price = 0; return s }
  assert.match((await start(db, '1', { platforms: ['fb_page'], showPrice: 'show' }, b.deps)).error, /אין מחיר/)
})
