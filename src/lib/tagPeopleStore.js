import { adminToken } from '../adminAuth.js'
// The people a note or a task can tag (GET / POST /api/meta/tag-people): names and masked phones, read once per session, shared by
// every open box. The whole phones stay on the server. Rules: lib/tag-people.js.
import { useEffect, useState } from 'react'

const head = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` })
let list = [], loaded = false, loading = null
const subs = new Set()
const emit = next => { list = next; loaded = true; subs.forEach(f => f(list)) }

export function loadTagPeople(force = false) {
  if (loading) return loading
  if (loaded && !force) return Promise.resolve(list)
  loading = fetch('/api/meta/tag-people', { headers: head(), signal: AbortSignal.timeout(12000) })
    .then(r => (r.ok ? r.json() : null)).then(d => { if (Array.isArray(d?.people)) emit(d.people); return list })
    .catch(() => list).finally(() => { loading = null })
  return loading
}
async function post(body) {
  const r = await fetch('/api/meta/tag-people', { method: 'POST', headers: head(), body: JSON.stringify(body), signal: AbortSignal.timeout(15000) }).catch(() => null)
  const d = r ? await r.json().catch(() => ({})) : {}
  if (!r?.ok || !Array.isArray(d.people)) throw new Error(d.error || 'השמירה נכשלה, נסו שוב')
  emit(d.people)
  return d.person
}
export const saveTagPerson = p => post({ op: 'save', ...p })
export const removeTagPerson = id => post({ op: 'remove', id })

export function useTagPeople() {
  const [v, setV] = useState(list)
  useEffect(() => { setV(list); subs.add(setV); loadTagPeople(); return () => subs.delete(setV) }, [])
  return v
}
