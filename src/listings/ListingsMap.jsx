// The listings by town on our own sketch map (lib/listings-map.js): each town with how many we have there; a click shows only that town's.
import { useMemo } from 'react'
import { listingsMap, townOf } from '../../lib/listings-map.js'
import { useT } from './kit.jsx'

export default function ListingsMap({ list, city, onCity }) {
  const { lang, tx } = useT()
  const { counts, names } = useMemo(() => { const counts = {}, names = {}; for (const p of list) { const t = townOf(p.location); if (t) { counts[t] = (counts[t] || 0) + 1; names[t] = String(p.location).trim() } } return { counts, names } }, [list])
  const html = useMemo(() => (Object.keys(counts).length ? listingsMap({ lang, counts, sel: townOf(city), title: tx('הנכסים לפי עיר', 'The listings by town'), copy: { sea: tx('הים התיכון', 'Mediterranean Sea'), km: tx('ק״מ', 'km'), map: tx('מפה להמחשה', 'A sketch map') } }) : ''), [counts, city, lang]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!html) return null
  return <div className="ls-map" onClick={e => { const a = e.target.closest('a[data-t]'); if (!a) return; e.preventDefault(); const n = names[a.dataset.t]; onCity(n === city ? '' : n) }} dangerouslySetInnerHTML={{ __html: html }}/>
}
