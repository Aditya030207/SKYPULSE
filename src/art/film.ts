import * as T from "three";
import { rand } from "./mesh";

// One depth-aware pass for the open world. The colour target is sRGB8 so
// shaded façades retain their dark detail. The shader works in linear light.
export class Atmosphere {
  private size = new T.Vector2();
  private noise: T.Data3DTexture;
  private buffer?: T.WebGLRenderTarget;
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  private scene = new T.Scene();
  constructor() {
    const rnd = rand(127);
    const bytes = Uint8Array.from({ length: 32 ** 3 }, () =>
      Math.floor(256 * rnd()),
    );
    const n = (this.noise = new T.Data3DTexture(bytes, 32, 32, 32));
    n.format = T.RedFormat;
    n.minFilter = n.magFilter = T.LinearFilter;
    n.wrapS = n.wrapT = n.wrapR = T.RepeatWrapping;
    n.needsUpdate = true;
    const material = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        source: { value: null },
        depthMap: { value: null },
        volume: { value: n },
        inverseProjection: { value: new T.Matrix4() },
        cameraWorld: { value: new T.Matrix4() },
        mist: { value: new T.Color() },
        sun: { value: new T.Color() },
        time: { value: 0 },
        samples: { value: 0 },
        grain: { value: 0 },
        seed: { value: 0 },
        density: { value: 0 },
      },
      vertexShader: `
       varying vec2 tc;
       void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
       precision highp sampler3D;
       varying vec2 tc;
       uniform sampler2D source,depthMap;
       uniform sampler3D volume;
       uniform mat4 inverseProjection,cameraWorld;
       uniform vec3 mist,sun;
       uniform float time,seed,grain,density;
       uniform int samples;
       float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
       void main(){
         vec3 color=texture2D(source,tc).rgb;
         float d=texture2D(depthMap,tc).r;
         if(samples>0&&d>.986){
           vec4 view=inverseProjection*vec4(tc*2.-1.,d*2.-1.,1.);
           vec3 segment=mat3(cameraWorld)*view.xyz/view.w;
           vec3 ray=normalize(segment);
           vec3 pos=cameraWorld[3].xyz;
           float span=min(length(segment),335.);
           float stepLen=span/float(samples);
           float along=hash(gl_FragCoord.xy)*stepLen;
           vec3 flow=time*vec3(.88,.05,-.49);
           vec3 lightDir=normalize(vec3(66.,109.,47.));
           float forwardLight=pow(max(0.,dot(ray,lightDir)),6.);
           float depth=0.;
           for(int i=0;i<16;i++){
             if(i>=samples)break;
             vec3 p=pos+ray*along;
             vec3 cell=(p-flow)*vec3(.00089,.00185,.00089);
             float field=.72*texture(volume,cell).r+.28*texture(volume,cell*2.61).r;
             float cloud=smoothstep(.3,.71,field);
             float layer=exp(-abs(p.y-56.)*.025)+.56*exp(-abs(p.y-4.)*.097);
             depth+=layer*(.14+1.35*cloud)*smoothstep(5.,39.,along);
             along+=stepLen;
           }
           float opacity=1.-exp(-stepLen*depth*density);
           color=mix(color,mist*.91+sun*(.095+.69*forwardLight),opacity);
         }
         gl_FragColor=vec4(color,1.);
         #include <colorspace_fragment>
         float luma=dot(gl_FragColor.rgb,vec3(.21,.72,.07));
         float a=hash(gl_FragCoord.xy+seed);
         float b=hash(gl_FragCoord.yx+17.8-seed);
         gl_FragColor.rgb+=(a+b-1.)*grain*(.55+1.8*luma*(1.-luma));
       }`,
    });
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
    this.scene.add(this.quad);
  }
  draw(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    c: T.PerspectiveCamera,
    t: number,
    quality: number,
    reduced: boolean,
    ward = -1,
    sun = 0xffffff,
  ) {
    if (quality === 0) {
      renderer.render(scene, c);
      return;
    }
    const aa = quality === 1 ? 0 : quality === 2 ? 2 : 4;
    const size = renderer.getDrawingBufferSize(this.size);
    if (this.buffer?.samples !== aa) {
      this.buffer?.dispose();
      const depthTexture = new T.DepthTexture(
        size.x,
        size.y,
        T.UnsignedIntType,
      );
      this.buffer = new T.WebGLRenderTarget(size.x, size.y, {
        samples: aa,
        depthTexture,
        colorSpace: T.SRGBColorSpace,
      });
    }
    const target = this.buffer;
    target.setSize(size.x, size.y);
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, c);
    renderer.setRenderTarget(previous);
    const u = this.quad.material.uniforms;
    u.source.value = target.texture;
    u.depthMap.value = target.depthTexture;
    u.cameraWorld.value.copy(c.matrixWorld);
    u.inverseProjection.value.copy(c.projectionMatrixInverse);
    u.samples.value = ward < 0 ? 0 : [0, 5, 9, 16][quality];
    u.time.value = reduced ? 0 : t;
    u.seed.value = reduced ? 0 : Math.floor(t * 24) % 173;
    u.grain.value = ward < 0 ? 0.024 : 0.016;
    if (scene.fog) u.mist.value.copy(scene.fog.color);
    u.sun.value.set(sun);
    u.density.value = ward === 0 ? 0.0051 : ward === 6 ? 0.0019 : 0.00315;
    renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.buffer?.dispose();
    this.noise.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
  }
}
