import { clamp, frameCamera, mix, smooth, stops, viewport } from './camera'
import { createSky } from './sky'
import giftImage from './gifts.webp'
import { playChime } from './music'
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

export async function createScene(canvas, onFrame) {
  const gl = canvas.getContext('webgl2', { alpha: true, powerPreference: 'high-performance' })
  const data = buildTree()
  // A software GL implementation can take hundreds of milliseconds per
  // frame. Cache an orthographic render and move its viewport instead.
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  const perspective =
    Boolean(gl) &&
    !(
      info &&
      /SwiftShader|llvmpipe|Software Rasterizer|Microsoft Basic Render/i.test(
        gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
      )
    )
  const render = gl
    ? (await import('./renderer')).createRenderer(canvas, gl, data, perspective)
    : (await import('./fallback')).createFallback(canvas, data)
  const drawTree = perspective ? render : orthoLayers(canvas, render)
  const layer = document.createElement('canvas')
  layer.id = 'effects'
  layer.setAttribute('aria-hidden', 'true')
  canvas.closest('main').insertBefore(layer, document.querySelector('header'))
  const effects = createEffects(layer, data.lights)
  const drawSky = createSky(document.querySelector('#sky'))
  let screen,
    view,
    last = performance.now(),
    slow = !perspective,
    wasMoving = false
  let color = 0,
    angle = 0,
    speed = 0,
    dragging = false,
    dirty = true
  let animate = !matchMedia('(prefers-reduced-motion: reduce)').matches
  let progress = animate ? 0 : 1,
    target = progress,
    auto = animate,
    focus = null
  let paused = false,
    previous = progress,
    missedFrames = 0
  const flightTime = 6.4
  effects.tint(palettes[color])

  function resize() {
    screen = viewport(innerWidth, innerHeight, devicePixelRatio)
    layer.width = Math.round(screen.w * screen.dpr)
    layer.height = Math.round(screen.h * screen.dpr)
    dirty = true
  }
  resize()
  window.addEventListener('resize', resize)
  canvas.addEventListener('webglcontextrestored', () => {
    dirty = true
  })

  // Manual navigation interrupts the flight from exactly the current view.
  function seek(t, instant = false) {
    auto = false
    target = clamp(t)
    focus = null
    if (instant || !animate) progress = target
    else focus = { from: progress, duration: 0.48 + Math.abs(progress - target) * 1.38, time: 0 }
    dirty = true
  }
  function frame(now) {
    requestAnimationFrame(frame)
    const dt = Math.max(0, Math.min(0.24, (now - last) / 1000))
    last = now
    if (paused && !dirty) return
    if (!animate && !dirty) return
    const tick = animate && !paused ? dt : 0
    if (auto && !dragging) {
      progress = target = clamp(progress + tick / flightTime)
      if (progress === 1) auto = false
    } else if (focus) {
      focus.time += tick
      progress = mix(focus.from, target, smooth(0, focus.duration, focus.time))
      if (focus.time >= focus.duration) {
        focus = null
        progress = target
      }
    } else if (progress !== target) {
      progress = mix(progress, target, 1 - Math.exp(-tick * 13))
      if (Math.abs(progress - target) < 0.0006) progress = target
    }
    const turning = !dragging && Math.abs(speed) > 0.025
    if (turning) {
      angle += speed * tick
      speed *= Math.exp(-tick * 5)
    }
    const traveling = progress !== previous
    const moving = (traveling && animate) || dragging || turning
    if (wasMoving || progress === 1) {
      missedFrames = dt > 0.05 ? missedFrames + 1 : 0
      if (missedFrames >= 3) slow = true
    }
    // Tiny autonomous motion on hardware that keeps up. Software renderers
    // retain the final pose and animate the snow and lights independently.
    const drifting = !slow && !moving && tick > 0 && progress === 1
    if (drifting) angle += tick * 0.052
    if (dirty || moving || wasMoving || drifting) {
      view = frameCamera(screen, progress, perspective)
      const orbit = angle + (perspective ? 1.42 * (smooth(0, 1, progress) - 1) : 0)
      drawTree(view, orbit, palettes[color], moving, slow)
      view.orbit = orbit
      if (previous < stops[2] && progress >= stops[2] && tick && traveling && previous > 0.49) {
        effects.burst(view.cx, view.cy - view.unit * 1.035, 335, 0.94)
        playChime(6)
      }
      if (!drifting || dirty || wasMoving) onFrame(progress, auto, view)
      previous = progress
      dirty = false
      wasMoving = moving
    }
    drawSky(screen, tick, view.altitude)
    effects.frame(view, view.orbit, tick)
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
      if (!on) {
        target = progress
        focus = null
      }
      dirty = true
    },
    pauseDialog(open) {
      paused = open
    },
    rotate(dx) {
      angle += (dx / Math.min(screen.w, screen.h)) * 3.25
      dirty = true
    },
    grab() {
      dragging = true
      speed = 0
      focus = null
      target = progress
    },
    release(velocity) {
      dragging = false
      if (animate) speed = Math.max(-6, Math.min(6, (velocity / Math.min(screen.w, screen.h)) * 3.25))
      dirty = true
    },
    travel(amount) {
      if (focus) target = progress
      focus = null
      auto = false
      target = clamp(target + amount)
      if (!animate) progress = target
      dirty = true
    },
    seek,
    replay() {
      progress = target = 0
      auto = true
      focus = null
      speed = angle = 0
      dirty = true
    },
    trail(x, y) {
      if (animate) effects.trail(x, y)
    },
    sparkle(x = view.cx, y = screen.h / 2) {
      const starY = view.cy - view.unit * 1.035
      if (Math.hypot(x - view.cx, y - starY) < Math.max(28, view.unit * 0.07)) {
        if (animate) effects.burst(view.cx, starY, 660, 0.76)
        return 'star'
      }
      if (
        Math.abs(x - view.cx) < view.unit * 0.44 &&
        y > view.cy - view.unit * 0.14 &&
        y < view.cy + view.unit * 0.13
      ) {
        if (animate) effects.burst(x, y, 230, 0.32)
        return 'gift'
      }
      if (animate) effects.burst(x, y, 94, 0.185)
    },
    wish() {
      seek(1, true)
      if (animate) effects.wish()
    },
  }
}

