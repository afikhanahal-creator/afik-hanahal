// A report for one reader through a public place: the repository's Actions logs are public, so what isn't a count leaves the server
// only sealed for the reader's own public key (RSA-OAEP over an AES-256-GCM key). Used by seo-gsc { seal } → scripts/seo-agent.mjs.
import { createPublicKey, publicEncrypt, privateDecrypt, randomBytes, createCipheriv, createDecipheriv, constants } from 'node:crypto'
const OAEP = { padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }
/** data → base64 text only the holder of the private key can open. `pub` = base64 of the SPKI DER; an RSA key under 2048 bits is refused */
export function seal(data, pub) {
  const key = createPublicKey({ key: Buffer.from(String(pub || ''), 'base64'), format: 'der', type: 'spki' })
  if (key.asymmetricKeyType !== 'rsa' || key.asymmetricKeyDetails.modulusLength < 2048) throw new Error('an RSA public key of 2048 bits or more is needed')
  const k = randomBytes(32), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k, iv)
  const body = Buffer.concat([c.update(JSON.stringify(data), 'utf8'), c.final()]), head = publicEncrypt({ key, ...OAEP }, k)
  const len = Buffer.alloc(2); len.writeUInt16BE(head.length)
  return Buffer.concat([len, head, iv, c.getAuthTag(), body]).toString('base64')
}
export function unseal(text, privateKey) {
  const b = Buffer.from(text, 'base64'), n = b.readUInt16BE(0); let i = 2 + n
  const k = privateDecrypt({ key: privateKey, ...OAEP }, b.subarray(2, i)), d = createDecipheriv('aes-256-gcm', k, b.subarray(i, i += 12))
  d.setAuthTag(b.subarray(i, i += 16))
  return JSON.parse(Buffer.concat([d.update(b.subarray(i)), d.final()]).toString('utf8'))
}
