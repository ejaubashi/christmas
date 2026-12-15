import { snowman } from './snowman'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cottage, chapel } from './buildings'

export const TAU = Math.PI * 2
let seed = 83945
export const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
export const { sin, cos } = Math

function panorama() {
  const c = document.createElement('canvas')
  const W = (c.width = 4096),
    H = (c.height = 1350)
  const g = c.getContext('2d')
  const gradient = g.createLinearGradient(0, 0, 0, H)
  for (const [a, b] of [
    [0, '#020516'],
    [0.36, '#091843'],
    [0.5, '#164580'],
    [0.59, '#6868a5'],
    [0.64, '#927498'],
    [0.68, '#719fc5'],
    [1, '#214575'],
  ])
    gradient.addColorStop(a, b)
  g.fillStyle = gradient
  g.fillRect(0, 0, W, H)
  g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 19000; i++) {
    const x = rand() * W,
      y = rand() * H * 0.66,
      r = rand() ** 8 * 2 + 0.45
    g.fillStyle = 'rgba(225,245,255,' + (0.08 + rand() ** 4 * 0.88) + ')'
    g.beginPath()
    g.arc(x, y, r, 0, TAU)
    g.fill()
    if (r > 2.2) {
      g.fillStyle = '#ffddca32'
      g.fillRect(x - 9, y - 0.6, 18, 1.2)
      g.fillRect(x - 0.6, y - 9, 1.2, 18)
    }
  }
  for (let x = 0; x < W; x++) {
    let t = (x / W) * TAU
    let y = H * (0.49 + 0.058 * cos(6 * t) + 0.028 * sin(21 * t) + 0.012 * cos(42 * t))
    let l = 275 + 100 * sin(t * 19) + rand() * 50
    const a = g.createLinearGradient(0, y - l, 0, y + 80)
    a.addColorStop(0, '#5256fb00')
    a.addColorStop(0.54, '#2778ff4b')
    a.addColorStop(0.75, '#22ceef75')
    a.addColorStop(1, '#22dede00')
    g.fillStyle = a
    g.globalAlpha = 0.35 + rand() * 0.45
    g.fillRect(x, y - l, 1, l + 80)
  }
  g.globalAlpha = 1
  g.globalCompositeOperation = 'source-over'
  for (let i = 0; i < 3; i++) {
    let x = -200
    while (x < W + 200) {
      const y = H * (0.482 + rand() * 0.12 + i * 0.055),
        size = 210 + rand() * 200
      const peak = x + size * 0.7
      g.fillStyle = ['#455c91', '#29477a', '#163362'][i]
      g.beginPath()
      for (let j = 0; j <= 100; j++) {
        const xx = (j - 50) / 50
        g.lineTo(peak + xx * size, y + Math.abs(xx) * size * 0.75 + rand() * 9 + sin(j * 0.51) * 6)
      }
      g.lineTo(peak + size, 1350)
      g.lineTo(x - size, 1350)
      g.closePath()
      g.fill()
      g.fillStyle = ['#7794ba', '#5879a7', '#2f5182'][i]
      for (let j = 0; j < 20; j++) {
        const d = rand() * 0.65
        g.beginPath()
        g.moveTo(peak - d * size, y + d * size * 0.75 + 4)
        g.lineTo(peak - d * size + 25, y + d * size * 0.75 + 14)
        g.lineTo(peak - d * size + rand() * 110 - 50, y + d * size * 0.75 + 50 + rand() * 74)
        g.fill()
      }
      x += size * 0.6
    }
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  const sky = new T.Mesh(
    new T.CylinderGeometry(56, 56, 85, 120, 1, true),
    new T.MeshBasicMaterial({ map: tex, side: T.BackSide, fog: false }),
  )
  sky.position.y = 8
  return sky
}

