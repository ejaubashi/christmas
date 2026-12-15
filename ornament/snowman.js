import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function snowman() {
  const parts = []
  const snow = 0xfffcfa,
    coal = 0x221b2c,
    red = 0xe11a2f,
    wool = 0xffedc4
  function part(geometry, color, x, y, z) {
    geometry.translate(x, y, z)
    const rgb = new T.Color(color)
    const colors = new T.BufferAttribute(
      new Float32Array(geometry.attributes.position.count * 3),
      3,
    )
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, rgb.r, rgb.g, rgb.b)
    geometry.setAttribute('color', colors)
    geometry.deleteAttribute('uv')
    parts.push(geometry)
  }
  function ball(r, color, x, y, z, yScale = 1, sides = 10) {
    part(
      new T.SphereGeometry(r, sides, Math.round(sides * 0.7)).scale(1, yScale, 1),
      color,
      x,
      y,
      z,
    )
  }
  function loop(r, thickness, color, y) {
    part(new T.TorusGeometry(r, thickness, 6, 24).rotateX(Math.PI / 2), color, 0, y, 0)
  }
  function twig(a, b, r) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b)
    const dir = end.clone().sub(start)
    const segment = new T.CylinderGeometry(r * 0.65, r, dir.length(), 6)
    segment.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()),
    )
    part(segment, 0x542a1b, ...start.lerp(end, 0.5).toArray())
  }
  ball(0.276, snow, 0, 0.213, 0, 0.948, 20)
  ball(0.223, snow, 0, 0.43, 0, 0.959, 18)
  for (const [y, z] of [
    [0.476, 0.217],
    [0.36, 0.213],
    [0.231, 0.275],
  ])
    ball(0.025, coal, 0, y, z)
  for (const d of [-1, 1]) {
    const elbow = [d * 0.337, 0.533, 0.013],
      tip = [d * 0.458, 0.645 + d * 0.041, 0.074]
    twig([d * 0.16, 0.427, 0], elbow, 0.025)
    twig(elbow, tip, 0.02)
    twig([d * 0.376, 0.57 + d * 0.013, 0.033], [d * 0.366, 0.674 + d * 0.025, 0.004], 0.014)
    twig([d * 0.399, 0.591 + d * 0.023, 0.044], [d * 0.489, 0.573 + d * 0.034, 0.024], 0.012)
  }

  // Ribbed scarf with two striped tails.
  loop(0.166, 0.044, 0xb00a23, 0.559)
  loop(0.17, 0.043, red, 0.599)
  loop(0.203, 0.006, 0xffc352, 0.585)
  for (const [x, length, angle] of [
    [0.158, 0.205, 0.48],
    [0.102, 0.273, 0.17],
  ]) {
    const strip = (offset, h, c) =>
      part(
        new T.BoxGeometry(0.081, h, 0.041).rotateZ(angle).rotateX(-0.11),
        c,
        x + Math.sin(angle) * offset,
        0.553 - Math.cos(angle) * offset,
        0.18 + offset * 0.11 + (c === wool ? 0.002 : 0),
      )
    strip(length * 0.5, length, red)
    strip(length - 0.043, 0.014, wool)
    strip(length - 0.021, 0.011, wool)
  }
  ball(0.062, red, 0.116, 0.573, 0.163)

  // Local head coordinates keep features attached as the face tilts skyward.
  const head = parts.length
  ball(0.185, snow, 0, 0, 0, 0.96, 20)
  for (const d of [-1, 1]) {
    ball(0.022, coal, d * 0.066, 0.017, 0.171, 1.3)
    ball(0.006, snow, d * 0.066 - 0.006, 0.027, 0.191)
    ball(0.025, 0xff9c84, d * 0.112, -0.013, 0.143, 0.75)
  }
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.033,
      y = -0.076 + i * i * 0.006
    ball(0.009, coal, x, y, Math.sqrt(0.185 ** 2 - x * x - (y / 0.96) ** 2))
  }
  part(new T.ConeGeometry(0.036, 0.16, 10).rotateX(Math.PI / 2), 0xff780b, 0, -0.013, 0.25)
  ball(0.186, red, 0, 0.097, 0, 0.88, 18)
  loop(0.166, 0.032, 0x9c1124, 0.088)
  loop(0.174, 0.032, red, 0.112)
  loop(0.19, 0.008, wool, 0.136)
  loop(0.163, 0.008, wool, 0.176)
  loop(0.146, 0.008, wool, 0.193)
  ball(0.073, wool, 0.026, 0.29, 0, 1, 12)
  for (const g of parts.slice(head)) g.rotateX(-0.2).rotateZ(-0.07).translate(0, 0.747, 0)

  return new T.Mesh(mergeGeometries(parts), new T.MeshLambertMaterial({ vertexColors: true }))
}
