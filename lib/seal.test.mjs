import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { seal, unseal } from './seal.js'
const pair = bits => { const p = generateKeyPairSync('rsa', { modulusLength: bits }); return { priv: p.privateKey, pub: p.publicKey.export({ type: 'spki', format: 'der' }).toString('base64') } }
test('only the private key opens it, and a changed text is refused', () => {
  const a = pair(2048), b = pair(2048), data = { q: ['מגרשים למכירה', 'land'], n: 3 }
  const s = seal(data, a.pub)
  assert.deepEqual(unseal(s, a.priv), data); assert.doesNotMatch(s, /land/)
  assert.throws(() => unseal(s, b.priv))
  const x = Buffer.from(s, 'base64'); x[x.length - 1] ^= 1
  assert.throws(() => unseal(x.toString('base64'), a.priv))
})
test('a weak or broken key is refused', () => { assert.throws(() => seal({}, pair(1024).pub), /2048/); assert.throws(() => seal({}, 'x')); assert.throws(() => seal({}, '')) })
