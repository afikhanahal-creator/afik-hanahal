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
  assert.equal(a.folderName, 'גולדה מאיר 5, הוד השרון')
  assert.equal(assetFromProperty({ ...prop, size: 154 }).folderName, 'גולדה מאיר 5, הוד השרון · 154 מ״ר')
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
  d.listAssets = async () => [assetFromProperty({ ...prop, street: 'הנגר 24' })]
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
  const interiorId = await drive.ensureFolderPath(['Afik HaNahal', a.folderName, PHOTO_CATS.interior.sub])
  assert.equal(drive.files.find(f => f.name === first.name).parentId, interiorId)
  const n = drive.files.length
  tags = applyTags(tags, a.key, { [first.key]: 'render' })
  const r = await syncAssets(d)
  assert.equal(r.moved, 1); assert.equal(r.uploaded, 0); assert.equal(drive.files.length, n)
  const renderId = await drive.ensureFolderPath(['Afik HaNahal', a.folderName, PHOTO_CATS.render.sub])
  assert.equal(drive.files.find(f => f.name === first.name).parentId, renderId)
  assert.equal((await syncAssets(d)).moved, 0)
  tags = applyTags(tags, a.key, { [first.key]: null, 'bad key!': 'interior', x: 'nope' })
  assert.deepEqual(tags, {})
  assert.equal(subFor({ kind: 'video', sub: 'v' }, 'interior'), 'v')
})

// 2026-12-06 — one folder per approved property, the gallery's photos with it
import { buildAssets, INTAKE_APPROVED } from './asset-sync.js'
const G = 'https://x.supabase.co/storage/v1/object/public/property-media/gallery/2026-12'
test('buildAssets: a published intake joins its property (no photo twice), an unapproved one waits, the gallery joins too', () => {
  const props = [{ ...prop, intakeId: 40 }]
  const folders = [
    { id: 'g_p1796543765011', propertyId: String(prop.id), photos: [{ url: `${G}/extra.jpg`, name: 'מרפסת.jpg' }, { url: prop.images[0] }] },
    { id: 'g_abc', name: 'פרויקט חדש ברעננה', propertyId: '', photos: [{ url: `${G}/r1.jpg` }] },
    { id: 'g_p999', propertyId: '999', photos: [{ url: `${G}/gone.jpg` }] },
  ]
  const intakes = [intake, { ...intake, id: 41, ref: 'AH-2', status: 'new' }, { ...intake, id: 42, ref: 'AH-3', status: 'approved' }]
  const list = buildAssets({ properties: props, intakes, folders, headlineOf: () => 'דירה' })
  assert.deepEqual(list.map(a => a.key), ['p:1796543765011', 'g:g_abc', 'i:41', 'i:42'])
  const p = list[0]
  // site photos, then the gallery's extra photo (not the one already on the site), then the seller's plan + document (not its photo)
  assert.deepEqual(p.files.map(f => f.name), ['01 - 39603.jpg', '02 - 39608.jpg', 'tour.mp4', 'חוברת.pdf', '03 - מרפסת.jpg', 'נסח.pdf', 'p.pdf'])
  assert.equal(p.intakeRef, 'AH-1')
  assert.equal(list[1].folderName, 'פרויקט חדש ברעננה')
  assert.equal(list[2].hold, true); assert.equal(list[3].hold, undefined)
  assert.ok(INTAKE_APPROVED.includes('published'))
  // the intake published through its row's published_property_id works the same
  const viaRow = buildAssets({ properties: [prop], intakes: [{ ...intake, published_property_id: prop.id }] })
  assert.equal(viaRow.length, 1)
  assert.equal(assetStatus({ ...list[2] }, {}).state, 'hold')
})
test('an intake waiting for approval is not copied; once it joins its property its copied files are MOVED, never uploaded twice', async () => {
  const drive = fakeDrive()
  drive.move = async (id, to, from) => { const f = drive.files.find(x => x.id === id); assert.equal(f.parentId, from); f.parentId = to }
  let props = [], intakes = [{ ...intake, status: 'new' }]
  const d = deps(drive)
  d.listAssets = async () => buildAssets({ properties: props, intakes })
  let r = await syncAssets(d)
  assert.equal(r.uploaded, 0); assert.equal(drive.files.length, 0); assert.equal(syncTotals(await d.listAssets(), d.state).held, 3)
  intakes = [{ ...intake, status: 'approved' }]
  r = await syncAssets(d)
  assert.equal(r.uploaded, 3)
  const ifolder = await drive.ensureFolderPath(['Afik HaNahal', 'גולדה מאיר 5, הוד השרון · קליטה AH-1', '06 – Documents'])
  assert.equal(drive.files.find(f => f.name === 'נסח.pdf').parentId, ifolder)
  // published as a property: one folder — the property's files copied, the seller's documents moved in
  props = [{ ...prop, intakeId: 40 }]; intakes = [{ ...intake, status: 'published' }]
  r = await syncAssets(d)
  assert.equal(r.moved, 2)   // the document and the plan (the seller's photo is the site's photo already)
  const pdocs = await drive.ensureFolderPath(['Afik HaNahal', assetFromProperty(prop).folderName, '06 – Documents'])
  assert.equal(drive.files.find(f => f.name === 'נסח.pdf').parentId, pdocs)
  assert.equal(drive.files.filter(f => f.name === 'נסח.pdf').length, 1)
  const again = await syncAssets(d)
  assert.equal(again.uploaded, 0); assert.equal(again.moved, 0); assert.equal(again.done, true)
})

