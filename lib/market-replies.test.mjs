import test from 'node:test'
import assert from 'node:assert/strict'
import { adFacts, replyCtx, renderReply, REPLIES, replyList, applyReplyOps, titleIdeas, titleCheck, workedTitles, cleanTitles, TITLE_MAX } from './market-replies.js'

const golda = { id: 1, title: 'דירת 5.5 חדרים גולדה מאיר 5', type: 'דירה', location: 'הוד השרון', street: 'גולדה מאיר 5', neighborhood: 'שכונת 1200', price: 4650000,
  rooms: 5.5, size: 136, balconySqm: 18, floor: '2', totalFloors: '18', parkingCount: 2, elevator: true, storage: true, safeRoom: true, entryDate: '6-12 חודשים', category: 'apartments' }
const office = { id: 2, title: 'משרד 165 מ"ר להשכרה', type: 'משרד', location: 'הוד השרון', street: 'הנגר', price: 10750, size: 165, category: 'rentals', hideAddress: false }
const link = 'https://www.afikhanahal.co.il/m/abc-xyz'

test('there are 15 replies, each in Hebrew and English, with unique ids', () => {
  assert.equal(REPLIES.length, 15)
  assert.equal(new Set(REPLIES.map(r => r.id)).size, 15)
  for (const r of REPLIES) { assert.ok(r.he && r.en && r.title && r.en_title, r.id); assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(r.he), r.id) }
})

test('every reply renders from the record: the deal, the facts, the link, nothing left as a placeholder', () => {
  const f = adFacts(golda)
  for (const lang of ['he', 'en']) {
    const ctx = replyCtx(f, { lang, link })
    for (const r of REPLIES) {
      const t = renderReply(r[lang], ctx)
      assert.ok(t.length > 20, `${r.id} ${lang}`)
      assert.ok(!/[{}[\]]/.test(t), `${r.id} ${lang}: ${t}`)
      assert.ok(!/ ,|\.\.|  /.test(t), `${r.id} ${lang}: ${t}`)
      if (lang === 'en') assert.ok(!/[א-ת]/.test(t), `${r.id}: ${t}`)
    }
  }
  const he = replyCtx(f, { link })
  const first = renderReply(REPLIES[0].he, he)
  assert.match(first, /דירה למכירה ברחוב גולדה מאיר 5, הוד השרון: 5\.5 חדרים · 136 מ"ר · מרפסת 18 מ"ר · קומה 2 מתוך 18/)
  assert.match(first, /המחיר המבוקש: ₪4,650,000\./)
  assert.ok(first.includes(link))
  assert.ok(renderReply(REPLIES[0].en, replyCtx(f, { lang: 'en', link })).includes(`${link}?lang=en`))
})

test('a rental says "for rent" and a monthly price; ₪1 by choice never shows a price', () => {
  const f = adFacts(office), t = renderReply(REPLIES[0].he, replyCtx(f, { link }))
  assert.match(t, /משרד להשכרה ברחוב הנגר, הוד השרון/)
  assert.match(t, /שכר הדירה: ₪10,750 לחודש/)
  assert.doesNotMatch(t, /למכירה/)
  const hidden = REPLIES.map(r => renderReply(r.he, replyCtx(adFacts(golda), { link, symbolic: true }))).join('\n')
  assert.doesNotMatch(hidden, /4,650,000|₪/)
  assert.match(renderReply(REPLIES.find(r => r.id === 'price').he, replyCtx(adFacts(golda), { symbolic: true })), /את המחיר נשמח למסור בשיחה קצרה/)
})

test('a hidden address never appears', () => {
  const f = adFacts({ ...golda, hideAddress: true }), all = REPLIES.map(r => renderReply(r.he, replyCtx(f, { link }))).join('\n')
  assert.doesNotMatch(all, /גולדה מאיר/)
  assert.match(renderReply(REPLIES.find(r => r.id === 'where').he, replyCtx(f, { link })), /את הכתובת המדויקת נשלח/)
})

test('missing facts drop their optional parts', () => {
  const t = renderReply(REPLIES.find(r => r.id === 'details').he, replyCtx(adFacts({ id: 3, type: 'דירה', location: 'כפר סבא', price: 2e6 }), { link }))
  assert.doesNotMatch(t, /חדרים|קומה|מרפסת/)
  assert.match(t, /• ₪2,000,000/)
})

test('the office edits a reply, adds its own, removes and resets', () => {
  let e = applyReplyOps({}, [{ id: 'first', title: 'שלנו', he: 'היי {what}', en: 'Hi' }, { id: 'r_abcd12', title: 'חדשה', he: 'טקסט {link}' }, { id: 'broker', remove: true }])
  let list = replyList(e)
  assert.equal(list.find(r => r.id === 'first').he, 'היי {what}')
  assert.ok(list.find(r => r.id === 'first').edited)
  assert.ok(list.find(r => r.id === 'r_abcd12').custom)
  assert.ok(!list.some(r => r.id === 'broker'))
  e = applyReplyOps(e, [{ id: 'first', reset: true }, { id: 'broker', reset: true }, { id: 'r_abcd12', remove: true }, { id: 'evil id', he: 'x' }])
  list = replyList(e)
  assert.equal(list.length, 15)
  assert.equal(list.find(r => r.id === 'first').he, REPLIES[0].he)
})

test('title ideas use the record only, say the deal, fit Facebook and pass their own check', () => {
  for (const p of [golda, office]) {
    const ideas = titleIdeas(adFacts(p))
    assert.ok(ideas.length >= 5, String(ideas.length))
    for (const x of ideas) { assert.ok(x.title.length <= TITLE_MAX); assert.ok(x.why); assert.deepEqual(titleCheck(x.title, p), [], x.title) }
  }
  assert.ok(titleIdeas(adFacts(golda)).some(x => x.title.startsWith('₪4,650,000')))
  assert.ok(!titleIdeas(adFacts(golda), { symbolic: true }).some(x => x.title.includes('₪')))
})

test('a title check names what is wrong', () => {
  assert.deepEqual(titleCheck('דירה למכירה בהוד השרון, 5.5 חדרים', golda), [])
  const w = titleCheck('פנינה! 7 חדרים להשכרה', golda).join(' | ')
  assert.match(w, /לא כתוב "למכירה"/); assert.match(w, /להשכרה/); assert.match(w, /7/); assert.match(w, /פנינה/)
  assert.match(titleCheck('למכירה '.repeat(20), golda).join(), /ארוכה מדי/)
})

test('worked titles rank our ads by clicks a day', () => {
  const now = Date.parse('2026-12-16T10:00:00Z')
  const w = workedTitles([{ title: 'A', clicks: 20, listedAt: '2026-11-01', status: 'active' }, { title: 'B', clicks: 7, listedAt: '2026-12-13', status: 'active' }, { title: 'C', clicks: 9, listedAt: '2026-12-15' }, { title: 'D', kind: 'personal', clicks: 99, listedAt: '2026-11-01' }], { now })
  assert.deepEqual(w.map(x => x.title), ['B', 'A'])
  assert.equal(w[0].perDay, 2.3)
})

test('Claude titles are cleaned and checked', () => {
  const t = cleanTitles([{ title: 'דירה למכירה בהוד השרון!!', angle: 'מיקום', why: 'x' }, { title: 'דירה למכירה בהוד השרון', angle: '', why: '' }, { title: 'קצר' }, { title: '9 חדרים למכירה', angle: '', why: '' }], golda)
  assert.equal(t.length, 2)
  assert.deepEqual(t[0].warn, [])
  assert.match(t[1].warn.join(), /9/)
})
