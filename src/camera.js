// One continuous path shared by the automatic reveal, scroll and touch.
export const stops = [0, 0.32, 0.64, 1]
export const clamp = (x) => Math.max(0, Math.min(1, x))
export const mix = (a, b, t) => a + (b - a) * t
export function smooth(start, end, value) {
  const x = clamp((value - start) / (end - start))
  return x * x * (3 - 2 * x)
}

export function viewport(w, h, pixelRatio) {
  const portrait = w / h <= 1.05
  return {
    w,
    h,
    portrait,
    cx: w / 2,
    dpr: Math.min(pixelRatio, 2, Math.sqrt(3200000 / (w * h))),
    base: Math.min(
      h * (portrait ? mix(0.425, 0.49, smooth(570, 825, h)) : h < 550 ? 0.569 : 0.628),
      w * (portrait ? 1.045 : 0.6),
    ),
  }
}

export function frameCamera(screen, t, perspective) {
  const { w, h, portrait, base } = screen
  const lift = smooth(0.055, stops[2], t)
  const reveal = smooth(0.665, 1, t)
  const altitude = lift * (1 - reveal)
  // Pull away from the presents to see the lights, then draw close to the star.
  const scale = 1.54 - 0.18 * Math.sin(lift * Math.PI) + 0.57 * lift ** 3
  const close = Math.min(h * scale, w * (1.43 + lift * 1.96))
  const unit = mix(close, base, reveal)
  const distance = perspective ? mix(2.62 - lift * 0.96, 5.6, reveal) : Infinity
  const pitch = perspective ? mix(mix(0.14, -0.037, lift), 0.105, reveal) : 0.106
  const baseFocus = ((perspective ? 0.153 : 0.203) * h) / close
  const starFocus = 1.035 - (0.21 * h) / close
  // Interpolate the star's screen position through the pullback so the
  // changing focal length never takes it out of frame again.
  const finalY = portrait ? mix(0.736, 0.77, smooth(570, 825, h)) : h < 550 ? 0.776 : 0.793
  const climbY = h / 2 + mix(baseFocus, starFocus, lift) * close
  const cy = mix(climbY, finalY * h, reveal)
  return { ...screen, unit, cy, distance, pitch, altitude, reveal, lift }
}

// Project a tree-local point onto the same plane used by WebGL. Keeping
// the glow layer separate lets the lights dance even on an idle camera.
export function project(view, x, y, z, angle = 0) {
  const { unit, cx, cy, pitch, distance, h } = view
  const depth = z * Math.cos(angle) - x * Math.sin(angle)
  const py = y * Math.cos(pitch) - depth * Math.sin(pitch)
  const pz = depth * Math.cos(pitch) + y * Math.sin(pitch)
  const k = 1 / (1 - pz / distance)
  return [
    cx + unit * k * (x * Math.cos(angle) + z * Math.sin(angle)),
    h / 2 + (cy - h / 2 - py * unit) * k,
    k,
    depth,
  ]
}
