import { PerspectiveCamera } from "three";
import { Runner, V, aim, flat, clamp, inside, type Keys } from "./movement";
export class Chase extends PerspectiveCamera {
  chasePoint = new V();
  smooth = false;
  framing = 0;
  follow(
    player: Runner,
    k: Keys,
    t: number,
    alpha: number,
    fov = 63,
    offset = 0.65,
    reduced = false,
    framing = 0,
  ) {
    this.framing += (framing - this.framing) * (1 - Math.exp(-9 * t));
    // Retain the weak point's aim direction for the weapon, but keep the
    // camera above the floor so a wave crossing the deck stays visible.
    const pitch = k.pitch - this.framing * clamp(k.pitch + 0.085, 0.08, 0.74);
    const dir = aim({ ...k, pitch }),
      p = player.prev.clone().lerp(player.p, alpha),
      target = p
        .add(new V(0, 1.39, 0))
        .addScaledVector(flat(k.yaw + Math.PI / 2), offset);
    target.addScaledVector(player.v, 0.023);
    // Respawns and trial restarts are teleports, not high-speed camera moves.
    const snap = !this.smooth || this.chasePoint.distanceToSquared(target) > 81;
    this.chasePoint.lerp(target, snap ? 1 : 1 - Math.exp(-18 * t));
    this.smooth = true;
    const boom =
      4.35 + 2.41 * this.framing + clamp((player.speed - 7) * 0.07, 0, 0.94);
    const end = this.chasePoint.clone().addScaledVector(dir, -boom);
    this.position
      .copy(this.chasePoint)
      .addScaledVector(
        dir,
        -clamp(
          player.physics.clearance(this.chasePoint, end) - 0.24,
          0.3,
          boom,
        ),
      );
    // Sweep the boom toward the player before it can enter a deck.
    const distance = this.position.distanceTo(this.chasePoint);
    for (let i = 1; i <= 14; i++) {
      const sample = this.chasePoint.clone().lerp(this.position, i / 14);
      if (
        player.physics.decks.some(
          (b) =>
            inside(sample, b, 0.18) &&
            sample.y < b.p.y + 0.44 &&
            sample.y > b.p.y - 4,
        )
      ) {
        this.position
          .copy(this.chasePoint)
          .addScaledVector(dir, -Math.max(0.16, (distance * (i - 1)) / 14));
        break;
      }
    }
    this.lookAt(this.chasePoint);
    this.rotateX(this.framing * clamp(k.pitch * 0.36, 0, 0.17));
    if (!reduced) {
      this.rotateZ(
        clamp(
          player.v.dot(flat(k.yaw + Math.PI / 2)) * 0.002 -
            player.bank * (player.glide ? 0.056 : 0.018),
          -0.07,
          0.07,
        ),
      );
      if (player.stun) this.position.y += Math.sin(player.time * 90) * 0.045;
    }
    this.fov +=
      (fov +
        (reduced ? 0 : clamp((player.speed - 9) * 0.54, 0, 10)) -
        this.fov) *
      (1 - Math.exp(-7 * t));
    this.updateProjectionMatrix();
    this.updateMatrixWorld();
  }
}
