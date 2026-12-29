import { combatView } from "./effects";
import { skies } from "./sky";
import * as T from "three";
import { V, aim, flat, clamp, type Keys } from "../game/movement";
import { glow, halo, dispose } from "../art/mesh";
import { character } from "../art/runner";
import type { World } from "../art/world";
import { Journey } from "./journey";
import { cast } from "./citizens";
import { capital } from "./capital";

export class RealmView {
  scene = new T.Scene();
  sky = skies(this.scene);
  camera = new T.PerspectiveCamera(63, 1, 0.075, 1550);
  skyTint = new T.Color();
  sunTint = new T.Color();
  sun = new T.DirectionalLight(0xffdda7, 3.78);
  line = new T.Mesh(
    new T.CylinderGeometry(0.024, 0.024, 1, 7),
    new T.MeshBasicMaterial({ color: 0x86feff }),
  );
  shadow = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      color: 0x090b1b,
      transparent: true,
      map: halo,
      depthWrite: false,
      opacity: 0.88,
    }),
  );
  city: ReturnType<typeof capital>;
  residents: ReturnType<typeof cast>;
  effects: ReturnType<typeof combatView>;
  heroes: Awaited<ReturnType<typeof character>>[] = [];
  focus = new V();
  boom = 4.3;
  snap = true;
  relics: T.Group[] = [];
  marker = new T.Group();
  constructor(
    public g: Journey,
    public world: World,
  ) {
    const { scene, sun } = this;
    scene.background = world.sky;
    scene.backgroundRotation.y = -0.86;
    scene.fog = new T.FogExp2(0xabbcde, 0.00271);
    sun.castShadow = true;
    sun.shadow.normalBias = 0.035;
    sun.shadow.bias = -0.00021;
    const size = [512, 1024, 2048, 3072][world.settings.quality];
    sun.shadow.mapSize.set(size, size);
    Object.assign(sun.shadow.camera, {
      left: -39,
      right: 39,
      top: 39,
      bottom: -39,
      near: 0.1,
      far: 300,
    });
    scene.add(
      sun,
      sun.target,
      new T.HemisphereLight(0xf4f4ff, 0x9a86c8, 1.55),
      this.line,
      this.shadow,
    );
    const edge = new T.DirectionalLight(0xffdfaf, 1.65);
    edge.position.set(-0.5, 0.24, -1);
    scene.add(edge);
    this.city = capital(g.map, scene);
    this.residents = cast(scene);
    this.effects = combatView(g, world, scene);
    function seal() {
      const o = new T.Group();
      const jewel = new T.Mesh(
        new T.OctahedronGeometry(0.58),
        new T.MeshStandardMaterial({
          color: 0xffce71,
          emissive: 0xff800d,
          emissiveIntensity: 0.64,
          metalness: 0.45,
        }),
      );
      jewel.scale.y = 1.65;
      const ring = new T.Mesh(
        new T.TorusGeometry(1.19, 0.033, 6, 40),
        new T.MeshBasicMaterial({ color: 0xffe394 }),
      );
      o.add(jewel, ring, glow(0xffb83e, 4));
      scene.add(o);
      return o;
    }
    this.relics = Array.from({ length: 5 }, seal);
    this.marker = seal();
    this.marker.scale.setScalar(1.5);
  }
  async init() {
    this.heroes = await Promise.all([character(), character(true)]);
    for (const h of this.heroes) this.scene.add(h.scene);
  }
  dispose() {
    for (const o of this.heroes) this.scene.remove(o.scene);
    this.scene.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    this.city.dispose();
    dispose(this.scene);
    this.sun.shadow.dispose();
    for (const o of this.heroes) dispose(o.scene);
  }
  draw(k: Keys, delta: number, alpha: number, preview = false) {
    const { world, g, camera: c, sun, scene } = this,
      { r } = g,
      t = g.cityTime;
    const h = this.heroes[g.data.hero];
    this.heroes.forEach((o) => (o.scene.visible = h === o));
    h.update(g, delta, alpha);
    h.joints.blade.visible = g.fight.slash > 0;
    this.effects(preview);
    if (!r.glide)
      for (const s of ["R", "L"]) h.joints["wing" + s].visible = false;
    const p = h.scene.position;
    if (r.wall > 0.02 && !r.ground && !r.rope) {
      for (const sign of [-1, 1]) {
        const s = sign > 0 ? "R" : "L",
          phase = Math.sin(t * 12) * sign;
        h.joints["arm" + s].rotation.x = 2.27 + 0.57 * phase;
        h.joints["arm" + s].rotation.z = sign * 0.24;
        h.joints["thigh" + s].rotation.x = 1.17 - 0.64 * phase;
        h.joints["shin" + s].rotation.x = -1.1 + 0.55 * phase;
      }
      h.joints.hips.rotation.x = -0.1;
    }
    if (
      r.launch > 0 &&
      !r.rope &&
      !r.ground &&
      !g.dive &&
      !r.glide &&
      !world.settings.reduced
    ) {
      const u = 1 - r.launch / 0.43;
      h.joints.hips.rotation.z = Math.PI * 2 * u * u * (3 - 2 * u);
      h.joints.thighL.rotation.x = 0.4 + Math.sin(u * Math.PI) * 1.14;
    } else if (h.joints.hips.rotation.z > Math.PI)
      h.joints.hips.rotation.z -= Math.PI * 2;
    if (g.dive) {
      h.joints.hips.rotation.x = -1.93;
      h.joints.head.rotation.x = 0.58;
    }
    if (r.rope) {
      const arm = h.joints.armR,
        hand = h.joints.foreR;
      const local = arm
        .parent!.worldToLocal(r.rope.clone())
        .sub(arm.position)
        .normalize();
      arm.quaternion.setFromUnitVectors(new V(0, -1, 0), local);
      hand.rotation.x = 0.14;
      const from = hand.localToWorld(new V(0, -0.29, 0)),
        v = r.rope.clone().sub(from);
      this.line.position.lerpVectors(from, r.rope, 0.5);
      this.line.scale.y = v.length();
      this.line.quaternion.setFromUnitVectors(new V(0, 1, 0), v.normalize());
    }
    this.sky(g, t, h.joints, world.settings.reduced || preview);
    this.line.visible = !!r.rope;
    this.residents(g.active);
    this.city.update(t, p);
    const d = g.district;
    const blend = this.snap ? 1 : 1 - Math.exp(-delta * 1.8);
    // Sky light changes continuously when a bridge crosses a district line.
    this.skyTint.set(
      [
        0xa7cce0, 0xafb0df, 0xe5b99b, 0x9ccdc5, 0xabbcde, 0xe7b38d, 0x9285bd,
        0xc29599, 0xe6afc3,
      ][d.id],
    );
    this.sunTint.set(
      [
        0xe0faff, 0xffddf3, 0xffaf61, 0xffeab5, 0xffdda7, 0xffbd69, 0xe1b3fc,
        0xff8960, 0xffbeb8,
      ][d.id],
    );
    scene.fog!.color.lerp(this.skyTint, blend);
    sun.color.lerp(this.sunTint, blend);
    scene.backgroundIntensity +=
      (([0, 1, 6, 7].includes(d.id) ? 0.54 : 1) - scene.backgroundIntensity) *
      blend;
    sun.intensity += ((d.id === 6 ? 1.78 : 3.78) - sun.intensity) * blend;
    this.relics.forEach((o, i) => {
      o.visible =
        !(i === 4 && d.id === g.data.delivery) &&
        !g.data.seals.includes(d.id * 5 + i);
      o.position.copy(d.seals[i]);
      o.position.y += Math.sin(2.2 * t + i) * 0.21;
      o.rotation.y = t * 1.78;
    });
    this.marker.visible = g.data.delivery >= 0;
    if (this.marker.visible) {
      this.marker.position.copy(g.target!);
      this.marker.rotation.y = t * 1.3;
    }
    const q = world.settings,
      velocity = r.speed,
      air = !r.ground;
    const offset = flat(k.yaw + Math.PI / 2).multiplyScalar(
      preview ? 0 : q.offset * 0.94,
    );
    const target = p
      .clone()
      .add(new V(0, 1.41, 0))
      .add(offset);
    if (this.snap || target.distanceToSquared(this.focus) > 144)
      this.focus.copy(target);
    this.focus.lerp(target, 1 - Math.exp(-delta * 22));
    const zoom = air
      ? Math.min(5.4, velocity * 0.122 + Math.abs(r.v.y) * 0.05)
      : 0;
    const boom = preview ? 3.05 : 4.45 + zoom;
    this.boom +=
      (boom - this.boom) * (this.snap ? 1 : 1 - Math.exp(-delta * 4.8));
    const pitch = preview
      ? -0.082
      : clamp(
          k.pitch + (q.reduced ? 0 : clamp(r.v.y * 0.006, -0.34, 0.11)),
          -1.36,
          1.1,
        );
    const direction = aim({ ...k, pitch });
    if (preview) {
      h.scene.rotation.y = 2.63 + Math.sin(t * 0.58) * 0.36;
      this.focus.copy(p).add(new V(0, 0.94, 0));
    }
    const shoulder = r.chest,
      across = this.focus.clone().sub(shoulder),
      gap = r.physics.clearance(shoulder, this.focus);
    const origin =
      gap < across.length()
        ? shoulder.addScaledVector(
            across.normalize(),
            Math.max(0.02, gap - 0.1),
          )
        : this.focus;
    const end = origin.clone().addScaledVector(direction, -this.boom);
    const clear = r.physics.clearance(origin, end);
    c.position
      .copy(origin)
      .addScaledVector(
        direction,
        -Math.max(0.16, Math.min(this.boom, clear - 0.29)),
      );
    h.scene.visible = clear > 0.85;
    c.lookAt(origin);
    if (!q.reduced && !preview) c.rotateZ(-r.bank * (air ? 0.09 : 0.021));
    c.aspect = innerWidth / innerHeight;
    if (preview)
      c.setViewOffset(
        innerWidth,
        innerHeight,
        -innerWidth * 0.18,
        0,
        innerWidth,
        innerHeight,
      );
    else if (c.view?.enabled) c.clearViewOffset();
    const desired = preview
      ? 42
      : q.fov + (q.reduced ? 0 : Math.min(15, velocity * 0.42));
    c.fov += (desired - c.fov) * (this.snap ? 1 : 1 - Math.exp(-delta * 5));
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.snap = false;
    sun.target.position.copy(p);
    sun.position.copy(p).add(new V(66, 109, 47));
    const start = p.clone().add(new V(0, 0.37, 0));
    const hit = r.physics.clearance(start, start.clone().add(new V(0, -73, 0)));
    this.shadow.visible = hit < 72;
    this.shadow.position.copy(start);
    this.shadow.position.y += 0.084 - hit;
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.scale.setScalar(2.72 + hit * 0.19);
    this.shadow.material.opacity = 0.85 / (1 + hit * 0.14);
    const renderer = world.renderer;
    renderer.shadowMap.enabled = q.quality > 0;
    renderer.render(scene, c);
  }
}
