import * as THREE from 'three'
import { foliage, points, halo } from './materials'

export function createRenderer(canvas, context, data) {
  const renderer = new THREE.WebGLRenderer({ canvas, context })
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  camera.position.z = 3
  const scene = new THREE.Scene()
  const tree = new THREE.Group()
  const tilt = new THREE.Group()
  tilt.rotation.x = 0.106
  scene.add(tilt)
  tilt.add(tree)
  const uniforms = {
    spread: { value: 1 },
    unit: { value: 1 },
    angle: { value: 0 },
    tint: { value: new THREE.Vector3() },
    glow: { value: new THREE.Vector3() },
    accent: { value: new THREE.Vector3() },
  }
  // Keep evenly distributed sub-samples first in each buffer. When GPU
  // frame times climb, draw shorter prefixes during rotation alone.
  const stride = 4
  function prioritized(values, size) {
    const out = []
    for (let k = 0; k < stride; k++) {
      for (let i = k * size; i < values.length; i += stride * size) {
        for (let j = 0; j < size; j++) out.push(values[i + j])
      }
    }
    return out
  }
  const sprigs = foliage(prioritized(data.fir, 8), uniforms)
  const lights = points(prioritized(data.lights, 7), uniforms)
  const ribbon = points(prioritized(data.stream, 7), uniforms)
  tree.add(
    sprigs,
    lights,
    points(data.balls, uniforms, 'BAUBLE'),
    ribbon,
    points(data.sparks, uniforms),
  )
  tilt.add(points(data.ground, uniforms))
  const star = halo(uniforms, 0.43, 0.43, 0.28, true)
  star.position.y = 1.035
  const pool = halo(uniforms, 1.61, 0.156, 0.68)
  pool.position.y = -0.019
  const haze = halo(uniforms, 1.1, 1.52, 0.083)
  haze.position.y = 0.46
  scene.add(star, pool, haze)

  return ({ w, h, cx, cy, unit, dpr }, angle, palette, moving, slow) => {
    camera.left = -cx / unit
    camera.right = (w - cx) / unit
    camera.top = cy / unit
    camera.bottom = (cy - h) / unit
    camera.updateProjectionMatrix()
    const lite = moving && slow
    if (moving) dpr = Math.min(dpr, (lite ? 410 : 780) / unit)
    sprigs.geometry.instanceCount = Math.floor(data.fir.length / 8 / (lite ? 2 : 1))
    for (const mesh of [lights, ribbon]) {
      const count = mesh.geometry.attributes.position.count
      mesh.geometry.setDrawRange(0, Math.floor(count / (lite ? stride : 1)))
    }
    uniforms.spread.value = lite ? 1.7 : 1
    const width = Math.round(w * dpr),
      height = Math.round(h * dpr)
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
    uniforms.unit.value = unit * dpr
    uniforms.tint.value.fromArray(palette[0])
    uniforms.glow.value.fromArray(palette[1])
    uniforms.accent.value.fromArray(palette[2])
    tree.rotation.y = uniforms.angle.value = angle
    renderer.render(scene, camera)
  }
}
