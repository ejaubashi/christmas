// Closely spaced columns of light brighten where the curtain folds.
function lightColumn() {
  const tile = document.createElement('canvas')
  tile.width = 3
  tile.height = 256
  const ctx = tile.getContext('2d')
  const g = ctx.createLinearGradient(0, 0, 0, tile.height)
  g.addColorStop(0, '#6645ff00')
  g.addColorStop(0.33, '#865fff28')
  g.addColorStop(0.61, '#199aff61')
  g.addColorStop(0.78, '#09e8e5ae')
  g.addColorStop(0.86, '#43ffcbea')
  g.addColorStop(0.9, '#1fcde26a')
  g.addColorStop(1, '#248dff00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, tile.width, tile.height)
  return tile
}

export function createSky(canvas) {
  const ctx = canvas.getContext('2d')
  const column = lightColumn()
  const { sin, cos, PI } = Math
  canvas.style.opacity = '0.38'
  let elapsed = 0
  let lastFrame = -1
  let lastAltitude = -1

  function curtain(width, height, altitude) {
    const t = elapsed * 0.26
    const cast = Math.min(0.22, (0.18 * width) / height)
    ctx.setTransform(1, 0, -cast, 1, 0, 0)
    ctx.globalCompositeOperation = 'lighter'
    const strength = 0.103 + 0.05 * altitude
    for (let i = -90; i < width + 90; i++) {
      const u = i / width
      const fold = u * 22 + t
      const x = u + 0.015 * sin(fold) + 0.004 * sin(u * 57 - 0.4 * t)
      const y =
        0.365 +
        0.152 * sin(u * 4.9 - 1.15 + 0.3 * sin(t)) +
        0.049 * cos(fold - 1.2) +
        0.009 * cos(u * 57 - 0.4 * t) +
        0.055 * altitude
      const span = 0.47 + 0.1 * sin(u * 13 + t) + 0.04 * sin(u * 84 + 2.2 * t)
      const shimmer = 0.85 + 0.15 * cos(489 * u - 2 * t) + 0.12 * sin(u * 217 + t)
      ctx.globalAlpha = strength * shimmer * (0.67 + 0.33 * cos(6 * u))
      ctx.drawImage(column, x * width + cast * y * height, (y - span * 0.86) * height, 8, span * height)
    }
    ctx.resetTransform()
  }

  function meteor(w, h) {
    const cycle = Math.floor(elapsed / 8)
    const p = (elapsed % 8) - 2.5
    if (p < 0 || p >= 1) return
    const size = Math.min(w, h * 1.6)
    const x = w * (0.51 + 0.34 * sin(7 + cycle * 4)) - size * (p - 0.5) * 0.36
    const y = h * (0.05 + 0.12 * sin(3.4 * cycle) ** 2) + p * size * 0.15
    ctx.setTransform(1, 0, 0, 1, x, y)
    ctx.rotate(-0.4)
    ctx.globalAlpha = sin(PI * p) ** 2
    const length = size * 0.11
    const tail = ctx.createLinearGradient(0, 0, length, 0)
    tail.addColorStop(0, '#fffbdd')
    tail.addColorStop(0.17, '#dfedffbb')
    tail.addColorStop(1, '#98cfff00')
    ctx.fillStyle = tail
    ctx.fillRect(0, -0.5, length, 1)
    ctx.fillStyle = 'white'
    ctx.beginPath()
    ctx.arc(0, 0, 1.1, 0, 2 * PI)
    ctx.fill()
    ctx.resetTransform()
  }

  return function update({ w, h }, dt, altitude) {
    elapsed += dt
    const scale = Math.min(1, 560 / w, 480 / h)
    const width = Math.round(w * scale)
    const height = Math.round(h * scale)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    } else if (elapsed - lastFrame < 1 / 24 && (dt > 0 || lastAltitude === altitude)) {
      return
    }
    lastFrame = elapsed
    lastAltitude = altitude
    ctx.clearRect(0, 0, width, height)
    curtain(width, height, altitude)
    meteor(width, height)
  }
}
