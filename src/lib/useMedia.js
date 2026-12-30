// One media query as React state (a phone layout, a wide window), without a listener per render.
import { useCallback, useSyncExternalStore } from 'react'
export const PHONE_Q = '(max-width: 640px)'
export const isTouch = () => typeof window !== 'undefined' && !!window.matchMedia?.('(hover: none)').matches
export function useMedia(q) {
  const sub = useCallback(f => { const m = window.matchMedia?.(q); m?.addEventListener('change', f); return () => m?.removeEventListener('change', f) }, [q])
  return useSyncExternalStore(sub, () => !!window.matchMedia?.(q).matches, () => false)
}
export const usePhone = () => useMedia(PHONE_Q)
