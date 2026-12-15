import { project, smooth } from './camera'
import { randomSource } from './tree'

function sprite(stops, flare = false) {
  const img = document.createElement('canvas')
  const size = (img.width = img.height = 128)
  const p = img.getContext('2d')
  p.translate(size / 2, size / 2)
  const gradient = p.createRadialGradient(0, 0, 0, 0, 0, 64)
  for (const [offset, color] of stops) gradient.addColorStop(offset, color)
  p.fillStyle = gradient
  p.fillRect(-64, -64, size, size)
  if (flare) {
    for (let i = 0; i < 4; i++) {
      p.rotate(Math.PI / 2)
      p.fillStyle = '#fffeeedd'
      p.beginPath()
      p.moveTo(0, -4)
      p.quadraticCurveTo(6, 0, 62, 0)
      p.quadraticCurveTo(6, 0, 0, 4)
      p.fill()
    }
  }
  return img
}

export function createEffects(canvas, lights) {
  const ctx = canvas.getContext('2d')
  const rand = randomSource(929)
  const snow = sprite([
    [0, '#fff'],
    [0.25, '#eff6ffde'],
    [1, '#c7e5ff00'],
  ])
  const flakes = Array.from({ length: 720 }, () => ({
    x: rand(),
    y: rand(),
    z: rand() ** 3,
    offset: rand() * 90,
    brightness: rand(),
  }))
  const particles = []
  const glints = []
  for (let i = 0; i < lights.length; i += 7) {
    if (lights[i + 3] > 0.004 && rand() < 0.37) glints.push(lights.slice(i, i + 7))
  }
  let glow, sparkle, mote
  function tint([highlight, base]) {
    const rgb = (c, a = 1) => 'rgba(' + [...c.map((v) => Math.round(v * 255)), a].join(',') + ')'
    glow = sprite([
      [0, rgb(highlight)],
      [0.28, rgb(base, 0.33)],
      [1, 'transparent'],
    ])
    sparkle = sprite(
      [
        [0, 'white'],
        [0.055, '#fffde8'],
        [0.13, rgb(highlight)],
        [0.33, rgb(base, 0.36)],
        [1, 'transparent'],
      ],
      true,
    )
    mote = sprite([
      [0, 'white'],
      [0.08, 'white'],
      [0.21, rgb(highlight)],
      [0.55, rgb(base, 0.22)],
      [1, 'transparent'],
    ])
  }

  function draw(img, x, y, size, alpha) {
    if (alpha < 0.012 || size < 0.5) return
    ctx.globalAlpha = Math.min(1, alpha)
    ctx.drawImage(img, x - size / 2, y - size / 2, size, size)
  }
  function burst(x, y, n, reach) {
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2
      const r = reach * (0.15 + 0.9 * rand() ** 0.7)
      particles.push({
        x,
        y,
        vx: r * Math.cos(a),
        vy: r * Math.sin(a),
        size: 0.005 + rand() ** 3 * 0.035,
        age: 0,
        duration: (0.5 + rand()) * (reach > 0.3 ? 2 : 0.95),
        flare: rand() < 0.09,
      })
    }
  }

  let elapsed = 0,
    wish = -1,
    lastX,
    lastY
  function frame(view, angle, dt) {
    const { w, h, cx, cy, unit, dpr, base, altitude, lift, reveal } = view
    elapsed += dt
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'
    for (const [x, y, z, size, , phase] of glints) {
      const [sx, sy, k, depth] = project(view, x, y, z, angle)
      if (depth < 0 || y < 0.12 || sx < 0 || sx > w || sy < 0 || sy > h) continue
      const intensity = (0.5 + 0.5 * Math.sin(elapsed * (1.4 + phase * 0.21) + phase * 37)) ** 8
      const wave = wish < 0 ? 0 : Math.exp(-(((wish * 0.647 - y) * 9) ** 2))
      const power = intensity + wave * 1.6 + Math.exp(-(((lift - y) * 17) ** 2)) * (1 - reveal) * 0.5
      if (power < 0.04) continue
      draw(glow, sx, sy, unit * k * size * 16, power * 0.3)
      draw(sparkle, sx, sy, unit * size * (3 + power * 7), power * 0.83)
    }
    const starY = cy - unit * 1.035
    draw(glow, cx, starY, unit * 0.316, 0.13 + 0.07 * Math.sin(elapsed * 1.9))

    // A pinpoint of light races along the 3D garland, disappearing
    // behind the tree and reappearing around the next turn.
    for (let i = 0; i < 5; i++) {
      const head = (elapsed * 0.076 + i / 5) % 1
      for (let j = 0; j < 38; j++) {
        const t = head + 0.00057 * j
        const a = 4.28 * Math.PI * 2 * t + 0.28 + 0.11 * Math.sin(9 * t)
        const r = 0.448 * t ** 0.84 + 0.052 * (1 - t) + 0.225 * t ** 20
        const y = 1 - 0.964 * t + 0.009 * t * Math.sin(2 * a + 0.7)
        const [x, sy, k, z] = project(view, Math.sin(a) * r, y, Math.cos(a) * r, angle)
        if (z < 0 || t > 0.976 || t < 0.055) continue
        const alpha = smooth(0, 0.1, z) * (1 - j / 38)
        draw(mote, x, sy, unit * k * 0.026, alpha * 0.45)
        if (!j) {
          draw(glow, x, sy, unit * 0.15, alpha * 0.47)
          draw(sparkle, x, sy, unit * 0.095, alpha)
        }
      }
    }

    // Starlight blooms as the camera reaches the crown.
    const bloom = smooth(0.91, 1, lift) * (1 - smooth(0, 0.64, reveal))
    if (bloom > 0) {
      draw(glow, cx, starY, unit * 0.59, bloom * 0.24)
      draw(sparkle, cx, starY, unit * 0.315, bloom * 0.6)
    }
    if (wish >= 0) {
      const t = wish / 1.6
      const x = cx + unit * 0.48 * (1 - t) * Math.sin(t * 16)
      const y = cy - unit * t * 1.035
      burst(x, y, 7, 0.055)
      draw(glow, x, y, unit * 0.4, 0.65)
      draw(sparkle, x, y, unit * 0.23, 1)
      wish += dt
      if (wish >= 1.6) {
        burst(cx, starY, 720, 0.74)
        wish = -1
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]
      p.age += dt
      const t = p.age / p.duration
      if (t >= 1) {
        particles.splice(i, 1)
        continue
      }
      const m = base * (1 - Math.exp(-t * 3.1))
      draw(
        p.flare ? sparkle : mote,
        p.x + p.vx * m,
        p.y + p.vy * m + base * 0.075 * p.age ** 2,
        base * p.size * (1 - t * 0.58) * (p.flare ? 2 : 1),
        1 - t * t,
      )
    }

    const count = Math.min(flakes.length, Math.round((w * h) / 1780))
    for (let i = 0; i < count; i++) {
      const { x, y, z, offset, brightness } = flakes[i]
      const dx = base * (0.035 * Math.sin(elapsed * 0.5 + offset) - 0.015 * elapsed * (0.62 + z))
      const px = (((x * w + dx) % w) + w) % w
      const py =
        (y * h +
          altitude * h * (0.38 + 0.66 * z) +
          elapsed * base * (0.026 + 0.061 * z + 0.012 * brightness)) %
        h
      draw(
        snow,
        px,
        py,
        Math.max(1.9, (0.003 + z * z * 0.022) * base * (1.45 - 0.45 * reveal)),
        (0.17 + 0.62 * brightness) * (1 - 0.73 * z),
      )
    }
    ctx.globalAlpha = 1
  }
  return {
    tint,
    frame,
    burst,
    wish() {
      wish = 0
    },
    trail(x, y) {
      if (Math.hypot(x - lastX, y - lastY) < 9) return
      lastX = x
      lastY = y
      if (particles.length < 96) burst(x, y, 2, 0.023)
    },
  }
}