export function village() {
  const scene = new T.Scene()
  scene.background = new T.Color(0x040a24)
  scene.add(panorama())
  scene.fog = new T.FogExp2(0x15285c, 0.047)
  const key = new T.DirectionalLight(0xffdeba, 1.12)
  key.position.set(-6, 10, 5)
  scene.add(key, new T.HemisphereLight(0x8cadfe, 0xeea17c, 1.41))
  const back = new T.DirectionalLight(0x72a1ff, 1.25)
  back.position.set(1, 3, -4)
  scene.add(back)
  const pieces = [],
    lightPieces = [],
    sparks = []
  const buildings = []
  let anchor = new T.Vector3()
  function part(geo, color, x, y, z, bright = false, ry = 0) {
    const m = geo.index ? geo.toNonIndexed() : geo
    m.deleteAttribute('uv')
    const colorVec = new T.Color(color)
    const col = new T.BufferAttribute(new Float32Array(m.attributes.position.count * 3), 3)
    for (let i = 0; i < col.count; i++) col.setXYZ(i, colorVec.r, colorVec.g, colorVec.b)
    const base = new T.BufferAttribute(new Float32Array(col.count * 3), 3)
    for (let i = 0; i < col.count; i++) base.setXYZ(i, anchor.x, anchor.y, anchor.z)
    m.setAttribute('base', base)
    m.setAttribute('color', col)
    m.rotateY(ry)
    m.translate(x, y, z)
    ;(bright ? lightPieces : pieces).push(m)
  }
  function shine(x, y, z, r, alpha = 0.5, tint = 'amber') {
    sparks.push({ point: new T.Vector3(x, y, z), anchor, r, alpha, phase: rand() * TAU, tint })
  }
  const patches = []
  const shadow = (x, z, r, intensity = 1) => patches.push([x, z, r, intensity, 0])
  const cast = (x, z, r, intensity = 1) => patches.push([x, z, r, intensity, 1])
  const spots = [
    [-2.68, -1.62, 5, 0.36, 1.08],
    [2.55, -1.94, 3, -0.24, 1.08],
    [-3.02, 1.14, 0, 0.62, 0.97],
    [3.14, 0.86, 1, -0.72, 1],
    [4.38, 3.8, 0, -1.18, 1.18],
    [-4.52, 3.82, 3, 1.22, 1.16],
    [0.24, -4.75, 0, 0.1, 0.97],
    [-1.85, -5.43, 2, 0.15, 1],
    [4.83, -4.14, 4, -0.54, 1.23],
    [-6.15, -3.3, 1, 0.69, 0.97],
    [6.02, 1.12, 2, -1.1, 1.38],
    [-3.95, 7.23, 1, 2.77, 1.07],
    [3.94, 7.14, 3, -2.61, 1.03],
    [0.31, 8.52, 2, Math.PI, 1.43],
  ]
  function ground(x, z) {
    const d = Math.hypot(x, z)
    return (
      Math.max(0, d - 3) * (0.125 + 0.065 * cos(x * 0.73) * sin(z * 0.95)) +
      0.032 * sin(x * 2.7 + 1) * cos(z * 2.9)
    )
  }
  for (const [x, z, id, yaw, size] of spots) {
    const obj = id === 5 ? chapel() : cottage(id)
    const y = ground(x, z) - 0.045
    obj.position.set(x, y, z)
    obj.rotation.y = yaw
    obj.scale.setScalar(size)
    scene.add(obj)
    anchor = obj.position
    buildings.push({ obj, size })
    shadow(x, z, 1.48 * size, 0.96)
    for (const dir of [-1, 1]) {
      const px = x + (dir * 0.46 * cos(yaw) + 0.67 * sin(yaw)) * size
      const pz = z + (0.67 * cos(yaw) - dir * 0.46 * sin(yaw)) * size
      cast(px, pz, 0.72, 0.68)
      shine(px, y + 0.55 * size, pz, 1.18, 0.27)
    }
    if (id === 5) shine(x + 0.86 * sin(yaw), y + size * 1.41, z + 0.86 * cos(yaw), 0.66, 0.35)
  }

  function pine(x, z, h, decorated = false) {
    const y = ground(x, z) - 0.08
    anchor = new T.Vector3(x, y, z)
    shadow(x, z, h * 0.39, 0.94)
    const layers = decorated ? 12 : 5
    part(new T.CylinderGeometry(h * 0.018, h * 0.033, h * 0.42, 7), 0x2d1f25, x, y + h * 0.21, z)
    for (let i = 0; i < layers; i++) {
      const t = i / layers
      const b = h * (0.12 + t * 0.805)
      const tall = h * (decorated ? 0.23 : 0.39) * (1 - 0.26 * t)
      const r = h * (decorated ? 0.326 : 0.241) * (1 - 0.88 * t)
      const a = rand() * TAU
      const segments = decorated ? 42 : 16
      const form = new T.ConeGeometry(r, tall, segments, 3, true)
      const p = form.attributes.position
      for (let j = 0; j < p.count; j++) {
        const f = j % (segments + 1)
        const height = 1 - (p.getY(j) / tall + 0.5)
        const edge = (f % 2 ? 1 : 0.84) + 0.04 * sin(f * 1.22)
        p.setXYZ(
          j,
          p.getX(j) * edge,
          p.getY(j) + height ** 2 * tall * (0.05 * cos(f * 1.55) + (f % 2 ? 0 : 0.18)),
          p.getZ(j) * edge,
        )
      }
      form.computeVertexNormals()
      const py = y + b + tall * 0.5
      const frosting = form.clone().scale(1.015, decorated ? 0.78 : 0.93, 1.015)
      part(form, decorated ? (i % 2 ? 0x125046 : 0x0b4438) : 0x163754, x, py, z, false, a)
      part(
        frosting,
        decorated ? 0xb9cfd9 : 0xd3e0ff,
        x,
        py + tall * (decorated ? 0.145 : 0.11),
        z,
        false,
        a,
      )
    }
  }
  for (let i = 0; i < 110; i++) {
    const a = (TAU * (i + 0.33)) / 110,
      r = 8 + rand() * 8
    if (r < 9.5 && cos(a) > 0) continue
    pine(r * sin(a), r * cos(a), 1.25 + rand() ** 2 * 3.4)
  }
  for (const [x, z, h] of [
    [-1.6, -2.53, 1.83],
    [1.65, -2.84, 2.5],
    [-4.5, -0.4, 2.85],
    [4.6, -0.25, 3.28],
    [-2.63, 2.96, 2.03],
    [2.72, 2.96, 2.22],
    [-4.08, 5.25, 3.6],
    [4.54, 5.62, 3.69],
    [-6.58, -0.8, 4.52],
    [6.36, -1.9, 4.16],
    [3.53, -5.83, 3.6],
    [-0.65, -3.15, 2.72],
  ])
    pine(x, z, h)
  pine(0, 0, 4.07, true)
  cast(0, 0.1, 2.3, 0.96)
  for (let i = 0; i < 290; i++) {
    const t = i / 290
    const a = t * TAU * 7.7
    const h = 0.49 + t * 3.23
    const r = 1.28 * (1 - t * 0.886)
    const x = r * sin(a),
      z = r * cos(a)
    const orb = i % 5 === 0
    const red = i % 10 === 0
    part(
      new T.IcosahedronGeometry(orb ? 0.073 : 0.031, orb ? 1 : 0),
      red ? 0xd21a31 : orb ? 0xffb329 : 0xffe49c,
      x,
      h,
      z,
      !red,
    )
    if (!orb) shine(x, h, z, 0.34, 0.62 - 0.23 * t)
  }
  const star = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU,
      r = i % 2 ? 0.13 : 0.31
    star[i ? 'lineTo' : 'moveTo'](r * sin(a), r * cos(a))
  }
  star.closePath()
  const topper = new T.Mesh(
    new T.ExtrudeGeometry(star, {
      steps: 1,
      depth: 0.03,
      bevelThickness: 0.017,
      bevelSize: 0.02,
      bevelSegments: 1,
    }),
    new T.MeshBasicMaterial({ color: 0xffe491 }),
  )
  topper.position.y = 4.14
  scene.add(topper)
  shine(0, 4.14, 0.05, 1.64, 0.94, 'star')
  function lamp(x, z, height) {
    const y = ground(x, z)
    anchor = new T.Vector3(x, y, z)
    const dark = 0x202534
    part(new T.CylinderGeometry(0.026, 0.05, height, 8), dark, x, y + height * 0.5, z)
    part(new T.CylinderGeometry(0.084, 0.125, 0.25, 8), dark, x, y + 0.095, z)
    part(new T.CylinderGeometry(0.17, 0.067, 0.135, 6), dark, x, y + height - 0.12, z)
    part(new T.CylinderGeometry(0.112, 0.09, 0.253, 6), 0xffec94, x, y + height + 0.05, z, true)
    part(new T.ConeGeometry(0.184, 0.19, 6), dark, x, y + height + 0.26, z)
    part(new T.ConeGeometry(0.138, 0.1, 6), 0xf1f6ff, x, y + height + 0.314, z)
    shine(x, y + height + 0.05, z, 1.72, 0.83)
    shadow(x, z, 0.37, 1)
    cast(x, z, 1.24, 1)
  }
  for (let i = 0; i < 3; i++) {
    const z = 1.92 + i * 2.24
    for (const s of [-1, 1]) lamp((1.56 + i * 0.16) * s, z, 1.03)
  }

  const friend = snowman()
  friend.position.set(-1.04, ground(-1.04, 1.67) - 0.02, 1.67)
  friend.rotation.y = 0.42
  scene.add(friend)
  shadow(-1.04, 1.67, 0.43, 1.12)
  const plane = new T.PlaneGeometry(44, 44, 220, 220)
  plane.rotateX(-Math.PI / 2)
  const p = plane.attributes.position
  const col = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
  const snow = new T.Color(0x96b7e5),
    warm = new T.Color(0xffb365),
    lit = new T.Color()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i)
    p.setY(i, ground(x, z))
    let shade = 0,
      shine = 0
    for (const [px, pz, r, k, light] of patches) {
      const d = ((px - x) ** 2 + (pz - z) ** 2) / (r * r)
      if (d > 2.6) continue
      if (light) shine += k * Math.exp(-d * 1.92)
      else shade += k * Math.exp(-d * 2)
    }
    const lane = z > 0 && Math.abs(x - 0.23 * sin(z * 1.55)) < 0.64 + 0.032 * z
    lit
      .copy(snow)
      .multiplyScalar((lane ? 0.59 : 1.04) * (1 - Math.min(0.81, shade)) * (0.9 + 0.2 * rand()))
    lit.lerp(warm, Math.min(0.68, shine * 0.62))
    lit.multiplyScalar((1 + Math.min(0.84, shine * 0.95)) * (1 - 0.44 * Math.min(1, shade)))
    col.setXYZ(i, lit.r, lit.g, lit.b)
  }
  plane.setAttribute('color', col)
  plane.computeVertexNormals()
  const matte = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  scene.add(new T.Mesh(plane, matte))
  // The viewing side of the diorama opens as the camera orbits. Sink
  // nearby scenery into the snow before it can occlude the town square.
  const forward = new T.Vector2()
  function cutaway(mat) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.forward = { value: forward }
      shader.vertexShader =
        'attribute vec3 base; uniform vec2 forward;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `float along=dot(base.xz,forward);
         float across=abs(dot(base.xz,vec2(forward.y,-forward.x)));
         float show=1.-smoothstep(2.1,4.7,along)*(1.-smoothstep(1.75,4.4,across));
         vec3 transformed=base + show*(position-base);`,
        )
    }
    return mat
  }
  scene.add(new T.Mesh(mergeGeometries(pieces), cutaway(matte.clone())))
  scene.add(
    new T.Mesh(
      mergeGeometries(lightPieces),
      cutaway(new T.MeshBasicMaterial({ vertexColors: true })),
    ),
  )
  function reveal(angle) {
    topper.rotation.y = angle
    forward.set(sin(angle), cos(angle))
    function visibility({ x, z }) {
      const along = x * forward.x + z * forward.y
      const across = Math.abs(x * forward.y - z * forward.x)
      return (
        1 -
        T.MathUtils.smoothstep(along, 2.1, 4.7) * (1 - T.MathUtils.smoothstep(across, 1.75, 4.4))
      )
    }
    for (const { obj, size } of buildings) {
      const amount = visibility(obj.position)
      obj.visible = amount > 0.01
      obj.scale.setScalar(size * amount)
    }
    for (const light of sparks) light.exposed = visibility(light.anchor) > 0.98
  }
  return { scene, sparks, reveal }
}
