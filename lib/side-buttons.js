// The two round-the-clock buttons at the right edge of every public page: accessibility (IS 5568) above WhatsApp. One look and one place for
// the app (src/App.jsx, src/AccessibilityWidget.jsx) and the static pages (scripts/build-content.mjs). On a phone the WhatsApp button is in
// the foot bar, so only the accessibility button floats, above that bar.
export const WA_PATH = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z'
/** the person with open arms, the sign people look for */
export const A11Y_PATH = 'M12 1.6a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6zM3.6 7.1c2.7.8 5.5 1.2 8.4 1.2s5.700-.4 8.400-1.200l.6 2c-2 .6-4 1-6 1.300v3.300l2.100 8.100-2.200.6L12.800 15h-1.600l-2.100 7.400-2.200-.6L9 13.700v-3.300c-2-.3-4-.7-6-1.300z'
export const SIDE_CSS = `
#a11y-btn,.wa-side{position:fixed;right:0;width:44px;height:48px;display:grid;place-items:center;border-radius:3px;cursor:pointer;padding:0;margin:0;transition:background-color .16s ease,color .16s ease,transform .16s cubic-bezier(.23,1,.32,1)}
#a11y-btn{bottom:78px;z-index:999993;background:#1c2050;color:#fff;border:1.5px solid #fff}
.wa-side{bottom:22px;z-index:75;background:#82f67f;color:#1c2050;border:1.5px solid #1c2050}
#a11y-btn:active,.wa-side:active{transform:scale(.95)}#a11y-btn:focus-visible,.wa-side:focus-visible{outline:3px solid #3f4eb0;outline-offset:3px}
@media(hover:hover) and (pointer:fine){#a11y-btn:hover{background:#82f67f;color:#1c2050;border-color:#1c2050}.wa-side:hover{background:#1c2050;color:#82f67f}}
/* flush with the edge, so the text beside them stays readable; on a wide screen there is a margin to stand in */
@media(min-width:1500px){#a11y-btn,.wa-side{right:20px;width:54px;height:54px}#a11y-btn{bottom:84px}}
@media(max-width:820px){.wa-side{display:none}#a11y-btn{right:0;bottom:calc(86px + env(safe-area-inset-bottom));width:46px;height:46px}}
@media print{#a11y-btn,.wa-side{display:none}}
`
const icon = (d, s) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true" focusable="false"><path d="${d}" fill="currentColor"/></svg>`
/** for a static page: the accessibility menu itself (React) is downloaded on the first press, or at once for someone who already set it */
export function sideButtons({ lang = 'he', wa = '', module = '' }) {
  const en = lang === 'en'
  const load = `(function(){var b=document.getElementById('a11y-btn'),u=${JSON.stringify(module)};if(!b||!u)return;function go(o){if(b.dataset.on)return;b.dataset.on=1;import(u).then(function(m){m.mount(b,o)}).catch(function(){b.dataset.on='';location.href='/accessibility'})}b.addEventListener('click',function(){go(true)});document.addEventListener('keydown',function(e){if(e.altKey&&e.code==='KeyA')go(true)});try{var p=JSON.parse(localStorage.getItem('afik_a11y')||'null');if(p&&Object.keys(p).some(function(k){return p[k]}))go(false)}catch(e){}})()`
  return `<button type="button" id="a11y-btn" aria-haspopup="dialog" aria-label="${en ? 'Accessibility menu' : 'תפריט נגישות'}" title="${en ? 'Accessibility menu' : 'תפריט נגישות'}">${icon(A11Y_PATH, 28)}</button>` +
    (wa ? `<aside aria-label="${en ? 'WhatsApp' : 'וואטסאפ'}"><a class="wa-side" href="${wa}" target="_blank" rel="noopener" data-ev="whatsapp" aria-label="${en ? 'Write to us on WhatsApp' : 'כתבו לנו בוואטסאפ'}" title="WhatsApp">${icon(WA_PATH, 27)}</a></aside>` : '') +
    `<script>${load}</script>`
}
