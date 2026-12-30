// A sheet for the Marketplace's phone windows (2026-12-30, the apple-design pass): it comes from the bottom, follows the finger 1:1 from where it
// was grabbed, can be caught in the middle of opening or closing, and leaves at the speed of the flick. Closing goes back the way it came. The
// head is the handle; the content scrolls on its own. A native modal <dialog> keeps the focus inside. With reduced motion it only fades.
import { useLayoutEffect, useRef } from 'react'
import { BIcon } from './brandIcons.jsx'
import { spring, project, rubberband, velocityOf } from './lib/spring.js'

export const SHEET_CSS = `
.mst{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;direction:rtl;overflow:hidden;overflow:clip;color:var(--au-text)}.mst::backdrop{background:none}
.mst-dim{position:absolute;inset:0;background:rgba(8,10,14,.5);opacity:0}
.mst-box{position:absolute;inset-inline:0;bottom:0;display:flex;flex-direction:column;max-height:calc(100% - 44px);border-radius:22px 22px 0 0;background:var(--au-pop);box-shadow:0 -8px 40px rgba(0,0,0,.24);will-change:transform}
.mst-box::after{content:"";position:absolute;inset:100% 0 auto;height:200px;background:var(--au-pop)}
.mst-head{flex:none;position:relative;display:flex;align-items:center;gap:10px;padding:20px 18px 10px;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none}.mst-head::before{content:"";position:absolute;top:8px;left:50%;width:38px;height:5px;margin-left:-19px;border-radius:9px;background:rgba(var(--ov),.22)}
.mst-head h3{flex:1;min-width:0;margin:0;font-size:19px;line-height:1.3;font-weight:700;letter-spacing:-.01em;overflow-wrap:anywhere}.mst-head button{flex:none;width:44px;height:44px;border:0;border-radius:50%;background:rgba(var(--ov),.07);color:var(--au-text);display:flex;align-items:center;justify-content:center;cursor:pointer}
.mst form{display:flex;flex-direction:column;gap:15px;min-height:0;overflow-y:auto;overscroll-behavior:contain;margin:0;padding:4px 16px calc(16px + env(safe-area-inset-bottom))}.mst :is(button,input):focus-visible{outline:2px solid var(--au-brand);outline-offset:2px}
.mst .msc{padding:0;border:0;background:none}.mst form>.mk-row,.mst .msc-a{position:sticky;bottom:calc(-16px - env(safe-area-inset-bottom));z-index:2;width:auto;max-width:none;margin:0 -16px calc(-16px - env(safe-area-inset-bottom));padding:12px 16px calc(14px + env(safe-area-inset-bottom));background:var(--au-pop);box-shadow:0 -12px 14px -8px var(--au-pop)}
@media(prefers-reduced-motion:reduce){.mst-box{animation:mst-in .2s ease}@keyframes mst-in{from{opacity:0}}}
`
export default function MarketSheet({ title, onClose, onSubmit = () => {}, handle, children }) {
  const dlg = useRef(null), box = useRef(null), dim = useRef(null), y = useRef(0), run = useRef(null), drag = useRef(null), out = useRef(onClose); out.current = onClose
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const size = () => box.current?.offsetHeight || 1
  const paint = v => { y.current = v; if (!box.current) return; box.current.style.transform = `translate3d(0,${v}px,0)`; dim.current.style.opacity = Math.max(0, Math.min(1, 1 - v / size())) }
  const go = (to, velocity = 0, done) => { run.current?.stop(); run.current = spring({ from: y.current, to, velocity, response: 0.34, onUpdate: v => { paint(v); if (done && v >= size()) { run.current?.stop(); done() } }, onRest: done }) }
  const close = (velocity = 0) => (calm ? out.current() : go(size() + 30, velocity, () => out.current()))
  if (handle) handle.current = { close: () => close() }
  useLayoutEffect(() => {
    const d = dlg.current; if (!d.open) d.showModal()
    if (calm) paint(0); else { paint(size()); go(0) }
    return () => { run.current?.stop(); if (handle) handle.current = null; d.close() }
  }, [])
  const down = e => { if (e.target.closest('button') || (e.pointerType === 'mouse' && e.button)) return; run.current?.stop(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { off: e.clientY - y.current, track: [{ y: e.clientY, t: e.timeStamp }] } }
  const move = e => { const g = drag.current; if (!g) return; g.track.push({ y: e.clientY, t: e.timeStamp }); if (g.track.length > 12) g.track.shift(); const v = e.clientY - g.off; paint(v < 0 ? -rubberband(-v, size()) : v) }
  const up = e => { const g = drag.current; if (!g) return; drag.current = null; const v = velocityOf(g.track, e.timeStamp); if (y.current + project(v, 0.99) > size() * 0.45) close(v); else go(0, v) }
  return <dialog ref={dlg} className="mst" aria-label={title} onCancel={e => { e.preventDefault(); close() }}><style>{SHEET_CSS}</style>
    <div ref={dim} className="mst-dim" onClick={() => close()}/>
    <div ref={box} className="mst-box">
      <div className="mst-head" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><h3>{title}</h3><button type="button" onClick={() => close()} aria-label="סגירה"><BIcon name="x" size={18}/></button></div>
      <form onSubmit={e => { e.preventDefault(); onSubmit() }}>{children}</form></div>
  </dialog>
}
