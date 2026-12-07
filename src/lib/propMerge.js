// One merge for every list that comes back from the server: the server's copy wins, unless this browser changed a
// property more recently (a save still on its way). A property only this browser has is kept only while it is new
// (an admin's save not stored yet, < 10 min) — a whole old local list never wins any more (a browser that once held a
// deleted property used to keep every old value: Golda Meir's fixed area stayed 154 on that phone).
const propStamp = v => { const n = Number(v); return Number.isFinite(n) && n > 1e11 ? n : Date.parse(v || '') || 0 }
export function mergeServerProps(prev, data, now = Date.now()) {
  if (!Array.isArray(prev) || !prev.length) return data
  const localById = new Map(prev.map(p => [String(p.id), p]))
  const serverIds = new Set(data.map(p => String(p.id)))
  const merged = data.map(sp => {
    const lp = localById.get(String(sp.id))
    if (!lp) return sp
    return propStamp(lp.updatedAt) > propStamp(sp.updatedAt) ? lp : { ...lp, ...sp }
  })
  const fresh = prev.filter(p => !serverIds.has(String(p.id)) && now - (propStamp(p.updatedAt) || Number(p.id) || 0) < 10 * 60e3)
  return fresh.length ? [...merged, ...fresh] : merged
}
