import test from 'node:test'
import assert from 'node:assert/strict'
import { leadLang } from './automations-shared.js'

test("the office's choice for a person wins over where they came from", () => {
  assert.equal(leadLang({}), 'he')
  assert.equal(leadLang({ crm_data: { origin: { lang: 'en' } } }), 'en')
  assert.equal(leadLang({ crm_data: { origin: { lang: 'en' }, msgLang: 'he' } }), 'he')
  assert.equal(leadLang({ msgLang: 'en' }), 'en')
  assert.equal(leadLang({ crm_data: { msgLang: 'en' } }), 'en')
  assert.equal(leadLang({ msgLang: 'fr', crm_data: { origin: { lang: 'en-US' } } }), 'en')
})
