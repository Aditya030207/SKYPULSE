import { blocksView } from "./pedestrians";
import * as T from "three";
import { Kit, halo, TAU } from "../art/mesh";
import { V } from "../game/movement";
import { rng, type District } from "./kingdom";
import { customs } from "./customs";

const guilds = [
  "TIDE CHARTS",
  "STAR ATLAS",
  "COPPER WORKS",
  "APOTHECARY",
  "SUN GUILD",
  "SILK HOUSE",
  "PRISM & CO",
  "FOUNDRY",
  "ROSE TEA",
];
const amber = 0xffbc6b,
  bronze = 0xbd8148,
  trim = 0xeac280,
  ink = 0x1e2232;

// A shared illuminated shop window atlas. The light sources, shelves and
// reflections sit behind a second layer of glass bars in world space.
function shopfronts() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 2048;
  const g = c.getContext("2d")!,
    r = rng(204);
  const map = new T.CanvasTexture(c);
  map.anisotropy = 8;
  map.colorSpace = T.SRGBColorSpace;
  function paint(id: number) {
    for (let j = 0; j < 4; j++) {
      g.save();
      g.translate(0, j * 512);
      const shade = g.createLinearGradient(0, 0, 0, 472);
      for (const [i, col] of [
        "#301c22",
        "#8d4532",
        "#fcc276",
        "#a05334",
        "#301b27",
      ].entries())
        shade.addColorStop(i * 0.25, col);
      g.fillStyle = shade;
      g.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 7; i++) {
        const x = 16 + i * 144;
        for (let h = 0; h < 3; h++) {
          const y = 247 + 68 * h;
          g.fillStyle = "#462a2b";
          g.fillRect(x, y, 138, 10);
          for (let a = 0; a < 9; a++) {
            g.fillStyle = [
              "#473032",
              "#72523b",
              "#2c4744",
              "#7f4545",
              "#995339",
            ][Math.floor(r() * 5)];
            const size = 8 + 40 * r();
            g.fillRect(x + a * 15, y - size, 12, size);
            g.fillRect(x + a * 15 + 4, y - size - 7, 5, 8);
          }
        }
        if (i % 2 === 0) {
          g.fillStyle = "#201c24";
          g.fillRect(x + 68, 32, 4, 122);
          g.fillStyle = "#fff0b2";
          g.shadowBlur = 45;
          g.shadowColor = "#ffb33c";
          g.beginPath();
          g.ellipse(x + 70, 163, 21, 39, 0, 0, TAU);
          g.fill();
          g.shadowBlur = 0;
        }
        g.fillStyle = "#261c21";
        g.fillRect(x - 8, 0, 9, 512);
        g.fillStyle = "#ffdd983f";
        g.fillRect(x, 0, 3, 512);
      }
      for (let i = 0; i < 12; i++) {
        g.save();
        g.translate(r() * 1024, 0);
        g.transform(1, 0, -0.43, 1, 0, 0);
        g.fillStyle = "#bdd3e618";
        g.fillRect(0, 0, r() * 76, 512);
        g.restore();
      }
      g.fillStyle = ["#152333", "#391a26", "#183134", "#272335"][j];
      g.fillRect(0, 0, 1024, 104);
      g.fillRect(0, 410, 1024, 102);
      g.fillStyle = "#c69e62";
      for (const y of [7, 93, 102, 411, 418, 497]) g.fillRect(0, y, 1024, 3);
      g.textAlign = "center";
      g.font = "bold 66px Georgia,serif";
      g.fillStyle = "#ffe6ac";
      g.shadowBlur = 10;
      g.shadowColor = "#e59434";
      g.fillText(
        ["SKY POST", guilds[id], "TEA   &   SPICE", "CLOUD INN"][j],
        512,
        76,
        750,
      );
      for (const x of [84, 932]) g.fillText("✦", x, 74);
      g.restore();
    }
    map.needsUpdate = true;
  }
  return { map, paint };
}