// An orthographic pan and zoom leaves the projection of each vertex
// unchanged in world units. Reuse the full-height render until the user
// rotates the model or changes colors. The foreground is a separate plane
// rendered from the same 3D gift meshes, with its own parallax.
function orthoLayers(canvas, render) {
  const gifts = new Image()
  gifts.id = 'foreground'
  gifts.alt = ''
  gifts.src = giftImage
  canvas.addEventListener('webglcontextrestored', () => {
    lastAngle = undefined
  })
  canvas.after(gifts)
  canvas.classList.add('cached')
  let lastAngle, lastPalette, resolution
  return (view, angle, palette, moving) => {
    const { w, h, cx, cy, unit, dpr, altitude, reveal } = view
    const scale = Math.min(1050, Math.round(Math.min(w * 1.4, h * 1.12) * dpr))
    const rotating = lastAngle !== undefined && moving && (angle !== lastAngle || resolution < scale)
    const density = rotating ? Math.min(scale, 520) : scale
    if (angle !== lastAngle || palette !== lastPalette || resolution !== density) {
      render(
        {
          w: 1.6 * density,
          h: 1.32 * density,
          dpr: 1,
          cx: 0.8 * density,
          cy: 1.2 * density,
          unit: density,
          pitch: 0.106,
        },
        angle,
        palette,
        rotating,
        true,
      )
      resolution = density
      lastPalette = palette
      lastAngle = angle
    }
    const ratio = unit / resolution
    canvas.style.transform =
      'translate3d(' + (cx - 0.8 * unit) + 'px,' + (cy - 1.2 * unit) + 'px,0) scale(' + ratio + ')'
    const front = unit * (1.025 + 0.073 * (1 - reveal))
    gifts.style.transform =
      'translate3d(' +
      (cx - 0.45 * front) +
      'px,' +
      (cy - 0.2 * front + altitude * 0.16 * h) +
      'px,0) scale(' +
      front / 1600 +
      ')'
  }
}
