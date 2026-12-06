import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowed, actionOf, sessionSub, parseSub, cleanUserInput, passwordProblem, tempPassword, publicUser, ROLE_IDS } from './admin-roles.js'

process.env.SUPABASE_SERVICE_KEY = 'service-key-for-tests-0123456789'
const A = await import('./admin-auth.js')

test('what each role may do', () => {
  const ok = (role, method, action) => allowed(role, { method, action }).ok
  for (const r of ROLE_IDS) assert.equal(ok(r, 'GET', 'chat-list'), true, `${r} reads`)
  assert.equal(ok('viewer', 'POST', 'chat-send'), false)
  assert.equal(ok('viewer', 'POST', 'chat-history'), true)           // a read sent as a POST
  assert.equal(ok('viewer', 'PATCH', 'contacts:PATCH'), false)
  assert.equal(ok('editor', 'POST', 'chat-send'), true)
  assert.equal(ok('editor', 'PATCH', 'contacts:PATCH'), true)
  assert.equal(ok('editor', 'DELETE', 'contacts:DELETE'), false)
  assert.equal(ok('editor', 'POST', 'docs-delete'), false)
  assert.equal(ok('editor', 'POST', 'properties:remove'), false)
  assert.equal(ok('editor', 'POST', 'properties:restore'), true)
  assert.equal(ok('editor', 'POST', 'auto-config'), false)
  assert.equal(ok('manager', 'POST', 'auto-config'), true)
  assert.equal(ok('manager', 'POST', 'docs-delete'), true)
  assert.equal(ok('manager', 'GET', 'admin-users'), false)
  assert.equal(ok('admin', 'POST', 'admin-users-save'), true)
  assert.equal(ok('viewer', 'POST', 'admin-password'), true)         // everyone picks their own password
  assert.equal(allowed('editor', { method: 'GET', action: 'chat-list', mustChange: true }).ok, false)
  assert.match(allowed('viewer', { method: 'POST', action: 'chat-send' }).why, /צופה/)
})

test('the action of a request', () => {
  assert.equal(actionOf({ query: { _path: 'chat-send' } }), 'chat-send')
  assert.equal(actionOf({ url: '/api/properties?remove=123', method: 'POST', query: {} }), 'properties:remove')
  assert.equal(actionOf({ url: '/api/contacts?id=5', method: 'PATCH', query: {} }), 'contacts:PATCH')
  assert.equal(actionOf({ url: '/api/seller-form?action=publish&id=3', method: 'POST', query: {} }), 'seller-form:publish')
})

test('the session carries the user, the role and the version', () => {
  const u = { id: 'abc123def456', role: 'editor', ver: 7 }
  assert.equal(sessionSub(u), 'u-abc123def456-ed-7')
  assert.ok(sessionSub(u).length <= 32)
  assert.deepEqual(parseSub('u-abc123def456-ed-7'), { id: 'abc123def456', role: 'editor', ver: 7 })
  assert.equal(parseSub('admin').owner, true)
  assert.equal(parseSub('u-x-zz-1'), null)
})

test('a team session works only while the user is active and on the same version', async () => {
  const pw = A.hashPassword('Secret123')
  assert.equal(A.checkPassword('Secret123', pw), true)
  assert.equal(A.checkPassword(' Secret123 ', pw), true)          // the usual slips are forgiven here too
  assert.equal(A.checkPassword('wrong', pw), false)
  const u = { id: 'abc123def456', name: 'דנה', username: 'dana', role: 'editor', ver: 3, active: true, pw }
  A.__setUsersForTests([u])
  const tok = A.makeSession(sessionSub(u))
  assert.equal(A.whoOfKey(tok).role, 'editor')
  const req = (method, path) => ({ method, query: { _path: path }, headers: { authorization: `Bearer ${tok}` } })
  assert.equal(A.isAdminReq(req('POST', 'chat-send')), true)
  assert.equal(A.isAdminReq(req('POST', 'docs-delete')), false)
  A.__setUsersForTests([{ ...u, ver: 4 }])                          // a new password / role ends the old session
  assert.equal(A.whoOfKey(tok), null)
  A.__setUsersForTests([{ ...u, active: false }])
  assert.equal(A.whoOfKey(tok), null)
  A.__setUsersForTests(null)                                         // the list couldn't be read: no team session is trusted
  assert.equal(A.whoOfKey(tok), null)
  assert.equal(A.whoOfKey(A.makeSession('admin')).owner, true)        // the owner still gets in
  A.__setUsersForTests([])
})

test('user input, passwords, the screen copy', () => {
  const { errors, value } = cleanUserInput({ name: ' דנה  כהן ', username: 'Dana Cohen', role: 'nope' }, { existing: [{ id: 'x', username: 'dana.cohen' }] })
  assert.equal(value.name, 'דנה כהן'); assert.equal(value.username, 'dana.cohen'); assert.equal(value.role, 'editor')
  assert.ok(errors.includes('שם המשתמש תפוס'))
  assert.equal(passwordProblem('short1'), 'לפחות 8 תווים')
  assert.equal(passwordProblem('abcdefgh'), 'אותיות וגם ספרות')
  assert.equal(passwordProblem('dana12345', { username: 'dana' }), 'בלי שם המשתמש בתוך הסיסמה')
  assert.equal(passwordProblem('Bright-Hill-42'), '')
  assert.match(tempPassword(Buffer.from(Array.from({ length: 16 }, (_, i) => i * 13))), /^[a-z]{4}-[a-z]{4}-\d{3}[A-Z]$/)
  assert.equal('pw' in publicUser({ id: 1, pw: 'x' }), false)
})
