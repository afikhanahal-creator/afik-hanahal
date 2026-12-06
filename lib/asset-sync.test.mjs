import test from 'node:test'
import assert from 'node:assert/strict'
import { assetFromProperty, assetFromIntake, assetStatus, syncAssets, syncTotals, baseName, folderName, fileKey, MAX_TRIES, RESUMABLE_OVER, applyTags, PHOTO_CATS, subFor } from './asset-sync.js'

const S = 'https://x.supabase.co/storage/v1/object/public'
const prop = { id: 1796543765011, title: 'דירה, 5.5 חד׳ - הוד השרון', street: 'גולדה מאיר 5', location: 'הוד השרון', published: true,
  images: [`${S}/property-media/s/1796380085566-FGL-39603.jpg`, `${S}/property-media/s/1796380086090-7U8-39608.jpg`, 'data:image/png;base64,xx'],
  videos: [{ url: `${S}/property-videos/1780322778240_tour.mp4`, thumbnail: null }], pdfs: [{ url: `${S}/property-pdfs/booklet.pdf`, name: 'חוברת.pdf' }] }
const intake = { id: 40, ref: 'AH-1', submitted_at: '2026-12-04T10:00:00Z', status: 'new', contact_name: 'דוד', city: 'הוד השרון', address: 'גולדה מאיר 5',
  files: [{ kind: 'photos', path: 'sid/photos/1-a.jpg', name: 'a.jpg', size: 100 }, { kind: 'docs', path: 'sid/docs/nesach.pdf', name: 'נסח.pdf', size: 50 }, { kind: 'plan', path: 'sid/plan/p.pdf', name: 'p.pdf' }] }

test('a property becomes an asset: photos numbered in site order, inline photos left out, videos and documents in their folders', () => {
  const a = assetFromProperty(prop)
  assert.equal(a.key, 'p:1796543765011')
  assert.deepEqual(a.files.map(f => [f.kind, f.name, f.sub]), [
    ['image', '01 - 39603.jpg', '01 – Property Images'], ['image', '02 - 39608.jpg', '01 – Property Images'],
    ['video', 'tour.mp4', '05 – Videos'], ['doc', 'חוברת.pdf', '06 – Documents']])
  assert.equal(a.folderName, 'דירה, 5.5 חד׳ - הוד השרון · 1796543765011')
  assert.equal(a.cover, prop.images[0])
})
test('an intake submission becomes an asset; a draft does not', () => {
  const a = assetFromIntake(intake, { headline: 'דירה ברחוב גולדה מאיר' })
  assert.equal(a.key, 'i:40')
  assert.deepEqual(a.files.map(f => f.kind), ['image', 'doc', 'plan'])
  assert.equal(a.files[0].name, '01 - a.jpg')
  assert.equal(assetFromIntake({ ...intake, submitted_at: null }), null)
})
test('names: upload prefixes go, slashes never reach Drive', () => {
  assert.equal(baseName('https://x/a/1796380085566-FGL-39603.jpg?x=1'), '39603.jpg')
  assert.equal(baseName('https://x/a/1780322778240_tour%20video.mp4'), 'tour video.mp4')
  assert.equal(folderName('a/b: c', 7), 'a b c · 7')
  assert.notEqual(fileKey('a'), fileKey('b'))
})

function fakeDrive({ failName = '', status = 0 } = {}) {
  const files = [], folders = {}, calls = { upload: 0, resumable: 0, rename: 0 }
  let n = 0
  return {
    files, calls,
    ensureFolderPath: async parts => (folders[parts.join('/')] ||= `F${++n}`),
    folderLink: id => `https://drive/${id}`,
    findFile: async (name, parentId) => files.find(f => f.name === name && f.parentId === parentId) || null,
    rename: async () => { calls.rename++ },
    upload: async ({ name, parentId, bytes }) => { calls.upload++; if (name === failName) { const e = new Error('boom'); e.status = status; throw e } const f = { id: `D${files.length + 1}`, name, parentId, size: bytes.length }; files.push(f); return f },
    uploadResumable: async ({ name, parentId, bytes }) => { calls.resumable++; const f = { id: `R${files.length + 1}`, name, parentId, size: bytes.length }; files.push(f); return f },
  }
}
function deps(drive, { big = false } = {}) {
  let state = null
  return {
    drive, get state() { return state },
    listAssets: async () => [assetFromProperty(prop), assetFromIntake(intake)],
    getState: async () => (state ? JSON.parse(JSON.stringify(state)) : null),
    putState: async s => { state = JSON.parse(JSON.stringify(s)) },
    download: async f => ({ bytes: new Uint8Array(big && f.kind === 'video' ? RESUMABLE_OVER + 10 : 10), mime: 'x' }),
  }
}

