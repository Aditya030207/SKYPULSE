import { Matrix4, Quaternion, Object3D, Vector3 as V, MathUtils } from "three";
import { REALISM_CONFIG as cfg, on } from "../realism";
import { clamp } from "../game/movement";
import { run, leap, kick, flip, vault } from "./captures";
import {
  foot,
  soleRotation,
  reach,
  rad,
  ease,
  mix,
  Transitions,
  type Rig,
} from "./kinematics";
import type { Journey } from "./journey";
const a = cfg.animation,
  pi = Math.PI,
  tau = pi * 2;
const sideNames = ["L", "R"];
const cycle = (u: number) => u - Math.floor(u);
const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
const sat = (u: number) => clamp(u, 0, 1);
function sample(clip: number[][], t: number, index: number, loop = false) {
  const f = loop ? cycle(t) * clip.length : sat(t) * (clip.length - 1);
  const i = Math.floor(f),
    p = clip[i][index],
    q = clip[(i + 1) % clip.length][index];
  return loop ? mix(p, q, f - i) : p + wrap(q - p) * (f - i);
}
export function stride(speed: number) {
  const sprint = on(6) ? ease(speed, a.runSpeed, a.sprintSpeed) : 0;
  const length = Math.max(
    mix(a.stride, a.sprintStride, sprint),
    on(6) ? speed / a.maxCadence : 0,
  );
  return {
    sprint,
    length,
    stance:
      mix(a.stance * a.stride, a.sprintStance * a.sprintStride, sprint) /
      length,
  };
}
export function bank(speed: number, curvature: number) {
  return clamp(
    Math.atan((speed * speed * curvature) / a.leanGravity),
    -a.maxLean,
    a.maxLean,
  );
}
export function drive(u: number, delay: number) {
  const x = u - delay;
  return (
    ease(x, 0, a.windup) -
    ease(x, a.windup, a.contact) * 2 +
    ease(x, a.contact, 1)
  );
}
class Contact {
  spot = new V();
  active = false;

