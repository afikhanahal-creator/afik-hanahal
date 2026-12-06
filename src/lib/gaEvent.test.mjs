import test from 'node:test'
import assert from 'node:assert/strict'
import { gaEvent } from './gaEvent.js'

test('a hand-sent session_start never reaches GA under its reserved name or with a traffic source', () => {
  const e = gaEvent('session_start', { sid: 'x1', ref: '', source: 'ישיר', device: 'mobile' })
  assert.equal(e.name, 'site_visit')
  assert.equal(e.params.source, undefined)
  assert.equal(e.params.site_source, 'ישיר')
  assert.equal(e.params.device, 'mobile')
  assert.equal(gaEvent('session_end', { sid: 'x1' }).name, 'site_leave')
})

test('every traffic-source key is renamed; personal data is dropped; ordinary events pass as they are', () => {
  const e = gaEvent('contact_form', { medium: 'x', campaign: 'y', utm_source: 'z', email: 'a@b.c', phone: '050', name: 'רון', propTitle: 'זרובבל 15' })
  assert.deepEqual(e, { name: 'contact_form', params: { site_medium: 'x', site_campaign: 'y', site_utm_source: 'z', propTitle: 'זרובבל 15' } })
  assert.deepEqual(gaEvent('whatsapp_click'), { name: 'whatsapp_click', params: {} })
})
