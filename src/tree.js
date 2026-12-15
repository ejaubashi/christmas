// The tree is one scene unit high. Seed the layout so every visit starts
// with the same branches, baubles and strings of lights.
export function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const tau = Math.PI * 2
const { sin, cos, pow } = Math
const ring = (a, r, h) => [sin(a) * r, h, cos(a) * r]

export function buildTree() {
  const rand = randomSource(11238)
  const spread = () => rand() + rand() + rand() - 1.5
  const fir = [],
    lights = [],
    balls = [],
    stream = [],
    sparks = [],
    ground = []
  const light = (p, size, power, flare = 0) => {
    lights.push(...p, size, power, rand() * tau, flare)
  }
  const bauble = (p, size, tint) => {
    if (balls.some((b) => Math.hypot(p[0] - b[0], p[1] - b[1], p[2] - b[2]) < (size + b[3]) * 0.64))
      return
    balls.push([...p, size * 0.89, tint, rand() * tau, 0])
  }

  // Whorls of boughs, built from branching pairs of sprays.
  for (let layer = 0; layer < 21; layer++) {
    const t = pow((layer + 1) / 21, 1.22)
    const radius = 0.363 * pow(t, 0.88)
    const count = Math.floor(7 + t * 10)
    const offset = rand() * tau
    for (let i = 0; i < count; i++) {
      const a = offset + (tau * (i + rand() * 0.4)) / count
      const length = radius * (0.84 + rand() * 0.22)
      const end = 0.998 - t * 0.918 + spread() * 0.042 * Math.sqrt(t)
      const drop = (0.04 + 0.1 * rand()) * pow(t, 0.7)
      const bend = spread() * 0.38
      function along(u, side = 0) {
        const angle = a + bend * (u - 0.5)
        const height = end + drop * (1 - u) * (1 - u * 1.6)
        return [
          sin(angle) * length * u + cos(angle) * side,
          height,
          cos(angle) * length * u - sin(angle) * side,
        ]
      }
      const n = Math.round(5 + length * 37)
      for (let j = 0; j < n; j++) {
        const u = (j + rand() * 0.75) / n
        const base = along(u)
        const w = (0.022 + 0.052 * Math.sqrt(t)) * (1.25 - 0.45 * u)
        for (const dir of [-1, 0, 1]) {
          const sz = w * (0.78 + 0.55 * rand())
          const az = a + dir * (0.5 + rand() * 0.81)
          const slope = spread() * 0.48 + 0.18 + 0.22 * u - drop * (1 - u) * 2
          const v = [sz * sin(az), sz * slope, sz * cos(az)]
          const tip = v.map((x, k) => x + base[k])
          fir.push(...base, ...v, (0.45 + 0.64 * rand()) * (0.24 + u * 0.76), rand())
          if (rand() < 0.72) {
            const p = v.map((x, k) => base[k] + x * rand())
            light(p, 0.0009 + 0.0034 * rand() ** 2, 0.22 + rand() * 0.69)
          }
          if (u > 0.45 && rand() < 0.35) {
            light(tip, 0.002 + rand() ** 2 * 0.0062, 0.6 + rand() * 0.6, rand() < 0.085 ? 1 : 0)
          }
        }
      }
      if (rand() < 0.79) {
        const sz = (0.021 + 0.033 * rand() ** 1.5) * (0.49 + 0.65 * Math.sqrt(t))
        const p = along(0.91 + rand() * 0.12)
        p[1] -= sz * 0.5
        bauble(p, sz, rand())
      }
    }
  }

  // Sparkling fairy lights strung just above and beyond the foliage.
  for (let i = 0; i < 7200; i++) {
    const t = Math.sqrt(rand())
    const r = 0.38 * pow(t, 0.86) * (0.96 + spread() * 0.24)
    const p = ring(tau * rand(), r, 1 - t * 0.93)
    const b = rand()
    light(p, 0.00085 + pow(b, 5) * 0.0046, 0.32 + 0.75 * rand(), b > 0.986 ? 1 : 0)
  }
  for (let i = 0; i < 78; i++) {
    const t = Math.sqrt((i + 0.5) / 78)
    bauble(
      ring(2.4 * i, 0.387 * pow(t, 0.9), 0.99 - t * 0.88),
      (0.024 + 0.021 * rand()) * (0.6 + t * 0.47),
      rand(),
    )
  }

  // Multiple strands follow a single spiral. The last loop sweeps out
  // onto the snow before breaking up into scattered embers.
  function path(t, strand, jitter) {
    const a = 4.28 * tau * t + 0.28 + 0.11 * sin(9 * t)
    const phase = a * 1.7 + strand
    const width = 0.004 + t * 0.013
    const r =
      0.448 * pow(t, 0.84) +
      0.052 * (1 - t) +
      0.225 * pow(t, 20) +
      width * (sin(phase) + jitter * spread())
    const y = 1 - 0.964 * t + width * (cos(phase) + jitter * spread()) + 0.009 * t * sin(a * 2 + 0.7)
    return ring(a, r, y)
  }
  for (let i = 0; i < 14800; i++) {
    const t = 0.019 + pow(rand(), 0.71) * 0.987
    const strand = Math.floor(rand() * 3) * 0.61
    const p = path(t, strand, i < 6900 ? 0.065 : rand() * 2.2)
    stream.push(
      ...p,
      0.00095 + rand() ** 4 * 0.0036,
      (0.15 + 0.46 * rand()) * Math.min(1, (1.006 - t) * 16, t * 9),
      tau * rand(),
      rand() < 0.009 ? 1 : 0,
    )
  }
  for (let i = 0; i < 1450; i++) {
    const t = rand()
    const p = ring(
      tau * rand(),
      (0.12 + 0.38 * t) * (0.8 + rand() ** 2 * 1.3),
      0.99 - t * 0.96 + spread() * 0.12,
    )
    sparks.push(
      ...p,
      0.0008 + rand() ** 3 * 0.004,
      0.12 + 0.62 * rand(),
      tau * rand(),
      rand() < 0.025 ? 1 : 0,
    )
  }
  for (let i = 0; i < 2750; i++) {
    const p = ring(tau * rand(), 0.12 + rand() ** 1.5 * 0.73, rand() ** 4 * 0.034)
    p[2] *= 0.54
    ground.push(
      ...p,
      0.0008 + rand() ** 4 * 0.0037,
      0.14 + rand() * 0.5,
      tau * rand(),
      rand() < 0.014 ? 1 : 0,
    )
  }
  // Keep the bottom row suspended above the snow even when rotated.
  for (const ball of balls) ball[1] = Math.max(0.075, ball[1])
  return { fir, lights, balls: balls.flat(), stream, sparks, ground }
}
