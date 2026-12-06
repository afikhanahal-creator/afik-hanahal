import { test } from 'node:test'
import assert from 'node:assert/strict'
import { driveErrorInfo } from './google-drive.js'

test('Drive API not enabled → the page that enables it', () => {
  const body = { error: { code: 403, status: 'PERMISSION_DENIED', message: 'Google Drive API has not been used in project 123456789012 before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/drive.googleapis.com/overview?project=123456789012 then retry.', details: [{ reason: 'SERVICE_DISABLED' }] } }
  const r = driveErrorInfo(403, body)
  assert.equal(r.kind, 'api-off')
  assert.equal(r.link, 'https://console.developers.google.com/apis/api/drive.googleapis.com/overview?project=123456789012')
  const r2 = driveErrorInfo(403, { error: { message: 'Access Not Configured. accessNotConfigured project 98765' } })
  assert.equal(r2.kind, 'api-off')
  assert.match(r2.link, /drive\.googleapis\.com\?project=98765$/)
})
test('other errors', () => {
  assert.equal(driveErrorInfo(401, {}).kind, 'auth')
  assert.equal(driveErrorInfo(403, { error: { message: 'The user does not have sufficient permissions' } }).kind, 'other')
  assert.equal(driveErrorInfo(500, null).kind, 'other')
})
