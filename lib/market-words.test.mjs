// New words for every upload, the price lock, the main photo that waited longest, and the autopilot's full rotation. Made-up data.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as W from './market-words.js'
import * as N from './market-now.js'
import * as P from './market-pilot.js'
import { matcher } from './market-sync.js'

const NOW = Date.parse('2026-12-16T07:05:00Z'), AC = '1000000001', img = n => `https://x/${n}.jpg`
const prop = (o = {}) => ({ id: '1', type: 'דירה', street: 'הדגמה 1', location: 'רעננה', price: 5000000, rooms: 4, size: 120, txType: 'sale', status: 'בשיווק', published: true, images: [img(1), img(2), img(3)], ...o })
const ad = (key, o = {}) => ({ account: AC, key, post: key, title: `מודעה ${key}`, pid: '1', kind: 'property', status: 'active', listedAt: '2026-12-01', price: 5000000, clicks: 5, rental: false, seenAt: new Date(NOW).toISOString(), ...o })
const job = (o = {}) => ({ id: 'j', pid: '1', ref: `${AC}:11111`, kind: 'repost', pilot: true, manual: true, sim: false, status: 'done', createdAt: '2026-12-08T07:00:00Z', endedAt: '2026-12-08T07:00:00Z', ...o })
const pilot = (o = {}) => ({ ...P.DEFAULT_PILOT, on: true, fresh: true, relist: true, pids: ['1'], at: '2026-12-01T00:00:00Z', ...o })
const plan = (o = {}, pl) => P.pilotPlan({ properties: [prop()], now: NOW, pilot: pilot(pl), ...o })
const good = { title: 'למכירה: דירת 4 חדרים ברעננה, 120 מ"ר', text: 'למכירה דירת 4 חדרים ברעננה, ברחוב הדגמה 1.\n120 מ"ר בנוי, מסודרת ונוחה.\nמחיר: ₪5,000,000\nלפרטים ותיאום: אפיק הנחל, 055-981-1814' }

