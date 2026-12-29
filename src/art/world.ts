import { leviathan } from "./leviathan";
import { patrol } from "./port";
import * as T from "three";
import { type Game } from "../game/game";
import { type Keys, V, clamp } from "../game/movement";
import { type options } from "../game/progress";
import { Chase } from "../game/camera";
import { character } from "./runner";
import { isle, horizon } from "./terrain";
import { bracket, machine, terminal } from "./machines";
import { glow, ivory, cyan, gold, halo, Kit, dispose, rand, TAU } from "./mesh";

function waterfall(w: number) {
  const geo = new T.PlaneGeometry(w, 48, 18, 20);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { t: { value: 0 } },
    vertexShader: `varying vec2 v; uniform float t; void main(){v=uv;vec3 p=position;p.z+=.15*sin(uv.x*18.+t*3.+uv.y*14.)+1.8*(1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 v;uniform float t;void main(){float f=sin(v.x*60.+sin(v.y*19.+t*8.))*.18+sin(v.x*117.+v.y*7.+t*3.)*.14+sin(v.x*31.+t+v.y*3.)*.18;float a=smoothstep(.0,.2,v.x)*smoothstep(.0,.2,1.-v.x);gl_FragColor=vec4(mix(vec3(.18,.72,.94),vec3(.98,1.,1.),.49+f+.27*pow(v.y,20.)),a*v.y*(.87+f));}`,
  });
  return new T.Mesh(geo, material);
}
export class World {
  renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  camera = new Chase(63, 1, 0.06, 480);
  scene = new T.Scene();
  env = new T.Group();
  sun = new T.DirectionalLight(0xffedc5, 2.32);
  sky = new T.TextureLoader().load("./assets/sky.jpg");
  hero!: Awaited<ReturnType<typeof character>>;
  updates: ((t: number) => void)[] = [];
  fx: { p: V; v: V; ttl: number; c: T.Color }[] = [];
  markers = new Map<V, T.Group>();
  projected = new V();
  constructor(public settings: typeof options) {
    this.renderer.domElement.id = "world";
    document.body.prepend(this.renderer.domElement);
    this.sky.colorSpace = T.SRGBColorSpace;
    this.sky.mapping = T.EquirectangularReflectionMapping;
    this.scene.background = this.sky;
    this.scene.backgroundRotation.y = -0.86;
    const { sun } = this;
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, {
      left: -22,
      right: 22,
      top: 22,
      bottom: -22,
      near: 0.1,
      far: 110,
    });
    sun.shadow.normalBias = 0.026;
    sun.shadow.bias = -0.0003;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.scene.add(
      sun,
      sun.target,
      this.env,
      new T.HemisphereLight(0xf0f7ff, 0xa0a3de, 1.9),
    );
    this.resize();
  }
  async init() {
    this.hero = await character();
    this.scene.add(this.hero.scene);
  }
  resize() {
    this.renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        [0.74, 0.92, 1.15, 1.65][this.settings.quality],
      ),
    );
    this.renderer.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }
  add(o: T.Object3D, p?: V, fn?: (t: number) => void) {
    this.env.add(o);
    if (p) o.position.copy(p);
    if (fn) this.updates.push(fn);
  }
  load(g: Game) {
    dispose(this.env);
    this.env.clear();
    this.updates = [];
    this.fx = [];
    this.markers.clear();
    this.camera.smooth = false;
    const { map, r, s, fight } = g,
      q = this.settings.quality,
      reg = s.region,
      rng = rand();
    this.resize();
    this.renderer.shadowMap.enabled = q > 0;
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.sun.shadow.mapSize.setScalar([512, 1024, 2048, 3072][q]);
    this.scene.fog = new T.FogExp2(
      [0xb6e3fa, 0xdec2ac, 0x655b9e, 0xffeee0][reg],
      reg === 2 ? 0.014 : 0.0088,
    );
    this.scene.backgroundIntensity = reg === 2 ? 0.21 : 1;
    this.sun.color.set(reg === 2 ? 0xaa96ff : reg === 1 ? 0xffc287 : 0xffedc5);
    const far = horizon(reg);
    this.add(far, undefined, () => {
      far.position.y = g.finale * 6;
    });
    if (reg === 3) {
      const monster = leviathan(g);
      this.add(monster.root, undefined, monster.update);
      for (let j = 0; j < 3; j++) {
        const ornament = new Kit();
        ornament.ring(gold, 0, 0, 0, 32 + j * 7, 0.52);
        ornament.ring(0xffeabd, 0, 0, 0, 30 + j * 7, 0.16);
        for (let i = 0; i < 44; i++) {
          const a = (i * TAU) / 44,
            r = 32 + j * 7;
          ornament.box(
            i % 4 ? gold : ivory,
            Math.cos(a) * r,
            Math.sin(a) * r,
            0,
            i % 4 ? 3 : 7,
            0.87,
            0.95,
            a,
          );
        }
        const ring = ornament.mesh();
        this.add(ring, new V(0, 21, -212), (t) => {
          ring.rotation.z = t * (j === 1 ? -0.08 : 0.05);
          ring.rotation.x = 0.36 * j;
          ring.rotation.y = 0.12 * j;
        });
      }
    }
    if (reg === 2) {
      const storm = new Kit();
      for (let j = 0; j < 8; j++) {
        let a = new V((j % 2 ? -1 : 1) * (23 + rng() * 54), 50, -rng() * 205);
        for (let i = 0; i < 19; i++) {
          const b = a.clone().add(new V(rng() * 12 - 6, -4, rng() * 7 - 3));
          storm.beam(0xe0d4ff, a, b, 0.13, 0.85, 4);
          a = b;
        }
      }
      const fork = storm.mesh(false);
      this.add(fork, undefined, (t) => {
        fork.visible = g.weather < 0.43 || g.weather > 4.32;
        this.sun.intensity =
          fork.visible && !this.settings.reduced ? 4.2 : 1.28;
      });
    } else this.sun.intensity = 2.32;
    g.decks.forEach((b, i) => {
      if (b.kind === "ship") {
        const ship = patrol(g);
        this.add(ship.hull, b.p, (t) => {
          ship.hull.position.copy(b.p);
          ship.update(t);
        });
        return;
      }
      const land = isle(b, i, reg, map.last, q);
      this.add(land, b.p, (t) => {
        land.position.copy(b.p);
        land.visible = b.p.distanceTo(r.p) < (q === 0 ? 78 : 124);
      });
      if (reg === 0 || reg === 3) {
        const water = waterfall(b.w * 0.8);
        this.add(
          water,
          b.p.clone().add(new V(b.w * 0.32, -23.91, b.d + 0.44)),
          (t) => (water.material.uniforms.t.value = t),
        );
      }
    });
    for (const a of [...map.anchors, ...map.shipAnchors]) {
      const o = bracket();
      this.markers.set(a, o);
      this.add(o, a, (t) => {
        o.position.copy(a);
        o.rotation.z = t * 0.46;
      });
    }
    const extra = bracket();
    this.add(extra, undefined, (t) => {
      extra.visible = !!fight.anchor;
      if (fight.anchor) extra.position.copy(fight.anchor);
    });
    const pad = terminal();
    this.add(pad, undefined, (t) => {
      pad.visible = g.objective[2];
      pad.position.copy(g.goal);
      pad.rotation.y = t;
    });
    const beam = new T.Mesh(
      new T.CylinderGeometry(0.045, 0.23, 44, 8),
      new T.MeshBasicMaterial({
        color: 0xffdb74,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      }),
    );
    this.add(beam, undefined, () => {
      beam.position.copy(g.goal).y += 22;
      beam.visible = r.p.distanceTo(g.goal) > 6;
    });
    for (const wind of map.current) {
      const kit = new Kit();
      for (let j = 0; j < 8; j++)
        kit.ring(
          0x94ffff,
          0,
          j * 1.55 - 7,
          0,
          3.8,
          0.036,
          1.57,
          Math.PI * 1.42,
        );
      const gust = kit.mesh(false);
      this.add(gust, wind, (t) => {
        gust.rotation.y = t * 2;
        gust.position.y = wind.y + ((t * 2) % 1.55);
      });
    }
    map.gems.forEach((p, i) => {
      const k = new Kit();
      k.rock(0xffba24, 0, 0, 0, 0.37, 0.75, 0.37);
      k.ring(0xffed90, 0, 0, 0, 0.58, 0.031, 1);
      const gem = k.mesh(false);
      gem.add(glow(gold, 2.6));
      this.add(gem, p, (t) => {
        gem.rotation.y = 2 * t;
        gem.position.y = p.y + 0.24 * Math.sin(t * 2);
        gem.visible = !s.loot.includes(reg + "-" + i);
      });
    });
    for (const m of map.mobs) {
      const obj = machine(m.kind);
      const mat = (
        obj.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
      ).material;
      this.add(obj, m.p, (t) => {
        obj.visible = m.active && m.hp > 0 && g.trial < 0;
        if (!obj.visible) return;
        obj.position.copy(m.p);
        obj.lookAt(r.chest);
        obj.scale.setScalar(
          m.radius *
            (m.kind === "Sentinel" || m.kind === "Guardian" ? 0.62 : 0.86),
        );
        mat.emissive.set(
          m.flash ? 0xffddb0 : m.phase === "alert" ? 0xb52d10 : 0,
        );
        obj.children[2].scale.setScalar(
          m.phase === "alert" ? 4 + Math.sin(t * 30) : 1.8,
        );
      });
    }
    // Jet ribbons follow the actual boot sockets across the past few frames.
    for (const side of ["L", "R"]) {
      const count = 17,
        points = new Float32Array(count * 2 * 3),
        geometry = new T.BufferGeometry(),
        indices: number[] = [];
      geometry.setAttribute("position", new T.BufferAttribute(points, 3));
      for (let i = 2; i < 2 * count; i++) indices.push(i - 2, i - 1, i);
      geometry.setIndex(indices);
      const trail = new T.Mesh(
        geometry,
        new T.MeshBasicMaterial({
          color: 0x3ffbff,
          side: T.DoubleSide,
          transparent: true,
          opacity: 0.79,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      const history: V[] = [];
      trail.frustumCulled = false;
      this.add(trail, undefined, () => {
        const boot = this.hero.scene
          .getObjectByName("shin" + side)!
          .localToWorld(new V(0, -0.4, 0.1));
        if (history.length && history[0].distanceTo(boot) > 4)
          history.length = 0;
        history.unshift(boot);
        history.length = Math.min(count, history.length);
        for (let i = 0; i < count; i++) {
          const a = history[Math.min(i, history.length - 1)],
            w = (1 - i / count) * (r.dash ? 0.12 : 0.055);
          points.set([a.x - w, a.y - w, a.z, a.x + w, a.y + w, a.z], i * 6);
        }
        geometry.attributes.position.needsUpdate = true;
        trail.visible = !this.settings.reduced && !r.ground && r.speed > 9;
      });
    }
    if (reg === 0) {
      const flock = new Kit();
      for (let j = 0; j < 16; j++) {
        const a = new V(rng() * 33, 3 + rng() * 7, -j * 2.54);
        for (const s of [-1, 1])
          flock.tri(
            a,
            a.clone().add(new V(s * 0.97, 0.4, 0.17)),
            a.clone().add(new V(0.1, 0, 0.38)),
            0x2a455c,
          );
      }
      const birds = flock.mesh(false);
      this.add(birds, undefined, (t) =>
        birds.position.set(
          Math.sin(t * 0.22) * 42 - 16,
          4 + Math.sin(t * 1.7),
          -42 - ((t * 1.2) % 125),
        ),
      );
    }
    const shadow = new T.Mesh(
      new T.PlaneGeometry(2, 1.6),
      new T.MeshBasicMaterial({
        map: halo,
        color: 0x0b1b2a,
        depthWrite: false,
        transparent: true,
        opacity: 0.94,
      }),
    );
    shadow.rotation.x = -1.57;
    this.add(shadow, undefined, () => {
      shadow.visible = !!r.ground;
      shadow.position.copy(r.p).y += 0.104;
    });
    const rope = new T.Mesh(
      new T.CylinderGeometry(0.027, 0.02, 1, 7),
      new T.MeshBasicMaterial({ color: cyan }),
    );
    this.add(rope, undefined, () => {
      rope.visible = !!r.rope;
      if (r.rope) {
        const a = this.hero.scene
            .getObjectByName("foreR")!
            .getWorldPosition(new V()),
          d = r.rope.clone().sub(a);
        rope.position.lerpVectors(a, r.rope, 0.5);
        rope.scale.y = d.length();
        rope.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize());
      }
    });
    for (let i = 0; i < 28; i++) {
      const o = glow(cyan, 1);
      o.add(
        new T.Mesh(
          new T.OctahedronGeometry(0.22),
          new T.MeshBasicMaterial({ color: 0xffffff }),
        ),
      );
      this.add(o, undefined, () => {
        const b = fight.bolts[i];
        o.visible = !!b;
        if (b) {
          o.position.copy(b.p);
          o.material.color.set(b.bad ? 0xff2706 : cyan);
          o.scale.setScalar(b.bad ? 2.3 : 1.35);
        }
      });
    }
    for (let i = 0; i < 6; i++) {
      const k = new Kit();
      k.ring(0xff3729, 0, 0, 0, 1, 0.028, 1.57);
      k.ring(0xffa035, 0, 0, 0, 0.88, 0.012, 1.57);
      const circle = k.mesh(false),
        ray = new T.Mesh(
          new T.CylinderGeometry(0.05, 0.15, 46),
          new T.MeshBasicMaterial({
            color: 0xff5533,
            transparent: true,
            opacity: 0.5,
          }),
        );
      this.add(ray);
      this.add(circle, undefined, (t) => {
        const z = fight.zones[i];
        circle.visible = ray.visible = !!z;
        if (z) {
          circle.position.copy(z.p).y += 0.22;
          circle.scale.setScalar(z.r);
          ray.position.copy(z.p).y += 22;
          ray.scale.x = ray.scale.z = z.t < 0.18 ? 10 : 1 + Math.sin(t * 23);
        }
      });
    }
    const wave = new T.Mesh(
      new T.TorusGeometry(1, 0.024, 6, 54),
      new T.MeshBasicMaterial({
        color: cyan,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    wave.rotation.x = 1.57;
    this.add(wave, undefined, () => {
      const t = [1.25, 3, 4, 10][s.ability] - fight.power;
      wave.visible = t < 0.46 && fight.power > 0;
      if (t < 0.02) wave.position.copy(r.chest);
      if (wave.visible) {
        wave.scale.setScalar(1 + 22 * t);
        wave.material.opacity = 1 - t / 0.46;
      }
    });
    const num = 200 * (q + 1),
      buf = new Float32Array(num * 3),
      color = new Float32Array(num * 3),
      geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(buf, 3));
    geo.setAttribute("color", new T.BufferAttribute(color, 3));
    const parts = new T.Points(
      geo,
      new T.PointsMaterial({
        map: halo,
        size: 0.37,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    parts.frustumCulled = false;
    const seed = Array.from(
      { length: num },
      () => new V(rng() * 55 - 27, rng() * 22 - 6, rng() * 230 - 195),
    );
    let prev = 0;
    this.add(parts, undefined, (t) => {
      const dt = clamp(t - prev, 0, 0.05);
      prev = t;
      if (!r.ground && r.speed > 9) this.emit("jet", r.p);
      this.fx = this.fx.filter((a) => (a.ttl -= dt) > 0).slice(-num);
      for (let i = 0; i < num; i++) {
        const a = this.fx[i];
        if (a) {
          a.p.addScaledVector(a.v, dt).toArray(buf, i * 3);
          a.c.toArray(color, i * 3);
        } else {
          seed[i].toArray(buf, i * 3);
          buf[3 * i] += Math.sin(i + t);
          buf[3 * i + 1] += Math.sin(i + t * 0.75) * 2;
          color.set([1, 0.91, 0.45], i * 3);
        }
      }
      geo.attributes.position.needsUpdate =
        geo.attributes.color.needsUpdate = true;
    });
  }
  emit(kind: string, p: V) {
    const jet = kind === "jet";
    const c = new T.Color(
      ["damage", "break", "impact", "gem", "thunder"].includes(kind)
        ? 0xff8135
        : 0x4cffff,
    );
    for (let i = 0; i < (jet ? 2 : kind === "break" ? 72 : 18); i++) {
      const v = new V(
        Math.random() - 0.5,
        Math.random() - 0.3,
        Math.random() - 0.5,
      ).multiplyScalar(jet ? 1 : 14);
      this.fx.push({
        p: p.clone(),
        v,
        c,
        ttl: jet ? 0.22 : 0.2 + Math.random() * 0.48,
      });
    }
  }
  frame(g: Game, k: Keys, t: number, alpha: number) {
    const { r } = g,
      { camera, sun, settings } = this;
    this.hero.update(g, t, alpha);
    for (const fn of this.updates) fn(r.time);
    camera.follow(
      r,
      k,
      g.map.walls,
      t,
      alpha,
      settings.fov,
      settings.offset,
      settings.reduced,
      g.decks,
    );
    sun.target.position.copy(r.p);
    sun.position.copy(r.p).add(new V(24, 42, 17));
    if (!settings.reduced && (g.finale || g.intro)) {
      if (g.finale) {
        const a = g.finale * 0.62;
        camera.position
          .copy(r.p)
          .add(new V(Math.sin(a) * 8, 3, Math.cos(a) * 8));
        camera.lookAt(r.chest);
      } else {
        camera.fov += Math.sin((g.intro / 2.15) * Math.PI) * 1.8;
        camera.updateProjectionMatrix();
      }
    }
    this.renderer.render(this.scene, camera);
  }
}
