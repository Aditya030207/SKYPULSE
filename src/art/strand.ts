import { REALISM_CONFIG } from "../realism";
import { V, clamp } from "../game/movement";

// Verlet guide in joint space. A guide is a chain of pinned, inextensible
// segments. Its neighbours share the air field, not positions or velocities.
export class Strand {
  readonly points: V[];
  private previous: V[];
  private next = new V();
  private tangent = new V();
  private segment = new V();
  private force = new V();
  private lag = 0;
  private initialized = false;
  constructor(
    readonly count: number,
    readonly length: number,
    private phase: number,
    private hair: boolean,
  ) {
    this.points = Array.from({ length: count + 1 }, () => new V());
    this.previous = this.points.map((p) => p.clone());
  }
  step(
    elapsed: number,
    wind: V,
    time: number,
    speed: number,
    reset: boolean,
    physical = false,
  ) {
    const a = REALISM_CONFIG.animation;
    const h = 1 / (physical ? a.clothHz : 90);
    if (reset || !this.initialized) {
      this.lag = 0;
      for (let i = 1; i <= this.count; i++) {
        const u = i / this.count;
        this.force.copy(wind);
        this.force.y += Math.max(0, 1 - u * 3) * (this.hair ? 2.45 : 0.87);
        this.points[i]
          .copy(this.points[i - 1])
          .addScaledVector(this.force.normalize(), this.length / this.count);
        this.previous[i]
          .subVectors(this.points[i], this.points[i - 1])
          .normalize();
      }
      this.initialized = true;
    }
    this.lag += clamp(elapsed, 0, 0.1);
    const size = this.length / this.count;
    while (this.lag >= h - 1e-8) {
      this.lag -= h;
      for (let i = this.count; i > 0; i--)
        this.points[i].sub(this.points[i - 1]).normalize();
      for (let i = 1; i <= this.count; i++) {
        const p = this.points[i],
          q = this.previous[i],
          root = this.points[i - 1],
          u = i / this.count;
        const ripple = (time - this.lag) * (4 + speed * 6) - u * 6 + this.phase;
        this.force.copy(wind);
        this.force.x +=
          Math.sin(ripple * 0.63) * u * 0.22 + 0.09 * Math.cos(this.phase);
        this.force.y +=
          0.16 * Math.sin(ripple) +
          Math.max(0, 1 - u * 3) * (this.hair ? 2.42 : 0.81);
        // Integrate angular inertia on each unit segment. A neighbouring
        // tangent transmits motion down the guide with a short delay.
        this.segment.copy(p);
        const rootHz = this.hair ? a.hairRoot : a.scarfRoot,
          tipHz = this.hair ? a.hairTip : a.scarfTip;
        const omega = 2 * Math.PI * (rootHz + (tipHz - rootHz) * u);
        const spring = physical ? omega * omega : this.hair ? 242 : 118;
        const damping = this.hair ? a.hairDamping : a.scarfDamping;
        this.next
          .subVectors(this.segment, q)
          .multiplyScalar(physical ? Math.exp(-2 * omega * h * damping) : 0.82)
          .add(this.segment)
          .lerp(
            this.force.normalize(),
            h * h * spring * (physical ? 1 : 1.25 - u * 0.57),
          );
        q.copy(this.segment);
        if (i > 1) {
          this.tangent.subVectors(root, this.points[i - 2]).normalize();
          if (!physical) this.next.lerp(this.tangent, 0.038);
        }
        this.next.z = Math.max(0.04, this.next.z);
        this.segment.copy(this.next).normalize();
        if (i > 1) {
          const d = this.tangent.dot(this.segment);
          if (d < 0.977)
            this.segment
              .addScaledVector(this.tangent, -d)
              .normalize()
              .multiplyScalar(0.213)
              .addScaledVector(this.tangent, 0.977)
              .normalize();
        }
        p.copy(root).addScaledVector(this.segment, size);
      }
    }
    return this.points;
  }
}
