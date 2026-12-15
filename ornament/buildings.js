import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Plaster, painted timber, door, window light
const paints = [
  [0xbf3433, 0x672324, 0x135b54, 0xffc350],
  [0x19777b, 0x173b4b, 0xa5352a, 0xffd065],
  [0xc1763e, 0x5c3023, 0x225d5e, 0xffac35],
  [0xffe6bc, 0x75392e, 0xb72632, 0xffbe47],
  [0x475686, 0x252745, 0xae3038, 0xffcc66],
]
const snow = 0xfffaff
const gold = 0xffcc71
const ivory = 0xffebc3
const cache = new Map()
const painted = new THREE.MeshLambertMaterial({ vertexColors: true })
const lit = new THREE.MeshBasicMaterial({ vertexColors: true })

function makeBuilding(style, church) {
  const [plaster, timber, door, lamp] = paints[style]
  const groups = [[], []]
  let turn = 0
  // Build each facade in local XY, then turn it into place. Every building
  // uses just two meshes, one for painted surfaces and one for light.
  function place(geometry, color, x, y, z, spin = 0, luminous = false) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    g.deleteAttribute('uv')
    const p = g.attributes.position
    const colors = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3)
    const rgb = new THREE.Color(color)
    for (let i = 0; i < p.count; i++) colors.setXYZ(i, rgb.r, rgb.g, rgb.b)
    g.setAttribute('color', colors)
    g.rotateZ(spin).translate(x, y, z).rotateY(turn)
    groups[+luminous].push(g)
  }
  function box(color, x, y, z, w, h, d, angle = 0, light = false) {
    place(new THREE.BoxGeometry(w, h, d), color, x, y, z, angle, light)
  }
  function powder(x, y, z, w, h, d, angle = 0) {
    place(new RoundedBoxGeometry(w, h, d, 1, 0.48 * h), snow, x, y, z, angle)
  }
  function jewel(color, x, y, z, r, light = true) {
    place(new THREE.OctahedronGeometry(r), color, x, y, z, 0, light)
  }
  function pane(x, y, z, w, h, arch = false) {
    box(timber, x, y, z, w + 0.084, h + 0.084, 0.052)
    if (arch) {
      place(new THREE.CircleGeometry(w / 2 + 0.042, 14), timber, x, y + h / 2, z + 0.027)
      place(new THREE.CircleGeometry(w / 2, 14), lamp, x, y + h / 2, z + 0.032, 0, true)
    }
    box(lamp, x, y, z + 0.03, w, h, 0.014, 0, true)
    box(timber, x, y, z + 0.047, 0.024, h, 0.024)
    box(timber, x, y + h * 0.08, z + 0.047, w, 0.024, 0.024)
    if (arch) box(timber, x, y + h / 2, z + 0.047, w, 0.022, 0.024)
    box(timber, x, y - h / 2 - 0.035, z + 0.042, w + 0.13, 0.053, 0.098)
    powder(x, y - h / 2 - 0.008, z + 0.073, w + 0.12, 0.033, 0.062)
  }

  function gable(w, d, eaves, rise) {
    const peak = eaves + rise
    const triangle = new THREE.Shape()
    triangle.moveTo(-w / 2, 0)
    triangle.lineTo(w / 2, 0)
    triangle.lineTo(0, rise)
    triangle.closePath()
    place(
      new THREE.ExtrudeGeometry(triangle, { depth: d, bevelEnabled: false }),
      plaster,
      0,
      eaves,
      -d / 2,
    )
    const slope = rise / (w / 2),
      a = Math.atan(slope)
    const half = w / 2 + 0.128
    const len = half / Math.cos(a)
    for (const dir of [-1, 1]) {
      const beamY = peak - (half * slope) / 2
      box(timber, (dir * half) / 2, beamY, 0, len + 0.035, 0.099, d + 0.24, -dir * a)
      box(ivory, (dir * half) / 2, beamY - 0.007, d / 2 + 0.121, len, 0.022, 0.008, -dir * a)
      powder((dir * half) / 2, beamY + 0.139, 0, len + 0.145, 0.151, d + 0.32, -dir * a)
      for (let j = 1; j <= 9; j++) {
        const u = (j - 0.16) / 9
        jewel(
          j % 3 === 0 ? 0xff9836 : 0xffe8a4,
          dir * u * half,
          peak - u * half * slope - 0.056,
          d / 2 + 0.122,
          0.026,
        )
      }
    }
    powder(0, peak + 0.126, 0, 0.187, 0.178, d + 0.27)
  }
  function entrance(z, height, width) {
    const y = height * 0.55
    box(timber, 0, height / 2, z, width + 0.105, height + 0.035, 0.066)
    box(door, 0, height / 2, z + 0.025, width, height, 0.071)
    box(lamp, 0, height * 0.84, z + 0.064, width * 0.77, height * 0.137, 0.015, 0, true)
    box(timber, 0, height * 0.84, z + 0.077, 0.021, height * 0.14, 0.021)
    jewel(gold, width * 0.34, height * 0.39, z + 0.078, 0.024)
    const r = width * 0.22
    place(new THREE.TorusGeometry(r, r * 0.32, 5, 16), 0x076045, 0, y, z + 0.088)
    for (let i = 0; i < 6; i++)
      jewel(
        i % 2 ? 0xf42120 : gold,
        r * Math.sin(i * 1.047),
        y + r * Math.cos(i * 1.047),
        z + 0.11,
        0.012,
      )
    box(0xe62825, 0, y + r, z + 0.124, r * 1.04, 0.04, 0.026)
    powder(0, height + 0.014, z + 0.038, width + 0.19, 0.058, 0.14)
    box(0x687385, 0, 0.005, z + 0.09, width + 0.18, 0.105, 0.23)
    powder(0, 0.067, z + 0.118, width + 0.21, 0.053, 0.22)
  }

  const w = church ? 1.67 : 1.38,
    d = church ? 1.47 : 1.12
  const eaves = church ? 1.14 : 0.82
  const rise = church ? 0.68 : [0.556, 0.62, 0.532, 0.59, 0.63][style]
  box(plaster, 0, eaves / 2, 0, w, eaves, d)
  box(timber, 0, 0.033, 0, w + 0.047, 0.135, d + 0.047)
  gable(w, d, eaves, rise)

  for (let face = 0; face < 4; face++) {
    turn = (face * Math.PI) / 2
    const width = face % 2 ? d : w
    const z = (face % 2 ? w : d) / 2
    for (const side of [-1, 1]) {
      box(timber, side * (width / 2 - 0.028), eaves / 2, z, 0.06, eaves, 0.046)
      const spacing = church ? (face % 2 ? 0.33 : 0.56) : face % 2 ? 0.281 : 0.433
      pane(
        side * spacing,
        church ? 0.523 : 0.442,
        z,
        church ? 0.207 : 0.234,
        church ? 0.522 : 0.28,
        church,
      )
    }
    if (!church) {
      if (face % 2 === 0) {
        box(timber, 0, eaves - 0.035, z, w, 0.066, 0.059)
        for (const side of [-1, 1]) {
          box(timber, side * 0.37, eaves + 0.186, z, 0.045, 0.367, 0.043)
          box(timber, side * 0.242, eaves + 0.166, z, 0.05, 0.391, 0.046, -side * 0.41)
        }
        pane(0, eaves + 0.177, z, 0.209, 0.191)
      }
      if (face === 0) entrance(z, 0.642, 0.309)
    }
  }
  turn = 0
  if (church) {
    // Bell tower, illuminated clock, and octagonal slate spire.
    const z = 0.652
    box(0xffefd4, 0, 1.087, z, 0.57, 2.184, 0.569)
    box(timber, 0, 1.05, z, 0.606, 0.088, 0.606)
    powder(0, 1.108, z, 0.622, 0.068, 0.62)
    box(timber, 0, 2.12, z, 0.663, 0.117, 0.664)
    powder(0, 2.194, z, 0.69, 0.083, 0.69)
    for (let i = 0; i < 4; i++) {
      turn = (i * Math.PI) / 2
      const x = -z * Math.sin(turn),
        wall = z * Math.cos(turn) + 0.285
      pane(x, 1.845, wall, 0.161, 0.247, true)
      if (!i) {
        entrance(wall, 0.892, 0.36)
        place(new THREE.CircleGeometry(0.21, 24), timber, 0, 1.408, wall + 0.017)
        place(new THREE.CircleGeometry(0.173, 24), 0xffd878, 0, 1.408, wall + 0.022, 0, true)
        box(timber, -0.04, 1.445, wall + 0.039, 0.022, 0.119, 0.022, 0.83)
        box(timber, 0.043, 1.462, wall + 0.039, 0.022, 0.148, 0.022, -0.66)
      }
    }
    turn = 0
    place(new THREE.ConeGeometry(0.431, 0.95, 8), 0x293d62, 0, 2.684, z)
    place(new THREE.ConeGeometry(0.449, 0.166, 8), snow, 0, 2.302, z)
    place(new THREE.ConeGeometry(0.154, 0.36, 8), snow, 0, 3.012, z)
    jewel(gold, 0, 3.18, z, 0.071)
    box(gold, 0, 3.304, z, 0.04, 0.282, 0.041, 0, true)
    box(gold, 0, 3.346, z, 0.161, 0.04, 0.041, 0, true)
  } else {
    const x = style % 2 ? 0.425 : -0.427,
      z = style % 3 === 0 ? -0.279 : 0.05
    box(0xae5341, x, 1.31, z, 0.168, 0.52, 0.176)
    box(timber, x, 1.544, z, 0.206, 0.078, 0.216)
    powder(x, 1.611, z, 0.231, 0.084, 0.233)
  }
  const building = new THREE.Group()
  building.add(
    new THREE.Mesh(mergeGeometries(groups[0]), painted),
    new THREE.Mesh(mergeGeometries(groups[1]), lit),
  )
  return building
}

export function cottage(style = 0) {
  if (!cache.has(style)) cache.set(style, makeBuilding(style, false))
  return cache.get(style).clone()
}

export function chapel() {
  if (!cache.has('church')) cache.set('church', makeBuilding(3, true))
  return cache.get('church').clone()
}
