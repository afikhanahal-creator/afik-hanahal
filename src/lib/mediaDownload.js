// Download a property's media (or many properties') to the computer — the browser fetches the files itself (public
// Supabase URLs / signed ones for the intake's private files; no Vercel function in between) and either
//   • builds one ZIP (stored, no compression — photos and videos are compressed already) whose folders mirror the Drive
//     layout: <property>/Images · Videos · Documents · Other, file names numbered like the gallery — `downloadZip()`, or
//   • writes straight into a folder the user picks (Chrome / Edge: File System Access) — `saveToFolder()`: each file is
//     streamed to disk, nothing is held in memory, any size.
// A file that fails is listed (the rest still go) and can be tried again. Pure helpers tested in mediaDownload.test.mjs.

const enc = new TextEncoder()
export const ZIP_SUB = { image: 'Images', video: 'Videos', doc: 'Documents', plan: 'Documents', other: 'Other' }
export const KIND_GROUPS = { images: ['image'], videos: ['video'], docs: ['doc', 'plan'], all: ['image', 'video', 'doc', 'plan', 'other'] }
const clean = s => String(s ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim()
export const safeName = (s, fallback = 'file') => clean(s).slice(0, 120) || fallback

/** the files of one asset as ZIP / folder entries: [{ path, url, size }] — `kinds` from KIND_GROUPS */
const CAT_ZIP = { interior: 'Interior', exterior: 'Exterior', render: 'Renderings', plan: 'Plans', view: 'Views' }
export function entriesForAsset(asset, { kinds = KIND_GROUPS.all, root = true, pick = null } = {}) {
  const base = root ? `${safeName(asset.folderName || asset.title, 'property')}/` : ''
  // a photo with a category goes in its own folder ("Images/Interior", lib/asset-sync.js PHOTO_CATS)
  const sub = f => (ZIP_SUB[f.kind] || 'Other') + (f.kind === 'image' && CAT_ZIP[f.cat] ? `/${CAT_ZIP[f.cat]}` : '')
  return (asset.files || []).filter(f => f.url && kinds.includes(f.kind) && (!pick || pick(f))).map(f => ({ path: `${base}${sub(f)}/${safeName(f.name)}`, url: f.url, size: f.size || 0 }))
}
/** no two entries with the same path ("a.jpg", "a (2).jpg") */
export function uniquePaths(entries) {
  const seen = new Map()
  return entries.map(e => {
    const n = seen.get(e.path) || 0
    seen.set(e.path, n + 1)
    if (!n) return e
    const m = /^(.*?)(\.[^./]+)?$/.exec(e.path)
    return { ...e, path: `${m[1]} (${n + 1})${m[2] || ''}` }
  })
}

// ── a stored ZIP as Blob parts (never one big array: a few hundred MB of videos stay as their own buffers) ─────────────
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0 }
/** files: [{ name, data: Uint8Array }] → parts for `new Blob(parts)` (UTF-8 names flagged, so Hebrew reads right everywhere) */
export function zipParts(files) {
  const parts = [], central = []
  let offset = 0
  for (const f of files) {
    const name = enc.encode(f.name), data = f.data
    const crc = crc32(data)
    const h = new DataView(new ArrayBuffer(30))
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true)
    h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true)
    h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true)
    parts.push(new Uint8Array(h.buffer), name, data)
    const c = new DataView(new ArrayBuffer(46))
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true)
    c.setUint16(10, 0, true); c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true)
    c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true)
    c.setUint32(42, offset, true)
    central.push(new Uint8Array(c.buffer), name)
    offset += 30 + name.length + data.length
  }
  const cdSize = central.reduce((n, p) => n + p.length, 0)
  const e = new DataView(new ArrayBuffer(22))
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true)
  e.setUint32(12, cdSize, true); e.setUint32(16, offset, true)
  return [...parts, ...central, new Uint8Array(e.buffer)]
}

async function fetchBytes(url, signal) {
  const r = await fetch(url, { signal, cache: 'force-cache' })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return new Uint8Array(await r.arrayBuffer())
}
function saveBlob(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = name; a.rel = 'noopener'
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
/** one file to the computer (cross-origin, so the bytes are fetched first — `download` is ignored on another origin's link) */
export async function downloadOne(url, name) { saveBlob(new Blob([await fetchBytes(url)]), safeName(name)) }

/** entries → one ZIP, 3 downloads at a time; onProgress({ done, total, bytes, failed }) → { ok, failed: [{ path, error }] } */
export async function downloadZip(zipName, entries, { onProgress = () => {}, signal } = {}) {
  const list = uniquePaths(entries), files = [], failed = []
  let done = 0, bytes = 0, i = 0
  const worker = async () => {
    while (i < list.length) {
      const e = list[i++]
      try { const data = await fetchBytes(e.url, signal); files.push({ name: e.path, data, at: list.indexOf(e) }); bytes += data.length }
      catch (err) { if (signal?.aborted) throw err; failed.push({ path: e.path, url: e.url, error: err.message }) }
      done++; onProgress({ done, total: list.length, bytes, failed: failed.length })
    }
  }
  await Promise.all([worker(), worker(), worker()])
  if (!files.length) return { ok: false, failed }
  files.sort((a, b) => a.at - b.at)
  saveBlob(new Blob(zipParts(files), { type: 'application/zip' }), `${safeName(zipName, 'media')}.zip`)
  return { ok: true, files: files.length, bytes, failed }
}

export const canSaveToFolder = () => typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function'
/** entries → a folder the user picks (sub-folders made as needed), each file streamed to disk */
export async function saveToFolder(entries, { onProgress = () => {}, signal } = {}) {
  const dir = await window.showDirectoryPicker({ mode: 'readwrite', id: 'afik-media' })
  const list = uniquePaths(entries), failed = []
  const dirs = new Map()
  const dirFor = async parts => {
    let d = dir, key = ''
    for (const p of parts) { key += `/${p}`; if (!dirs.has(key)) dirs.set(key, await d.getDirectoryHandle(p, { create: true })); d = dirs.get(key) }
    return d
  }
  let done = 0, bytes = 0
  for (const e of list) {
    try {
      const parts = e.path.split('/'), name = parts.pop()
      const d = await dirFor(parts)
      const fh = await d.getFileHandle(name, { create: true })
      const r = await fetch(e.url, { signal })
      if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`)
      const w = await fh.createWritable()
      await r.body.pipeTo(w)
      bytes += Number(r.headers.get('content-length')) || 0
    } catch (err) { if (signal?.aborted) throw err; failed.push({ path: e.path, url: e.url, error: err.message }) }
    done++; onProgress({ done, total: list.length, bytes, failed: failed.length })
  }
  return { ok: failed.length < list.length, files: list.length - failed.length, failed, folder: dir.name }
}
