// Motion that starts from where the thing is now and at the speed it is going (Apple's "Designing Fluid Interfaces"). Small on purpose: the
// admin has no animation library. A spring is described the way Apple does: `response` = how fast it gets there (seconds), `damping` = 1 for no
// bounce, about 0.8 only after a flick. Pure helpers are tested in lib/spring.test.mjs; the first user is src/MarketSheet.jsx.

/** where a flick would come to rest: velocity in px a second → how far it still travels */
export const project = (v, rate = 0.998) => ((v / 1000) * rate) / (1 - rate)

/** past an edge the thing follows less and less, never a hard stop */
export const rubberband = (over, size, c = 0.55) => (over * size * c) / (size + c * Math.abs(over))

/** the last moves of a finger ([{ y, t }], t in ms) → its speed at release, px a second. Only the last 100 ms count: a pause before letting go is not a flick */
export function velocityOf(track, now = track.at(-1)?.t ?? 0) {
  const p = track.filter(x => now - x.t <= 100); if (p.length < 2) return 0
  const a = p[0], b = p.at(-1); return b.t > a.t ? ((b.y - a.y) / (b.t - a.t)) * 1000 : 0
}

/** one step of dt seconds → [x, v] */
export function step(x, v, to, dt, { response = 0.35, damping = 1 } = {}) {
  const w = (2 * Math.PI) / response, n = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / n
  for (let i = 0; i < n; i++) { v += (-w * w * (x - to) - 2 * damping * w * v) * h; x += v * h }
  return [x, v]
}

/** runs until it rests; `.stop()` leaves the thing where it is on screen, so a finger can take it from there */
export function spring({ from, to, velocity = 0, response, damping, onUpdate, onRest }) {
  let x = from, v = velocity, last = 0, raf = 0
  const tick = t => {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60; last = t
    ;[x, v] = step(x, v, to, dt, { response, damping })
    if (Math.abs(x - to) < 0.4 && Math.abs(v) < 8) { onUpdate(to); onRest?.(); return }
    onUpdate(x); raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return { stop: () => { cancelAnimationFrame(raf); return { x, v } } }
}
