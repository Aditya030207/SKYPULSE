import * as T from "three";
import type { District } from "./kingdom";
import { REALISM_CONFIG as cfg } from "../realism";

const R = cfg.reflection;

// A PMREM probe only sees a lightweight, static version of the current district.
// Capture on crossing a district boundary. Keep one filtered atlas on the GPU.
export class Skyline {
  private generator?: T.PMREMGenerator;
  private atlas?: T.WebGLRenderTarget;
  private ward = -1;
  constructor(private sky: T.Texture) {}
  texture(
    renderer: T.WebGLRenderer,
    district: District,
    quality: number,
    sun: T.Color,
    rotation: number,
  ) {
    if (quality < R.captureQuality) return this.sky;
    if (this.ward === district.id && this.atlas) return this.atlas.texture;
    this.generator ??= new T.PMREMGenerator(renderer);
    const scene = new T.Scene(),
      origin = new T.Vector3(0, R.probeHeight, R.probeOffset);
    scene.background = this.sky;
    scene.backgroundRotation.y = rotation;
    const towers = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshLambertMaterial(),
      district.houses.length * 2 + 1,
    );
    const matrix = new T.Matrix4(),
      tone = new T.Color();
    towers.count = 0;
    function add(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: number,
    ) {
      matrix.makeScale(w, h, d).setPosition(x, y, z);
      towers.setMatrixAt(towers.count, matrix);
      towers.setColorAt(towers.count++, tone.set(color));
    }
    add(0, -1, 0, R.far * 2, 2, R.far * 2, R.lowerColor);
    for (const house of district.houses) {
      const b = house.base,
        x = b.p.x - district.x,
        z = b.p.z - district.z;
      const height = b.p.y;
      add(x, height / 2, z, b.w * 2, height, b.d * 2, R.skylineColor);
      if (house.top) {
        const cap = house.top;
        add(
          x,
          (height + cap.p.y) / 2,
          z,
          cap.w * 2,
          cap.p.y - height,
          cap.d * 2,
          R.roofColor,
        );
      }
    }
    const dir = new T.Vector3()
      .fromArray(cfg.atmosphere.sunDirection)
      .normalize();
    const disk = new T.Mesh(
      new T.SphereGeometry(R.sunRadius),
      new T.MeshBasicMaterial({
        color: sun.clone().multiplyScalar(R.sunRadiance),
        toneMapped: false,
      }),
    );
    disk.position.copy(origin).addScaledVector(dir, R.sunDistance);
    const key = new T.DirectionalLight(sun, Math.PI);
    key.position.copy(dir);
    scene.add(towers, disk, key, new T.AmbientLight(0xffffff));
    try {
      const next = this.generator.fromScene(scene, 0, R.near, R.far, {
        size: R.resolution,
        position: origin,
      });
      this.atlas?.dispose();
      this.atlas = next;
      this.ward = district.id;
      return next.texture;
    } finally {
      towers.dispose();
      for (const m of [towers, disk]) {
        m.geometry.dispose();
        m.material.dispose();
      }
    }
  }
  dispose() {
    this.atlas?.dispose();
    this.generator?.dispose();
  }
}
