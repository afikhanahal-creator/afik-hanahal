import { test } from 'node:test'
import assert from 'node:assert/strict'
import { leadChannel, leadSourceStats } from './seoLeads.js'

const now = Date.parse('2026-12-05T10:00:00Z')
const L = (origin, source = 'website', ago = 1) => ({ source, ts: now - ago * 864e5, origin })

test('leadChannel: search, AI engines, paid, social, referral, direct', () => {
  assert.equal(leadChannel(L({ referrer: 'https://www.google.co.il/', page: '/guides/x/' })), 'organic')
  assert.equal(leadChannel(L({ referrer: 'https://www.bing.com/search?q=x' })), 'organic')
  assert.equal(leadChannel(L({ referrer: 'https://chatgpt.com/' })), 'ai')
  assert.equal(leadChannel(L({ referrer: '', utm: { utm_source: 'chatgpt.com' } })), 'ai')
  assert.equal(leadChannel(L({ referrer: 'https://www.perplexity.ai/' })), 'ai')
  assert.equal(leadChannel(L({ referrer: 'https://www.google.com/', utm: { gclid: 'x' } })), 'paid')
  assert.equal(leadChannel(L({ referrer: 'https://l.facebook.com/' })), 'social')
  assert.equal(leadChannel({ source: 'meta', crm_data: {} }), 'social')
  assert.equal(leadChannel(L({ referrer: 'https://www.madlan.co.il/x' })), 'referral')
  assert.equal(leadChannel(L({ referrer: '', page: '/' })), 'direct')
  assert.equal(leadChannel({ source: 'booking' }), 'other')
})

test('leadSourceStats: the window, the channels and the landing pages that brought search / AI leads', () => {
  const s = leadSourceStats([
    L({ referrer: 'https://www.google.com/', page: 'https://www.afikhanahal.co.il/guides/land-due-diligence-checklist/?x=1' }),
    L({ referrer: 'https://chatgpt.com/', page: '/guides/land-due-diligence-checklist/' }),
    L({ referrer: '', page: '/' }),
    L({ referrer: 'https://www.google.com/' }, 'page_guide_rezoning-process'),
    L({ referrer: 'https://www.google.com/' }, 'website', 200),   // outside 90 days
  ], { now })
  assert.equal(s.total, 4)
  assert.deepEqual(s.byChannel, { organic: 2, ai: 1, direct: 1 })
  assert.deepEqual(s.landing[0], { page: '/guides/land-due-diligence-checklist/', n: 2, organic: 1, ai: 1 })
  assert.ok(s.landing.some(r => r.page === 'page_guide_rezoning-process'))
})
