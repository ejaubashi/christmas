import { buildTree } from './tree'
import { createEffects } from './effects'

// Display-space highlights, diffuse light, and contrasting baubles.
const palettes = [
  [
    [1, 0.79, 0.43],
    [1, 0.48, 0.115],
    [1, 0.89, 0.66],
  ],
  [
    [0.64, 0.89, 1],
    [0.14, 0.49, 1],
    [0.83, 0.96, 1],
  ],
  [
    [1, 0.38, 0.35],
    [1, 0.045, 0.086],
    [1, 0.78, 0.44],
  ],
  [
    [0.46, 1, 0.79],
    [0.02, 0.78, 0.48],
    [1, 0.84, 0.42],
  ],
]

export async function createScene(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, powerPreference: 'high-performance' })
  const data = buildTree()
  const drawTree = gl
    ? (await import('./renderer')).createRenderer(canvas, gl, data)
    : (await import('./fallback')).createFallback(canvas, data)
  const layer = document.createElement('canvas')
  layer.id = 'effects'
  layer.setAttribute('aria-hidden', 'true')
  canvas.after(layer)
  const effects = createEffects(layer, data.lights)
  let view,
    angle = 0,
    speed = 0,
    animate,
    dragging = false,
    dirty = true
  let slow = false,
    color = 0,
    last = performance.now(),
    wasMoving = false
  effects.tint(palettes[color])

  function resize() {
    const w = innerWidth,
      h = innerHeight
    const portrait = matchMedia('(max-aspect-ratio: 9/10)').matches
    const cx = w * (portrait ? 0.5 : w < h * 1.14 ? 0.697 : 0.678)
    const unit = portrait
      ? Math.min(h * (h < 740 ? 0.423 : 0.45), w * 1.03)
      : Math.min(h * 0.716, w * 0.666)
    const cy = portrait ? h * 0.846 : h * 0.867
    const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(3200000 / (w * h)))
    view = { w, h, cx, cy, unit, dpr }
    layer.width = Math.round(w * dpr)
    layer.height = Math.round(h * dpr)
    dirty = true
  }
  resize()
  window.addEventListener('resize', resize)
  canvas.addEventListener('webglcontextrestored', () => {
    dirty = true
  })

  // Composite moving glints and snow separately. The much denser 3D layer
  // only needs to be redrawn when the camera or tree actually changes.
  function frame(now) {
    requestAnimationFrame(frame)
    const dt = Math.min(0.09, (now - last) / 1000)
    last = now
    if (!animate && !dirty) return
    if (animate && !dragging && Math.abs(speed) > 0.024) {
      angle += speed * dt
      speed *= Math.exp(-dt * 5)
      dirty = true
    }
    const moving = dragging || Math.abs(speed) > 0.024
    if (wasMoving && dt > 0.048) slow = true
    if (dirty || (wasMoving && !moving)) {
      drawTree(view, angle, palettes[color], moving, slow)
      wasMoving = moving
      dirty = false
    }
    effects.frame(view, angle, animate ? dt : 0)
  }
  requestAnimationFrame(frame)
  return {
    palette(i) {
      color = i
      effects.tint(palettes[i])
      dirty = true
    },
    motion(on) {
      animate = on
      speed = 0
      dirty = true
    },
    rotate(dx) {
      angle += (dx / view.unit) * 4.6
      dirty = true
    },
    grab() {
      dragging = true
      speed = 0
    },
    release(velocity) {
      dragging = false
      if (animate) speed = Math.max(-7, Math.min(7, (velocity / view.unit) * 4.6))
      dirty = true
    },
    trail(x, y) {
      if (animate) effects.trail(x, y)
    },
    sparkle(x = view.cx, y = view.cy - view.unit * 0.5) {
      if (animate) effects.burst(x, y, 94, 0.185)
    },
    wish() {
      if (animate) effects.wish()
    },
  }
}
