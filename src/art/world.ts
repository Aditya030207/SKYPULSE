import { atlas } from "./utopia";
import { leviathan } from "./leviathan";
import { patrol } from "./port";
import * as T from "three";
import { type Game } from "../game/game";
import { type Keys, V, clamp } from "../game/movement";
import { type options } from "../game/progress";
import { Chase } from "../game/camera";
import { character } from "./runner";
import { isle, horizon } from "./terrain";
import { bracket, terminal, landmark } from "./machines";
import { glow, ivory, cyan, gold, halo, Kit, dispose, rand, TAU } from "./mesh";

export function waterfall(w: number) {
  const geo = new T.PlaneGeometry(w, 48, 18, 20);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { t: { value: 0 } },
    vertexShader: `varying vec2 v; uniform float t;
    void main(){
      v=uv; vec3 p=position;
      float fall=1.-uv.y;
      p.z+=.093*sin(uv.x*19.+t*3.+uv.y*14.)+2.8*sqrt(fall);
      p.x+=fall*(.9*sin(uv.x*11.+t*.6)+2.*(uv.x-.5));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `varying vec2 v;uniform float t;
    void main(){
      float u=v.x+.012*sin(v.y*11.+t*1.5+v.x*8.);
      float s=sin(u*123.+sin(u*15.)+v.y*4.+t*1.5)*.21+sin(u*249.+v.y*3.+t*1.2)*.12;
      float droplets=sin(v.y*100.+t*21.+sin(u*71.)*12.)*.08;
      float edge=smoothstep(.0,.19,v.x)*smoothstep(.0,.19,1.-v.x);
      float fall=1.-v.y;
      float foam=pow(v.y,22.)+.28*pow(fall,2.);
      vec3 color=mix(vec3(.13,.53,.81),vec3(1.),clamp(.43+s+foam+droplets,0.,1.));
      gl_FragColor=vec4(color,edge*smoothstep(.0,.75,v.y)*(.84+s+droplets));
    }`,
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
  models!: Awaited<ReturnType<typeof atlas>>;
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
    [this.hero, this.models] = await Promise.all([
      character(false, this.sky),
      atlas(),
    ]);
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
      reg === 2 ? 0.012 : reg === 1 ? 0.0081 : 0.0063,
    );
    this.scene.backgroundIntensity =
      reg === 2 ? 0.21 : [1, 0.93, 0.86, 1.06, 0.81][s.slot];
    this.scene.backgroundRotation.y = -0.86 + s.slot * 0.56;
    if (s.slot && this.scene.fog instanceof T.FogExp2)
      this.scene.fog.color.lerp(
        new T.Color([0, 0x9ce8fa, 0xffc38e, 0xd2ebff, 0xf89cab][s.slot]),
        reg === 2 ? 0.1 : 0.32,
      );
    this.sun.color.set(reg === 2 ? 0xaa96ff : reg === 1 ? 0xffc287 : 0xffedc5);
    if (s.slot && reg !== 2)
      this.sun.color.lerp(
        new T.Color([0, 0xffffdc, 0xffad62, 0xffefc6, 0xff9553][s.slot]),
        0.46,
      );
    const far = horizon(reg, g.key);
    if (reg === 0 || reg === 3) {
      const city = this.models.city();
      const side = g.key % 3 === 1 ? -1 : 1;
      city.scale.x = side;
      const pos = new V(68 * side, reg === 0 ? 4 : 12, -110 - s.slot * 8);
      this.add(city, pos);
      for (const [x, y, z, w] of [
        [-13, 0, 30, 7],
        [-5, 0, 32, 4],
        [2, 0, 32, 9],
        [14, 0, 29, 5],
        [-20, 6, 14, 6],
        [10, 10, 17, 8],
        [19, 10, 15, 5],
      ]) {
        const sheet = waterfall(w);
        this.add(
          sheet,
          pos.clone().add(new V(x * side, y - 23.68, z + 1.2)),
          (t) => (sheet.material.uniforms.t.value = t + x),
        );
      }
    }
    this.add(far, undefined, () => {
      far.position.y = g.finale * 6;
    });
    if (reg === 3) {
      if (!s.slot) {
        const monster = leviathan(g);
        this.add(monster.root, undefined, monster.update);
      }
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
        this.add(ring, new V(0, 21, g.decks[map.last].p.z - 54), (t) => {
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
      const land = isle(b, i, reg, map.last, q, g.key);
      this.add(land, b.p, (t) => {
        land.position.copy(b.p);
        land.visible = b.p.distanceTo(r.p) < (q === 0 ? 78 : 124);
      });
      if (reg === 0 || reg === 3) {
        const water = waterfall(b.w * 0.8);
        this.add(
          water,
          b.p.clone().add(new V(b.w * 0.32, -23.91, b.d + 0.44)),
          (t) => {
            water.position.y = b.p.y - 23.91;
            water.material.uniforms.t.value = t;
          },
        );
      }
    });
    for (const a of [...map.anchors, ...map.shipAnchors]) {
      const o = bracket();
      this.markers.set(a, o);
      this.add(o, a, (t) => {
        o.position.copy(a);
        o.rotation.z = t * 0.46;
        // Pull rings out of the camera when crossing the anchor.
        o.scale.setScalar(
          clamp((a.distanceTo(this.camera.position) - 1.2) / 5, 0.06, 1),
        );
      });
    }
    const extra = bracket();
    this.add(extra, undefined, (t) => {
      extra.visible = !!fight.anchor;
      if (fight.anchor) extra.position.copy(fight.anchor);
    });
    for (const [i, action] of g.route.tasks) {
      if (!action) continue;
      const device = landmark(action),
        b = g.decks[i];
      this.add(device, b.p, (t) => {
        device.position
          .copy(b.p)
          .add(new V(0, 2.9 + 0.15 * Math.sin(2 * t), -2.8));
        device.rotation.y = 0.4 * Math.sin(t);
        const lit = g.has("task" + i);
        device.rotation.z = lit ? 0.16 * Math.sin(t * 5) : 0;
        device.children[1].visible = lit || g.objective[0] === i;
        device.scale.setScalar(lit ? 0.72 : 1);
      });
    }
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
      beam.visible = !g.track && r.p.distanceTo(g.goal) > 6;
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
        gem.position.copy(p);
        gem.rotation.y = 2 * t;
        gem.position.y = p.y + 0.24 * Math.sin(t * 2);
        gem.visible = !s.loot.includes(g.key + "-" + i);
      });
    });
    for (const m of map.mobs) {
      const { obj, animate } = this.models.enemy(m);
      const guide = new T.Mesh(
        new T.CylinderGeometry(0.018, 0.036, 1, 5),
        new T.MeshBasicMaterial({
          color: 0xff8023,
          transparent: true,
          opacity: 0.68,
          depthWrite: false,
        }),
      );
      this.add(guide, undefined, () => {
        guide.visible = !!(
          m.active &&
          m.hp &&
          g.trial < 0 &&
          m.phase === "alert"
        );
        if (!guide.visible) return;
        const delta = m.mark.clone().sub(m.p);
        guide.position.lerpVectors(m.p, m.mark, 0.5);
        guide.scale.y = delta.length();
        guide.quaternion.setFromUnitVectors(new V(0, 1, 0), delta.normalize());
      });
      this.add(obj, m.p, (t) => {
        obj.visible = m.active && m.hp > 0 && g.trial < 0;
        if (obj.visible) animate(t, r.chest);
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
      const history: { p: V; time: number }[] = [];
      trail.frustumCulled = false;
      this.add(trail, undefined, (time) => {
        const boot = this.hero.scene
          .getObjectByName("shin" + side)!
          .localToWorld(new V(0, -0.4, 0.1));
        if (history.length && (history[0].p.distanceTo(boot) > 3 || r.ground))
          history.length = 0;
        history.unshift({ p: boot, time });
        history.length = Math.min(count, history.length);
        const right = new V(1, 0, 0).applyQuaternion(this.camera.quaternion);
        for (let i = 0; i < count; i++) {
          const sample = history[Math.min(i, history.length - 1)],
            a = sample.p;
          const age = Math.max((time - sample.time) / 0.204, i / count);
          const clearance = clamp(
            (a.distanceTo(this.camera.position) - 1.4) / 2.1,
            0,
            1,
          );
          const w =
            Math.max(0, 1 - age) * clearance * (r.dash > 0.3 ? 0.093 : 0.044);
          points.set(
            [
              a.x - w * right.x,
              a.y - w * right.y,
              a.z - w * right.z,
              a.x + w * right.x,
              a.y + w * right.y,
              a.z + w * right.z,
            ],
            i * 6,
          );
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
    const footprint = new T.Mesh(
      new T.RingGeometry(0.54, 0.61, 36),
      new T.MeshBasicMaterial({
        color: cyan,
        transparent: true,
        opacity: 0.83,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    footprint.rotation.x = -Math.PI / 2;
    this.add(footprint);
    this.add(shadow, undefined, () => {
      const from = r.p.clone().add(new V(0, 0.18, 0));
      const distance = r.physics.clearance(
        from,
        from.clone().setY(from.y - 20),
      );
      const height = Math.max(0, distance - 0.18);
      shadow.visible = distance < 20;
      shadow.position.copy(from).y += 0.125 - distance;
      shadow.material.opacity = 0.9 / (1 + 0.28 * height);
      shadow.scale.setScalar(1 + Math.min(height * 0.12, 0.65));
      footprint.visible =
        shadow.visible && !r.ground && height > 0.32 && r.v.y <= 0;
      footprint.position.copy(shadow.position);
      footprint.scale.setScalar(1 + Math.min(0.65, height * 0.06));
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
      const streak = new T.Mesh(
        new T.CapsuleGeometry(0.058, 0.55, 3, 6),
        new T.MeshBasicMaterial({ color: 0xff9c44 }),
      );
      const aura = glow(cyan, 1);
      streak.add(aura);
      this.add(streak, undefined, () => {
        const b = fight.bolts[i];
        streak.visible = !!b;
        if (!b) return;
        streak.position.copy(b.p);
        streak.quaternion.setFromUnitVectors(
          new V(0, 1, 0),
          b.v.clone().normalize(),
        );
        const fade = clamp(
          (b.p.distanceTo(this.camera.position) - 0.42) / 2,
          0,
          1,
        );
        streak.scale.setScalar((b.bad ? 1.46 : 1.05) * fade);
        streak.material.color.set(b.bad ? 0xff9c38 : 0xdaffff);
        aura.material.color.set(b.bad ? 0xff2e05 : cyan);
        aura.scale.setScalar(b.bad ? 1.25 : 0.94);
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
    camera.follow(
      r,
      k,
      t,
      alpha,
      settings.fov,
      settings.offset,
      settings.reduced,
    );
    for (const fn of this.updates) fn(r.time);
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
