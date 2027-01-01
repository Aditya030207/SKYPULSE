import { aerial } from "./aerial";
import { wayfinder } from "./beacon";
import { wake } from "./wake";
import { REALISM_CONFIG as cfg } from "../realism";
import { Skyline } from "./reflection";
import { Atmosphere } from "../art/film";
import { Portrait } from "./portrait";
import { slipstream, tether } from "./slipstream";
import { combatView } from "./effects";
import { skies } from "./sky";
import * as T from "three";
import { V, aim, flat, clamp, type Keys } from "../game/movement";
import { glow, halo, dispose } from "../art/mesh";
import { character } from "../art/runner";
import type { World } from "../art/world";
import { Journey } from "./journey";
import { cast } from "./citizens";
import { avenue } from "./avenue";
import { capital } from "./capital";

const { camera: C, atmosphere: A, motion: M } = cfg;
export class RealmView {
  private probe: Skyline;
  private roll = 0;
  private contact = new V();
  private probeStart = new V();
  private probeEnd = new V();
  private probeHead = new V();
  private sunlight = new V().fromArray(A.sunDirection);
  scene = new T.Scene();
  portrait = new Portrait();
  film = new Atmosphere();
  beacon = wayfinder(this.scene);
  street = avenue(this.scene);
  sky = skies(this.scene);
  wake = wake(this.scene);
  camera = new T.PerspectiveCamera(63, 1, 0.075, 1550);
  skyTint = new T.Color();
  sunTint = new T.Color();
  rim = new T.DirectionalLight(0xffe5c4, 1.85);
  fill = new T.HemisphereLight(0xd7eaff, 0xb38274, 1.39);
  sun = new T.DirectionalLight(0xffdda7, 3.78);
  line = tether(this.scene);
  streaks = slipstream(this.scene);
  fallTilt = 0;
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
  aerial: ReturnType<typeof aerial>;
  city: ReturnType<typeof capital>;
  residents!: ReturnType<typeof cast>;
  effects: ReturnType<typeof combatView>;
  heroes: Awaited<ReturnType<typeof character>>[] = [];
  focus = new V();
  boom = 4.3;
  private lensDistance = 0;
  private pinned = false;
  private obscured = false;
  framing = 0;
  snap = true;
  relics: T.Group[] = [];
  marker = new T.Group();
  constructor(
    public g: Journey,
    public world: World,
  ) {
    const { scene, sun } = this;
    this.probe = new Skyline(world.sky);
    scene.background = world.sky;
    scene.backgroundRotation.y = -0.86;
    scene.fog = new T.FogExp2(0xabbcde, A.fogDensity);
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
    scene.add(sun, sun.target, this.fill, this.shadow);
    const edge = this.rim;
    edge.position.set(-0.5, 0.44, 1);
    scene.add(edge);
    this.aerial = aerial(g, world, scene);
    this.city = capital(g.map, scene);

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
    this.heroes = await Promise.all([
      character(false, this.world.sky),
      character(true, this.world.sky),
    ]);
    this.residents = cast(
      this.scene,
      this.heroes.map((h) => h.joints.headShell),
    );
    for (const h of this.heroes) this.scene.add(h.scene);
  }
  dispose() {
    for (const o of this.heroes) this.scene.remove(o.scene);
    this.scene.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    this.portrait.dispose();
    this.film.dispose();
    this.probe.dispose();
    this.city.dispose();
    this.street.dispose();
    for (const h of this.heroes)
      h.joints.headShell.traverse((obj) => {
        if (obj instanceof T.Mesh && obj.material.name === "complexion")
          obj.material.map?.dispose();
      });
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

    if (preview) {
      h.previewWind();
      this.portrait.render(
        world.renderer,
        h,
        t,
        delta,
        !!g.data.hero,
        world.settings.reduced,
        this.film,
        world.settings.quality,
      );
      this.snap = true;
      return;
    }
    if (this.snap) h.scene.rotation.y = -r.facing;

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
      const u = 1 - r.launch / cfg.rope.launchTime;
      h.joints.hips.rotation.z = Math.PI * 2 * u * u * (3 - 2 * u);
      h.joints.thighL.rotation.x = 0.4 + Math.sin(u * Math.PI) * 1.14;
    } else if (h.joints.hips.rotation.z > Math.PI)
      h.joints.hips.rotation.z -= Math.PI * 2;
    const falling =
      !g.death &&
      !r.rope &&
      !r.glide &&
      !r.wall &&
      !r.ground &&
      !g.mantle.active;
    const plunge = falling ? clamp((-r.v.y - 6) / (g.dive ? 18 : 42), 0, 1) : 0;
    if (plunge > 0) {
      const j = h.joints;
      j.hips.rotation.x = -0.23 - plunge * (g.dive ? M.divePitch - 0.23 : 1.13);
      j.head.rotation.x = 0.13 + plunge * 0.42;
      for (const sign of [-1, 1]) {
        const part = sign === 1 ? "R" : "L";
        j["arm" + part].rotation.z = sign * (g.dive ? 0.36 : 1.49);
        j["arm" + part].rotation.x = -0.42;
        j["fore" + part].rotation.x = 0.34;
        j["thigh" + part].rotation.x = sign * 0.2;
        j["shin" + part].rotation.x = -0.28 - 0.19 * sign;
      }
    }
    if (g.mantle.active) {
      const j = h.joints,
        lift = Math.sin(Math.PI * g.mantle.progress);
      j.hips.rotation.x = -M.vaultLean * lift;
      j.armL.rotation.x = j.armR.rotation.x =
        M.vaultReach * (1 - g.mantle.progress);
      j.thighR.rotation.x = M.vaultKnee * lift;
      j.shinR.rotation.x = -M.vaultKnee * lift;
    }
    // Continue the head-first dive through the shoulders. Wrap the hip
    // angle so the regular pose blend never plays a reverse somersault.
    if (g.roll && !world.settings.reduced) {
      const j = h.joints,
        u = 1 - g.roll / M.rollDuration;
      const tuck = 1 - T.MathUtils.smoothstep(u, M.unfoldAt, 1);
      const pitch = -T.MathUtils.lerp(M.divePitch, 2 * Math.PI, u * (2 - u));
      j.hips.rotation.set(Math.atan2(Math.sin(pitch), Math.cos(pitch)), 0, 0);
      // Keep the lowest support point on the swept floor. This only
      // adjusts the rendered skeleton, never the physics capsule.
      j.chest.rotation.set(-M.tuckSpine * tuck, 0, 0);
      j.head.rotation.set(-M.tuckSpine * tuck, 0, 0);
      const height = (key: string, y = 0, z = 0) =>
        j[key].localToWorld(this.contact.set(0, y, z)).y;
      let low = Math.min(
        height("hips") - M.hipRadius,
        height("head", M.headRadius) - M.headRadius,
      );
      for (const side of ["L", "R"]) {
        j["thigh" + side].rotation.set(M.tuckHip * tuck, 0, 0);
        j["shin" + side].rotation.set(-M.tuckKnee * tuck, 0, 0);
        j["arm" + side].rotation.set(M.tuckShoulder * tuck, 0, 0);
        j["fore" + side].rotation.set(M.tuckElbow * tuck, 0, 0);
        low = Math.min(
          low,
          height("foot" + side) - M.bootHeight,
          height("arm" + side) - M.shoulderRadius,
          height("fore" + side) - M.elbowRadius,
          height("fore" + side, -0.29) - M.handRadius,
          height("shin" + side) - M.elbowRadius,
        );
      }
      j.hips.position.y += p.y - low;
    }
    const grip = g.hookSide > 0 ? "R" : "L",
      free = grip === "R" ? "L" : "R";
    if (r.rope) {
      const j = h.joints,
        arm = j["arm" + grip],
        hand = j["fore" + grip];
      const weight = clamp((g.shotAge - g.shotTime) * 5, 0, 1);
      const rise = clamp(r.v.y / 30, -1, 1);
      const extension = clamp(g.speed / 45, 0, 1);
      j.hips.rotation.x = -0.34 - weight * (0.38 * extension - 0.36 * rise);
      j.chest.rotation.y = -g.hookSide * (0.22 + 0.11 * weight);
      j.head.rotation.x = -j.hips.rotation.x * 0.72;
      const local = arm
        .parent!.worldToLocal(r.rope.clone())
        .sub(arm.position)
        .normalize();
      arm.quaternion.setFromUnitVectors(new V(0, -1, 0), local);
      hand.rotation.set(0.08, 0, 0);
      j["thigh" + free].rotation.x = 0.23 + weight * (rise * 0.84 + 0.22);
      j["shin" + free].rotation.x = -0.49 - weight * (0.64 + rise * 0.34);
      j["thigh" + grip].rotation.x = -0.17 - 0.26 * extension;
      j["shin" + grip].rotation.x = -0.56 + 0.21 * extension;
      j["arm" + free].rotation.set(
        -0.37 * extension,
        0,
        -g.hookSide * (0.71 + 0.39 * rise) + r.bank * 0.54,
      );
      j["fore" + free].rotation.x = 0.44 + 0.28 * rise;
    }
    h.perform(g, delta, world.settings.reduced);
    // The upper body can lean beyond the capsule on a fast wall entry.
    // Correct the render pose in local space, never teleport the Jolt body.
    if (!g.death) {
      const centre = this.contact.copy(p);
      centre.y += 1.12;
      const head = h.joints.head.getWorldPosition(this.probeHead);
      const clearance = cfg.parkour.headClearance;
      // Probe the silhouette too. The centre ray alone misses glancing contact
      // when the animation leads the capsule by a frame during a vault.
      const length = head.distanceTo(centre);
      let fraction = 1;
      // Keep all rays parallel so the shortest clear fraction describes
      // the same translation of the head, even on nearly parallel walls.
      for (let i = 0; i < 7 && length > 0; i++) {
        const start = this.probeStart.copy(centre),
          end = this.probeEnd.copy(head);
        if (i < 6) {
          const axis = i >> 1,
            margin = i % 2 ? clearance : -clearance;
          start.setComponent(axis, start.getComponent(axis) + margin);
          end.setComponent(axis, end.getComponent(axis) + margin);
        }
        fraction = Math.min(fraction, r.physics.clearance(start, end) / length);
      }
      if (fraction < 1) {
        const joint = h.joints.hips;
        const offset = head
          .sub(centre)
          .multiplyScalar(fraction - 1)
          .applyQuaternion(
            joint.parent!.getWorldQuaternion(new T.Quaternion()).invert(),
          );
        joint.position.add(offset);
      }
    }
    this.sky(g, t, h.joints, world.settings.reduced || preview);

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
    this.city.reflect(
      this.probe.texture(
        world.renderer,
        d,
        world.settings.quality,
        this.sunTint,
        scene.backgroundRotation.y,
      ),
    );
    const altitude = T.MathUtils.smoothstep(p.y, 0, A.altitude);
    if (scene.fog instanceof T.FogExp2)
      scene.fog.density =
        A.fogDensity * T.MathUtils.lerp(1, A.highFogScale, altitude);
    scene.fog!.color.lerp(this.skyTint, blend);
    sun.color.lerp(this.sunTint, blend);
    this.rim.color.lerp(this.sunTint, blend);
    this.fill.color.lerp(this.skyTint, blend);
    const twilight = [0, 1, 6, 7].includes(d.id);
    this.rim.intensity +=
      ((twilight ? 0.93 : 1.81) - this.rim.intensity) * blend;
    this.fill.intensity +=
      ((twilight ? 1.25 : 1.63) - this.fill.intensity) * blend;
    scene.backgroundIntensity +=
      ((twilight ? 0.31 : 0.94) - scene.backgroundIntensity) * blend;
    sun.intensity += ((d.id === 6 ? 2.1 : 4.55) - sun.intensity) * blend;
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
      velocity = g.speed,
      air = !r.ground;
    const offset = flat(k.yaw + Math.PI / 2).multiplyScalar(
      preview ? 0 : q.offset * 0.94,
    );
    const collapse =
      g.death && !q.reduced
        ? clamp((g.fallDuration - g.death) * 1.38, 0, 1)
        : 0;
    const target = p
      .clone()
      .add(new V(0, 1.41 - collapse * 0.78, 0))
      .add(offset);
    if (!q.reduced && g.compression > 0) {
      const phase = (1 - r.land / M.landTime) * Math.PI * 2 * M.shakeCycles;
      target.y -= g.compression * (M.dip + M.shake * Math.sin(phase));
    }
    if (this.snap || target.distanceToSquared(this.focus) > 144)
      this.focus.copy(target);
    this.focus.lerp(
      target,
      1 - Math.exp(-delta * (22 + Math.min(42, velocity * 0.68))),
    );
    const zoom =
      air && !q.reduced
        ? Math.min(C.zoomLimit, velocity * C.speedZoom) - plunge * C.diveZoom
        : 0;
    const tilt = q.reduced
      ? 0
      : clamp(r.v.y * C.verticalTilt - plunge * C.plungeTilt, -0.92, 0.14);
    this.fallTilt +=
      (tilt - this.fallTilt) * (this.snap ? 1 : 1 - Math.exp(-delta * 9));
    this.framing +=
      (g.fight.framing - this.framing) *
      (this.snap ? 1 : 1 - Math.exp(-9 * delta));
    const boom = C.baseBoom + C.aimZoom * this.framing + zoom - collapse * 0.63;
    this.boom +=
      (boom - this.boom) *
      (this.snap ? 1 : 1 - Math.exp(-delta * C.boomResponse));
    const pitch = clamp(
      k.pitch + this.fallTilt - C.aimPitch * this.framing,
      -1.36,
      1.1,
    );
    const direction = aim({ ...k, pitch });
    const shoulder = r.chest.sub(r.p).add(p),
      across = this.focus.clone().sub(shoulder);
    const gap = r.physics.clearance(shoulder, this.focus);
    const origin =
      gap < across.length()
        ? shoulder
            .clone()
            .addScaledVector(across.normalize(), Math.max(0, gap - 0.38))
        : this.focus;
    const end = origin.clone().addScaledVector(direction, -this.boom);
    const clear = r.physics.clearance(origin, end);
    // The shop fronts extend beyond the Jolt walls. When backing into one
    // during a dash, raise the lens and look out from the runner's side.
    // Enter cover immediately, but require extra clearance before returning.
    // Sample both ends of the sightline at the same interpolated instant.
    this.pinned =
      !!g.fight.focus &&
      clear < (this.pinned && !this.snap ? C.unpinDistance : C.pinDistance);
    this.obscured =
      this.pinned ||
      clear < (this.obscured && !this.snap ? C.revealDistance : C.hideDistance);
    const pinned = this.pinned;
    if (pinned) {
      this.lensDistance = 0;
      c.position.copy(shoulder).y += 0.49;
      const to = g.fight.focus!.p.clone().sub(c.position).normalize();
      if (to.dot(direction) > 0.65) direction.lerp(to, 0.74).normalize();
      const ahead = c.position.clone().addScaledVector(direction, 0.82);
      const room = r.physics.clearance(c.position, ahead);
      c.position.addScaledVector(direction, Math.max(0, room - 0.19));
      c.lookAt(c.position.clone().add(direction));
    } else {
      const margin = g.fight.focus ? 0.76 : 0.29;
      const allowed = Math.max(0.16, Math.min(this.boom, clear - margin));
      this.lensDistance =
        this.snap || !this.lensDistance || allowed < this.lensDistance
          ? allowed
          : T.MathUtils.damp(
              this.lensDistance,
              allowed,
              C.obstructionRecovery,
              delta,
            );
      c.position.copy(origin).addScaledVector(direction, -this.lensDistance);
      c.lookAt(origin);
    }
    this.aerial(c.position);
    this.effects(
      preview,
      c.position,
      h.joints.blade,
      h.joints.foreR,
      this.snap,
    );
    h.scene.visible = !this.obscured;
    this.city.clearSightline(p, c.position);
    this.beacon(g, q.reduced ? 0 : t, c.position);
    this.street.update(d, q.reduced ? 0 : t, p, c.position);
    this.residents(g.active, q.reduced ? 0 : t, c.position, p);
    const wallSide = g.wallNormal.dot(flat(k.yaw + Math.PI / 2));
    const tiltRoll =
      -r.bank * (air ? C.airRoll : C.groundRoll) +
      (r.wall ? C.wallRoll * wallSide : 0) -
      (g.dive || r.rope ? C.turnRoll * r.bank : 0);
    this.roll =
      q.reduced || this.snap
        ? 0
        : T.MathUtils.damp(this.roll, tiltRoll, C.rollResponse, delta);
    c.rotateZ(this.roll);
    c.aspect = innerWidth / innerHeight;
    const desired =
      q.fov +
      (q.reduced
        ? 0
        : Math.min(C.maxFovBoost, velocity * C.fovScale) +
          (air
            ? Math.max(0, 1 - g.catchAge / C.kickDuration) * C.catchKick
            : 0));
    c.fov +=
      (desired - c.fov) *
      (this.snap ? 1 : 1 - Math.exp(-delta * C.fovResponse));
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.wake(g, h.joints, q.reduced);
    this.line(g, c, h.joints["fore" + grip], q.reduced);
    this.streaks(g, c, delta, q.reduced || preview);
    this.snap = false;
    sun.target.position.copy(p);
    sun.position.copy(p).add(this.sunlight);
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
    this.film.draw(
      renderer,
      scene,
      c,
      t,
      q.quality,
      q.reduced,
      d.id,
      sun.color.getHex(),
      sun,
      g.dive || r.glide || r.rope || r.launch ? velocity : 0,
    );
  }
}