  correction = new V();
  last = new V();
  started = false;
  reset() {
    this.active = false;
    this.correction.setScalar(0);
    this.started = false;
  }
}
function airborne(j: Rig, clip: number[][], time: number, w: number) {
  const angle = (p: Object3D, n: number) => {
    p.rotation.x += wrap(n - p.rotation.x) * w;
  };
  const trunk = sample(clip, time, 0);
  angle(j.hips, trunk);
  angle(j.chest, 0);
  angle(j.head, -trunk * 0.27);
  for (const [i, s] of sideNames.entries()) {
    const value = (n: number) => sample(clip, time, i * 4 + n);
    angle(j["thigh" + s], value(1) - trunk);
    angle(j["shin" + s], clamp(value(2), -2.63, 0));
    angle(j["arm" + s], value(3) - trunk);
    angle(j["fore" + s], clamp(value(4), 0, 2.49));
  }
}
export function performanceLayer(scene: Object3D, j: Rig) {
  const prev = new V(),
    forward = new V(),
    right = new V(),
    anchor = new V(),
    tip = new V();
  const feet = [new Contact(), new Contact()],
    hands = [new Contact(), new Contact()];
  const transitions = new Transitions(),
    exit = [new V(), new V()];
  let unwind = 0,
    elapsed = 0;
  const guard = ["armL", "armR", "foreL", "foreR", "hips", "chest"].map(
    (key) => ({ node: j[key], last: new Quaternion() }),
  );
  const stable = [
    "hips",
    "chest",
    "head",
    "armL",
    "armR",
    "foreL",
    "foreR",
  ].map((key) => ({
    node: j[key],
    last: new Quaternion(),
    arm: /arm|fore/.test(key),
  }));
  const waistHistory = new V();
  const legs = ["thighL", "thighR", "shinL", "shinR"].map((key) => ({
    node: j[key],
    last: new Quaternion(),
  }));
  let contactBlend = 0;
  let fresh = true;
  const saved = Object.entries(j)
    .filter(([name]) =>
      /^(hips|chest|head|blade|(?:thigh|shin|foot|arm|fore)[LR])$/.test(name),
    )
    .map(([, o]) => ({ o, r: o.rotation.clone(), p: o.position.clone() }));
  let restore = false;
  function base() {
    if (!restore) return;
    for (const { o, r, p } of saved) {
      o.rotation.copy(r);
      o.position.copy(p);
    }
    restore = false;
  }
  let phase = 0,
    trip = -1,
    lastYaw = 0,
    lean = 0,
    mode = "",
    grounded = false;
  function reset() {
    trip = -1;
    fresh = true;
    contactBlend = 0;
    phase = lean = unwind = 0;
    grounded = false;
    mode = "";
    transitions.reset();
    for (const f of [...feet, ...hands]) f.reset();
  }
  function solveStep(
    i: number,
    floor: V,
    yaw: number,
    speed: number,
    normal?: V,
  ) {
    const s = sideNames[i],
      sign = i ? 1 : -1,
      f = feet[i];
    const { length, stance, sprint } = stride(speed);
    const u = cycle(phase + i * 0.5);
    const stanceTime = sat(u / stance),
      flight = sat((u - stance) / (1 - stance));
    const frame =
      u <= stance ? a.stance * stanceTime : a.stance + (1 - a.stance) * flight;
    // Use a smooth lead-in, then keep the heel on the captured swing curve.
    const planted = u <= stance;
    const ankle = j["foot" + s];
    const pitch =
      -a.heelRoll *
      (planted ? ease(stanceTime, 0.47, 1) : 1 - ease(flight, 0, 0.82));
    const lift = planted
      ? 0
      : Math.max(0, sample(run, frame, 2, true)) * (1 + sprint * 0.3);
    const toe = sample(run, frame, 1, true);
    const forwardStep = toe * (1 + 0.2 * sprint) + a.footReach * (1 - sprint);
    const spacing = sign * a.ankleSpacing;
    const aim = tip
      .copy(floor)
      .addScaledVector(right, spacing)
      .addScaledVector(forward, forwardStep);
    if (normal) aim.addScaledVector(normal, planted ? 0 : a.wallGap);
    else aim.y += lift;
    const reachOffset =
      length * stance * 0.5 +
      a.footReach * (1 - sprint) -
      Math.abs(lean) * a.bendReach;
    if (on(2) || normal) {
      if (!planted || !f.active) {
        const travel = planted ? -u : Math.min(a.prePlantLead, 1 - u);
        anchor
          .copy(floor)
          .addScaledVector(right, spacing)
          .addScaledVector(forward, reachOffset + travel * length);
        if (!planted) {
          const lead = ease(flight, 1 - a.prePlant, 1);
          aim
            .addScaledVector(f.correction, 1 - ease(flight, 0, a.postPlant))
            .lerp(anchor, lead);
        } else f.spot.copy(anchor);
      }
      if (planted) {
        f.correction.subVectors(f.spot, aim);
        aim.copy(f.spot);
      }
    }
    f.active = planted;
    ankle.userData.planted = planted && (on(2) || !!normal);
    const q = soleRotation(yaw, pitch);
    if (normal) {
      q.setFromRotationMatrix(
        new Matrix4().makeBasis(right, normal, forward.clone().negate()),
      );
    }
    // Limit local swing speed as the shin folds. Never soften a planted foot.
    const offset = new V(0, -a.sole, -a.ball).applyQuaternion(q);
    const relative = aim.clone().sub(floor).sub(offset);
    if (f.started && !planted && !normal && elapsed > 0) {
      const limit = a.swingLimit * elapsed * (1 + sprint);
      const step = relative.distanceTo(f.last);
      if (step > limit) {
        relative.lerp(f.last, 1 - limit / step);
        aim.copy(floor).add(relative).add(offset);
        aim.y = Math.max(aim.y, floor.y);
      }
    }
    f.started = true;
    f.last.copy(relative);
    foot(j, s, aim, q, forward);
  }
  return {
    base,
    // Keep view overrides (grapple, dive and release spin) out of the next
    // frame's base animation, including in reduced-motion mode.
    capture() {
      for (const { o, r, p } of saved) {
        r.copy(o.rotation);
        p.copy(o.position);
      }
      restore = true;
    },
    perform: (
      g: Journey,
      dt: number,
      reduced: boolean,
      secondary?: () => void,
    ) => {
      const { r, fight } = g,
        p = scene.position;
      for (const s of sideNames) j["foot" + s].userData.planted = false;
      if (reduced || !a.enabled.some(Boolean)) {
        reset();
        secondary?.();
        return;
      }
      const yaw = scene.rotation.y;
      if (g.trip !== trip || p.distanceToSquared(prev) > 9) {
        reset();
        trip = g.trip;
        prev.copy(p);
        lastYaw = yaw;
      }
      const distance = Math.hypot(p.x - prev.x, p.z - prev.z),
        speed = r.speed;
      const ground = !!r.ground;
      const { sprint, length } = stride(speed);
      const weight = ease(speed, a.walkStart, a.runStart);
      const turn = wrap(yaw - lastYaw);
      elapsed = dt;
      const slope =
        distance > 1e-4 && ground ? bank(speed, turn / distance) : 0;
      lean = MathUtils.damp(lean, on(5) ? slope : 0, a.leanResponse, dt);
      forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      const climb = r.wall > 0 && !ground && !r.rope && !g.mantle.active;
      if (ground || climb)
        phase += (climb ? p.distanceTo(prev) : distance) / length;
      if (ground && !grounded) phase = 0;
      prev.copy(p);
      lastYaw = yaw;
      grounded = ground;
      const attack = fight.slash > 0,
        landing = r.time - g.landedAt;
      const recover =
        ground &&
        on(9) &&
        g.impact >= a.landingThreshold &&
        landing < a.recoveryTime &&
        !g.roll &&
        !attack;
      const running =
        ground && weight > 0 && !g.roll && !attack && !r.stun && !g.death;
      const guarding =
        ground && fight.comboTime > 0 && !fight.aiming && !attack && !running;
      const jump = r.time - g.jumpedAt;
      let state = "free";
      if (g.death) {
        state = "death";
      } else if (g.mantle.active && on(10)) {
        state = "vault";
        const t = g.mantle.progress,
          w = Math.sin(pi * t);
        airborne(j, vault, 0.12 + t * 0.26, w * 0.45);
        j.hips.rotation.x = -w * 1.18;
        j.hips.position.y += w * a.vaultClearance;
        j.thighL.rotation.x = 1.85 * w;
        j.shinL.rotation.x = -2.24 * w;
        j.thighR.rotation.x = 0.36 * w;
        j.shinR.rotation.x = -1.94 * w;
        j.head.rotation.x = 0.54 * w;
      } else if (climb && on(11)) {
        state = "wall";
        const lateral = g.wallNormal.dot(right);
        const sign = lateral > 0 ? -1 : 1;
        j.hips.rotation.z = rad(a.wallLean) * sign * Math.abs(lateral);
        j.hips.rotation.x = -rad(a.wallLean) * g.wallNormal.dot(forward);
        j.head.rotation.x = -j.hips.rotation.x * 0.5;
        const wallOffset = g.wallNormal
          .clone()
          .applyQuaternion(scene.quaternion.clone().invert());
        j.hips.position.set(
          wallOffset.x * a.wallInset,
          a.hipLow,
          wallOffset.z * a.wallInset,
        );
        for (const [i, s] of sideNames.entries()) {
          const u = cycle(phase + i * 0.5);
          j["arm" + s].rotation.x = 1.88 + sample(run, u, 3, true);
          j["fore" + s].rotation.x = 0.4;
        }
      } else if (
        !ground &&
        !r.rope &&
        !r.glide &&
        !r.dash &&
        !r.launch &&
        !g.dive &&
        jump >= 0 &&
        jump < 1.4 &&
        (on(7) ||
          (on(11) && r.time - g.kickedAt < a.sideTime) ||
          (r.jump === 2 && on(12)))
      ) {
        state = "jump";
        if (on(11) && r.time - g.kickedAt < a.sideTime) {
          const u = (r.time - g.kickedAt) / a.sideTime;
          airborne(j, kick, u, Math.sin(pi * u) * 0.64);
          j.hips.rotation.z = wrap(
            (g.wallNormal.dot(right) > 0 ? -1 : 1) * tau * ease(u, 0, 1),
          );
        } else if (r.jump === 2 && on(12) && jump < a.flipTime) {
          const u = jump / a.flipTime;
          airborne(j, flip, u, 1);
          const base = sample(flip, u, 0);
          const tilt = wrap(tau * ease(u, 0, 1));
          j.hips.rotation.x = base + wrap(tilt - base) * 0.43;
          j.head.rotation.x = -0.25;
        } else {
          const u = sat((11.7 - r.v.y) / 23.4);
          airborne(
            j,
            leap,
            0.16 + 0.57 * u,
            ease(jump, 0, a.leapBlend) * (1 - ease(u, 0.87, 1)),
          );
          j.hips.position.y = mix(
            a.jumpDip,
            a.hipHigh,
            ease(jump, 0, a.jumpLoad),
          );
        }
      } else if (
        ground &&
        !g.roll &&
        (attack || guarding) &&
        (on(13) || on(14))
      ) {
        state = attack ? "strike" : "guard";
        const duration = fight.combo === 2 ? 0.44 : 0.29;
        const elapsed = duration - fight.slash;
        const freeze =
          on(14) && g.hitAt === g.strikeAt && Number.isFinite(g.hitAt)
            ? a.hitPause
            : 0;
        const active = Math.max(0.01, duration - freeze);
        const u = attack
          ? (elapsed - clamp(elapsed - active * a.contact, 0, freeze)) / active
          : 0;
        const sign = fight.combo === 1 ? -1 : 1;
        const beat = (lag: number) => sign * a.attackTwist * drive(u, lag);
        j.hips.position.y = 0.83;
        j.hips.rotation.set(-0.14, sign * 0.23, 0);
        j.chest.rotation.set(-0.22, sign * -0.58, 0);
        j.armR.rotation.set(1.12, 0, 0.41);
        j.foreR.rotation.x = 1.08;
        j.armL.rotation.set(0.57, 0.32, -0.43);
        j.foreL.rotation.x = 1.38;
        if (attack && on(14)) {
          j.hips.rotation.y = beat(-0.1) * 0.53;
          j.chest.rotation.y = beat(-0.055) * 0.72;
          j.armR.rotation.set(
            1.2 + 0.53 * Math.sin(pi * u),
            beat(0) * 0.64,
            0.5 + 0.64 * Math.sin(pi * u),
          );
          j.foreR.rotation.set(
            0.62 - 0.38 * Math.sin(pi * u),
            beat(0.06) * 0.55,
            0,
          );
          j.blade.rotation.y = beat(0.1);
          j.armL.rotation.x = 0.55 + beat(-0.05) * 0.48;
          j.head.rotation.y = -0.65 * (j.hips.rotation.y + j.chest.rotation.y);
        }
      } else if (running || recover) {
        state = recover ? "land" : "run";
        const w = recover ? 1 : weight;
        const hipTurn = on(3)
          ? rad(a.twistDegrees) * Math.cos(tau * (phase + 0.14))
          : 0;
        const shoulder = on(3)
          ? -rad(a.twistDegrees) * Math.cos(tau * phase)
          : 0;
        const pitch = rad(mix(a.runPitch, a.sprintPitch, sprint));
        const waist = on(1)
          ? mix(
              a.hipLow,
              a.hipHigh,
              sat(sample(run, cycle(phase * 2) / 2, 0, true)),
            )
          : j.hips.position.y;
        const bodyTilt = lean * w;
        j.hips.position.y = mix(j.hips.position.y, waist, w);
        j.hips.position.x = -Math.sin(bodyTilt) * waist;
        j.hips.rotation.set(-pitch * 0.57 * w, hipTurn * w, bodyTilt, "ZXY");
        j.chest.rotation.set(
          -pitch * 0.43 * w,
          (shoulder - hipTurn) * w,
          0,
          "XYZ",
        );
        j.head.rotation.set(
          pitch * w,
          -shoulder * w,
          -bodyTilt * a.headBalance,
        );
        if (on(1) && !fight.focus && !fight.aiming) {
          for (const [i, s] of sideNames.entries()) {
            const u = cycle(phase + i * 0.5);
            j["arm" + s].rotation.set(
              sample(run, u, 3, true) * (1 + sprint * 0.64) + pitch,
              0,
              (i ? 1 : -1) * 0.19,
            );
            j["fore" + s].rotation.set(sample(run, u, 4, true), 0, 0);
          }
        }
        if (recover) {
          const sink =
            ease(landing, 0, a.landingDepthTime) *
            (1 - ease(landing, a.landingDepthTime, a.recoveryTime));
          airborne(
            j,
            leap,
            0.74 + 0.26 * sat(landing / a.recoveryTime),
            sink * 0.72,
          );
          j.hips.position.y = mix(waist, a.landingLow, sink);
          j.chest.rotation.x -= 0.41 * sink;
          j.armL.rotation.x -= 0.5 * sink;
          j.armR.rotation.x -= 0.5 * sink;
        }
      }
      if (
        ground &&
        !g.roll &&
        state === "free" &&
        (mode === "guard" || mode === "strike")
      ) {
        unwind = a.guardRelease;
        for (const [i, f] of feet.entries()) exit[i].copy(f.spot);
      }
      if (state !== "free" || !ground) unwind = 0;
      if (
        state !== mode &&
        (state === "wall" ||
          mode === "wall" ||
          mode === "strike" ||
          mode === "guard")
      )
        contactBlend = a.wallBlendTime;
      if (state !== mode) {
        for (const c of [...feet, ...hands]) c.reset();
        mode = state;
      }
      if (
        on(13) &&
        !g.death &&
        !g.roll &&
        !r.rope &&
        !r.glide &&
        !r.launch &&
        !r.dash &&
        !g.dive &&
        state !== "jump" &&
        state !== "vault"
      )
        transitions.apply(j, state, dt);
      else transitions.reset();
      // The cable starts at the rendered wrist. Limit its turn during the
      // catch, independently of the simulated anchor and runner velocity.
      const soften =
        !fresh &&
        !g.roll &&
        !g.death &&
        !r.rope &&
        state !== "vault" &&
        state !== "wall" &&
        state !== "strike" &&
        state !== "guard" &&
        state !== "jump";
      if (soften && state !== "land") {
        const step = waistHistory.distanceTo(j.hips.position);
        j.hips.position.lerp(
          waistHistory,
          1 -
            Math.min(
              1 - Math.exp(-a.waistResponse * dt),
              (a.waistSpeed * dt) / Math.max(1e-6, step),
            ),
        );
      }
      waistHistory.copy(j.hips.position);
      for (const { node, last, arm } of stable) {
        if (soften) {
          const factor =
            1 - Math.exp(-(arm ? a.armResponse : a.torsoResponse) * dt);
          const angle = last.angleTo(node.quaternion);
          node.quaternion.copy(
            last.slerp(
              node.quaternion,
              arm
                ? Math.min(factor, (a.armSpeed * dt) / Math.max(angle, 1e-6))
                : factor,
            ),
          );
        }
      }
      for (const { node, last } of guard) {
        if (state === "strike" || state === "guard")
          node.quaternion.copy(
            last.rotateTowards(node.quaternion, a.guardLimit * dt),
          );
      }
      const trick = g.roll || r.launch || state === "jump";
      if (!fresh && !g.death && !g.roll && state !== "vault") {
        for (const { node, last, arm } of stable) {
          const speed = arm
            ? a.reachSpeed
            : trick
              ? a.trickTurnLimit
              : a.bodyTurnLimit;
          node.quaternion.copy(last.rotateTowards(node.quaternion, speed * dt));
        }
      }
      if (state === "jump" && r.jump === 1 && jump < a.jumpLoad) {
        const lift = r.p.y - g.takeoff;
        const w = 1 - ease(jump, 0, a.jumpLoad);
        for (const [i, s] of sideNames.entries()) {
          const target = j["foot" + s].localToWorld(new V(0, -a.sole, -a.ball));
          target.y = Math.max(target.y, g.takeoff);
          const aim = p
            .clone()
            .addScaledVector(right, i ? 0.1 : -0.1)
            .addScaledVector(forward, i ? -0.14 : 0.31);
          aim.y = Math.max(g.takeoff, p.y - lift * w);
          target.lerp(aim, w);
          foot(j, s, target, soleRotation(yaw, 0), forward);
        }
      }
      if (
        (state === "run" || state === "land") &&
        (on(1) || on(2) || on(3) || on(5) || on(6) || recover)
      ) {
        for (let i = 0; i < 2; i++) solveStep(i, p, yaw, speed);
      }
      if (state === "wall") {
        const normal = g.wallNormal;
        const base = p
          .clone()
          .addScaledVector(normal, -cfg.particles.contactOffset);
        base.y += a.wallHeight;
        forward.copy(r.v).addScaledVector(normal, -r.v.dot(normal)).normalize();
        right.crossVectors(forward, normal).normalize();
        for (let i = 0; i < 2; i++) solveStep(i, base, yaw, g.speed, normal);
      }
      if (state === "guard" || state === "strike") {
        for (const [i, s] of sideNames.entries()) {
          const sign = i ? 1 : -1,
            f = feet[i];
          if (!f.active || f.spot.distanceTo(p) > 0.64) {
            f.spot
              .copy(p)
              .addScaledVector(right, sign * a.guardWidth)
              .addScaledVector(forward, sign * 0.2);
            f.active = true;
          }
          foot(j, s, f.spot, soleRotation(yaw - sign * 0.18, 0), forward);
        }
      }
      if (ground && !g.roll && state === "free" && on(2) && !g.death) {
        unwind = Math.max(0, unwind - dt);
        for (const [i, s] of sideNames.entries()) {
          const node = j["foot" + s];
          const front = node.localToWorld(new V(0, -a.sole, -a.ball)),
            heel = node.localToWorld(new V(0, -a.sole, a.heel));
          const lift = p.y - Math.min(front.y, heel.y);
          if (lift > 0 || unwind) {
            front.y += Math.max(0, lift);
            if (unwind) {
              const t = 1 - unwind / a.guardRelease;
              front.lerp(exit[i], 1 - ease(t, 0, 1));
              front.y += Math.sin(t * pi) * a.wallGap;
            }
            foot(
              j,
              s,
              front,
              unwind
                ? soleRotation(yaw, 0)
                : node.getWorldQuaternion(new Quaternion()),
              forward,
            );
          }
        }
      }
      // Only blend feet while changing supports or airborne. Keep the
      // contact solver authoritative for the planted part of a stride.
      if (
        !fresh &&
        !g.death &&
        !g.roll &&
        state !== "vault" &&
        (contactBlend > 0 || !ground || state === "strike" || state === "guard")
      ) {
        for (const { node, last } of legs)
          node.quaternion.copy(
            last.rotateTowards(node.quaternion, a.legTurnLimit * dt),
          );
      }
      contactBlend = Math.max(0, contactBlend - dt);
      secondary?.();
      if (
        on(4) &&
        ground &&
        (g.death ||
          g.roll ||
          state === "land" ||
          state === "guard" ||
          state === "strike") &&
        j.fabric
      ) {
        const cloth = j.fabric as import("three").Mesh,
          attr = cloth.geometry.getAttribute("position");
        cloth.updateWorldMatrix(true, false);
        const inverse = cloth.matrixWorld.clone().invert();
        for (let i = 0; i < attr.count; i++) {
          tip.fromBufferAttribute(attr, i).applyMatrix4(cloth.matrixWorld);
          if (tip.y < p.y + 0.015) {
            tip.y = p.y + 0.015;
            tip.applyMatrix4(inverse);
            attr.setXYZ(i, tip.x, tip.y, tip.z);
          }
        }
        attr.needsUpdate = true;
      }
      if (on(12) && (g.roll || state === "vault") && !g.death) {
        const u = g.roll
          ? 1 - g.roll / cfg.motion.rollDuration
          : g.mantle.progress;
        const fade = Math.min(
          0.35,
          a.handFade / (g.roll ? cfg.motion.rollDuration : 0.55),
        );
        const grip = g.roll
          ? 1 - ease(u, 0.08, 0.08 + fade)
          : ease(u, 0.1, 0.1 + fade) * (1 - ease(u, 0.6, 0.6 + fade));
        for (const [i, s] of sideNames.entries()) {
          const f = hands[i],
            arm = j["arm" + s],
            fore = j["fore" + s];
          if (!grip) {
            f.reset();
            continue;
          }
          if (!f.active) {
            f.spot
              .copy(p)
              .addScaledVector(right, (i ? 1 : -1) * 0.22)
              .addScaledVector(forward, g.roll ? 0.53 : 0.47);
            f.spot.y = (g.roll ? p.y : g.mantle.lip) + a.palmHeight;
            f.active = true;
          }
          const target = fore
            .localToWorld(tip.set(0, -a.palmReach, 0))
            .lerp(f.spot, grip);
          reach(arm, fore, target, forward.clone().negate(), a.palmReach);
        }
      }
    },
    // Carry the displayed pose into the next frame's angular limits.
    commitPose() {
      fresh = false;
      for (const list of [guard, stable, legs])
        for (const { node, last } of list) last.copy(node.quaternion);
    },
  };
}
