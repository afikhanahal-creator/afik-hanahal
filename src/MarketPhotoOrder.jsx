// "מרקטפלייס" → the ad editor's photos (2026-12-20 — the office: "let me rearrange the gallery and drag the photos"). The photos that go into
// the ad, in their order: drag with the mouse, hold and drag on a phone, Space + arrows on the keyboard, or each tile's own buttons; the first is
// the main photo. The property's other photos sit under them, a click adds one (up to 10). Choosing the order is ordinary editing of an ad; it is
// never a way past Facebook's duplicate check (a property's other open ad is deleted first, `dedupe` in lib/market-refresh-server.js).
import { useState } from 'react'
import { DndContext, closestCenter, useSensor, useSensors, MouseSensor, TouchSensor, KeyboardSensor } from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable, arrayMove } from '@dnd-kit/sortable'
import { CSS as DndCSS } from '@dnd-kit/utilities'
import { BIcon } from './brandIcons.jsx'

const pic = (u, w, h) => `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&h=${h}&fit=cover&output=webp`
export const MAX_PHOTOS = 10
const SAY = { draggable: 'כדי להזיז תמונה: רווח כדי להרים, חיצים כדי להזיז, רווח כדי להניח, Escape כדי לבטל.' }

export const ORDER_CSS = `
.mpo{display:flex;flex-direction:column;gap:10px}.mpo-h{display:flex;gap:8px 12px;flex-wrap:wrap;align-items:center;font-size:13px;color:var(--au-text2)}.mpo-h b{color:var(--au-text);font-size:14px}
.mpo-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:10px;padding:10px;border:1.5px dashed rgba(var(--brand-rgb),.35);border-radius:14px;background:rgba(var(--brand-rgb),.04);min-height:110px}
.mpo-t{position:relative;border-radius:10px;overflow:hidden;background:var(--au-s1);box-shadow:0 1px 3px rgba(0,0,0,.18);touch-action:manipulation;cursor:grab;user-select:none;-webkit-user-select:none}.mpo-t.drag{cursor:grabbing;box-shadow:0 10px 26px rgba(0,0,0,.3);z-index:2}
.mpo-t img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;pointer-events:none}
.mpo-n{position:absolute;top:6px;right:6px;min-width:24px;height:24px;border-radius:12px;background:var(--au-brand);color:#fff;font-size:12.5px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 7px;font-variant-numeric:tabular-nums}
.mpo-main{position:absolute;top:6px;left:6px;background:var(--au-pop);color:var(--au-text);border-radius:999px;font-size:11.5px;font-weight:700;padding:3px 8px}
.mpo-acts{display:flex;justify-content:space-between;gap:2px;padding:4px}.mpo-acts button{flex:1;min-height:30px;border:0;border-radius:7px;background:rgba(var(--ov),.06);color:var(--au-text);cursor:pointer;font:inherit;font-size:13px;display:flex;align-items:center;justify-content:center}.mpo-acts button:disabled{opacity:.35;cursor:not-allowed}
.mpo-pool{display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:8px}.mpo-pool button{position:relative;border:0;padding:0;background:none;border-radius:9px;overflow:hidden;cursor:pointer;opacity:.75}.mpo-pool button:disabled{cursor:not-allowed;opacity:.4}.mpo-pool img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover}.mpo-pool span{position:absolute;bottom:5px;left:5px;background:rgba(15,18,24,.72);color:#fff;border-radius:999px;font-size:11.5px;padding:2px 8px}
.mpo-used{position:absolute;bottom:42px;inset-inline:6px;background:rgba(158,58,51,.92);color:#fff;border-radius:8px;font-size:11px;font-weight:700;padding:3px 6px;text-align:center;line-height:1.3}
.mpo-warn{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 12px;border-radius:12px;background:rgba(180,69,63,.1);color:var(--au-red-text,#9E3A33);font-size:13px;font-weight:600}
.mpo-empty{grid-column:1/-1;align-self:center;text-align:center;color:var(--au-text2);font-size:13px}
@media(max-width:640px){.mpo-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.mpo-acts button{min-height:36px}}
`