test('words: the record\'s facts and price only, and never the same words again', () => {
  assert.deepEqual(W.wordsProblems(good, prop()), [])
  assert.ok(W.wordsProblems({ ...good, title: `מגרש למכירה, ${good.title}` }, prop()).includes('סוג הנכס'))
  assert.ok(W.wordsProblems({ ...good, text: good.text.replace('5,000,000', '4,900,000') }, prop()).includes('מחיר'))
  assert.ok(W.wordsProblems({ ...good, text: `${good.text}\nאפשר גם ב-₪4,800,000` }, prop()).includes('מספר שלא מופיע בנכס'))
  assert.ok(W.wordsProblems(good, prop(), { hidePrice: true }).includes('מחיר'))
  assert.ok(W.wordsProblems(good, prop(), { said: { titles: [good.title], texts: [] } }).includes('אותו נוסח'))
  assert.ok(W.wordsProblems({ ...good, title: good.title.replace('למכירה', 'להשכרה') }, prop()).length)
})
test('what was said before: jobs and ads of this property, newest first; each upload takes the next side', () => {
  const s = W.saidBefore('1', { jobs: [job({ pack: { title: 'א ב', text: 'ט' } }), job({ id: 'x', pid: '2', pack: { title: 'אחר', text: 'אחר' } }), job({ id: 'c', status: 'cancelled', pack: { title: 'בוטל', text: 'בוטל' } })], listings: [ad('11111', { listedAt: '2026-12-09' })] })
  assert.deepEqual(s, { titles: ['מודעה 11111', 'א ב'], texts: ['ט'], count: 1 })
  assert.notEqual(W.turnOf(0), W.turnOf(1)); assert.equal(W.turnOf(0), W.turnOf(W.TURNS.length))
})
test('without AI: another title, the same paragraphs in another order, nothing lost', () => {
  const base = { title: 'ישנה', text: 'פתיחה\n\nא\n\nב\n\nג\n\nסיום' }, r = W.turnWords(base, ['ישנה', 'חדשה'], { titles: ['ישנה'] }, 0)
  assert.equal(r.title, 'חדשה'); assert.notEqual(r.text, base.text)
  assert.deepEqual(r.text.split('\n\n').sort(), base.text.split('\n\n').sort()); assert.match(r.text, /^פתיחה[\s\S]*סיום$/)
})
test('the price lock: words written with another price never go up', () => {
  const pack = { ...good, price: 5000000 }, p = prop({ price: 5200000 })
  assert.deepEqual(W.lockPrice(pack, prop()), { ok: true }); assert.deepEqual(W.lockPrice({ ...good }, p), { ok: true })
  assert.deepEqual(W.lockPrice(pack, p), { rewrite: true })
  const mine = W.lockPrice({ ...pack, by: 'דנה' }, p).pack; assert.match(mine.text, /5,200,000/); assert.doesNotMatch(mine.text, /5,000,000/)
  assert.ok(W.lockPrice({ ...good, title: 'למכירה דירה ברעננה', text: 'מחיר: 5.4 מיליון', price: 5400000, by: 'דנה' }, p).why)
})
test('the main photo: an unused one first, then the one that waited longest, never the last one', () => {
  const jobs = [3, 2, 1].map((n, i) => job({ id: `d${n}`, endedAt: `2026-12-1${4 - i * 2}T07:00:00Z`, pack: { photos: [img(n)] } })), l = [ad('11111')], o = { jobs, listings: l, now: NOW }
  assert.ok(N.freshMain(prop().images, N.mainsInUse(prop(), o)).error)
  // 3 was used last (14.12), then 2, and 1 waited longest
  assert.equal(N.pickMain(prop().images, prop(), o).photos[0], img(1))
  assert.ok(N.pickMain([img(1)], prop({ images: [img(1)] }), { ...o, jobs: [job({ pack: { photos: [img(1)] } })] }).error)
})
test('full rotation: every ad goes up again in its turn, also one that does well; otherwise nothing changed', () => {
  const l = [ad('11111')], ref = `${AC}:11111`
  assert.equal(plan({ listings: l, advice: { [ref]: 'good' } })[0].kind, 'repost')
  assert.equal(plan({ listings: l }, { fresh: false, relist: false })[0].kind, 'renew')
  assert.equal(plan({ listings: [ad('11111', { listedAt: '2026-12-15' })] })[0].day, '2026-12-22')
})
test('Facebook held two of the new ads → only renewals; one, or ones from before the pilot, do not', () => {
  const p2 = ['1', '2', '3'], held = (pid, k, o) => ad(k, { pid, rejected: true, listedAt: '2026-12-10', ...o }), pl = pilot({ pids: p2 })
  assert.equal(P.heldBack(pl, [held('2', 'a'), held('3', 'b')], NOW), 2)
  assert.equal(P.heldBack(pl, [held('2', 'a')], NOW), 0); assert.equal(P.heldBack(pl, [held('2', 'a', { listedAt: '2026-11-20' }), held('3', 'b')], NOW), 0)
  assert.equal(plan({ listings: [ad('11111'), held('2', 'a'), held('3', 'b')] }, { pids: p2 })[0].kind, 'renew')
})
test('an upload of tomorrow is already in the queue today, and counts on its own day', () => {
  const l = [ad('11111', { listedAt: '2026-12-10' })], due = P.pilotDue({ pilot: pilot(), properties: [prop()], listings: l, jobs: [], now: NOW })
  assert.deepEqual(due.map(r => [r.day, r.kind]), [['2026-12-17', 'repost']])
  assert.equal(P.pilotDue({ pilot: pilot({ fresh: false, relist: false }), properties: [prop()], listings: l, jobs: [], now: NOW }).length, 0)
})
test('₪1 stays ₪1 when the ad has to be published again', () => {
  const r = P.pilotPlan({ properties: [prop({ price: 0 })], listings: [ad('11111', { status: 'gone', price: 1 })], pilot: pilot(), now: NOW })[0]
  assert.deepEqual([r.kind, r.symbolic, r.why], ['publish', true, ''])
  assert.equal(P.wasSymbolic('1', [ad('11111', { status: 'gone' })], []), false)
})
test('an unclear upload settles by a later whole read', () => {
  const j = job({ status: 'approval', acting: true, endedAt: '2026-12-15T11:00:00Z' }), acc = { status: 'connected', complete: true, syncedAt: '2026-12-15T15:00:00Z' }, seenAt = acc.syncedAt, s = (listings, a = acc, jj = j) => P.settle(jj, { listings, acc: a, now: NOW })
  assert.equal(s([ad('222', { listedAt: '2026-12-15', seenAt })]), 'done'); assert.equal(s([]), 'none')
  assert.equal(s([ad('222', { listedAt: '2026-12-15', seenAt, rejected: true })]), ''); assert.equal(s([ad('11111')]), 'back')   // the old ad still runs: nothing happened
  assert.equal(s([], { ...acc, complete: false }), ''); assert.equal(s([], { ...acc, syncedAt: '2026-12-15T11:30:00Z' }), ''); assert.equal(s([], acc, { ...j, pilot: false }), 'none')
})
test('land is tied to its ad by the city and its size; the neighbourhood is not a town', () => {
  const land = prop({ id: '9', street: '', location: 'חדרה', rooms: '', size: '31,941', dunams: '31.94', price: 0 }), m = matcher([land, prop()])
  assert.equal(m('למכירה: קרקע חקלאית פרטית בדרום חדרה, 31.94 דונם').pid, '9')
  assert.equal(m('למכירה: קרקע חקלאית בחדרה, 12 דונם').pid, undefined); assert.equal(m('דירה בחדרה 31.94').pid, undefined)
  assert.deepEqual(matcher([land, { ...land, id: '8' }])('קרקע בחדרה 31.94 דונם').options, ['9', '8'])
  // the record keeps only m², the ad says dunams
  assert.equal(matcher([{ ...land, dunams: '' }, prop()])('למכירה: קרקע חקלאית פרטית בדרום חדרה, 31.94 דונם, חלקה בשלמות').pid, '9')
  assert.match(N.missing(prop({ location: 'אור ים', neighborhood: 'אור ים' })).join(), /שם השכונה/); assert.deepEqual(N.missing(prop({ neighborhood: 'מרכז' })), [])
})
