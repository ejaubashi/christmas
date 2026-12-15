import * as T from 'three'
import { portalFrame, magnification } from './framing'
import { village, sin, cos, TAU, rand } from './world'
import { makeLens } from './lens'
import { playChime, playWish, setSound } from '../src/music'

const $ = (q) => document.querySelector(q)
const main = $('main'),
  focus = $('#focus'),
  canvas = $('#model')
const enter = $('#enter'),
  audio = $('#sound'),
  pause = $('#pause')
const ctx = $('#air').getContext('2d')
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(x, high))
const mix = (x, y, t) => x + (y - x) * t

if (!canvas.getContext('webgl2', { alpha: true, antialias: false })) {
  $('#error').hidden = false
  focus.classList.add('static')
  focus.removeAttribute('tabindex')
  focus.setAttribute('role', 'img')
  focus.setAttribute(
    'aria-label',
    'A tiny snow-covered village inside a hanging Christmas ornament',
  )
  for (const control of document.querySelectorAll('button,.hint')) control.hidden = true
} else init()

function tile(colors) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const p = c.getContext('2d')
  const g = p.createRadialGradient(32, 32, 0, 32, 32, 32)
  colors.forEach(([a, b]) => g.addColorStop(a, b))
  p.fillStyle = g
  p.fillRect(0, 0, 64, 64)
  return c
}

