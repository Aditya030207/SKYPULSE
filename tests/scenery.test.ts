import { Box3, Scene, Mesh } from "three";
import { expect, it, onTestFinished } from "vitest";
import { Physics } from "../src/game/physics";
import { V, keys } from "../src/game/movement";
import { landmark } from "../src/realm/landmarks";
import { Journey } from "../src/realm/journey";
import { CameraArm } from "../src/realm/camera-arm";
import { REALISM_CONFIG as cfg } from "../src/realism";

function flight() {
  const g = new Journey();
  onTestFinished(() => g.r.physics.dispose());
  return g;
}

it("keeps a capsule-wide exit clear across the full width of each skyway", () => {
  const g = flight(),
    p = cfg.parkour,
    k = keys(),
    r = g.r;
  k.down.add("forward");
  k.down.add("sprint");
  const cities = new Set();
  for (const bridge of g.map.skyways) {
    const { x, y, z } = bridge.p;
    const d = g.map.districts.find(
      (d) => Math.abs(d.x - x) < 230 && Math.abs(d.z - z) < 230,
    )!;
    cities.add(d.id);
    for (const direction of [-1, 1]) {
      const edge = x + direction * bridge.w;
      const roof = d.houses.find(
        ({ base: b }) =>
          b.p.z === z && Math.abs(b.p.x - direction * b.w - edge) < 0.01,
      )!.base;
      // One end may lead to a taller facade. Check the landing there at
      // the actual lip of that roof, not inside the wall below it.
      for (const dz of [-bridge.d, 0, bridge.d]) {
        const lip = new V(edge, roof.p.y, z + dz);
        const to = lip.clone().add(new V(direction * 3, 0, 0));
        expect(
          r.physics.hasRoom(lip, to, p.roofClearance, p.headroom),
          `city ${d.id} roof ${roof.p.toArray()} lane ${dz}`,
        ).toBe(true);
      }
      if (roof.p.y !== y) continue;
      g.travel(d.id, true);
      g.fight.map.mobs = [];
      k.yaw = r.facing = (direction * Math.PI) / 2;
      r.p.set(edge - direction, y, z);
      r.prev.copy(r.p);
      r.ground = bridge;
      r.v.set(direction * 14, 0, 0);
      for (let i = 0; i < 32; i++) g.tick(k, false);
      expect(r.ground).toBe(roof);
      expect((r.p.x - edge) * direction).toBeGreaterThan(2.5);
      expect(g.mantle.active).toBe(false);
    }
  }
  expect(cities.size).toBe(9);
});

it("clears the underside of both garden terraces but blocks the fascia and planter rims", () => {
  const g = flight();
  for (const d of g.map.districts) {
    expect(d.terraces.length).toBe(2);
    for (const b of d.terraces) {
      const at = b.p.clone();
      at.x = d.x + Math.sign(at.x - d.x) * 7;
      at.z += b.d;
      at.y -= b.thickness! - 0.1;
      const eye = at.clone().add(new V(0, 0, 4));
      const far = at.clone().add(new V(0, 0, -4));
      expect(g.r.physics.clearance(eye, far)).toBeCloseTo(4, 3);
      eye.y -= 0.2;
      far.y -= 0.2;
      expect(g.r.physics.clearance(eye, far)).toBeCloseTo(8, 3);
    }
    for (const { bed, shrubs } of d.gardens) {
      for (const shrub of shrubs) {
        expect(shrub.p.y - shrub.thickness!).toBeCloseTo(bed.p.y);
        expect(Math.abs(shrub.p.x - bed.p.x) + shrub.w).toBeLessThanOrEqual(
          bed.w,
        );
        expect(Math.abs(shrub.p.z - bed.p.z) + shrub.d).toBeLessThanOrEqual(
          bed.d,
        );
      }
    }
  }
});

it("changes shoulders on a tight turn without putting the camera through either wall", () => {
  const wall = new Box3(new V(-4, -1, -2), new V(4, 5, -0.38));
  const pillar = new Box3(new V(-4, -1, -1), new V(-0.4, 5, 3));
  const physics = new Physics([], [wall, pillar]),
    arm = new CameraArm();
  onTestFinished(() => physics.dispose());
  const shoulder = new V(),
    eye = new V(-0.5, 0.3, -5),
    face = new V(0, 0, 1);
  arm.place(physics, shoulder, new V(), eye, 1 / 60, true);
  expect(arm.frameTurn(shoulder, eye, face, 1, true)).toBe(1);
  expect(eye.x).toBeGreaterThan(cfg.camera.revealDistance);
  expect(eye.z).toBeGreaterThanOrEqual(wall.max.z + cfg.camera.lensRadius);
  expect(physics.clearance(shoulder, eye)).toBeCloseTo(eye.length());
  eye.set(0.5, 0.3, 4);
  expect(arm.frameTurn(shoulder, eye, face.negate(), 1, false)).toBe(0);
  expect(eye.toArray()).toEqual([0.5, 0.3, 4]);
});

it("keeps the rotating landmark meshes above the crown throughout a landing", () => {
  const clearance = cfg.parkour.landmarkClearance;
  const point = new V();
  for (const id of [0, 1, 2, 4, 5, 6, 7, 8]) {
    for (const palace of [false, true]) {
      if (id === 4 && !palace) continue;
      const scene = new Scene();
      const update = landmark(scene, id, 0, clearance, 0, palace, () => {});
      let low = Infinity;
      for (let i = 0; i < 48; i++) {
        update(i * 0.72);
        scene.updateMatrixWorld(true);
        scene.traverse((m) => {
          if (!(m instanceof Mesh)) return;
          const pos = m.geometry.attributes.position;
          for (let j = 0; j < pos.count; j++) {
            point.fromBufferAttribute(pos, j).applyMatrix4(m.matrixWorld);
            low = Math.min(low, point.y);
          }
        });
      }
      expect(Number.isFinite(low)).toBe(true);
      expect(low, `city ${id}, palace ${palace}`).toBeGreaterThanOrEqual(
        clearance - 1e-4,
      );
      scene.traverse((m) => {
        if (m instanceof Mesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
    }
  }
});
