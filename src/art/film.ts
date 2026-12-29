import { REALISM_CONFIG as cfg } from "../realism";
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
    const { atmosphere: A, optics: O } = cfg;
    const material = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        source: { value: null },
        depthMap: { value: null },
        volume: { value: n },
        inverseProjection: { value: new T.Matrix4() },
        cameraWorld: { value: new T.Matrix4() },
        project: { value: new T.Matrix4() },
        wet: { value: 0 },
        mist: { value: new T.Color() },
        sun: { value: new T.Color() },
        time: { value: 0 },
        samples: { value: 0 },
        grain: { value: 0 },
        seed: { value: 0 },
        density: { value: 0 },
        altitudeLayers: {
          value: new T.Vector4(
            A.layerHeight,
            A.layerFalloff,
            A.streetHeight,
            A.streetFalloff,
          ),
        },
        streetFog: { value: A.streetMist },
        sunDir: {
          value: new T.Vector3().fromArray(A.sunDirection).normalize(),
        },
        shadowDepth: { value: null },
        shadowProject: { value: new T.Matrix4() },
        shafts: { value: new T.Vector3(0, A.shaftFalloff, A.shaftBias) },
        lens: {
          value: new T.Vector4(
            O.aberration,
            O.refraction,
            O.edgeStart,
            O.edgeEnd,
          ),
        },
        rush: { value: 0 },
      },
      vertexShader: `
       varying vec2 tc;
       void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
       precision highp sampler3D;
       varying vec2 tc;
       uniform sampler2D source,depthMap;
       uniform sampler3D volume;
       uniform mat4 inverseProjection,cameraWorld,project;
       uniform float wet;
       uniform vec3 mist,sun;
       uniform float time,seed,grain,density;
       uniform int samples;
       uniform highp sampler2DShadow shadowDepth;
       uniform mat4 shadowProject;
       uniform vec4 altitudeLayers,lens;
       uniform vec3 shafts,sunDir;
       uniform float rush,streetFog;
       float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
       // A short, bounded depth trace for reflected lanterns, buildings
       // and moving people. Fade misses and edge hits back to the stone.
       vec3 pavement(vec3 base,vec3 hit,vec3 ray,float span){
         float ripple=texture(volume,hit.xzy*vec3(.14,.28,.03)).r;
         float pool=texture(volume,hit.xzy*vec3(.007,.019,.01)).r;
         vec3 reflection=reflect(ray,normalize(vec3((ripple-.5)*.052,1.,(pool-.5)*.032)));
         float stride=.95+hash(gl_FragCoord.xy)*.1;
         for(int i=1;i<=13;i++){
           float n=float(i);
           float travel=(n*.042+n*n*.019)*stride*span;
           vec4 clip=project*vec4(hit+reflection*travel,1.);
           if(clip.w<.05)break;
           vec3 point=clip.xyz/clip.w*.5+.5;
           vec2 bound=min(point.xy,1.-point.xy);
           float edge=min(bound.x,bound.y);
           if(edge<0.)break;
           float ds=texture2D(depthMap,point.xy).r;
           if(ds>=point.z)continue;
           float separation=(point.z-ds)*clip.w*clip.w/.075;
           if(separation>max(.35,travel*.45))break;
           float mask=smoothstep(0.,.095,edge)*mix(.1,.32,smoothstep(.28,.69,pool));
           float weight=(.53+.73*pow(1.+ray.y,3.))*wet*mask;
           vec2 blur=vec2(.0012,.0027);
           vec3 sheen=(texture2D(source,point.xy-blur).rgb+texture2D(source,point.xy+blur).rgb+texture2D(source,point.xy).rgb)/3.;
           return mix(base,sheen,weight);
         }
         return base;
       }
       void main(){
         // Only bend the outer image. The aiming point and DOM stay sharp.
         vec2 radial=tc-0.5;
         float edge=rush*smoothstep(lens.z,lens.w,length(radial));
         vec2 uv=tc-radial*edge*lens.y;
         vec3 color=texture2D(source,uv).rgb;
         if(edge>0.){
           vec2 shift=radial*edge*lens.x;
           color.r=texture2D(source,uv+shift).r;
           color.b=texture2D(source,uv-shift).b;
         }
         float d=texture2D(depthMap,uv).r;
         if(samples>0&&d>.958){
           vec4 view=inverseProjection*vec4(uv*2.-1.,d*2.-1.,1.);
           vec3 segment=mat3(cameraWorld)*view.xyz/view.w;
           vec3 ray=normalize(segment);
           vec3 pos=cameraWorld[3].xyz;
           float span=min(length(segment),335.);
           float stepLen=span/float(samples);
           float along=hash(gl_FragCoord.xy)*stepLen;
           vec3 flow=time*vec3(.88,.05,-.49);
           vec3 hit=pos+segment;
           if(samples>=9 && abs(hit.y)<.035 && span<52. && pos.y<15. && ray.y<-.04)
             color=pavement(color,hit,ray,span);
           vec3 lightDir=sunDir;
           float litAir=0.;
           float forwardLight=pow(max(0.,dot(ray,lightDir)),6.);
           float depth=0.;
           for(int i=0;i<16;i++){
             if(i>=samples)break;
             vec3 p=pos+ray*along;
             vec3 cell=(p-flow)*vec3(.00089,.00185,.00089);
             float field=.72*texture(volume,cell).r+.28*texture(volume,cell*2.61).r;
             float cloud=smoothstep(.3,.71,field);
             float layer=exp(-abs(p.y-altitudeLayers.x)*altitudeLayers.y)
                         +streetFog*exp(-abs(p.y-altitudeLayers.z)*altitudeLayers.w);
             float fog=layer*(.14+1.35*cloud)*smoothstep(5.,39.,along);
             depth+=fog;
             // Reuse the light's orthographic PCF map at each point in the air.
             // The depth buffer limits the trace to surfaces in front of us.
             if(shafts.x>0. && along<shafts.y){
               vec3 shadowUV=(shadowProject*vec4(p,1.)).xyz;
               vec3 border=min(shadowUV,1.-shadowUV);
               float inside=min(min(border.x,border.y),border.z);
               if(inside>0.){
                 float visible=texture(shadowDepth,shadowUV-vec3(0.,0.,shafts.z));
                 litAir+=fog*visible*smoothstep(0.,.07,inside)*(1.-along/shafts.y);
               }
             }
             along+=stepLen;
           }
           float opacity=1.-exp(-stepLen*depth*density);
           color=mix(color,mist*.84+sun*(.11+.77*forwardLight),opacity);
           color+=sun*shafts.x*(.33+forwardLight)*(1.-exp(-stepLen*density*litAir));
           float backlight=pow(max(0.,dot(ray,lightDir)),10.);
           color+=sun*(.23*backlight+.026*forwardLight)*smoothstep(17.,180.,span);
         }
         if(samples>0){
           vec2 delta=tc-.5;
           float lightness=dot(color,vec3(.22,.7,.08));
           color=mix(vec3(lightness),color,1.09);
           color*=mix(vec3(.87,.97,1.11),vec3(1.12,1.04,.95),smoothstep(.03,.49,lightness));
           color*=1.06-.53*dot(delta,delta);
           color=max(color,vec3(0.)) / (1.+.23*max(vec3(0.),color-.63));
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
    light?: T.DirectionalLight,
    speed = 0,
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
    const A = cfg.atmosphere,
      O = cfg.optics;
    const shadow = light?.shadow;
    u.shadowDepth.value = shadow?.map?.depthTexture ?? null;
    u.shafts.value.x =
      u.shadowDepth.value && quality >= cfg.reflection.captureQuality
        ? A.shafts
        : 0;
    if (shadow) u.shadowProject.value.copy(shadow.matrix);
    u.rush.value = reduced
      ? 0
      : T.MathUtils.smoothstep(speed, O.effectStart, O.effectFull);
    u.source.value = target.texture;
    u.depthMap.value = target.depthTexture;
    u.cameraWorld.value.copy(c.matrixWorld);
    u.project.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    u.wet.value = cfg.reflection.streetWetness[ward] ?? 0;
    u.inverseProjection.value.copy(c.projectionMatrixInverse);
    u.samples.value = ward < 0 ? 0 : A.fogSamples[quality];
    u.time.value = reduced ? 0 : t;
    u.seed.value = reduced ? 0 : Math.floor(t * A.grainRate) % 173;
    u.grain.value = ward < 0 ? 0.024 : A.grain;
    if (scene.fog) u.mist.value.copy(scene.fog.color);
    u.sun.value.set(sun);
    u.density.value = A.mistDensity * (A.wardMistScale[ward] ?? 1);
    renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.buffer?.dispose();
    this.noise.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
  }
}
