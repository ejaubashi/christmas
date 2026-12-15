import { test } from 'node:test'
import assert from 'node:assert/strict'
import { viewport, frameCamera, project, stops } from '../src/camera.js'

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [768, 1024],
  [844, 390],
  [1440, 900],
]) {
  for (const perspective of [true, false]) {
    const screen = viewport(width, height, 2)
    const shot = (t) => frameCamera(screen, t, perspective)
    test(`${width} × ${height} ${perspective ? 'perspective' : 'orthographic'} flight`, () => {
      // Start on the gifts rather than an empty patch of snow.
      const base = shot(stops[0])
      const [x, y] = project(base, 0.094, 0.089, 0.461)
      assert.ok(x > 0 && x < width && y > height * 0.26 && y < height * 0.88)
      const crown = shot(stops[2])
      const end = shot(1)
      assert.ok(crown.unit > 2 * end.unit)
      assert.equal(end.cx, width / 2)
      const top = end.cy - end.unit * 1.09
      const gifts = project(end, 0.094, 0, 0.512)
      assert.ok(top > height * (screen.portrait ? 0.222 : 0.074))
      assert.ok(gifts[1] < height * (screen.portrait ? 0.84 : 0.88))

      // Once the star appears, pulling back should keep it inside
      // the frame and reveal more of the tree each step.
      let prev = crown
      for (let tick = 65; tick <= 100; tick++) {
        const frame = shot(tick / 100)
        const star = frame.cy - frame.unit * 1.035
        assert.ok(star > 0 && star < height * 0.5)
        assert.ok(frame.unit <= prev.unit)
        prev = frame
      }
    })
  }
}
