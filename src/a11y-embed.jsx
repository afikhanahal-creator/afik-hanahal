// The accessibility menu on the static content pages (lib/side-buttons.js downloads this file on the first press).
import { createRoot } from 'react-dom/client'
import AccessibilityWidget from './AccessibilityWidget.jsx'

/** takes the page's plain button away and puts the real menu in its place, open when it was pressed */
export function mount(button, open) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  createRoot(el).render(<AccessibilityWidget startOpen={!!open}/>)
  button.remove()
}
