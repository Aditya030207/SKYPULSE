import * as T from "three";
import { halo, rand } from "../art/mesh";
import { V, clamp } from "../game/movement";
import { REALISM_CONFIG } from "../realism";
import type { Journey } from "./journey";

const P = REALISM_CONFIG.particles;

// One dynamic draw for sparks and the three tapered wakes. The history is
// in world space, so a turn leaves a curve instead of rotating a rigid streak.
export function wake(scene: T.Scene) {
  const rng = rand(71),
    origin = new V(),
    end = new V(),
    at = new V();
  const sparks = Array.from({ length: P.sparkPool }, () => ({
    p: new V(),
    v: new V(),
    color: new T.Color(),
    age: Infinity,
  }));
  const trails = ["wingL", "wingR", "clothTip"].map((name) => ({
    name,
    prev: new V(),
    active: false,
    cursor: 0,
    history: Array.from({ length: P.trailSamples }, () => ({
      a: new V(),
      b: new V(),
      age: Infinity,
      alpha: 0,
    })),
  }));
  const count = 2 * (sparks.length + trails.length * P.trailSamples);
  const geo = new T.BufferGeometry(),
    positions = new T.BufferAttribute(new Float32Array(count * 3), 3),
    colors = new T.BufferAttribute(new Float32Array(count * 4), 4);
  geo.setAttribute("position", positions.setUsage(T.DynamicDrawUsage));
  geo.setAttribute("color", colors.setUsage(T.DynamicDrawUsage));
  const lines = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  lines.frustumCulled = false;
  lines.name = "Wind and sparks";
  scene.add(lines);
  const dust = Array.from({ length: P.dustPool }, () => {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        color: P.dustColor,
        map: halo,
        transparent: true,
        depthWrite: false,
      }),
    );
    sprite.visible = false;
    sprite.name = "Contact dust";
    scene.add(sprite);
    return { sprite, v: new V(), age: Infinity };
  });
  let trip = -1,
    hero = -1,
    time = 0,
    lastWall = 0,
    lastSkid = 0,
    lastLand = 0,
    lastLatch = Infinity;
  let vertex = 0,
    spark = 0,
    puff = 0;
  const air = new T.Color(P.anchorColor);
  function line(a: V, b: V, c: T.Color, from: number, to: number) {
    positions.setXYZ(vertex, a.x, a.y, a.z);
    colors.setXYZW(vertex++, c.r, c.g, c.b, from);
    positions.setXYZ(vertex, b.x, b.y, b.z);
    colors.setXYZW(vertex++, c.r, c.g, c.b, to);
  }
  function spray(p: V, n: number, anchor: boolean) {
    for (let i = 0; i < n && sparks.length; i++) {
      const s = sparks[spark++ % sparks.length];
      s.age = 0;
      s.p.copy(p);
      s.color.set(anchor ? P.anchorColor : P.skidColor);
      s.v
        .set(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1)
        .normalize()
        .multiplyScalar(anchor ? P.anchorThrow : P.skidThrow);
      if (!anchor) s.v.y = rng() * P.skidLift;
    }
  }
  function smoke(p: V, n: number) {
    for (let i = 0; i < n && dust.length; i++) {
      const d = dust[puff++ % dust.length];
      d.age = 0;
      d.sprite.position.copy(p);
      d.v.set(
        (rng() * 2 - 1) * P.dustSpread,
        rng() * P.dustLift,
        (rng() * 2 - 1) * P.dustSpread,
      );
    }
  }
  return (g: Journey, joints: Record<string, T.Object3D>, off: boolean) => {
    const { r } = g;
    const reset = off || trip !== g.trip || hero !== g.data.hero;
    const dt = reset ? 0 : r.time - time;
    if (reset) {
      for (const s of sparks) s.age = Infinity;
      for (const d of dust) {
        d.sprite.visible = false;
        d.age = Infinity;
      }
      for (const t of trails) {
        t.active = false;
        for (const segment of t.history) segment.age = Infinity;
      }
      lastWall = lastSkid = -Infinity;
      lastLand = r.land;
      lastLatch = g.catchAge;
      trip = g.trip;
      hero = g.data.hero;
      lines.visible = false;
    }
    time = r.time;
    if (off || !dt) return;
    vertex = 0;
    origin.copy(r.p);
    origin.y += P.footHeight;
    if (!g.death && r.land > lastLand && g.surface === "concrete")
      smoke(origin, Math.ceil(P.dustCount * g.compression));
    if (
      !g.death &&
      r.wall &&
      !r.ground &&
      g.surface === "concrete" &&
      time - lastWall >= P.wallStep
    ) {
      at.copy(origin).addScaledVector(g.wallNormal, -P.contactOffset);
      at.y += P.wallHeight;
      smoke(at, P.wallPuffs);
      lastWall = time;
    }
    if (
      !g.death &&
      r.ground &&
      g.slide &&
      g.surface === "metal" &&
      r.speed > P.skidSpeed &&
      time - lastSkid >= P.skidStep
    ) {
      spray(origin, P.skidCount, false);
      lastSkid = time;
    }
    if (r.rope && g.shotProgress === 1 && g.catchAge < lastLatch)
      spray(r.rope, P.anchorCount, true);
    lastLand = r.land;
    lastLatch = g.catchAge;
    for (const d of dust) {
      d.sprite.visible = d.age < P.dustLife;
      if (!d.sprite.visible) continue;
      const u = d.age / P.dustLife;
      d.sprite.position.addScaledVector(d.v, dt);
      d.sprite.scale.setScalar(P.dustSize * (0.5 + u));
      d.sprite.material.opacity = P.dustOpacity * (1 - u) ** 2;
      d.age += dt;
    }
    for (const s of sparks) {
      if (s.age >= P.sparkLife) continue;
      s.v.y -= P.sparkGravity * dt;
      s.p.addScaledVector(s.v, dt);
      end.copy(s.p).addScaledVector(s.v, -P.sparkExposure);
      line(s.p, end, s.color, 1 - s.age / P.sparkLife, 0);
      s.age += dt;
    }
    for (const t of trails) {
      const cloth = t.name === "clothTip";
      const speed = clamp(
        (g.speed - P.trailMinSpeed) / (P.trailFullSpeed - P.trailMinSpeed),
        0,
        1,
      );
      const emit =
        !g.death && !r.ground && !r.wall && (r.glide || (cloth && speed > 0));
      if (emit && t.history.length) {
        if (cloth) joints[t.name].getWorldPosition(at);
        else
          joints[t.name].localToWorld(
            at.set(t.name === "wingL" ? -0.094 : 0.094, -0.244, 0.078),
          );
        if (t.active) {
          const segment = t.history[t.cursor++ % t.history.length];
          segment.a.copy(t.prev);
          segment.b.copy(at);
          segment.age = 0;
          segment.alpha =
            (cloth ? P.clothOpacity : P.trailOpacity) * (r.glide ? 1 : speed);
        }
        t.prev.copy(at);
      }
      t.active = emit;
      for (const segment of t.history) {
        if (segment.age >= P.trailLife) continue;
        const u = 1 - segment.age / P.trailLife;
        line(
          segment.a,
          segment.b,
          air,
          segment.alpha * Math.max(0, u - dt / P.trailLife),
          segment.alpha * u,
        );
        segment.age += dt;
      }
    }
    lines.visible = vertex > 0;
    geo.setDrawRange(0, vertex);
    if (vertex) positions.needsUpdate = colors.needsUpdate = true;
  };
}