function init() {
  const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: false })
  const render = makeLens(gl)
  const { scene, sparks, reveal } = village()
  const camera = new T.PerspectiveCamera(43, 1, 0.1, 100)
  const glow = tile([
    [0, '#fffae7'],
    [0.076, '#ffda79eb'],
    [0.24, '#ff943864'],
    [0.55, '#ff602820'],
    [1, '#ff602800'],
  ])
  const snow = tile([
    [0, '#fff'],
    [0.31, '#deeefecc'],
    [1, '#efffff00'],
  ])
  const flakes = Array.from({ length: 760 }, () => ({
    x: rand(),
    y: rand(),
    z: rand(),
    speed: 0.013 + rand() * 0.04,
    a: rand() * TAU,
  }))
  const star = sparks.find((l) => l.tint === 'star')
  const clock = { t: 0, last: 0 }
  let wish = null,
    starLit = false
  let w,
    h,
    cx,
    dpr,
    frame,
    dirty = true,
    stopped = reduced,
    inside = false
  let flight = 0,
    drag,
    angle = 0,
    velocity = 0,
    storm = 0,
    tilt = 0,
    flash = 0
  let inFlight = false,
    after = true
  function resize() {
    w = innerWidth
    h = innerHeight
    cx = w * 0.5
    dpr = Math.min(devicePixelRatio, 2, Math.sqrt(2950000 / (w * h)))
    ctx.canvas.width = Math.round(w * dpr)
    ctx.canvas.height = Math.round(h * dpr)
    dirty = true
  }
  window.addEventListener('resize', resize)
  resize()

  // Use the same camera as we move through the optical boundary.
  function drawVillage(moving) {
    const { t, R, W, H, center, bent } = portalFrame(w, h, flight)
    const spin = angle + 0.13 * Math.sin(t * Math.PI)
    const dist = mix(11.9, 6.91, t)
    camera.position.set(sin(spin) * dist, mix(4.64, 1.58, t) + tilt, cos(spin) * dist)
    camera.lookAt(0, mix(1.76, 1.98, t), 0)
    camera.aspect = W / H
    camera.fov = mix(39, Math.max(51, Math.min(67, 49 / camera.aspect)), t)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const scale = Math.min(
      moving ? dpr : Math.max(dpr, 1.7),
      Math.sqrt((moving ? 380000 : 2300000) / (W * H)),
    )
    const width = Math.round(W * scale),
      height = Math.round(H * scale)
    if (width !== canvas.width || height !== canvas.height) gl.setSize(width, height, false)
    const left = cx - W / 2,
      top = center - H / 2
    Object.assign(canvas.style, {
      width: W + 'px',
      height: H + 'px',
      left: left + 'px',
      top: top + 'px',
    })
    main.style.setProperty('--top', center - R + 'px')
    main.style.setProperty('--r', R + 'px')
    $('#suspension').style.opacity = bent
    reveal(spin)
    render(scene, camera, W, H, R, bent, spin)
    const focal = H / (2 * Math.tan((camera.fov * Math.PI) / 360))
    const proj = new T.Vector3()
    for (const light of sparks) {
      const v = proj.copy(light.point).applyMatrix4(camera.matrixWorldInverse)
      const depth = -v.z
      v.applyMatrix4(camera.projectionMatrix)
      const x = v.x * W * 0.5,
        y = -v.y * H * 0.5
      const d = Math.hypot(x, y) / R
      const behind = light.point.x * sin(spin) + light.point.z * cos(spin) < -0.07
      const far = behind && Math.abs(light.point.x * cos(spin) - light.point.z * sin(spin)) < 0.98
      light.visible = light.exposed && d < 1 && depth > 0 && (!far || light.tint === 'star')
      if (!light.visible) continue
      const k = magnification(d, bent)
      light.x = cx + x * k
      light.y = center + y * k
      light.size = (light.r * focal * k) / depth
    }
    frame = { R, center, t }
    $('#poster').hidden = true
  }

  function draw(tile, x, y, d, a) {
    if (d <= 0 || a <= 0.01 || x < -d || y < -d || x > w + d || y > h + d) return
    ctx.globalAlpha = Math.min(1, a)
    ctx.drawImage(tile, x - d / 2, y - d / 2, d, d)
  }
  function sendWish(x, y) {
    playChime(Math.floor((x / w) * 7))
    if (stopped) {
      starLit = !starLit
      atmosphere(0)
    } else wish = { x, y, start: clock.t }
  }

  // Pull the visitor's light up to the tree topper, then release
  // a fan of gold sparks with exponential drag and gravity.
  function starlight() {
    const age = clock.t - wish.start
    const unit = Math.min(w, h)
    if (age > 2.65) {
      wish = null
      return
    }
    const arc = 0.21 * unit
    for (let i = 0; i < 80; i++) {
      const t = (age - i * 0.004) / 0.53
      if (t < 0 || t > 1) continue
      const x = mix(wish.x, star.x, t) + arc * sin(Math.PI * t)
      const y = mix(wish.y, star.y, t) - arc * 0.62 * sin(Math.PI * t)
      const fuzz = flakes[i].z * i * 0.13
      draw(glow, x + fuzz * sin(i), y + fuzz * cos(i), unit * 0.036, 1 - i / 80)
    }
    const t = age - 0.53
    if (t < 0) return
    draw(glow, star.x, star.y, unit * 0.85, Math.exp(-4 * t))
    const radius = unit * 0.37 * (1 - Math.exp(-2.6 * t))
    for (let i = 0; i < 260; i++) {
      const { z, a } = flakes[i]
      const x = star.x + radius * (0.21 + z) * cos(a)
      const y = star.y + radius * (0.21 + z) * sin(a) + unit * 0.18 * t * t
      const light = (1 - t / (1.35 + 0.76 * z)) * (0.72 + 0.28 * sin(23 * t + i))
      draw(glow, x, y, unit * (0.009 + 0.03 * z), light)
      draw(snow, x, y, unit * 0.005, light)
    }
  }
  function atmosphere(dt) {
    const { R, center, t } = frame
    const time = clock.t
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, center, R, 0, TAU)
    ctx.clip()
    for (const l of sparks) {
      if (!l.visible) continue
      const intensity = l.alpha * (0.86 + 0.25 * sin(2 * time + l.phase))
      draw(glow, l.x, l.y, l.size, intensity)
      if (l.tint === 'star') {
        ctx.save()
        ctx.translate(l.x, l.y)
        ctx.scale(1, 0.044)
        draw(glow, 0, 0, l.size * 1.4, intensity * 0.68)
        ctx.restore()
      }
    }
    if (starLit) draw(glow, star.x, star.y, Math.min(w, h) * 0.69, 1)
    if (wish) starlight()
    const size = Math.min(R * 2, h * 1.34)
    for (const flake of flakes) {
      const { z, speed, a } = flake
      const u = flake.x - 0.5,
        v = flake.y - 0.5
      const spin = storm * dt * (1.9 + z)
      flake.x = (1.5 + u * cos(spin) - v * sin(spin) + dt * 0.016 * cos(a + time * 0.65)) % 1
      flake.y = (1.5 + u * sin(spin) + v * cos(spin) + dt * (speed * (0.6 + z) - storm * 0.18)) % 1
      const x = cx + (flake.x - 0.5) * Math.max(w * t, size),
        y = center + (flake.y - 0.5) * size
      const d = 0.0022 + 0.007 * z ** 4
      draw(snow, x, y, d * size * (1 + storm * 0.65), 0.23 + z * 0.48)
    }
    ctx.restore()
    for (let i = 0; i < 160; i++) {
      const { z, a, speed } = flakes[i]
      const x = w * (0.5 + 0.56 * sin(i * 57) + 0.03 * cos(a + time * 0.36))
      const y = h * ((i * 0.071 + time * (0.016 + speed)) % 1)
      draw(snow, x, y, (1 + z ** 5 * 8) * h * 0.0014, (1 - t) * (0.11 + z * 0.54))
    }
    if (flash > 0) draw(glow, cx, center, Math.max(w, h) * 2, flash * 0.36)
    ctx.globalAlpha = 1
  }
  function move(now) {
    requestAnimationFrame(move)
    const dt = clamp((now - clock.last) * 0.001, 0, 0.18)
    clock.last = now
    const tick = stopped ? 0 : dt
    clock.t += tick
    if (inFlight) {
      flight = clamp(flight + ((inside ? 1 : -1) * dt) / 1.94)
      if (stopped) flight = inside ? 1 : 0
      if (flight === 0 || flight === 1) inFlight = false
      dirty = true
    }
    if (!drag && Math.abs(velocity) > 0.005 && tick) {
      angle += velocity * tick
      velocity *= Math.exp(-5 * tick)
      dirty = true
    }
    const moving = inFlight || !!drag || Math.abs(velocity) > 0.005
    if (dirty || after) {
      drawVillage(moving)
      dirty = false
      after = moving
    } else if (stopped) return
    flash = Math.max(0, flash - tick * 0.8)
    storm = Math.max(0, storm - tick * 0.42)
    atmosphere(tick)
  }
  requestAnimationFrame(move)
  function visit(next) {
    if (next === inside) return
    wish = null
    starLit = false
    inside = next
    inFlight = true
    main.classList.toggle('inside', inside)
    $('#enter span').textContent = inside ? 'Back to the ornament' : 'Enter the village'
    $('.hint span').textContent = inside ? 'Tap to light the star' : 'Drag to rotate'
    if (inside) playWish()
    else playChime(2)
  }
  enter.onclick = () => visit(!inside)
  $('#storm').onclick = () => {
    if (stopped) {
      for (const flake of flakes) {
        flake.x = rand()
        flake.y = rand()
      }
      atmosphere(0)
      playWish()
      return
    }
    storm = 1
    flash = 0.47
    playWish()
    focus.animate(
      [
        { translate: '0px' },
        { translate: '-7px' },
        { translate: '6px' },
        { translate: '-4px' },
        { translate: '3px' },
        { translate: '0px' },
      ],
      { duration: 380 },
    )
  }
  function togglePause() {
    stopped = !stopped
    starLit = false
    velocity = 0
    dirty = true
    const title = stopped ? 'Play motion' : 'Pause motion'
    pause.title = title
    pause.setAttribute('aria-label', title)
    pause.querySelector('path').setAttribute('d', stopped ? 'M7 5v14l11-7z' : 'M9 6v12m6-12v12')
  }
  if (reduced) {
    stopped = false
    togglePause()
  }
  pause.onclick = togglePause
  audio.onclick = async () => {
    const on = audio.getAttribute('aria-pressed') !== 'true'
    try {
      await setSound(on)
      audio.setAttribute('aria-pressed', String(on))
      $('#audioText').textContent = on ? 'Sound on' : 'Sound off'
    } catch {
      audio.disabled = true
      $('#audioText').textContent = 'Audio unavailable'
    }
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') visit(false)
    if (e.code === 'Space' && inside && e.target === focus) {
      e.preventDefault()
      sendWish(cx, h * 0.7)
    }
    if (e.key === 'Enter' && e.target === focus) visit(!inside)
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      angle += e.key === 'ArrowRight' ? 0.1 : -0.1
      dirty = true
    }
  })
  let lastWheel = -Infinity
  focus.onwheel = (e) => {
    if (e.ctrlKey || Math.abs(e.deltaY) < 14 || e.timeStamp - lastWheel < 800) return
    lastWheel = e.timeStamp
    visit(e.deltaY > 0)
  }
  focus.onpointerdown = (e) => {
    if (drag || e.button !== 0) return
    focus.setPointerCapture(e.pointerId)
    drag = {
      id: e.pointerId,
      x: e.clientX,
      startY: e.clientY,
      y: e.clientY,
      last: e.clientX,
      time: e.timeStamp,
      moved: false,
    }
    velocity = 0
  }
  focus.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.last
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.startY) > 5) drag.moved = true
    const step = (-dx / Math.min(w, h)) * 2.1
    angle += step
    tilt = clamp(tilt + (e.clientY - drag.y) * 0.006, -0.45, 0.84)
    drag.y = e.clientY
    velocity = stopped ? 0 : clamp((step * 1000) / Math.max(12, e.timeStamp - drag.time), -2.7, 2.7)
    drag.last = e.clientX
    drag.time = e.timeStamp
    dirty = true
  }
  focus.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    if (frame && !drag.moved && Math.hypot(e.clientX - cx, e.clientY - frame.center) < frame.R) {
      if (!inside) visit(true)
      else sendWish(e.clientX, e.clientY)
    }
  }
  focus.onlostpointercapture = () => {
    drag = null
    dirty = true
  }
}
