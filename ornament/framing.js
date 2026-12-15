import { mix, smooth } from '../src/camera.js'

export const refraction = 0.116

// Grow the glass to reach the corners. The canvas only needs to cover
// the visible area. Center it before its height reaches the viewport.
export function portalFrame(w, h, flight) {
  const portrait = w / h < 0.9
  const cy = h * (portrait ? 0.398 : 0.445)
  const r = Math.min(w * 0.439, h * (portrait ? 0.278 : 0.315))
  const t = smooth(0, 1, flight)
  const limit = Math.hypot(w / 2, h / 2)
  const R = r * Math.pow((limit + 8) / r, t)
  const center = mix(cy, h * 0.5, smooth(r, h * 0.5, R))
  const W = Math.min(w, 2 * R)
  const H = Math.min(h, 2 * R)
  const bent = 1 - smooth(0, 1, t * 1.6)
  return { t, R, W, H, center, bent }
}

// Invert the shader's radial UV offset for lights painted over the glass.
export function magnification(distance, bent) {
  let k = 1
  for (let i = 0; i < 4; i++) k = 1 / (1 - refraction * bent * (1 - distance * distance * k * k))
  return k
}
