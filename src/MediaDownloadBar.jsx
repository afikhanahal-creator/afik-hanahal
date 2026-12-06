// "הורדת כל התמונות" — one bar for any screen that shows a property's media (the property wizard's media step, the intake
// card's media tab): a ZIP of the photos, of everything, or straight into a folder on the computer, with progress, and a
// line saying the same files are backed up in the office's Google Drive by themselves (the asset library, lib/asset-sync.js).
import { useState } from 'react'
import { BIcon } from './brandIcons.jsx'
import { entriesForAsset, KIND_GROUPS, downloadZip, saveToFolder, canSaveToFolder, safeName } from './lib/mediaDownload.js'

export default function MediaDownloadBar({ asset, dark = false, note = true }) {
  const [busy, setBusy] = useState(null)
  const [msg, setMsg] = useState('')
  if (!asset || !asset.files?.length) return null
  const n = kinds => asset.files.filter(f => f.url && kinds.includes(f.kind)).length
  const imgs = n(KIND_GROUPS.images), all = n(KIND_GROUPS.all)
  const run = async (kind, how) => {
    const entries = entriesForAsset(asset, { kinds: KIND_GROUPS[kind], root: how !== 'folder' })
    setBusy({ done: 0, total: entries.length }); setMsg('')
    try {
      const onProgress = p => setBusy(p)
      const r = how === 'folder' ? await saveToFolder(entries, { onProgress }) : await downloadZip(safeName(asset.folderName || asset.title, 'property'), entries, { onProgress })
      setMsg(r.failed?.length ? `ירדו ${r.files || 0} קבצים, ${r.failed.length} נכשלו. אפשר לנסות שוב.` : how === 'folder' ? `נשמרו ${r.files} קבצים בתיקייה ${r.folder || ''}` : `ירד קובץ ZIP עם ${r.files} קבצים`)
    } catch (e) { if (e.name !== 'AbortError') setMsg(`ההורדה נכשלה: ${e.message}`) }
    finally { setBusy(null) }
  }
  const fg = dark ? '#E8E4D8' : 'var(--au-text)', mut = dark ? 'rgba(232,228,216,.6)' : 'var(--au-text3)', line = dark ? 'rgba(255,255,255,.16)' : 'rgba(var(--ink),.16)'
  const btn = { display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, padding: '0 12px', borderRadius: 9, border: `1px solid ${line}`, background: 'transparent', color: fg, font: 'inherit', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', minHeight: 0, whiteSpace: 'nowrap' }
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, margin: '0 0 10px' }}>
      <button type="button" style={{ ...btn, background: '#2F3A8F', borderColor: 'transparent', color: '#fff' }} disabled={!!busy || !imgs} onClick={() => run('images', 'zip')}><BIcon name="download" size={14}/>הורדת כל התמונות ({imgs})</button>
      {all > imgs && <button type="button" style={btn} disabled={!!busy} onClick={() => run('all', 'zip')}><BIcon name="archive" size={14}/>הכל כולל סרטונים ומסמכים ({all})</button>}
      {canSaveToFolder() && <button type="button" style={btn} disabled={!!busy} onClick={() => run('all', 'folder')}><BIcon name="folder" size={14}/>שמירה לתיקייה במחשב</button>}
      <span role="status" style={{ fontSize: 12, color: mut }}>
        {busy ? `מוריד… ${busy.done}/${busy.total}` : msg || (note ? 'כל הקבצים נשמרים אוטומטית גם ב-Google Drive של המשרד (מדיה וגיבוי בענן).' : '')}
      </span>
    </div>
  )
}