function Tile({ u, i, n, used, onMove, onMain, onRemove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: u })
  return <div ref={setNodeRef} className={`mpo-t${isDragging ? ' drag' : ''}`} style={{ transform: DndCSS.Transform.toString(transform), transition }} {...attributes} {...listeners} aria-label={`תמונה ${i + 1} מתוך ${n}${i ? '' : ', הראשית'}`}>
    <img src={pic(u, 260, 195)} alt="" loading="lazy" draggable={false}/>
    <span className="mpo-n">{i + 1}</span>{!i && <span className="mpo-main">ראשית</span>}{used && <span className="mpo-used">ראשית במודעה אחרת</span>}
    <div className="mpo-acts" onPointerDown={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
      <button type="button" disabled={!i} onClick={() => onMove(i, i - 1)} aria-label={`להקדים את תמונה ${i + 1}`} title="להקדים">›</button>
      <button type="button" disabled={!i} onClick={() => onMain(i)} aria-label={`תמונה ${i + 1} תהיה הראשית`} title="לראשית"><BIcon name="star" size={14}/></button>
      <button type="button" onClick={() => onRemove(i)} aria-label={`להוציא את תמונה ${i + 1}`} title="להוציא"><BIcon name="x" size={14}/></button>
      <button type="button" disabled={i === n - 1} onClick={() => onMove(i, i + 1)} aria-label={`לאחר את תמונה ${i + 1}`} title="לאחר">‹</button>
    </div>
  </div>
}

/** photos = the ad's photos in order; all = every photo of the property; onChange(list) */
/** `used` = photos that are already the main photo of another ad: never the first one here (rule one, lib/market-now.js freshMain) */
export default function PhotoOrder({ photos, all, used = [], onChange }) {
  const [said, setSaid] = useState('')
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),   // a phone: hold to drag, a swipe still scrolls
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const set = (list, msg) => { onChange(list); setSaid(msg) }
  const move = (a, b) => { if (b < 0 || b >= photos.length || a === b) return; set(arrayMove(photos, a, b), `התמונה עברה למקום ${b + 1} מתוך ${photos.length}`) }
  const main = i => set([photos[i], ...photos.filter((_, k) => k !== i)], 'התמונה היא עכשיו הראשית')
  const remove = i => set(photos.filter((_, k) => k !== i), `התמונה הוצאה. נשארו ${photos.length - 1}`)
  const pool = [...new Set(all)].filter(u => !photos.includes(u)), full = photos.length >= MAX_PHOTOS, taken = new Set(used), clash = !!photos[0] && taken.has(photos[0]), free = photos.findIndex(u => !taken.has(u))
  const announcements = {
    onDragStart: ({ active }) => `הרמתם את תמונה ${photos.indexOf(active.id) + 1}`,
    onDragOver: ({ over }) => (over ? `מעל מקום ${photos.indexOf(over.id) + 1}` : 'מחוץ לרשימה'),
    onDragEnd: ({ over }) => (over ? 'התמונה הונחה' : 'ההזזה בוטלה'), onDragCancel: () => 'ההזזה בוטלה',
  }
  return <div className="mpo"><style>{ORDER_CSS}</style>
    <div className="mpo-h"><b>התמונות במודעה: {photos.length} מתוך עד {MAX_PHOTOS}</b><span>גוררים כדי לשנות את הסדר (בטלפון: לוחצים ומחזיקים). הראשונה היא התמונה הראשית.</span></div>
    {clash && <div className="mpo-warn" role="alert"><BIcon name="alert" size={16}/><span style={{ flex: 1 }}>התמונה הראשית כבר ראשית במודעה אחרת. לפני הפרסום היא תוחלף בתמונה הבאה שלא בשימוש.</span>{free > 0 && <button type="button" className="mk-btn sm" onClick={() => main(free)}>להחליף עכשיו</button>}</div>}
    <DndContext sensors={sensors} collisionDetection={closestCenter} accessibility={{ announcements, screenReaderInstructions: SAY }}
      onDragEnd={({ active, over }) => { if (over) move(photos.indexOf(active.id), photos.indexOf(over.id)) }}>
      <SortableContext items={photos} strategy={rectSortingStrategy}>
        <div className="mpo-grid" role="list" aria-label="התמונות במודעה, לפי הסדר">
          {photos.map((u, i) => <Tile key={u} u={u} i={i} n={photos.length} used={taken.has(u)} onMove={move} onMain={main} onRemove={remove}/>)}
          {!photos.length && <p className="mpo-empty">לא נבחרו תמונות. בוחרים מהתמונות של הנכס למטה.</p>}
        </div>
      </SortableContext>
    </DndContext>
    {!!pool.length && <><div className="mpo-h"><b>עוד תמונות של הנכס</b><span>{full ? 'המודעה מלאה: מוציאים תמונה כדי להוסיף אחרת.' : 'לחיצה מוסיפה את התמונה בסוף.'}</span></div>
      <div className="mpo-pool">{pool.map(u => <button type="button" key={u} disabled={full} onClick={() => set([...photos, u], `התמונה נוספה במקום ${photos.length + 1}`)} aria-label="להוסיף את התמונה למודעה"><img src={pic(u, 180, 135)} alt="" loading="lazy"/><span>+ הוספה</span></button>)}</div></>}
    <p className="mk-mute" aria-live="polite" style={{ minHeight: 18 }}>{said}</p>
  </div>
}
