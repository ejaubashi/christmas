import * as THREE from 'three'
import { randomSource } from './tree'

// All shader colors below are authored directly in display space. Emissive
// sprites add premultiplied light without obscuring the night sky.
const additive = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
}

function twigTexture() {
  const rand = randomSource(367)
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#666'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(64, 256)
  ctx.lineTo(64, 24)
  ctx.stroke()
  for (let i = 0; i < 270; i++) {
    const t = rand()
    const shade = Math.round(47 + 208 * rand())
    ctx.strokeStyle = 'rgb(' + [shade, shade, shade].join(',') + ')'
    ctx.lineWidth = 1.4 + rand() * 3
    ctx.beginPath()
    const y = 256 - 215 * t
    const dx = (rand() - 0.5) * 122 * (1 - t ** 4)
    ctx.moveTo(64, y)
    ctx.quadraticCurveTo(64 + dx * 0.6, y - 16, 64 + dx, y - 10 - rand() * 39)
    ctx.stroke()
  }
  return new THREE.CanvasTexture(canvas)
}

export function foliage(data, uniforms) {
  const geo = new THREE.InstancedBufferGeometry()
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3),
  )
  geo.setIndex([0, 1, 2, 2, 1, 3])
  const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(data), 8)
  for (const [name, n, start] of [
    ['root', 3, 0],
    ['axis', 3, 3],
    ['shade', 2, 6],
  ]) {
    geo.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, n, start))
  }
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, twig: { value: twigTexture() } },
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec3 root, axis;
      attribute vec2 shade;
      varying vec2 uvTwig, vShade;
      void main(){
        vec4 mv = modelViewMatrix * vec4(root,1.);
        vec3 dir = mat3(modelViewMatrix)*axis;
        vec2 crossDir = normalize(vec2(dir.y, -dir.x));
        mv.xyz += dir*position.y;
        mv.xy += crossDir*position.x*length(axis)*.245;
        gl_Position = projectionMatrix*mv;
        uvTwig = vec2(position.x*.5+.5,position.y);
        vShade = shade;
      }`,
    fragmentShader: `
      uniform sampler2D twig;
      uniform vec3 tint;
      varying vec2 uvTwig, vShade;
      void main(){
        vec4 texel = texture2D(twig,uvTwig);
        if(texel.a < .46) discard;
        vec3 pine = mix(vec3(.042,.142,.163),vec3(.185,.365,.4), vShade.y);
        pine += tint * pow(vShade.y,6.) * .16;
        vec3 rgb = pine * (texel.r+.11) * vShade.x * (.38 + uvTwig.y*.85);
        gl_FragColor = vec4(vec3(.00,.012,.024)+rgb,1.);
      }`,
  })
  const mesh = new THREE.Mesh(geo, material)
  mesh.frustumCulled = false
  return mesh
}

const pointVertex = `
  attribute vec4 info;
  uniform float unit, spread;
  varying vec4 vInfo;
  varying float power;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    float size = info.x * unit;
    if (projectionMatrix[2].w != 0.) size *= cameraPosition.z / gl_Position.w;
    vInfo = info;
    #ifdef BAUBLE
      gl_PointSize = size;
    #else
      float sizeFactor = mix(8.,20.,info.w);
      gl_PointSize = sizeFactor*max(spread*size,.84);
      power = info.y*(.76+.24*sin(info.z*23.)) * min(1.,size/.75);
      vInfo.x = sizeFactor;
    #endif
  }
`
const lightFragment = `
  uniform vec3 tint, glow;
  varying vec4 vInfo;
  varying float power;
  void main(){
    vec2 p = (gl_PointCoord-.5)*vInfo.x;
    float d = length(p);
    vec3 hot = mix(tint, vec3(1.),.58);
    vec3 light = hot*(1.-smoothstep(.07,.55,d))*1.55;
    light += tint*exp(-d*2.7)*1.5 + glow*exp(-d*.84)*.34;
    if(vInfo.w > 0.){
      p = abs(p);
      float rays = exp(-min(p.x,p.y)*13.) * max(0.,1.-d*.105);
      light += (tint*rays*rays*1.5 + glow*exp(-d*.43)*.23);
    }
    gl_FragColor = vec4(light * power,0.);
  }
