// "כתבות ישנות": the real-estate articles of the last 30 days, newest first. What this browser already has shows at once; then the
// server's archive (/api/news/archive, only articles with a picture), or the live feeds when it has none.
import { useCallback, useEffect, useState } from 'react'
import { TR, fetchFreshArticles, normalizeArticle } from '../App.jsx'
import { isRealEstateArticle } from '../../lib/news/classify.js'
import { X, useDialog, useT } from './kit.jsx'
import { NewsItem } from './Sections.jsx'

const STORE = 'afik_archive_v1', MONTH = 30 * 86400000
const when = a => a.archivedAt || new Date(a.publishedAt || a.published_at || a.date || 0).getTime() || 0
const recent = list => list.filter(isRealEstateArticle).filter(a => when(a) >= Date.now() - MONTH).sort((a, b) => when(b) - when(a)).slice(0, 100)
  .map(a => ({ ...normalizeArticle(a), id: a.id || a.link || a.url || a.title }))
const read = () => { try { return JSON.parse(localStorage.getItem(STORE) || '[]') } catch { return [] } }
const key = a => String(a.title || '').replace(/\s+/g, '').slice(0, 30)

export function Archive({ onClose }) {
  const { lang, tx } = useT(), t = TR[lang] || TR.he, ref = useDialog(onClose)
  const [items, setItems] = useState(() => recent(read())), [busy, setBusy] = useState(true)
  const load = useCallback(async () => {
    setBusy(true)
    try {
      const all = await fetch('/api/news/archive', { signal: AbortSignal.timeout(8000) }).then(r => (r.ok ? r.json() : [])).catch(() => [])
      const kept = Array.isArray(all) ? all.filter(a => a.image) : []
      if (kept.length) setItems(recent(kept))
      else {
        const saved = read(), titles = new Set(saved.map(key)), links = new Set(saved.map(a => a.link || a.url).filter(Boolean))
        const fresh = (await fetchFreshArticles()).filter(a => { const k = key(a), u = a.link || a.url; if (!k || titles.has(k) || (u && links.has(u))) return false; titles.add(k); if (u) links.add(u); return true })
        const next = [...fresh.map(a => ({ ...a, archivedAt: Date.now() })), ...saved].slice(0, 200)
        try { localStorage.setItem(STORE, JSON.stringify(next)) } catch { /* private window */ }
        setItems(recent(next))
      }
    } catch (e) { console.error('[archive]', e) }
    setBusy(false)
  }, [])
  useEffect(() => { load() }, [load])
  return (
    <div className="pw" role="dialog" aria-modal="true" aria-labelledby="arc-h" ref={ref} tabIndex={-1}>
      <div className="pw-top"><div className="w"><b id="arc-h" className="arc-h">{t.newsArchiveBtn}</b><button type="button" className="ib" aria-label={tx('סגירה', 'Close')} onClick={onClose}><X/></button></div></div>
      <div className="w arc">
        <p role="status">{items.length ? tx(`${items.length} כתבות מ־30 הימים האחרונים`, `${items.length} articles from the last 30 days`) : busy ? tx('טוענים כתבות…', 'Loading articles…') : tx('לא נמצאו כתבות.', 'No articles found.')}</p>
        {!busy && !items.length && <button type="button" className="btn" onClick={load}>{t.newsRetry}</button>}
        <div className="h-nw">{items.map(a => <NewsItem key={a.id} a={a} i={0}/>)}</div>
      </div>
    </div>
  )
}