test('a full run copies every file once, a second run copies nothing', async () => {
  const drive = fakeDrive(); const d = deps(drive, { big: true })
  const r1 = await syncAssets(d)
  assert.equal(r1.uploaded, 7); assert.equal(r1.done, true)
  assert.equal(drive.calls.resumable, 1, 'the big video goes through a resumable session')
  const r2 = await syncAssets(d)
  assert.equal(r2.uploaded, 0); assert.equal(drive.files.length, 7)
  const s = assetStatus(assetFromProperty(prop), d.state)
  assert.equal(s.state, 'synced'); assert.equal(s.link, 'https://drive/F1')
  assert.equal(syncTotals([assetFromProperty(prop), assetFromIntake(intake)], d.state).synced, 7)
})
test('a copy already in the folder (a run that died before saving) is adopted, not uploaded again', async () => {
  const drive = fakeDrive(); const d = deps(drive)
  await syncAssets(d)
  const before = drive.calls.upload
  await d.putState({})          // the state was lost
  const r = await syncAssets(d)
  assert.equal(r.uploaded, 7); assert.equal(drive.calls.upload, before, 'nothing uploaded twice'); assert.equal(drive.files.length, 7)
})
test('a failing file is retried up to MAX_TRIES, then only by "retry failed"; it is never shown as synced', async () => {
  const drive = fakeDrive({ failName: '02 - 39608.jpg' }); const d = deps(drive)
  for (let i = 0; i < MAX_TRIES + 2; i++) await syncAssets(d)
  const st = d.state.assets['p:1796543765011']
  assert.equal(st.failed[fileKey(prop.images[1])].tries, MAX_TRIES)
  assert.equal(assetStatus(assetFromProperty(prop), d.state).state, 'failed')
  const r = await syncAssets(d)
  assert.equal(r.done, true, 'an exhausted file no longer holds the run')
  const again = await syncAssets(d, { retryFailed: true })
  assert.equal(again.failed, 1)
})
test('the time budget stops the run and the next one goes on', async () => {
  const drive = fakeDrive(); const d = deps(drive)
  let t = 0
  const r1 = await syncAssets(d, { budgetMs: 2, now: () => (t += 1) })
  assert.equal(r1.done, false); assert.ok(r1.uploaded < 7)
  const r2 = await syncAssets(d)
  assert.equal(r2.done, true); assert.equal(drive.files.length, 7)
})
test('a renamed property renames its Drive folder', async () => {
  const drive = fakeDrive(); const d = deps(drive)
  await syncAssets(d)
  d.listAssets = async () => [assetFromProperty({ ...prop, title: 'שם חדש' })]
  await syncAssets(d)
  assert.equal(drive.calls.rename, 1)
})
test('Drive disconnected (401) stops the run at once', async () => {
  const drive = fakeDrive({ failName: '01 - 39603.jpg', status: 401 }); const d = deps(drive)
  const r = await syncAssets(d)
  assert.equal(r.stopped, true); assert.equal(r.uploaded, 0)
})

test('photo categories: a tagged photo goes to its sub-folder, a re-tagged one is moved (never copied twice)', async () => {
  const drive = fakeDrive()
  drive.move = async (id, to, from) => { const f = drive.files.find(x => x.id === id); assert.equal(f.parentId, from); f.parentId = to }
  const d = deps(drive)
  const a = assetFromProperty(prop)
  const first = a.files.find(f => f.kind === 'image')
  let tags = applyTags({}, a.key, { [first.key]: 'interior' })
  d.getTags = async () => tags
  await syncAssets(d)
  const interiorId = await drive.ensureFolderPath(['Afik HaNahal', 'Assets', a.folderName, PHOTO_CATS.interior.sub])
  assert.equal(drive.files.find(f => f.name === first.name).parentId, interiorId)
  const n = drive.files.length
  tags = applyTags(tags, a.key, { [first.key]: 'render' })
  const r = await syncAssets(d)
  assert.equal(r.moved, 1); assert.equal(r.uploaded, 0); assert.equal(drive.files.length, n)
  const renderId = await drive.ensureFolderPath(['Afik HaNahal', 'Assets', a.folderName, PHOTO_CATS.render.sub])
  assert.equal(drive.files.find(f => f.name === first.name).parentId, renderId)
  assert.equal((await syncAssets(d)).moved, 0)
  tags = applyTags(tags, a.key, { [first.key]: null, 'bad key!': 'interior', x: 'nope' })
  assert.deepEqual(tags, {})
  assert.equal(subFor({ kind: 'video', sub: 'v' }, 'interior'), 'v')
})
