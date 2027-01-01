import * as T from "three";
import { V } from "../game/movement";
export const navy = 0x182739,
  iron = 0x415366,
  gold = 0xed9b39,
  ivory = 0xf6edd9,
  cyan = 0x29ffff,
  red = 0xff443a;
export const TAU = Math.PI * 2;
export function rand(seed = 15) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}
export function grain() {
  const n = 128,
    arr = new Uint8Array(n * n * 4),
    rnd = rand();
  for (let i = 0; i < n * n; i++) {
    const v = 215 + Math.floor(40 * rnd());
    arr.set([v, v, v, 255], i * 4);
  }
  const t = new T.DataTexture(arr, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipMapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const cube = new T.BoxGeometry(),
  gem = new T.IcosahedronGeometry(1, 0),
  ball = new T.IcosahedronGeometry(1, 1),
  cache = new Map<string, T.BufferGeometry>();
function geom(id: string, fn: () => T.BufferGeometry) {
  if (!cache.has(id)) cache.set(id, fn());
  return cache.get(id)!;
}
export class Kit {
  xyz: number[] = [];
  rgb: number[] = [];
  uv: number[] = [];
  tri(a: V, b: V, c: V, col: number | T.Color, gradient = 1) {
    const color = typeof col === "number" ? new T.Color(col) : col;
    for (const p of [a, b, c]) {
      this.xyz.push(p.x, p.y, p.z);
      const k = p === c ? gradient : 1;
      this.rgb.push(color.r * k, color.g * k, color.b * k);
      this.uv.push((p.x + p.y * 0.31) * 0.28, (p.z + p.y * 0.77) * 0.28);
    }
  }
  add(g: T.BufferGeometry, col: number, p: V, s: V, rot = new T.Euler()) {
    const m = new T.Matrix4().compose(
      p,
      new T.Quaternion().setFromEuler(rot),
      s,
    );
    const pos = g.attributes.position,
      idx = g.index,
      pt = (i: number) =>
        new V().fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m),
      color = new T.Color(col);
    for (let i = 0; i < (idx ? idx.count : pos.count); i += 3)
      this.tri(pt(i), pt(i + 1), pt(i + 2), color);
  }
  box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    ry = 0,
    rx = 0,
  ) {
    this.add(cube, c, new V(x, y, z), new V(w, h, d), new T.Euler(rx, ry, rz));
  }
  rock(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    n = 0,
    rot = 0,
  ) {
    this.add(
      n ? ball : gem,
      c,
      new V(x, y, z),
      new V(w, h, d),
      new T.Euler(rot * 0.24, rot, rot * 0.14),
    );
  }
  cyl(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    ratio = 1,
    n = 10,
    rx = 0,
    rz = 0,
  ) {
    const g = geom(
      "c" + n + "," + ratio,
      () => new T.CylinderGeometry(ratio, 1, 1, n),
    );
    this.add(g, c, new V(x, y, z), new V(r, h, r), new T.Euler(rx, 0, rz));
  }
  ring(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    t: number,
    rx = 0,
    arc = TAU,
    rz = 0,
  ) {
    const ratio = Math.round((t / r) * 1000) / 1000;
    this.add(
      geom(
        "r" + ratio + "," + arc,
        () => new T.TorusGeometry(1, ratio, 6, 36, arc),
      ),
      c,
      new V(x, y, z),
      new V(r, r, r),
      new T.Euler(rx, 0, rz),
    );
  }
  beam(c: number, a: V, b: V, r: number, tip = 1, n = 6) {
    const dir = b.clone().sub(a);
    this.add(
      geom("b" + tip + "," + n, () => new T.CylinderGeometry(tip, 1, 1, n)),
      c,
      a.clone().lerp(b, 0.5),
      new V(r, dir.length(), r),
      new T.Euler().setFromQuaternion(
        new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), dir.normalize()),
      ),
    );
  }
  mesh(lit = true, shadow = true) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    const m = new T.Mesh(
      g,
      lit
        ? new T.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.76,
            map: noise,
            side: T.DoubleSide,
          })
        : new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
    m.castShadow = lit && shadow;
    m.receiveShadow = lit;
    return m;
  }
}
export const noise = grain();
export function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d")!,
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  [1, 0.7, 0.32, 0.16, 0.08, 0.04, 0].forEach((a, i) =>
    g.addColorStop(i / 6, "rgba(255,255,255," + a + ")"),
  );
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(canvas);
}
// CPU-only contact probes construct the same joint tree without a canvas.
export const halo =
  typeof document === "undefined" ? new T.Texture() : glowTexture();
export function glow(c: number, w: number) {
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color: c,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  s.scale.setScalar(w);
  return s;
}
export function dispose(o: T.Object3D) {
  o.traverse((x) => {
    if (
      x instanceof T.Mesh ||
      x instanceof T.Points ||
      x instanceof T.Line ||
      x instanceof T.Sprite
    ) {
      if (!(x instanceof T.Sprite)) x.geometry.dispose();
      for (const m of [x.material].flat()) m.dispose();
    }
  });
}
