import test from 'node:test'
import assert from 'node:assert/strict'
import { balconyIncludedPatch, fixAreaText, intakeAreaOverrides, mentionsArea, textsOf } from './area-fix.js'

const golda = { id: 1, title: 'דירה, 5.5 חד׳, 154 מ"ר + מרפסת 18 - הוד השרון', size: 154, buildSqm: '154', balconySqm: 18,
  description: 'דירה מרווחת של 154 מ"ר בקומה גבוהה. מרפסת 18 מ"ר עם נוף פתוח.' }

test('154 m² that includes an 18 m² balcony → 136 built + 18 balcony, the title and the description follow', () => {
  const p = balconyIncludedPatch(golda, 18)
  assert.equal(p.size, 136)
  assert.equal(p.buildSqm, 136)
  assert.equal(p.balconySqm, 18)
  assert.equal(p.title, 'דירה, 5.5 חד׳, 136 מ"ר + מרפסת 18 - הוד השרון')
  assert.equal(p.description, 'דירה מרווחת של 136 מ"ר בקומה גבוהה. מרפסת 18 מ"ר עם נוף פתוח.')
  // done once: nothing the second time
  assert.equal(balconyIncludedPatch({ ...golda, ...p }, 18), null)
})

test('a title without the balcony gets it once; other numbers are left alone', () => {
  assert.equal(fixAreaText('דירה, 154 מ"ר - הוד השרון', 154, 136, 18), 'דירה, 136 מ"ר + מרפסת 18 מ"ר - הוד השרון')
  assert.equal(fixAreaText('קומה 4, 1154 מ"ר, ₪4,400,000', 154, 136, 18), 'קומה 4, 1154 מ"ר, ₪4,400,000')
  assert.equal(fixAreaText('154 מ״ר בנוי', 154, 136, 18, { addBalcony: false }), '136 מ״ר בנוי')
  assert.equal(balconyIncludedPatch({ size: 18 }, 18), null)
  assert.equal(balconyIncludedPatch({ size: 120 }, 0), null)
})

test('the intake gets the same as overrides; a marketing text with the old area is found', () => {
  assert.deepEqual(intakeAreaOverrides({ overrides: { showPrice: 'hide' } }, 136, 18, 'כותרת'), { showPrice: 'hide', size: 136, balconySqm: 18, title: 'כותרת' })
  assert.equal(mentionsArea('דירה של 154 מ"ר', 154), true)
  assert.equal(mentionsArea('₪154,000', 154), false)
})

test('a stored content object is read as its texts (JSON escapes the quote of מ"ר)', () => {
  const content = { versions: [{ hook: 'דירה של 154 מ"ר', body: 'x' }], hashtags: ['a'] }
  assert.equal(mentionsArea(JSON.stringify(content), 154), false)
  assert.equal(mentionsArea(textsOf(content), 154), true)
})
