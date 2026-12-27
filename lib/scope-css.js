// Puts a stylesheet under one class, so the content pages' design (lib/page-style.js) can live in the React app next to the admin
// without touching it: ".btn" → ".sx .btn", "body" / ":root" → ".sx", "[dir=rtl] .ar" → "[dir=rtl] .sx .ar". Rules on html are dropped.
// Pure; handles what our own stylesheets use (nested @media, @keyframes and @font-face untouched). Tested in scope-css.test.mjs.
const splitTop = (s, sep) => { const out = []; let d = 0, q = '', a = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === q) q = '' } else if (c === '"' || c === "'") q = c; else if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; else if (c === sep && !d) { out.push(s.slice(a, i)); a = i + 1 } } out.push(s.slice(a)); return out }
export function scopeSelector(sel, k) {
  const s = sel.trim()
  if (!s || /^html(?![\w-])/.test(s)) return ''
  if (s === ':root' || s === 'body') return k
  if (/^(body|:root)(?=[\s>.])/.test(s)) return k + s.replace(/^(body|:root)/, '')
  const dir = /^\[dir(=\w+)?\]\s+/.exec(s)
  return dir ? `${dir[0].trim()} ${k} ${s.slice(dir[0].length)}` : `${k} ${s}`
}
export function scopeCss(css, k) {
  let i = 0, out = ''
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '')
  while (i < src.length) {
    const o = src.indexOf('{', i)
    if (o < 0) break
    let d = 1, q = '', j = o + 1
    for (; j < src.length && d; j++) { const c = src[j]; if (q) { if (c === q) q = '' } else if (c === '"' || c === "'") q = c; else if (c === '{') d++; else if (c === '}') d-- }
    const head = src.slice(i, o).trim(), body = src.slice(o + 1, j - 1)
    i = j
    if (/^@(media|supports)/.test(head)) out += `${head}{${scopeCss(body, k)}}`
    else if (head[0] === '@') out += `${head}{${body}}`
    else { const sel = splitTop(head, ',').map(x => scopeSelector(x, k)).filter(Boolean).join(','); if (sel) out += `${sel}{${body}}` }
  }
  return out
}
