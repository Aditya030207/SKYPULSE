import { REALISM_CONFIG as config, type Surface } from "../realism";
import { clamp, dt, V, type Runner, type Deck } from "../game/movement";

const { flight: F, parkour: P } = config;
export function drag(v: V, coefficient: number) {
  // Exact speed solution of ds/dt = -k s² over one simulation step.
  v.multiplyScalar(1 / (1 + coefficient * v.length() * dt));
}

// Called after gravity. Lift rotates velocity; it cannot create kinetic energy.
// Downward pitch spends height. Pulling up trades horizontal speed for climb.
export function flyWing(
  v: V,
  pitch: number,
  sink: number,
  time: number,
  cruise: number,
) {
  const speed = v.length(),
    horizontal = Math.hypot(v.x, v.z);
  const offset = pitch - F.neutralPitch;
  const control =
    Math.sign(offset) * Math.max(0, Math.abs(offset) - F.pitchDeadZone);
  if (horizontal < F.minSteerSpeed) {
    // A stationary deployment must also brake a vertical fall.
    if (v.y < -sink)
      v.y += (-sink - v.y) * (1 - Math.exp(-dt * F.trimResponse));
    return;
  }
  const authority = clamp(
    (speed - F.stallSpeed) / (F.liftSpeed - F.stallSpeed),
    0,
    1,
  );
  const trimAngle = -Math.atan2(sink, horizontal);
  const target =
    trimAngle +
    control * (control < 0 ? F.pitchDive : F.pitchClimb * authority);
  const gust = clamp(
    (speed - F.turbulenceStart) / (F.turbulenceFull - F.turbulenceStart),
    0,
    1,
  );
  const phase = time * F.gustFrequency;
  const disturbance =
    (gust *
      F.turbulence *
      (Math.sin(phase) + Math.sin(phase * F.gustHarmonic))) /
    speed;
  const angle = Math.atan2(v.y, horizontal);
  const rate = clamp(
    (target - angle) * F.trimResponse +
      (F.gravity / speed) * Math.cos(angle) +
      disturbance,
    -F.liftRate,
    F.liftRate,
  );
  const next = clamp(
    angle + rate * dt * (F.minimumLift + (1 - F.minimumLift) * authority),
    -Math.PI / 2,
    Math.PI / 2,
  );
  const factor = (speed * Math.cos(next)) / horizontal;
  v.x *= factor;
  v.z *= factor;
  v.y = speed * Math.sin(next);
  // At trim, gravity's work over the descent balances profile drag at
  // the selected wing's cruise speed. A dive bypasses the trim brake.
  const trim = 1 - clamp(Math.abs(control) / F.trimBand, 0, 1);
  const k = (F.gravity * sink) / (cruise * cruise * cruise);
  const excess = Math.max(0, horizontal - cruise);
  drag(
    v,
    F.wingDrag +
      (k - F.wingDrag) * trim +
      (trim * F.trimBrake * excess) / Math.max(1, speed * speed),
  );
}

export function grip(surface: Surface, moving: boolean, sliding: boolean) {
  const friction = sliding ? config.surfaces[surface].friction : 1;
  return 1 - Math.exp(-dt * (moving ? P.runGrip : P.slideBrake) * friction);
}

export function rebound(surface: Surface, impact: number) {
  const rise = config.surfaces[surface].restitution * impact;
  return rise > P.minBounce ? Math.min(rise, P.maxBounce) : 0;
}

// Only begin from an actual Jolt wall contact. Check the up-and-over path
// first, then let CharacterVirtual sweep every step, including over the lip.
export class Mantle {
  elapsed = 0;
  private from = new V();
  private top = new V();
  readonly inward = new V();
  lip = 0;
  private target = new V();
  private stepOver = new V();
  private rise = 0;
  active = false;
  get progress() {
    return this.active ? this.elapsed / (this.rise + P.overTime) : 0;
  }
  begin(r: Runner, wall: Deck, normal: V) {
    const gap = wall.p.y - r.p.y;
    if (gap <= 0 || gap > P.maxMantle || wall.kind === "wall") return false;
    this.lip = wall.p.y;
    this.from.copy(r.p);
    this.inward.copy(normal).negate().setY(0).normalize();
    this.top.copy(r.p).setY(wall.p.y + P.clearLip);
    const landing = this.top
      .clone()
      .addScaledVector(this.inward, P.landingInset);
    // At a rounded outside corner, moving only along one face normal
    // can leave the trailing foot suspended past the adjoining edge.
    const sx = Math.max(0, wall.w - P.cornerSupport),
      sz = Math.max(0, wall.d - P.cornerSupport);
    landing.x = clamp(landing.x, wall.p.x - sx, wall.p.x + sx);
    landing.z = clamp(landing.z, wall.p.z - sz, wall.p.z + sz);
    this.stepOver.subVectors(landing, this.top);
    if (
      !r.physics.hasRoom(r.chest, this.top, P.roofClearance, P.headroom) ||
      !r.physics.hasRoom(this.top, landing, P.roofClearance, P.headroom)
    )
      return false;
    this.rise =
      P.riseTime * clamp(gap / P.maxMantle, P.vaultHeight / P.maxMantle, 1);
    this.elapsed = 0;
    this.active = true;
    r.ground = undefined;
    return true;
  }
  blocked(position: V) {
    return this.target.distanceToSquared(position) > P.maxCorrection ** 2;
  }
  drive(r: Runner) {
    this.elapsed += dt;
    const rise = clamp(this.elapsed / this.rise, 0, 1);
    const over = clamp((this.elapsed - this.rise) / P.overTime, 0, 1);
    this.target
      .lerpVectors(this.from, this.top, rise * (2 - rise))
      .addScaledVector(this.stepOver, over * over * (3 - 2 * over));
    this.target.y -= P.clearLip * over * over;
    r.v.subVectors(this.target, r.p).divideScalar(dt);
    if (over >= 1) this.active = false;
  }
}
