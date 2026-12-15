import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// x, z, width, height, rotation, wrapping paper, elevation, tied bow
const gifts = [
  [-0.256, 0.345, 0.148, 0.098, 0.26, 0, 0, false],
  [-0.25, 0.342, 0.096, 0.065, -0.2, 2, 0.098, true],
  [-0.328, 0.446, 0.09, 0.078, -0.33, 1],
  [-0.212, 0.49, 0.09, 0.059, 0.13, 2],
  [-0.086, 0.452, 0.111, 0.098, -0.37, 0],
  [0.094, 0.461, 0.127, 0.089, -0.31, 1, 0, false],
  [0.098, 0.464, 0.082, 0.063, 0.17, 0, 0.089, true],
  [0.284, 0.372, 0.138, 0.112, 0.24, 2],
  [0.218, 0.512, 0.106, 0.061, -0.18, 0],
]

// Double-sided satin bands. Use a curved cross section so each narrow strip
// catches a highlight even when the loops are edge-on to the camera.
function ribbon(dir, tail) {
  const geo = new THREE.PlaneGeometry(1, 1, 6, 28)
  const { position, uv } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const t = uv.getY(i)
    const w = uv.getX(i) - 0.5
    const a = t * Math.PI * 2
    if (tail) {
      const drop = Math.max(0, (t - 0.61) / 0.39)
      const reach = 1 - (1 - t) ** 2
      position.setXYZ(
        i,
        dir * (0.12 * reach + 0.134 * t + 0.035 * Math.sin(t * 7)) + w * 0.13,
        0.052 +
          0.018 * Math.sin(t * 11) -
          drop * drop * (0.22 + 0.065 * dir + Math.abs(w) * 0.16) +
          0.06 * w * w,
        reach * 0.492 + 0.014 * Math.sin(a) - 0.05 * w * dir,
      )
    } else {
      const x = 0.18 * (1 - Math.cos(a))
      const lift = 0.05 + x * 0.35 + Math.sin(a) * (0.075 + 0.03 * Math.sin(Math.PI * t))
      position.setXYZ(
        i,
        dir * (x + 0.035 * w * Math.sin(a)),
        lift * (1 + 0.08 * dir) + w * 0.07 * Math.cos(a) - w * w * 0.06,
        0.066 * Math.sin(a) + w * 0.157 + x * 0.17 * dir,
      )
    }
  }
  geo.computeVertexNormals()
  return geo
}

function wrapping() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec3 surface;
      varying vec3 vSurface, vNormal;
      varying vec2 vUV;
      void main(){
        vSurface=surface;
        vNormal=normalMatrix*normal;
        vUV=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 vSurface, vNormal;
      varying vec2 vUV;
      void main() {
        vec3 n=normalize(vNormal);
        if(!gl_FrontFacing) n=-n;
        vec2 st = abs(vUV-.5);
        float type=vSurface.x, h=vSurface.y;
        bool top=n.y>.85;
        float edge=top?min(st.x,st.y):st.x;
        float facing=max(0.,dot(n,normalize(vec3(-.46,.63,.70))));
        float light=.48+.57*facing+.17*h;
        vec3 paper = type<.5 ? vec3(.79,.055,.116) :
                     type<1.5 ? vec3(.034,.32,.294) : vec3(.99,.835,.615);
        vec3 col=paper*light;
        // Printed foil stars on the paper, with a slight fibre texture.
        vec2 tile=vec2(vUV.x,top?vUV.y:h*.78)*7.;
        tile.x+=.5*floor(tile.y);
        vec2 p=abs(fract(tile)-.5);
        float star=1.-smoothstep(.06,.17,max(p.x,p.y)*.55+min(p.x,p.y)*2.1);
        if(type>.5 && type<1.5) star=1.-smoothstep(.056,.118,length(p));
        if(type>1.5) star=1.-smoothstep(.0,.052,abs(p.x+p.y-.5));
        col=mix(col,vec3(.99,.74,.34),star*.62);
        col*=.74+.26*smoothstep(-.2,.82,vUV.x+.22*h);
        col+=pow(max(0.,st.x*2.),30.)*.052;
        if(type>2.5 || edge<.079){
          float x=type>2.5?st.x*2.:edge/.079;
          float y=type>2.5?vUV.y:h;
          float band=.5+.5*cos(y*13.+x*x*1.6);
          float spec=pow(max(0.,dot(n,normalize(vec3(-.25,.42,.89)))),8.);
          float shine=type>2.5?(.26+.58*spec+.43*band):(.38+.45*band+.17*spec);
          shine+=.24*pow(x,8.)-.26*exp(-abs(x-.77)*34.);
          col=mix(vec3(.47,.206,.047),vec3(1.,.75,.295),shine);
          col+=vec3(.26,.32,.52)*pow(clamp(shine,.0,1.08),4.);
          col*=.82+facing*.24;
        }
        if(type<2.5){
          col*=.78+.22*smoothstep(.0,.48,h);
          if(vSurface.z<.5) col*=1.-.44*pow(min(1.,h/.839),19.);
          if(top) col*=.65+.35*smoothstep(.0,.46,length(st));
        }
        col+=.04*(fract(123.4*fract(dot(gl_FragCoord.xy,vec2(.673,.753))))-.5);
        gl_FragColor=vec4(col,1.);
      }`,
  })
}

export function createGifts() {
  const group = new THREE.Group()
  const pieces = [],
    shadows = []
  for (const [x, z, width, height, angle, pattern, y = 0, bow = true] of gifts) {
    const ratio = height / width
    function add(geo, material, offset, lid = 0) {
      geo.translate(0, offset, 0)
      const pos = geo.attributes.position
      const surface = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3)
      for (let i = 0; i < pos.count; i++) surface.setXYZ(i, material, pos.getY(i) / ratio, lid)
      geo.setAttribute('surface', surface)
      geo.scale(width, width, width).rotateY(angle).translate(x, y, z)
      pieces.push(geo)
    }
    add(new THREE.BoxGeometry(1, ratio * 0.84, 0.84), pattern, ratio * 0.42)
    add(new THREE.BoxGeometry(1.034, ratio * 0.16, 0.874), pattern, ratio * 0.92, 1)
    if (bow) {
      for (const dir of [-1, 1]) {
        add(ribbon(dir, false), 3, ratio)
        add(ribbon(dir, true), 3, ratio)
      }
      add(new THREE.SphereGeometry(0.076, 12, 8).scale(0.93, 0.88, 1.3), 4, ratio + 0.071)
    }
    if (!y)
      shadows.push(
        new THREE.PlaneGeometry(width * 2.35, width * 2.2).rotateX(-Math.PI / 2).translate(x, 0.001, z),
      )
  }

  // Batch every box and bow together, with one additional draw for the shadows.
  group.add(new THREE.Mesh(mergeGeometries(pieces), wrapping()))
  const shade = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 vUV;
      void main(){
        vUV=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 vUV;
      void main(){
        gl_FragColor=vec4(.008,.015,.037,.80*(1.-smoothstep(.26,1.,length(vUV))));
      }`,
  })
  group.add(new THREE.Mesh(mergeGeometries(shadows), shade))
  return group
}
