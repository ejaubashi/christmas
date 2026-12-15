import { randomSource } from './tree'

// Raster stamps let the same 3D model work on devices without WebGL2.
function stamp(paint, size = 48) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = size
  const ctx = tile.getContext('2d', { willReadFrequently: true })
  ctx.scale(size / 128, size / 128)
  ctx.translate(64, 64)
  paint(ctx)
  return tile
}

function gradient(stops, x = 0, y = 0) {
  return stamp((ctx) => {
    const g = ctx.createRadialGradient(x, y, 0, 0, 0, 64)
    stops.forEach(([at, color]) => g.addColorStop(at, color))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(0, 0, 64, 0, 2 * Math.PI)
    ctx.fill()
  })
}

function needles(ctx) {
  const rand = randomSource(112)
  for (let i = 0; i < 225; i++) {
    const x = rand() * 102 - 64
    const light = rand() * (0.6 + x * 0.004)
    ctx.strokeStyle = 'rgb(' + [30 * light, 7 + 80 * light, 15 + 81 * light] + ')'
    ctx.lineWidth = 3.2
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + 10 + 15 * rand(), (rand() - 0.5) * (51 - x * 0.19))
    ctx.stroke()
  }
}

function sprites([tint, glow, accent]) {
  const color = (rgb, alpha = 1) => 'rgba(' + [...rgb.map((c) => 255 * c), alpha] + ')'
  const orb = (lit, base) =>
    stamp((ctx) => {
      const shade = gradient(
        [
          [0, '#fff'],
          [0.055, '#fff'],
          [0.2, color(lit)],
          [0.33, color(base)],
          [0.58, '#291e20'],
          [0.84, color(base.map((v) => v * 0.65))],
          [1, color(lit)],
        ],
        -21,
        -34,
      )
      ctx.drawImage(shade, -64, -64, 128, 128)
      const rand = randomSource(814)
      for (let i = 0; i < 60; i++) {
        const t = rand() * 6.28,
          r = 45 + rand() * 15
        const x = Math.cos(t) * r,
          y = Math.sin(t) * r
        ctx.fillStyle = color(lit, rand())
        ctx.fillRect(x, y, rand() * 8, rand() * 7)
      }
    })
  const bulb = gradient([
    [0, '#fff'],
    [0.07, '#fff'],
    [0.13, color(tint, 0.78)],
    [0.24, color(glow, 0.22)],
    [0.51, color(glow, 0.065)],
    [1, 'transparent'],
  ])
  const halo = gradient([
    [0, color(tint)],
    [0.19, color(glow, 0.48)],
    [1, 'transparent'],
  ])
  const star = stamp((ctx) => {
    ctx.drawImage(halo, -64, -64, 128, 128)
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = color(tint)
      ctx.beginPath()
      ctx.moveTo(0, -24)
      ctx.lineTo(-6, -6)
      ctx.lineTo(0, 4)
      ctx.lineTo(6, -6)
      ctx.fill()
      ctx.rotate((Math.PI * 2) / 5)
    }
    ctx.drawImage(bulb, -60, -60, 120, 120)
  }, 128)
  return { bulb, halo, star, gold: orb(tint, glow), pearl: orb(accent, tint) }
}

export function createFallback(canvas, data) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const twig = stamp(needles)
  const layers = Array.from({ length: 44 }, () => ({ branches: [], balls: [], lights: [] }))
  let lastPalette, tiles

  return function draw({ w, h, dpr, cx, cy, unit, pitch }, angle, palette, moving) {
    const key = palette.join()
    if (key !== lastPalette) {
      tiles = sprites(palette)
      lastPalette = key
    }
    if (moving) dpr = Math.min(dpr, Math.sqrt(500000 / (w * h)))
    const scale = unit * dpr
    if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr)
    if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr)
    ctx.resetTransform()
    ctx.imageSmoothingEnabled = true
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.translate(cx * dpr, cy * dpr)
    ctx.scale(scale, scale)
    const sy = Math.sin(pitch),
      cz = Math.cos(pitch)
    const s = Math.sin(angle),
      c = Math.cos(angle)
    // Bucket projected positions by depth so near branches hide far lights.
    for (const [name, values] of Object.entries(data)) {
      const stride = name === 'fir' ? 8 : 7
      const step = moving && name !== 'balls' ? (name === 'fir' ? 2 : 4) : 1
      for (let i = 0; i < values.length; i += stride * step) {
        const x = name === 'ground' ? values[i] : values[i] * c + values[i + 2] * s
        const z = name === 'ground' ? values[i + 2] : values[i + 2] * c - values[i] * s
        const y = z * sy - values[i + 1] * cz
        if (z < 0 && Math.abs(x) < 0.3 * (1 + y) && y < -0.1) continue
        const layer = layers[Math.max(0, Math.min(43, Math.floor(22 + 40 * z)))]
        if (name === 'fir') layer.branches.push(i, x, y)
        else if (name === 'balls') layer.balls.push(i, x, y)
        else layer.lights.push(x, y, Math.max(1 / scale, values[i + 3]), values[i + 4], values[i + 6])
      }
    }
    const { fir, balls } = data
    for (const layer of layers) {
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.save()
      const a = layer.branches
      for (let j = 0; j < a.length; j += 3) {
        const i = a[j]
        const dx = fir[i + 3] * c + fir[i + 5] * s
        const dy = (fir[i + 5] * c - fir[i + 3] * s) * sy - fir[i + 4] * cz
        ctx.setTransform(
          scale * dx,
          scale * dy,
          -scale * dy,
          scale * dx,
          cx * dpr + a[j + 1] * scale,
          cy * dpr + a[j + 2] * scale,
        )
        ctx.drawImage(twig, 0, -0.5, 1, 1)
      }
      ctx.restore()
      const b = layer.balls
      for (let j = 0; j < b.length; j += 3) {
        const size = balls[b[j] + 3]
        const sprite = balls[b[j] + 4] < 0.28 ? tiles.pearl : tiles.gold
        ctx.drawImage(sprite, b[j + 1] - size / 2, b[j + 2] - size / 2, size, size)
      }
      ctx.globalCompositeOperation = 'lighter'
      const l = layer.lights
      for (let j = 0; j < l.length; j += 5) {
        const size = l[j + 2] * (moving ? 9 : 6)
        ctx.globalAlpha = Math.min(1, l[j + 3] * 0.87)
        ctx.drawImage(tiles.bulb, l[j] - size / 2, l[j + 1] - size / 2, size, size)
        if (l[j + 4]) ctx.drawImage(tiles.halo, l[j] - size, l[j + 1] - size, 2 * size, 2 * size)
      }
      a.length = b.length = l.length = 0
    }
    ctx.globalAlpha = 0.52
    ctx.drawImage(tiles.halo, -0.62, -0.044, 1.24, 0.12)
    ctx.globalAlpha = 1
    ctx.drawImage(tiles.star, -0.154, -1.035 - 0.154, 0.308, 0.308)
  }
}
