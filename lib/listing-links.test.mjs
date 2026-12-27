import test from 'node:test'
import assert from 'node:assert/strict'
import { relatedListings, listingPages } from './listing-links.js'

const P = [
  { id: 1, title: 'דו משפחתי בגני צבי', location: 'הוד השרון', category: 'projects', status: 'בשיווק' },
  { id: 2, title: 'קרקע חקלאית', location: 'הוד השרון ', category: 'land', status: 'בשיווק' },
  { id: 3, title: 'משרד', location: 'הוד השרון', category: 'commercial', status: 'הושכר' },
  { id: 4, title: 'דירה', location: 'כפר סבא', category: 'apartments', status: 'בשיווק' },
  { id: 6, title: 'טיוטה', location: 'הוד השרון', category: 'land', published: false },
  { id: 'bad id!', title: 'x', location: 'הוד השרון', category: 'land' },
]
const AREA = { slug: 'hod-hasharon', he: 'הוד השרון', en: 'Hod Hasharon' }

test('related listings: the same town first, never itself, never closed, hidden or without a valid id', () => {
  assert.deepEqual(relatedListings(P, P[1]).map(p => p.id), [1, 4])
  assert.equal(relatedListings(null, P[1]).length, 0)
})
test('a property links the page about its town and the service that fits it, in its own language', () => {
  assert.deepEqual(listingPages(P[1], 'he', AREA).map(x => x.href).slice(0, 2), ['/areas/hod-hasharon/', '/services/land-for-sale/'])
  assert.ok(!listingPages(P[1]).some(x => x.href.includes('/areas/')), 'no town page known = no link to one')
  assert.ok(listingPages(P[0], 'en', AREA).every(x => x.href.startsWith('/en/')))
  assert.ok(listingPages({ category: 'rentals' }).some(x => x.href === '/services/rent-your-property/'))
})
