import test from 'node:test'
import assert from 'node:assert/strict'
import { connectionPlan, cleanMetaToken, ALL_SCOPES, META_NEEDS } from './connections.js'

const okGreen = { configured: true, state: 'authorized', phone: '972559811814' }
const page = (o = {}) => ({ id: '111', name: 'אפיק הנחל', tasks: ['MANAGE', 'CREATE_CONTENT'], ig: { id: '9', username: 'afik.hanahal' }, inbox: true, leads: true, messages: true, leadgen: true, ...o })

test('everything connected: every item ok, no steps', () => {
  const r = connectionPlan({ meta: { source: 'system', valid: true, scopes: ALL_SCOPES, pages: [page()], unassigned: [] }, green: okGreen, drive: { connected: true }, calendar: { connected: true }, ga4: { configured: true } })
  assert.equal(r.counts.bad, 0); assert.equal(r.counts.warn, 0)
  for (const i of r.items.filter(i => i.level !== 'info')) assert.ok(!i.steps, i.id)
})

test('a token written in the public code is a red item with the paste-a-new-token steps', () => {
  const r = connectionPlan({ meta: { source: 'code', valid: true, scopes: ALL_SCOPES, pages: [page()] }, green: okGreen })
  const t = r.items.find(i => i.id === 'meta-token')
  assert.equal(t.level, 'bad'); assert.equal(t.action, 'token')
  assert.ok(t.steps.some(s => s.link?.includes('system-users')))
  assert.ok(t.steps.some(s => Array.isArray(s.scopes) && s.scopes.includes('pages_manage_posts')))
})

test('missing publish permissions name the scopes per feature', () => {
  const scopes = ALL_SCOPES.filter(s => !['pages_manage_posts', 'instagram_content_publish'].includes(s))
  const r = connectionPlan({ meta: { source: 'env', valid: true, scopes, pages: [page()] }, green: okGreen })
  assert.deepEqual(r.items.find(i => i.id === 'scope-publishPage').missing, ['pages_manage_posts'])
  assert.deepEqual(r.items.find(i => i.id === 'scope-publishIg').missing, ['instagram_content_publish'])
  assert.equal(r.items.find(i => i.id === 'scope-leads').ok, true)
  assert.deepEqual(META_NEEDS.publishPage.scopes, ['pages_manage_posts', 'pages_read_engagement'])
})

test('pages: one not in the inbox gets the one-click action; no Instagram gets the link steps; an unreachable one gets the assign steps', () => {
  const r = connectionPlan({ meta: { source: 'system', valid: true, scopes: ALL_SCOPES, pages: [page({ id: '222', name: 'Danielle Wander', inbox: false, leads: false, ig: null })], unassigned: [{ id: '333', name: 'Kurkoos Group' }] }, green: okGreen })
  const p2 = r.items.find(i => i.id === 'page-222')
  assert.equal(p2.action, 'page-on'); assert.ok(p2.steps.some(s => s.link?.includes('instagram-account')))
  const p3 = r.items.find(i => i.id === 'page-333')
  assert.equal(p3.level, 'bad'); assert.ok(p3.steps.some(s => s.link?.includes('settings/pages')))
})

test('WhatsApp disconnected, an invalid token, and the pasted token check', () => {
  const r = connectionPlan({ meta: { source: 'env', valid: false, error: 'Session has expired' }, green: { configured: true, state: 'notAuthorized' } })
  assert.equal(r.items.find(i => i.id === 'meta-token').level, 'bad')
  assert.ok(!r.items.some(i => i.id.startsWith('scope-')), 'no permission rows for a dead token')
  assert.match(r.items.find(i => i.id === 'green').summary, /התנתק/)
  assert.equal(cleanMetaToken('').error, 'הדביקו את הטוקן')
  assert.ok(cleanMetaToken('hello').error)
  assert.equal(cleanMetaToken(' EAA' + 'x'.repeat(60) + '\n').token, 'EAA' + 'x'.repeat(60))
})
