import { test } from 'node:test'
import assert from 'node:assert/strict'
import { portalFrame, magnification, refraction } from '../ornament/framing.js'

for (const [w, h] of [
  [320, 568],
  [390, 844],
  [768, 1024],
  [844, 390],
  [1440, 900],
]) {
  test(`Ornament opens into a full ${w} × ${h} village`, () => {
    const start = portalFrame(w, h, 0)
    assert.equal(start.bent, 1)
    assert.ok(start.center > start.R && start.center + start.R < h)
    assert.equal(start.W, start.H)
    let previous = start
    for (let i = 1; i <= 100; i++) {
      const frame = portalFrame(w, h, i / 100)
      assert.ok(frame.R >= previous.R)
      assert.ok(frame.bent <= previous.bent)
      assert.ok(frame.W <= w && frame.H <= h)
      if (frame.H === h) assert.equal(frame.center, h / 2)
      previous = frame
    }
    assert.equal(previous.W, w)
    assert.equal(previous.H, h)
    assert.equal(previous.bent, 0)
    assert.ok(previous.R > Math.hypot(w / 2, h / 2))
  })
}
test('Projected lights align with the refracted village throughout the flight', () => {
  for (let d = 0; d <= 100; d++) {
    const radius = d / 100
    for (const power of [1, 0.75, 0.5, 0.25, 0]) {
      const screen = radius * magnification(radius, power)
      const sample = screen * (1 - refraction * power * (1 - screen * screen))
      assert.ok(Math.abs(sample - radius) < 0.0001)
    }
  }
})
