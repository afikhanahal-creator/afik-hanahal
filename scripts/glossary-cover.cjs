// The share picture of /glossary/ (public/img/glossary-cover-{he,en}.jpg, 1200x630): the cover's own town and title. Run it by hand after the
// cover changes: node scripts/glossary-cover.cjs (needs the container's Playwright).
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright')
const R = path.join(__dirname, '..'), font = f => `data:font/woff2;base64,${fs.readFileSync(path.join(R, 'public/fonts', f)).toString('base64')}`
;(async () => {
  const { cover } = await import('../lib/glossary-art.js'), c = cover(), b = await chromium.launch()
  const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(R, 'public/img/icon-192.png')).toString('base64')
  for (const [lang, t, s] of [['he', 'מילון<br>מונחי נדל״ן', 'אפיק הנחל'], ['en', 'Real estate<br>glossary', 'Afik Hanahal']]) {
    const p = await b.newPage({ viewport: { width: 1200, height: 630 } })
    await p.setContent(`<style>@font-face{font-family:S;src:url(${font('noto-serif-hebrew-latin.woff2')});font-weight:100 900;unicode-range:U+0000-00FF}@font-face{font-family:S;src:url(${font('noto-serif-hebrew-hebrew.woff2')});font-weight:100 900;unicode-range:U+0590-05FF}@font-face{font-family:R;src:url(${font('rubik-latin.woff2')});font-weight:300 900;unicode-range:U+0000-00FF}@font-face{font-family:R;src:url(${font('rubik-hebrew.woff2')});font-weight:300 900;unicode-range:U+0590-05FF}
body{margin:0;background:#c5ccf6;color:#1c2050;direction:${lang === 'he' ? 'rtl' : 'ltr'};width:1200px;height:630px;display:grid;grid-template-columns:500px 1fr;align-items:center;overflow:hidden}.t{padding-inline-start:62px;white-space:nowrap}h1{font:300 94px/1.02 S;margin:0 0 34px;letter-spacing:-.02em}p{font:600 27px R;margin:0;display:flex;align-items:center;gap:14px}img{width:50px;border-radius:12px}svg{width:690px;margin-inline-start:-10px}</style><div class="t"><h1>${t}</h1><p><img src="${logo}">${s}</p></div>${c.svg}`)
    await p.waitForTimeout(400)
    await p.screenshot({ path: path.join(R, `public/img/glossary-cover-${lang}.jpg`), type: 'jpeg', quality: 84 })
  }
  await b.close()
})()