`

// A mirrored bauble reflects the dark tree line, the snow and the bulbs
// around it. The normals are reconstructed on a spherical point impostor.
const baubleFragment = `
  uniform vec3 tint, glow, accent;
  uniform float angle;
  varying vec4 vInfo;
  void main(){
    vec2 p = gl_PointCoord*2.-1.;
    p.y = -p.y;
    float r = dot(p,p);
    if(r>1.) discard;
    vec3 n = vec3(p,sqrt(1.-r));
    vec3 R = reflect(vec3(0.,0.,-1.),n);
    float phase = vInfo.z + angle;
    vec3 metal = vInfo.y < .28 ? accent : tint;
    vec3 base = vInfo.y < .28 ? accent * accent : glow;
    float v = R.y + .17*sin(phase + R.x*3.);
    float horizon = 1.-smoothstep(-.5,-.21,v);
    vec3 col = base*(.30+.64*max(0.,v)+.35*horizon);
    col += metal * (.56*pow(max(0.,v),4.) + .42*pow(abs(min(v,0.)),8.));
    col *= .75+.25*cos(R.x*3.+phase);
    col += metal * pow(r,4.)*.44 + .35*pow(r,12.);
    vec2 uv = vec2(atan(R.x,R.z)+phase,R.y);
    for(int i=1;i<5;i++){
      float k=float(i);
      vec2 h = vec2(uv.x*2.+k*.74,uv.y*1.7+sin(k*4.1+uv.x*2.));
      float dist = length(fract(h)-.5);
      col += (metal+.22)*exp(-dist*19.)*.65;
    }
    float d = distance(p,vec2(-.32,.52));
    col += vec3(1.,.98,.87)*(1.32*exp(-d*d*96.)+.46*exp(-d*d*13.));
    gl_FragColor = vec4(col,1.);
  }`

export function points(data, uniforms, kind = 'LIGHT') {
  const geo = new THREE.BufferGeometry()
  const buffer = new THREE.InterleavedBuffer(new Float32Array(data), 7)
  geo.setAttribute('position', new THREE.InterleavedBufferAttribute(buffer, 3, 0))
  geo.setAttribute('info', new THREE.InterleavedBufferAttribute(buffer, 4, 3))
  const balls = kind === 'BAUBLE'
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: { [kind]: 1 },
    vertexShader: pointVertex,
    fragmentShader: balls ? baubleFragment : lightFragment,
    ...(balls ? {} : additive),
  })
  const mesh = new THREE.Points(geo, material)
  mesh.frustumCulled = false
  return mesh
}

// A camera-facing plane with independent horizontal and vertical radii.
export function halo(uniforms, width, height, strength, star = false) {
  const geo = new THREE.PlaneGeometry(width, height)
  const material = new THREE.ShaderMaterial({
    ...additive,
    uniforms,
    depthTest: false,
    vertexShader: `
      varying vec2 vUV;
      void main(){
        vUV = uv*2.-1.;
        vec4 mv = modelViewMatrix * vec4(0.,0.,0.,1.);
        mv.xy += position.xy;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec2 vUV;
      uniform vec3 glow, tint;

      void main(){
        vec2 p = vUV;
        float d = length(p);
        vec3 col = glow * pow(max(0.,1.-d),3.) * ${strength.toFixed(3)};
        ${
          star
            ? `
        float a = atan(p.x,p.y);
        float sector = 6.283185/5.;
        float f = abs(mod(a+sector*.5,sector)-sector*.5);
        vec2 q = d*vec2(cos(f),sin(f));
        float facet = q.x+q.y*2.9;
        float rays = max(0.,1.-d)*exp(-min(abs(p.x),abs(p.y))*152.);
        col += tint * (.26*exp(-d*4.)+.85*exp(-d*14.)+.62*rays*rays);
        col += tint*pow(max(0.,cos(5.*a)),28.)*exp(-d*6.)*.29;
        col += mix(tint,vec3(1.),.24) * (1.-smoothstep(.255,.268,facet))*(.72+.24*sign(sin(a*5.)));
        col += vec3(1.)*exp(-d*21.)*1.35;`
            : ''
        }
        gl_FragColor = vec4(col,0.);
      }`,
  })
  return new THREE.Mesh(geo, material)
}
