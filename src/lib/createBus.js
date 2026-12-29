// "חדש +": a request to open a "new …" window on a screen that may not be on yet (the phone's + button, src/AdminMobileNav.jsx).
// requestCreate(kind) keeps the request until the screen that owns the window takes it; useCreate(kind, fn) takes it, once.
import { useEffect, useRef } from 'react'

let pending = null
const subs = new Set()
export function requestCreate(kind) { pending = { kind, at: Date.now() }; for (const f of [...subs]) f() }
export function useCreate(kind, fn) {
  const run = useRef(fn); run.current = fn
  useEffect(() => {
    const take = () => { if (pending?.kind !== kind) return; const fresh = Date.now() - pending.at < 15000; pending = null; if (fresh) run.current() }
    subs.add(take); take()
    return () => subs.delete(take)
  }, [kind])
}
