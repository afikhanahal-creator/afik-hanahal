import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

// The office's decision (2026-12-27): the new design belongs to the glossary alone.
test('the glossary design is loaded by the glossary only', () => {
  const code = ['src', 'lib', 'api', 'scripts'].flatMap(d => fs.readdirSync(d, { recursive: true }).map(f => `${d}/${f}`)).filter(f => /\.(jsx?|mjs)$/.test(f) && !/\.test\./.test(f))
  const using = name => code.filter(f => fs.readFileSync(f, 'utf8').includes(name)).sort()
  assert.deepEqual(using("glossary-style.js'"), ['lib/glossary-shell.js'])
  assert.deepEqual(using("glossary-shell.js'"), ['scripts/build-content.mjs'])
  assert.deepEqual(using("side-buttons.js'"), ['lib/glossary-shell.js', 'src/A11yMenu.jsx'])
})