// 2026-12-07 — "the address and the size, short; the Assets folder is unnecessary"
import { propertyFolderName, sizeLabel, uniqueFolderNames, LEGACY_ROOT } from './asset-sync.js'
test('folder names: the address and the size, short', () => {
  assert.equal(propertyFolderName({ street: 'גולדה מאיר 5', location: 'הוד השרון', size: 154 }), 'גולדה מאיר 5, הוד השרון · 154 מ״ר')
  assert.equal(propertyFolderName({ street: 'קציר 16, באר יעקב', location: 'באר יעקב', size: '110' }), 'קציר 16, באר יעקב · 110 מ״ר')
  assert.equal(propertyFolderName({ type: 'קרקע חקלאית', location: 'חדרה', dunams: 2.5 }), 'קרקע חקלאית, חדרה · 2.5 דונם')
  assert.equal(propertyFolderName({ title: 'מגרש בכפר', plotSqm: 500 }), 'מגרש בכפר · מגרש 500 מ״ר')
  assert.equal(sizeLabel({ buildSqm: 1200 }), '1,200 מ״ר')
  assert.equal(propertyFolderName({ type: 'קרקע חקלאית', location: 'חדרה', size: 31941 }), 'קרקע חקלאית, חדרה · 31.9 דונם')
  assert.equal(propertyFolderName({ street: 'רמח"ל 6', location: 'רעננה', size: 270 }), 'רמח״ל 6, רעננה · 270 מ״ר')
  assert.equal(propertyFolderName({ street: 'שביל התפוזים 0', location: 'הוד השרון', size: 125 }), 'שביל התפוזים, הוד השרון · 125 מ״ר')
  const l = uniqueFolderNames([{ id: '20', folderName: 'הנגר 24 · 100 מ״ר' }, { id: '3', folderName: 'הנגר 24 · 100 מ״ר' }, { id: '9', folderName: 'אחר' }])
  assert.deepEqual(l.map(a => a.folderName), ['הנגר 24 · 100 מ״ר (2)', 'הנגר 24 · 100 מ״ר', 'אחר'])
})
test('folders under the old "Assets" level move up and get the new name; the empty Assets folder goes to the trash', async () => {
  const drive = fakeDrive(); const moves = []; const trashed = []
  drive.move = async (id, to, from) => moves.push([id, to, from])
  drive.trashIfEmpty = async parts => { trashed.push(parts.join('/')); return 'trashed' }
  const d = deps(drive)
  const a = assetFromProperty({ ...prop, size: 154 })
  d.listAssets = async () => [a]
  let saved = { assets: { [a.key]: { folderId: 'OLD', folderName: 'דירה · 1796543765011', files: Object.fromEntries(a.files.map((f, i) => [f.key, { id: `x${i}` }])), failed: {} }, 'p:77': { folderId: 'GONE', folderName: 'נמחק · 77', files: {} } } }
  d.getState = async () => JSON.parse(JSON.stringify(saved)); d.putState = async x => { saved = JSON.parse(JSON.stringify(x)) }
  await syncAssets(d)
  const root = await drive.ensureFolderPath(['Afik HaNahal']), legacy = await drive.ensureFolderPath(LEGACY_ROOT)
  assert.deepEqual(moves, [['OLD', root, legacy], ['GONE', root, legacy]])
  assert.equal(drive.calls.rename, 1)
  assert.deepEqual(trashed, ['Afik HaNahal/Assets'])
  assert.equal(saved.legacyCleared, 'trashed')
  moves.length = 0; await syncAssets(d)
  assert.equal(moves.length, 0); assert.equal(trashed.length, 1)
})
