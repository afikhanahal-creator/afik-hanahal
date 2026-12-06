import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { entriesForAsset, uniquePaths, zipParts, KIND_GROUPS, safeName } from './mediaDownload.js'

const asset = { folderName: 'דירה · 7', files: [
  { kind: 'image', name: '01 - a.jpg', url: 'https://x/a.jpg' }, { kind: 'video', name: 'tour.mp4', url: 'https://x/t.mp4' },
  { kind: 'doc', name: 'נסח.pdf', url: 'https://x/n.pdf' }, { kind: 'plan', name: 'p/1.pdf', url: 'https://x/p.pdf' }, { kind: 'image', name: 'no-url.jpg', url: '' }] }

test('entries mirror the Drive layout and pick by kind', () => {
  assert.deepEqual(entriesForAsset(asset).map(e => e.path), ['דירה · 7/Images/01 - a.jpg', 'דירה · 7/Videos/tour.mp4', 'דירה · 7/Documents/נסח.pdf', 'דירה · 7/Documents/p 1.pdf'])
  assert.deepEqual(entriesForAsset(asset, { kinds: KIND_GROUPS.images }).map(e => e.path), ['דירה · 7/Images/01 - a.jpg'])
  assert.deepEqual(entriesForAsset(asset, { kinds: KIND_GROUPS.docs, root: false }).map(e => e.path), ['Documents/נסח.pdf', 'Documents/p 1.pdf'])
})
test('no two files share a path', () => {
  assert.deepEqual(uniquePaths([{ path: 'a/x.jpg' }, { path: 'a/x.jpg' }, { path: 'a/x.jpg' }]).map(e => e.path), ['a/x.jpg', 'a/x (2).jpg', 'a/x (3).jpg'])
  assert.equal(safeName('a/b:c'), 'a b c')
})
test('the ZIP is valid and keeps Hebrew names and folders', { skip: (() => { try { execFileSync('unzip', ['-v']); return false } catch { return 'no unzip' } })() }, () => {
  const enc = new TextEncoder()
  const parts = zipParts([{ name: 'דירה/Images/01 - א.jpg', data: enc.encode('one') }, { name: 'דירה/Documents/נסח.pdf', data: enc.encode('two!') }])
  const buf = Buffer.concat(parts.map(p => Buffer.from(p)))
  const dir = mkdtempSync(join(tmpdir(), 'zip-')); const f = join(dir, 't.zip'); writeFileSync(f, buf)
  const out = execFileSync('unzip', ['-l', f]).toString()
  assert.match(out, /דירה\/Images\/01 - א\.jpg/); assert.match(out, /דירה\/Documents\/נסח\.pdf/)
  assert.equal(execFileSync('unzip', ['-p', f, 'דירה/Documents/נסח.pdf']).toString(), 'two!')
  execFileSync('unzip', ['-t', f])
})
