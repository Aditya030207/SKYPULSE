import { PerspectiveCamera, Box3 } from "three";
import {
  Runner,
  V,
  aim,
  flat,
  clearance,
  clamp,
  inside,
  type Deck,
  type Keys,
} from "./movement";
export class Chase extends PerspectiveCamera {
  chasePoint = new V();
  smooth = false;
  follow(
    player: Runner,
    k: Keys,
    walls: Box3[],
    t: number,
    alpha: number,
    fov = 63,
    offset = 0.65,
    reduced = false,
    decks: Deck[] = [],
  ) {
    const dir = aim(k),
      p = player.prev.clone().lerp(player.p, alpha),
      target = p
        .add(new V(0, 1.48, 0))
        .addScaledVector(flat(k.yaw + Math.PI / 2), offset);
    target.addScaledVector(player.v, 0.023);
    this.chasePoint.lerp(target, this.smooth ? 1 - Math.exp(-18 * t) : 1);
    this.smooth = true;
    const end = this.chasePoint.clone().addScaledVector(dir, -5.1);
    this.position
      .copy(this.chasePoint)
      .addScaledVector(
        dir,
        -clamp(clearance(this.chasePoint, end, walls) - 0.24, 0.3, 5.1),
      );
    // Sweep the boom toward the player before it can enter a deck.
    const distance = this.position.distanceTo(this.chasePoint);
    for (let i = 1; i <= 14; i++) {
      const sample = this.chasePoint.clone().lerp(this.position, i / 14);
      if (
        decks.some(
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
    if (!reduced) {
      this.rotateZ(
        clamp(player.v.dot(flat(k.yaw + Math.PI / 2)) * 0.002, -0.05, 0.05),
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
