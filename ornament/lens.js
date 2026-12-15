import * as T from 'three'
import { refraction } from './framing'

// The village has its own camera and render target. Pass two bends and
// reflects the view at the glass surface, then relinquishes the entire
// frame to the village as the viewer crosses the shell.
export function makeLens(renderer) {
  const view = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: true,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    picture: { value: view.texture },
    ratio: { value: new T.Vector2() },
    power: { value: 1 },
    turn: { value: 0 },
    pixel: { value: 0 },
  }
  const lens = new T.ShaderMaterial({
    transparent: true,
    uniforms,
    vertexShader: `
      varying vec2 coord;
      void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D picture;
      uniform vec2 ratio;
      uniform float power,turn,pixel;
      float spot(vec2 p, vec2 c, vec2 s){
        vec2 q=(p-c)/s;
        return exp(-dot(q,q));
      }
      float light(vec2 uv,float lod){
        vec3 c=textureLod(picture,uv,lod).rgb;
        return max(0.,c.r-.54*c.b-.09);
      }
      void main(){
        vec2 p=(coord*2.-1.)*ratio;
        float r=length(p);
        if(r>1.) discard;
        float a=atan(p.y,p.x);
        vec2 uv=coord-.5;
        float distortion=${refraction}*power;
        vec2 lens=uv*(1.-distortion*(1.-r*r))+.5;
        vec2 delta=uv*power*.007*pow(r,6.);
        vec3 col=texture2D(picture,lens).rgb;
        if(power>.001){
          col.r=texture2D(picture,lens+delta).r;
          col.b=texture2D(picture,lens-delta).b;
          float d=1.-r;
          float f=pow(1.-sqrt(max(0.,1.-r*r)),2.);
          float rim1=exp(-abs(r-.987)*210.);
          float rim2=exp(-abs(r-.938)*160.);
          float rim3=exp(-abs(r-.962)*49.);
          float hot=pow(abs(sin(a+.74)),5.);
          float streak=.47+.47*sin(a*8.+sin(13.*a+turn)*.5);
          vec3 warm=vec3(1.,.51,.138);
          vec3 ice=vec3(.54,.84,1.);
          vec3 glass=vec3(.012,.065,.09)*f+ice*(.13+.76*hot)*f;
          glass+=mix(ice,warm,.6+.4*cos(a*3.))*(rim1*(.42+.86*streak)+rim2*.37*hot+rim3*.18);
          glass+=warm*(.76*pow(abs(cos(a+.38)),6.)+streak*.24)*exp(-d*10.);
          // Curved strip light and two smaller glints on polished glass.
          vec2 q=vec2(r,a);
          float angle=2.28+.07*sin(turn);
          float arch=spot(q,vec2(.833,angle),vec2(.038,.36));
          float arch2=spot(q,vec2(.76,angle+.04),vec2(.012,.25));
          float side=spot(q,vec2(.87,.41),vec2(.026,.32));
          glass+=vec3(.62,.85,1.)*(.77*arch+.3*arch2+.53*side);
          glass+=vec3(1.,.79,.57)*spot(q,vec2(.882,-1.33),vec2(.05,.46))*.37;
          glass+=ice*spot(q,vec2(.94,-2.43),vec2(.029,.24))*.44;
          for(int i=0;i<16;i++){
            float v=float(i);
            float aa=v*2.39+.08*sin(turn+v);
            vec2 position=vec2(cos(aa),sin(aa))*(.9+.068*sin(v*4.32));
            float b=spot(p,position,vec2(.023+.017*sin(aa*3.)));
            glass+=warm*(.32*b+.74*b*b*b*b);
          }
          col=col*(1.-power*(f*.91+rim3*.64)) + glass*power;
        }
        // Bloom from the visible bulbs and windows, sampled at three
        // increasingly soft mip levels. The cool snow stays crisp.
        float level=max(1.,log2(float(textureSize(picture,0).y)/96.));
        float amber=light(lens,level)*.34+light(lens,level+1.6)*.53+light(lens,level+3.)*.45;
        col+=vec3(1.,.36,.055)*amber;
        gl_FragColor=vec4(col,1.-smoothstep(1.-pixel,1.,r));
        #include <colorspace_fragment>
      }
    `,
  })
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), lens))
  return function render(world, eye, width, height, radius, strength, angle) {
    const w = renderer.domElement.width,
      h = renderer.domElement.height
    view.setSize(w, h)
    uniforms.power.value = strength
    uniforms.ratio.value.set(width / radius / 2, height / radius / 2)
    uniforms.pixel.value = (1.5 * width) / w / radius
    uniforms.turn.value = angle
    renderer.setRenderTarget(view)
    renderer.render(world, eye)
    renderer.setRenderTarget(null)
    renderer.render(scene, camera)
  }
}
