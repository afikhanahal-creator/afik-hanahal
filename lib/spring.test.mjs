import test from 'node:test'
import assert from 'node:assert/strict'
import { project, rubberband, velocityOf, step } from '../src/lib/spring.js'

test('a flick is thrown further than the finger went, a pause before letting go is not a flick', () => {
  assert.ok(Math.abs(project(1000) - 499) < 1); assert.equal(project(0), 0); assert.ok(project(-500) < 0)
  assert.ok(Math.abs(velocityOf([{ y: 0, t: 0 }, { y: 40, t: 50 }, { y: 80, t: 100 }]) - 800) < 1)
  assert.equal(velocityOf([{ y: 0, t: 0 }, { y: 80, t: 40 }], 400), 0); assert.equal(velocityOf([]), 0)
})
test('past the edge it follows less and less', () => {
  const a = rubberband(20, 600), b = rubberband(200, 600)
  assert.ok(a < 20 && b < 200 && b / 200 < a / 20); assert.ok(rubberband(-50, 600) < 0)
})
test('no bounce at damping 1, it arrives, and it carries the speed it was given', () => {
  let x = 400, v = 0, low = 400
  for (let i = 0; i < 90; i++) { [x, v] = step(x, v, 0, 1 / 60, { response: 0.35 }); low = Math.min(low, x) }
  assert.ok(Math.abs(x) < 0.5, String(x)); assert.ok(low > -1, `went past the end: ${low}`)
  const [still] = step(100, 0, 0, 1 / 60), [thrown] = step(100, 1500, 0, 1 / 60); assert.ok(thrown > still)
})