// A small kit of reusable shop bays placed from the actual building bounds.
// The central line and the two pedestrian paths on either side stay open.
export function avenue(scene: T.Scene) {
  const root = new T.Group();
  scene.add(root);
  const { map, paint } = shopfronts();
  const windows = new T.MeshBasicMaterial({ map, toneMapped: false });
  const trimKit = new Kit();
  for (const x of [-3.86, -1.61, 1.61, 3.86]) {
    trimKit.box(ink, x, 1.96, 0, 0.128, 3.92, 0.29);
    trimKit.box(bronze, x, 1.96, 0.16, 0.052, 3.92, 0.043);
    trimKit.box(trim, x, 0.38, 0.05, 0.23, 0.76, 0.34);
  }
  for (const y of [0.15, 0.78, 3.06, 3.9])
    trimKit.box(bronze, 0, y, 0.132, 7.94, 0.062, 0.13);
  for (const x of [-0.108, 0.108])
    trimKit.box(trim, x, 1.42, 0.16, 0.041, 0.53, 0.05);
  trimKit.box(ink, 0, 4, 0.21, 8.04, 0.23, 0.86);
  trimKit.box(trim, 0, 4.09, 0.63, 8.04, 0.049, 0.058);
  for (const x of [-3.6, 3.6])
    trimKit.beam(bronze, new V(x, 3.38, 0.17), new V(x, 4, 0.6), 0.04);
  const frame = trimKit.mesh();
  const bays = new T.InstancedMesh(frame.geometry, frame.material, 320);
  const panels = Array.from({ length: 4 }, (_, i) => {
    const geo = new T.PlaneGeometry(7.8, 3.9).translate(0, 1.96, 0.055);
    const uv = geo.getAttribute("uv");
    for (let n = 0; n < 4; n++)
      uv.setY(n, (3 - i + uv.getY(n) * 0.99 + 0.005) / 4);
    const batch = new T.InstancedMesh(geo, windows, 96);
    root.add(batch);
    return batch;
  });
  root.add(bays);
  bays.receiveShadow = true;
  const matrix = new T.Matrix4();
  function shops(d: District) {
    paint(d.id);
    bays.count = 0;
    for (const p of panels) p.count = 0;
    function bay(x: number, z: number, yaw: number) {
      matrix.makeRotationY(yaw).setPosition(x, 0.02, z);
      const p = panels[(bays.count + d.id) % 4];
      p.setMatrixAt(p.count++, matrix);
      bays.setMatrixAt(bays.count++, matrix);
    }
    for (const h of d.houses) {
      const b = h.base,
        x = b.p.x - d.x,
        z = b.p.z - d.z;
      if (Math.abs(x) > 160 || Math.abs(z) > 160 || h.style > 4) continue;
      const sx = Math.sign(x),
        sz = Math.sign(z);
      if (Math.abs(x) === 18) {
        bay(x, 22.33, 0);
        bay(sx * 11.74, z, -sx * Math.PI * 0.5);
        continue;
      }
      for (const off of [-4, 4]) {
        bay(x - sx * (b.w + 0.34), z + off, -sx * Math.PI * 0.5);
        bay(x + off, z - sz * (b.d + 0.34), sz > 0 ? Math.PI : 0);
      }
    }
    for (const item of [...panels, bays]) {
      item.instanceMatrix.needsUpdate = true;
      item.computeBoundingSphere();
    }
  }

  const uprights: { mesh: T.Mesh; foot: V; tip: V }[] = [];
  const structure = new Kit(),
    sails = new Kit(),
    lamps = new Kit(),
    lights: V[] = [];
  // Pinched edges, sewn margins and folded ribs in stretched triangular canvas.
  function canopy(a: V, b: V, c: V, striped: boolean) {
    const N = 24;
    function cloth(i: number, j: number) {
      const x = i / N,
        y = j / N,
        z = 1 - x - y;
      const p = a
        .clone()
        .multiplyScalar(x)
        .addScaledVector(b, y)
        .addScaledVector(c, z);
      p.y -=
        2.4 * (x * y + y * z + z * x) +
        0.135 * Math.sin(y * 31) * Math.sin(Math.PI * x);
      p.x += Math.sign(a.x) * 1.8 * x * y;
      return p;
    }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N - i; j++) {
        const p = cloth(i, j),
          q = cloth(i + 1, j),
          r = cloth(i, j + 1);
        const col =
          Math.min(i, j, N - 1 - i - j) === 0
            ? 0xc08049
            : striped && j % 7 < 2
              ? 0xd17c4e
              : 0xffebc1;
        sails.tri(p, q, r, col);
        if (i + j < N - 1) sails.tri(q, cloth(i + 1, j + 1), r, col);
      }
    for (const [one, two] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      structure.beam(bronze, one, two, 0.022);
    }
  }
  for (const s of [-1, 1]) {
    const a = new V(s * 11.94, 11.36, 19),
      b = new V(s * 7.42, 5.75, 30),
      c = new V(s * 13.44, 9.64, 34.6);
    canopy(a, b, c, false);
    canopy(c, b, new V(s * 7.92, 4.45, 45), true);
    canopy(new V(s * 7.92, 4.45, 45), c, new V(s * 22, 6.7, 45), false);
    for (const p of [
      b,
      c,
      new V(s * 13.44, 8.2, 25),
      new V(s * 7.92, 4.45, 45),
      new V(s * 22, 6.7, 45),
    ]) {
      const pole = new Kit();
      pole.cyl(ink, p.x, p.y / 2, p.z, 0.082, p.y, 0.61);
      for (const y of [0.2, 0.61, p.y - 0.23, p.y])
        pole.cyl(bronze, p.x, y, p.z, 0.112, 0.12);
      pole.cyl(trim, p.x, p.y + 0.32, p.z, 0.08, 0.73, 0.06);
      const mesh = pole.mesh();
      root.add(mesh);
      uprights.push({ mesh, foot: new V(p.x, 0, p.z), tip: p.clone() });
    }
    structure.beam(
      ink,
      new V(s * 12, 14.72, 19),
      new V(s * 8.26, 14.72, 23),
      0.089,
    );
    structure.beam(
      ink,
      new V(s * 14, 14.72, 21.34),
      new V(s * 8.26, 14.72, 23),
      0.1,
    );
    structure.beam(
      bronze,
      new V(s * 12, 18.62, 20),
      new V(s * 8.26, 14.72, 23),
      0.036,
    );
    // Pendant lanterns mark the two outer edges of the processional way.
    for (let j = 0; j < 10; j++) {
      const x = s * (6.02 + j * 0.56),
        z = 26.2 - Math.cos(j * 0.68) * 0.4,
        y = 5.03 + j * 0.27;
      const p = new V(x, y, z);
      structure.beam(ink, p, new V(x, 10.84, z), 0.013);
      structure.beam(
        bronze,
        new V(x, 10.84, z),
        new V(s * 11.91, 13.46, 20),
        0.02,
      );
      lamps.rock(0xffcc80, x, y, z, 0.17, 0.34, 0.17, 1);
      for (const sign of [-1, 1])
        structure.cyl(bronze, x, y + sign * 0.29, z, 0.119, 0.106, 1, 8);
      lights.push(p);
    }
    for (const x of [-0.74, 0.74]) lights.push(new V(s * 7.42 + x, 3.5, 30));
  }
  const canvas = sails.mesh(),
    rig = structure.mesh(),
    glints = lamps.mesh(false);
  const luminous = new T.InstancedMesh(
    new T.PlaneGeometry(3, 3),
    new T.MeshBasicMaterial({
      map: halo,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      color: amber,
      opacity: 0.45,
      side: T.DoubleSide,
    }),
    lights.length,
  );
  lights.forEach((p, i) =>
    luminous.setMatrixAt(i, matrix.makeTranslation(p.x, p.y, p.z)),
  );
  root.add(canvas, rig, glints, luminous);
  // Long, low gondolas on the east-west currents. One instanced hull and
  // one row of luminous portholes for the entire district's ferry traffic.
  const hull = new Kit(),
    glass = new Kit();
  hull.rock(0x162238, 0, 0, 0, 5.6, 0.95, 1.15, 1);
  hull.rock(bronze, 0, -0.21, 0, 6.1, 0.47, 1.19, 1);
  hull.rock(ink, -0.52, 0.7, 0, 4.54, 0.97, 0.97, 1);
  for (const s of [-1, 1]) {
    for (let i = -4; i <= 3; i++)
      glass.box(
        0xffdd99,
        i * 0.8,
        0.82,
        s * (0.984 - i * i * 0.014),
        0.62,
        0.48,
        0.061,
      );
    hull.beam(
      trim,
      new V(-4.5, 0.38, 0.72 * s),
      new V(4.7, 0.18, 0.72 * s),
      0.079,
      0.34,
    );
    hull.tri(
      new V(-4, 0, s * 0.88),
      new V(2, 0.21, s * 0.88),
      new V(-6, 1.73, s * 3.22),
      0x328887,
    );
    hull.beam(trim, new V(-6, 1.73, s * 3.22), new V(2, 0.21, s * 0.88), 0.067);
    glass.beam(
      0x9bf6ff,
      new V(-6, 1.73, s * 3.22),
      new V(-11, 1.83, s * 3.22),
      0.069,
      0.02,
    );
  }
  const fleet = [hull.mesh(), glass.mesh(false)].map((m) => {
    const group = new T.InstancedMesh(m.geometry, m.material, 10);
    root.add(group);
    group.frustumCulled = false;
    return group;
  });
  // Dye the court standards with the local heraldry. A single shared weave
  // moves at the free ends only, keeping each top edge attached to its bar.
  const flag = new T.PlaneGeometry(1.48, 1, 12, 28);
  const flagTime = { value: 0 },
    rays = { value: 8 };
  const silk = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    roughness: 0.7,
  });
  silk.onBeforeCompile = (s) => {
    s.uniforms.flightTime = flagTime;
    s.uniforms.petals = rays;
    s.vertexShader =
      "varying vec2 weave;uniform float flightTime;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
    #include <begin_vertex>
    weave=uv;
    float t=flightTime*1.93+instanceMatrix[3].x*.52;
    float loose=1.-uv.y;
    transformed.z+=loose*(.18+.13*sin(t+uv.y*6.)+.089*sin(uv.x*13.+t));
    transformed.x+=loose*loose*.13*sin(t+uv.y*6.);
  `,
      );
    s.fragmentShader =
      "varying vec2 weave;uniform float petals;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    vec2 delta=(weave-vec2(.5,.69))*vec2(1.,4.75);
    float d=length(delta);
    float star=cos(atan(delta.y,delta.x)*petals);
    float feathered=smoothstep(.0,.02,.186+.079*star-d);
    float border=abs(weave.x-.5);
    float inlay=max(feathered,1.-smoothstep(.008,.022,abs(d-.33)));
    inlay=max(inlay,1.-smoothstep(.01,.027,abs(border-.43)));
    inlay=max(inlay,(1.-smoothstep(.0,.03,abs(border-.19-.12*sin(weave.y*33.))))*(1.-smoothstep(.4,.56,weave.y)));
    diffuseColor.rgb*=.8+.26*sin(weave.x*13.6);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.57,.17),inlay);
  `,
      );
  };
  const standards = new T.InstancedMesh(flag, silk, 8);
  root.add(standards);
  for (let i = 0; i < 8; i++) {
    const s = i < 4 ? -1 : 1,
      k = i % 4,
      length = 7.9 - 0.87 * k;
    standards.setMatrixAt(
      i,
      matrix
        .makeScale(1, length, 1)
        .setPosition(
          s * (8.26 + k * 1.79),
          10.13 - length / 2,
          23.076 - k * 0.52,
        ),
    );
  }
  // Paired gull wings share the same wing root, even while banking.
  const wing = new Kit();
  wing.tri(
    new V(0, 0, 0.17),
    new V(0.58, 0.14, -0.12),
    new V(0, 0, -0.24),
    0x302536,
  );
  wing.tri(
    new V(0, 0, 0.17),
    new V(0.49, 0.165, 0.115),
    new V(0.58, 0.14, -0.12),
    0x4a4348,
  );
  wing.tri(
    new V(0.49, 0.165, 0.115),
    new V(0.58, 0.14, -0.12),
    new V(1.12, 0.015, -0.18),
    0x302536,
  );
  const gull = wing.mesh();
  const flock = new T.InstancedMesh(gull.geometry, gull.material, 54);
  flock.frustumCulled = false;
  root.add(flock);
  const bank = new T.Euler(),
    mirror = new V(-1, -1, 1);
  let current = -1;
  return {
    update(d: District, t: number, player: V, eye: V) {
      if (d.id !== current) {
        current = d.id;
        root.position.set(d.x, 0, d.z);
        canvas.material.color
          .set(customs[d.id].trim)
          .lerp(new T.Color(0xffffff), 0.54);
        shops(d);
        silk.color.set(customs[d.id].roof);
        rays.value = [4, 6, 12, 5, 16, 9, 3, 8, 7][d.id];
      }
      // The sail rig has its own posts just in front of the booths.
      for (const { mesh, foot, tip } of uprights) {
        foot.set(d.x + tip.x, 0, d.z + tip.z);
        mesh.visible = !blocksView(eye, player, foot, tip.y);
      }
      flagTime.value = t;
      flock.visible = player.y > 14;
      if (flock.visible)
        for (let n = 0; n < 27; n++) {
          const angle = t * 0.235 + n * 0.127 + Math.floor(n / 9) * 2.48;
          const radius = 51 + 9 * Math.sin(n * 3.6);
          const flap =
            0.14 +
            0.46 *
              Math.sin(t * 6.42 + n * 2.42) *
              Math.max(0, Math.sin(t * 0.93 + n));
          for (const side of [-1, 1]) {
            matrix.makeRotationFromEuler(
              bank.set(0, -angle - Math.PI * 0.5, side * flap + 0.21, "YXZ"),
            );
            if (side < 0) matrix.scale(mirror);
            matrix.setPosition(
              Math.cos(angle) * radius,
              91 + Math.cos(angle * 3 + n) * 4 + (n % 9),
              69 + Math.sin(angle) * radius,
            );
            flock.setMatrixAt(2 * n + (side > 0 ? 1 : 0), matrix);
          }
        }
      flock.instanceMatrix.needsUpdate = flock.visible;
      const near =
        player.y < 72 &&
        Math.abs(player.z - d.z - 30) < 100 &&
        Math.abs(player.x - d.x) < 100;
      rig.visible = canvas.visible = glints.visible = luminous.visible = near;
      bays.visible = player.y < 64;
      for (const panel of panels) panel.visible = bays.visible;
      for (let i = 0; i < 10; i++) {
        const s = i % 2 ? -1 : 1;
        const x = (((i * 73 + 92 + t * (11 + (i % 3) * 4)) % 524) - 262) * s;
        matrix
          .makeRotationY(s > 0 ? 0 : Math.PI)
          .setPosition(
            x,
            54 + 18 * (i % 3) + Math.sin(t * 1.3 + i),
            [44, 88, -44, -88, 132][i % 5],
          );
        for (const batch of fleet) batch.setMatrixAt(i, matrix);
      }
      for (const batch of fleet) batch.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      map.dispose();
    },
  };
}
