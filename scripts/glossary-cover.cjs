// The share picture of /glossary/ (public/img/glossary-cover-{he,en}.jpg, 1200x630): the cover's own town and title. Run it by hand after the
// cover changes: node scripts/glossary-cover.cjs (needs the container's Playwright).
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright')
const R = path.join(__dirname, '..'), font = f => `data:font/woff2;base64,${fs.readFileSync(path.join(R, 'public/fonts', f)).toString('base64')}`
;(async () => {
  const { cover } = await import('../lib/glossary-art.js'), c = cover(), b = await chromium.launch()
  const logo = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(R, 'public/img/logo-afik-hanachal.svg')).toString('base64')
  for (const [lang, t] of [['he', 'מילון<br>מונחי נדל״ן'], ['en', 'Real estate<br>glossary']]) {
    const p = await b.newPage({ viewport: { width: 1200, height: 630 } })
    await p.setContent(`<style>${['latin', 'hebrew'].flatMap(n => [400, 600].map(w => `@font-face{font-family:P;src:url(${font(`plex-${n}-${w}.woff2`)});font-weight:${w};unicode-range:${n === 'latin' ? 'U+0000-00FF' : 'U+0590-05FF'}}`)).join('')}
body{margin:0;background:#c5ccf6;color:#1c2050;direction:${lang === 'he' ? 'rtl' : 'ltr'};width:1200px;height:630px;display:grid;grid-template-columns:500px 1fr;align-items:center;overflow:hidden}.t{padding-inline-start:62px;white-space:nowrap}h1{font:400 84px/1.05 P;margin:0;letter-spacing:-.02em}img{display:block;height:128px;width:auto;margin:0 0 40px}svg{width:690px;margin-inline-start:-10px}</style><div class="t"><img src="${logo}"><h1>${t}</h1></div>${c.svg}`)
    await p.waitForTimeout(400)
    await p.screenshot({ path: path.join(R, `public/img/glossary-cover-${lang}.jpg`), type: 'jpeg', quality: 84 })
  }
  await b.close()
})()
