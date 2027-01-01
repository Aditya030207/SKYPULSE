import { architecture } from "./architecture";
import { REALISM_CONFIG as cfg } from "../realism";
import { customs } from "./customs";
import { landmark } from "./landmarks";
import * as T from "three";
import { V } from "../game/movement";
import {
  half,
  rng,
  span,
  turretProfile,
  type Kingdom,
  type House,
} from "./kingdom";
import { foliage, stone } from "./materials";
import { glow, TAU, noise } from "../art/mesh";
import { waterfall } from "../art/world";

type StreetProp = {
  box: T.Box3;
  parts: { mesh: T.InstancedMesh; slot: number; transform: T.Matrix4 }[];
  hidden: boolean;
};
type Item = { matrix: T.Matrix4; color: number; prop?: StreetProp };
export function capital(map: Kingdom, scene: T.Scene) {
  const r = rng(987),
    leaves = foliage(),
    leafCard = new T.PlaneGeometry(),
    stonework = stone(),
    box = new T.BoxGeometry(),
    spire = new T.CylinderGeometry(0.04, 1, 1, 10),
    drum = new T.CylinderGeometry(1, 1, 1, 12),
    orb = new T.SphereGeometry(1, 16, 10),
    rock = new T.DodecahedronGeometry(1),
    crown = new T.IcosahedronGeometry(1, 1);
  const brick = new T.MeshStandardMaterial({ map: noise, roughness: 0.8 }),
    metal = new T.MeshStandardMaterial({
      map: noise,
      metalness: 0.35,
      roughness: 0.36,
    }),
    glass = new T.MeshStandardMaterial({
      metalness: 0.22,
      roughness: 0.19,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
    light = new T.MeshBasicMaterial({ toneMapped: false });
  const gold = 0xe4ad56,
    cream = 0xffedce,
    ink = 0x283953,
    brass = 0xa66939;
  const animation: ((t: number) => void)[] = [];
  const props: StreetProp[] = [];
  let prop: StreetProp | undefined;
  // Hide only the intervening tree or stall along the street,
  // retaining a stable third-person camera and instancing the whole market.
  const hidden = new T.Matrix4().makeScale(0, 0, 0),
    ray = new T.Ray(),
    hit = new V();
  // Soften foreground foliage and moving ornaments. Structural pieces
  // are protected by the same solids as the character and camera.
  const runner = { value: new V() },
    patched = new Set<T.Material>();
  const corridor = {
    value: new T.Vector2(cfg.camera.sightRadius, cfg.camera.edgeFade),
  };
  // Don't punch sightline holes through a real wall or the underside of a
  // bridge. The camera arm already prevents these solids from hiding the hero.
  const solid = new Set<T.Material>([
    ...stonework.facades,
    stonework.plaza,
    stonework.roof,
    stonework.slate,
    glass,
  ]);
  function softenForeground(mat: T.Material) {
    if (solid.has(mat)) return;
    if (patched.has(mat)) return;
    patched.add(mat);
    const original = mat.onBeforeCompile.bind(mat),
      key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + "/runner-sight";
    mat.onBeforeCompile = (shader, renderer) => {
      original(shader, renderer);
      shader.uniforms.runnerCentre = runner;
      shader.uniforms.corridor = corridor;
      shader.vertexShader =
        "varying vec3 sightPosition;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
        #ifdef USE_INSTANCING
          sightPosition=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        #else
          sightPosition=(modelMatrix*vec4(transformed,1.)).xyz;
        #endif`,
        );
      shader.fragmentShader =
        "varying vec3 sightPosition; uniform vec3 runnerCentre; uniform vec2 corridor;\n" +
        shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
        vec3 lineToRunner=runnerCentre-cameraPosition;
        vec3 toSurface=sightPosition-cameraPosition;
        float along=dot(toSurface,lineToRunner)/max(.001,dot(lineToRunner,lineToRunner));
        if(along>0. && along<1. && sightPosition.y>runnerCentre.y-.99){
          float radius=length(toSurface-along*lineToRunner);
          float visible=smoothstep(corridor.x,corridor.x+corridor.y,radius);
          if(visible<1. && visible<=fract(dot(floor(gl_FragCoord.xy),vec2(.75487767,.56984029)))) discard;
        }`,
        );
    };
  }
  function clearSightline(player: V, eye: V) {
    runner.value.copy(player).y += 1.04;
    ray.origin.copy(player).y += 1.04;
    const length = ray.direction.subVectors(eye, ray.origin).length();
    ray.direction.normalize();
    for (const shop of props) {
      const blocked =
        shop.box.containsPoint(eye) ||
        (!!ray.intersectBox(shop.box, hit) &&
          hit.distanceTo(ray.origin) < length);
      if (blocked === shop.hidden) continue;
      shop.hidden = blocked;
      for (const { mesh, slot, transform } of shop.parts) {
        mesh.setMatrixAt(slot, blocked ? hidden : transform);
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }
  // Preserve the order of projecting trim while keeping its outside
  // surface within the capsule clearance. Fit rotated pieces in world axes
  // once at batch creation, leaving walkable decks and bridges untouched.
  let facade: import("../game/movement").Deck | undefined;
  let lantern: House | undefined;
  const bounds = new T.Box3();
  function fitTrim(
    matrix: T.Matrix4,
    geo: T.BufferGeometry,
    b: NonNullable<typeof facade>,
  ) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    bounds.copy(geo.boundingBox!).applyMatrix4(matrix);
    const e = matrix.elements;
    for (const axis of ["x", "z"] as const) {
      const centre = b.p[axis],
        span = axis === "x" ? b.w : b.d;
      const lo = bounds.min[axis] - centre,
        hi = bounds.max[axis] - centre;
      // Keep the relief *inside* the physical face. A millimetre of
      // overhang is enough to swallow a cable running parallel to a wall.
      const depth = Math.min(cfg.parkour.facadeDepth, span);
      const inner = span - depth;
      if ((lo >= -inner && hi <= inner) || hi - lo < 1e-7) continue;
      const fit = (n: number) =>
        Math.abs(n) <= inner
          ? n
          : Math.sign(n) *
            (span -
              depth *
                Math.exp((inner - Math.abs(n)) / cfg.parkour.trimFalloff));
      const scale = (fit(hi) - fit(lo)) / (hi - lo),
        j = axis === "x" ? 0 : 2;
      e[j] *= scale;
      e[j + 4] *= scale;
      e[j + 8] *= scale;
      e[j + 12] = centre + fit(lo) + (e[j + 12] - centre - lo) * scale;
    }
  }
  const batches = new Map<T.BufferGeometry, Map<T.Material, Item[]>>();
  function add(
    geo: T.BufferGeometry,
    mat: T.Material,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    if (!batches.has(geo)) batches.set(geo, new Map());
    const m = batches.get(geo)!;
    if (!m.has(mat)) m.set(mat, []);
    const matrix = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(rx, ry, rz))
      .scale(new V(w, h, d))
      .setPosition(x, y, z);
    if (facade) fitTrim(matrix, geo, facade);
    if (lantern?.top && lantern.crown) {
      // Project the ornament onto the tier it reaches. Fit the rotated
      // instance once, keeping walkable lips and the summit clear.
      if (!geo.boundingBox) geo.computeBoundingBox();
      bounds.copy(geo.boundingBox!).applyMatrix4(matrix);
      const [first, summit] = lantern.crown;
      const high = bounds.max.y,
        low = bounds.min.y;
      if (high > summit.p.y) {
        const floor = Math.min(low, summit.p.y - cfg.parkour.facadeDepth);
        const scale = (summit.p.y - floor) / (high - low);
        const e = matrix.elements;
        e[1] *= scale;
        e[5] *= scale;
        e[9] *= scale;
        e[13] = floor + (e[13] - low) * scale;
      }
      const tier =
        high > first.p.y
          ? summit
          : high > lantern.top.p.y
            ? first
            : lantern.top;
      fitTrim(matrix, geo, tier);
    }
    m.get(mat)!.push({ matrix, color, prop });
  }
  const dress = architecture(add, {
    box,
    drum,
    rock,
    orb,
    spire,
    metal,
    light,
    brick,
  });
  const ranges: { obj: T.InstancedMesh; x: number; z: number; lod: boolean }[] =
    [];
  function batch(district?: { x: number; z: number }, lod = false) {
    for (const [geo, groups] of batches)
      for (const [mat, items] of groups) {
        softenForeground(mat);
        const m = new T.InstancedMesh(geo, mat, items.length);
        items.forEach(({ matrix, color, prop }, i) => {
          prop?.parts.push({ mesh: m, slot: i, transform: matrix });
          m.setMatrixAt(i, matrix);
          m.setColorAt(i, new T.Color(color));
        });
        m.castShadow = mat !== light;
        m.receiveShadow = true;
        scene.add(m);
        if (district)
          ranges.push({ obj: m, x: district.x, z: district.z, lod });
      }
    batches.clear();
  }
  function tree(x: number, z: number, height: number, tone: number, y = 0) {
    add(
      drum,
      brick,
      0x513b32,
      x,
      y + height * 0.34,
      z,
      height * 0.021,
      height * 0.69,
      height * 0.021,
    );
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4,
        dx = Math.cos(a) * height * 0.21,
        dz = Math.sin(a) * height * 0.21;
      const h = y + height * (0.56 + r() * 0.38);
      // Each spray grows out from a fork in the trunk.
      const dy = h - y - height * 0.34;
      add(
        drum,
        brick,
        0x45352e,
        x + dx * 0.5,
        y + height * 0.34 + dy * 0.5,
        z + dz * 0.5,
        height * 0.012,
        Math.hypot(dy, dx, dz),
        height * 0.012,
        Math.atan2(dz, dy),
        0,
        -Math.atan2(dx, Math.hypot(dy, dz)),
      );
      add(
        crown,
        brick,
        tone,
        x + dx,
        h,
        z + dz,
        height * 0.107,
        height * 0.095,
        height * 0.112,
        r(),
        r(),
      );
      for (let j = 0; j < 4; j++) {
        const angle = j * Math.PI * 0.5 + r() * 0.4;
        add(
          leafCard,
          leaves,
          j % 2 ? tone : tone === 0xb95376 ? 0xff90a5 : 0xa3b957,
          x + dx + Math.sin(angle) * height * 0.14,
          h + height * (-0.03 + r() * 0.12),
          z + dz + Math.cos(angle) * height * 0.14,
          height * 0.68,
          height * 0.58,
          1,
          -0.5 + r() * 0.47,
          angle,
          r() * 1.4,
        );
      }
    }
  }
  function halo(x: number, y: number, z: number, rad: number, tilt: number) {
    const group = new T.Group();
    group.position.set(x, y, z);
    scene.add(group);
    const ring = new T.Mesh(new T.TorusGeometry(rad, 0.32, 7, 96), metal);
    ring.rotation.x = Math.PI / 2;
    ring.material = new T.MeshStandardMaterial({
      color: gold,
      emissive: 0x935020,
      metalness: 0.45,
    });
    group.add(ring);
    const rim = new T.Mesh(
      new T.TorusGeometry(rad - 1.1, 0.09, 4, 96),
      new T.MeshBasicMaterial({ color: 0xffebb2 }),
    );
    rim.rotation.x = Math.PI / 2;
    group.add(rim);
    for (let i = 0; i < 12; i++) {
      const jewel = new T.Mesh(new T.OctahedronGeometry(1), ring.material);
      jewel.position.set(
        rad * Math.cos((i * TAU) / 12),
        0,
        rad * Math.sin((i * TAU) / 12),
      );
      jewel.scale.set(0.65, i % 3 ? 1.3 : 3.4, 0.65);
      group.add(jewel);
    }
    group.rotation.z = tilt;
    animation.push((t) => {
      group.rotation.y = t * 0.048;
      group.rotation.x = 0.09 * Math.sin(t * 0.32);
    });
  }
  function falls(x: number, y: number, z: number, side: number, w: number) {
    const fall = waterfall(w);
    fall.position.set(x, y, z);
    fall.rotation.y = side;
    fall.scale.y = 4;
    scene.add(fall);
    animation.push((t) => {
      fall.material.uniforms.t.value = t;
    });
  }
  for (const d of map.districts) {
    const { x, z, id } = d,
      local = customs[id],
      roof = local.roof;
    add(box, stonework.plaza, 0xcebcaa, x, -0.32, z, half * 2, 0.64, half * 2);
    add(box, brick, 0x584855, x, -19, z, half * 2 - 2, 36, half * 2 - 2);
    for (const s of [-1, 1])
      for (let j = 0; j < 2; j++) {
        for (let i = -10; i <= 10; i++) {
          const X = x + (j ? i * 21 : s * (half - 12)),
            Z = z + (j ? s * (half - 12) : i * 21);
          add(
            rock,
            brick,
            [0x554d60, 0x685965, 0x887061][Math.floor(r() * 3)],
            X,
            -65 - r() * 25,
            Z,
            15 + r() * 7,
            44 + r() * 21,
            16 + r() * 6,
            0,
            r(),
            0.12 * r(),
          );
          add(rock, brick, 0x557044, X, -5, Z, 15, 5, 15, 0, r());
          if (i % 4 === 1) tree(X, Z, 5 + r() * 5, local.tree);
        }
        for (let t = -4; t <= 4; t++) {
          const a = j ? 44 * t : 6 * s,
            b = j ? 6 * s : 44 * t;
          add(
            box,
            stonework.slate,
            0xcd9556,
            x + a,
            0.012,
            z + b,
            j ? 44 : 0.38,
            0.02,
            j ? 0.38 : 44,
          );
        }
        const fx = x + (j ? 69 : s * (half + 3)),
          fz = z + (j ? s * (half + 3) : 69);
        falls(fx, -95, fz, j ? (s === 1 ? 0 : Math.PI) : (s * Math.PI) / 2, 51);
      }
    for (const park of d.parks) {
      add(box, stonework.slate, 0x648649, park.x, 0.012, park.z, 31, 0.03, 31);
      for (let i = 0; i < 6; i++)
        tree(
          park.x + 24 * r() - 12,
          park.z + 24 * r() - 12,
          5 + 7 * r(),
          id === 8 ? 0xb3566a : i % 2 ? 0x587a43 : 0x315942,
        );
    }
    // The court is the first sight on foot. Build a layered fanlight, carved
    // arch and lanterns into the wall so the central run-up stays unobstructed.
    facade = d.spire;
    // Give the entrance priority over the ordinary wall panels in fitTrim.
    const front = d.spire.p.z + d.spire.d + 1.65;
    add(box, brick, 0x181827, x, 3.85, front, 10.6, 7.7, 0.07);
    add(drum, metal, roof, x, 7.7, front, 5.3, 0.12, 5.3, Math.PI / 2);
    for (let j = 0; j < 32; j++) {
      const a = ((j + 0.5) * Math.PI) / 32;
      const dx = Math.cos(a),
        dy = Math.sin(a);
      add(
        box,
        brick,
        j % 2 ? local.wall : cream,
        x + dx * 5.81,
        7.7 + dy * 5.81,
        front + 0.14,
        0.98,
        0.55,
        0.37,
        0,
        0,
        a,
      );
      add(
        box,
        metal,
        gold,
        x + dx * 5.18,
        7.7 + dy * 5.18,
        front + 0.18,
        0.16,
        0.54,
        0.26,
        0,
        0,
        a,
      );
      if (j % 2) {
        add(
          box,
          metal,
          gold,
          x + dx * 3.05,
          7.7 + dy * 3.05,
          front + 0.14,
          4.44,
          0.086,
          0.17,
          0,
          0,
          a,
        );
        add(
          box,
          light,
          local.trim,
          x + dx * 4.5,
          7.7 + dy * 4.5,
          front + 0.21,
          0.54,
          0.19,
          0.12,
          0,
          0,
          a,
        );
      }
    }
    add(box, metal, gold, x, 7.67, front + 0.24, 10.7, 0.17, 0.22);
    add(
      box,
      metal,
      gold,
      x,
      5.52,
      front + 0.28,
      2.54,
      2.54,
      0.12,
      0,
      0,
      Math.PI / 4,
    );
    add(
      box,
      metal,
      roof,
      x,
      5.52,
      front + 0.39,
      2.18,
      2.18,
      0.13,
      0,
      0,
      Math.PI / 4,
    );
    add(
      box,
      light,
      local.trim,
      x,
      5.52,
      front + 0.49,
      0.9,
      0.9,
      0.12,
      0,
      0,
      Math.PI / 4,
    );
    for (const side of [-1, 1]) {
      facade = d.spire;
      const sx = x + side * 5.76;
      add(drum, brick, cream, sx, 3.88, front, 0.54, 7.76, 0.54);
      for (const y of [0.24, 0.66, 6.84, 7.51])
        add(drum, metal, gold, sx, y, front, 0.73, 0.31, 0.73);
      for (let n = 0; n < 5; n++) {
        const px = x + side * (n + 0.5);
        add(
          box,
          brick,
          n % 2 ? ink : roof,
          px,
          3.8,
          front + 0.074,
          0.964,
          7.53,
          0.06,
        );
        add(box, metal, brass, px + 0.4, 3.8, front + 0.13, 0.041, 7.53, 0.067);
      }
      add(
        box,
        light,
        local.trim,
        x + side * 0.075,
        3.8,
        front + 0.164,
        0.056,
        7.52,
        0.062,
      );
      facade = undefined;
      for (let i = 0; i < 4; i++) {
        const X = x + side * (8.26 + i * 1.79),
          Z = z + 23 - i * 0.52;
        const length = 7.9 - i * 0.87;
        add(box, metal, brass, X, 12.35, Z, 0.066, 4.75, 0.066);
        add(box, metal, gold, X, 10.16, Z, 1.64, 0.091, 0.088);
        add(
          box,
          brick,
          i % 2 ? roof : ink,
          X,
          10.13 - length / 2,
          Z,
          1.44,
          length,
          0.067,
        );
        add(
          box,
          metal,
          gold,
          X,
          10.13 - length,
          Z,
          0.999,
          0.999,
          0.073,
          0,
          0,
          Math.PI / 4,
        );
        add(
          box,
          light,
          local.trim,
          X,
          10.13 - length + 0.27,
          Z + 0.058,
          0.46,
          0.46,
          0.062,
          0,
          0,
          Math.PI / 4,
        );
        add(
          box,
          metal,
          gold,
          X,
          10.13 - length * 0.47,
          Z + 0.062,
          0.038,
          length * 0.84,
          0.035,
        );
      }
      // Tall branching luminaires and paired inlaid guide lines frame
      // the market. Keep the lights out of the pedestrian lanes.
      for (let i = 0; i < 4; i++) {
        const X = x + side * (7.42 + i * 6.35),
          Z = z + 30;
        add(drum, metal, ink, X, 2.06, Z, 0.084, 4.12, 0.084);
        add(drum, metal, brass, X, 0.32, Z, 0.21, 0.64, 0.21);
        add(box, metal, gold, X, 4.14, Z, 1.82, 0.074, 0.074);
        for (const dir of [-1, 1]) {
          const xp = X + 0.74 * dir;
          add(box, metal, brass, xp, 3.88, Z, 0.03, 0.52, 0.03);
          add(orb, light, 0xffdda2, xp, 3.5, Z, 0.175, 0.361, 0.175);
          add(spire, metal, gold, xp, 3.87, Z, 0.256, 0.328, 0.256);
          add(spire, metal, ink, xp, 3.146, Z, 0.19, 0.213, 0.19, Math.PI);
        }
      }
      for (const lane of [5.3, 5.62])
        add(box, metal, gold, x + lane * side, 0.025, z + 24, 0.079, 0.016, 41);
    }
    // Suspended lines sag under the weight of the pennants.
    for (let line = 0; line < 2; line++) {
      const Z = z + 25 + line * 9.6;
      for (let j = -16; j <= 16; j++) {
        const X = x + j * 0.84,
          Y = 6.15 + line * 1.44 + j * j * 0.008;
        add(
          box,
          metal,
          brass,
          X,
          Y,
          Z,
          0.91,
          0.031,
          0.031,
          0,
          0,
          Math.atan(0.019 * j),
        );
        if (j % 4 === 0) {
          add(orb, light, 0xffbd5f, X, Y - 0.26, Z, 0.156, 0.239, 0.156);
          add(drum, metal, gold, X, Y - 0.094, Z, 0.105, 0.108, 0.105);
        } else {
          add(
            box,
            brick,
            j % 2 ? roof : 0xb94b31,
            X,
            Y - 0.387,
            Z,
            0.58,
            0.74,
            0.044,
            -0.15,
            0,
            j * 0.009,
          );
          add(
            box,
            metal,
            gold,
            X,
            Y - 0.55,
            Z + 0.112,
            0.188,
            0.188,
            0.028,
            -0.15,
            0,
            0.785,
          );
        }
      }
    }
    // Garden arcades, running water, fruit sellers and overhanging trees.
    for (const terrace of d.terraces) {
      const { x: X, y: H, z: Z } = terrace.p;
      const sign = Math.sign(X - x),
        thickness = terrace.thickness!;
      facade = terrace;
      add(
        box,
        stonework.slate,
        cream,
        X,
        H - thickness / 2,
        Z,
        2 * terrace.w,
        thickness,
        2 * terrace.d,
      );
      add(
        box,
        metal,
        gold,
        X,
        H - 1,
        Z,
        2 * terrace.w + 0.54,
        0.54,
        2 * terrace.d + 0.4,
      );
      add(box, brick, 0x38573d, X, H - 0.04, Z + 9, 33, 0.13, 7);
      // Project the masonry relief onto the fascia, not into the underpass.
      for (let i = 0; i < 6; i++)
        add(
          rock,
          brick,
          0x6d6170,
          X - 15 + i * 6,
          H - thickness / 2,
          Z + terrace.d - 0.47,
          3,
          thickness * 0.45,
          0.78,
        );
      facade = undefined;
      const cascade = waterfall(8);
      cascade.position.set(X + sign * 10, H * 0.5, z + 18.5);
      cascade.scale.y = H / 48;
      scene.add(cascade);
      animation.push((t) => (cascade.material.uniforms.t.value = t));
      for (let j = 0; j < 6; j++) {
        const px = x + sign * (10 + j * 4.7),
          pz = z + 32;
        tree(px, pz, 6 + r() * 5, j % 2 ? local.tree : 0x355438);
        add(drum, stonework.slate, cream, px, 0.32, pz, 1.6, 0.64, 1.6);
        add(drum, metal, gold, px, 0.61, pz, 1.71, 0.09, 1.71);
        for (let q = 0; q < 12; q++) {
          const angle = (q * TAU) / 12,
            X = px + Math.cos(angle) * 1.2,
            Z = pz + Math.sin(angle) * 1.2;
          add(
            leafCard,
            leaves,
            q % 2 ? 0x729841 : local.tree,
            X,
            0.93,
            Z,
            1.37,
            1.17,
            1,
            -0.28,
            1.57 - angle,
            r(),
          );
          add(
            leafCard,
            leaves,
            q % 3 ? 0x91b053 : local.trim,
            X,
            1.02,
            Z,
            0.83,
            0.85,
            1,
            -0.56,
            r() * 4,
            r(),
          );
          if (q % 2 === 0)
            add(drum, metal, gold, X, 0.49, Z, 0.044, 0.44, 0.044);
        }
      }
      for (let j = 0; j < 5; j++) {
        const gx = x + sign * (10 + j * 5.7),
          gz = z + 46;
        prop = {
          box: new T.Box3(
            new V(gx - 2.42, -0.05, gz - 1.76),
            new V(gx + 2.42, 3.52, gz + 1.76),
          ),
          parts: [],
          hidden: false,
        };
        props.push(prop);
        const cloth = [roof, 0x9c3547, roof, 0xc47132, roof][j];
        for (const m of [-1, 1])
          for (const q of [-1, 1])
            add(box, brick, 0x593a2e, gx + m * 2, 1.5, gz + q, 0.11, 3, 0.11);
        for (let m = 0; m < 9; m++) {
          const col = m % 2 ? cream : cloth;
          add(
            box,
            brick,
            col,
            gx + (m - 4) * 0.52,
            3,
            gz,
            0.53,
            0.12,
            3.3,
            -0.2,
          );
          add(
            box,
            brick,
            col,
            gx + (m - 4) * 0.52,
            2.55,
            gz - 1.6,
            0.52,
            0.37,
            0.09,
          );
        }
        add(box, brick, 0x7d4929, gx, 0.49, gz - 0.45, 4.22, 0.98, 1.09);
        for (let m = 0; m < 13; m++) {
          const xx = gx + (m - 6) * 0.29,
            yy = 1.13 + r() * 0.15,
            zz = gz - 0.52 + r() * 0.29;
          const col = [roof, brass, local.trim][m % 3];
          if (id === 3 || id === 8) {
            add(drum, brick, 0xa15e44, xx, 1.08, zz, 0.13, 0.21, 0.13);
            add(
              rock,
              brick,
              m % 3 ? local.tree : local.trim,
              xx,
              yy + 0.09,
              zz,
              0.17,
              0.21,
              0.17,
            );
          } else if (id === 0 || id === 7) {
            add(drum, metal, brass, xx, 1.17, zz, 0.126, 0.37, 0.126);
            add(
              drum,
              light,
              id === 0 ? local.trim : 0xff9e55,
              xx,
              1.18,
              zz,
              0.129,
              0.2,
              0.129,
            );
          } else if (id === 5 || id === 1) {
            add(
              drum,
              brick,
              id === 1 ? cream : col,
              xx,
              1.135,
              zz,
              0.123,
              0.75,
              0.123,
              1.57,
            );
            add(drum, metal, brass, xx, 1.135, zz, 0.127, 0.08, 0.127, 1.57);
          } else if (id === 2)
            add(drum, metal, col, xx, yy, zz, 0.19, 0.16, 0.19, 0, 0, 1.57);
          else if (id === 6)
            add(
              spire,
              metal,
              col,
              xx,
              yy,
              zz,
              0.164,
              0.45,
              0.164,
              0,
              0.21,
              0.2,
            );
          else add(box, brick, cream, xx, 1.13, zz, 0.255, 0.26, 0.27);
        }
        prop = undefined;
      }
    }
    for (const path of map.skyways) {
      const { x: X, y: Y, z: Z } = path.p;
      if (Math.abs(X - x) > half || Math.abs(Z - z) > half) continue;
      const span = path.w * 2;
      facade = path;
      add(box, stonework.roof, cream, X, Y - 0.65, Z, span, 1.3, path.d * 2);
      for (const sign of [-1, 1]) {
        const edge = Z + sign * (path.d - 0.06);
        add(box, metal, gold, X, Y - 0.22, edge, span, 0.24, 0.35);
        add(box, brick, ink, X, Y - 1.04, edge, span, 0.44, 0.29);
        add(box, light, 0xffd87a, X, Y - 0.82, edge, span, 0.07, 0.32);
        // Keep the truss and marker lights on the fascia. The full
        // opening below the deck and the landing above it are traversable.
        const bays = Math.ceil(span / 2),
          bay = span / bays;
        for (let j = 0; j < bays; j++) {
          const X0 = X - span / 2 + (j + 0.5) * bay;
          add(
            box,
            metal,
            brass,
            X0,
            Y - 0.62,
            edge + sign * 0.11,
            Math.hypot(bay, 0.66),
            0.13,
            0.1,
            0,
            0,
            (j % 2 ? 1 : -1) * Math.atan2(0.66, bay),
          );
          if (!j || j === bays - 1) {
            add(
              box,
              metal,
              gold,
              X0,
              Y - 0.62,
              edge + sign * 0.14,
              0.53,
              0.53,
              0.1,
              0,
              0,
              Math.PI / 4,
            );
            add(
              orb,
              light,
              0xffcc87,
              X0,
              Y - 0.62,
              edge + sign * 0.2,
              0.205,
              0.205,
              0.065,
            );
          }
        }
      }
      facade = undefined;
    }
    for (const h of d.houses) {
      const b = h.base,
        { x: X, y: H, z: Z } = b.p,
        w = b.w * 2,
        l = b.d * 2;
      const masonry =
        h.style >= 6
          ? 0xfffaff
          : [0xfff2d4, 0xdeb9a2, 0xfff8ee, 0xbcadad, 0xf2d8ba][
              Math.floor(r() * 5)
            ];
      const paint =
        h.style >= 6
          ? 0x233e58
          : r() < 0.48
            ? roof
            : [0x3a536a, 0x526674, 0x6f4750, 0x2f5452][Math.floor(4 * r())];
      const palace = h.style === 7;
      const wall = new T.Color(masonry)
        .lerp(new T.Color(local.wall), id === 6 ? 0.91 : palace ? 0.87 : 0.64)
        .getHex();
      const tile = new T.Color(paint)
        .lerp(new T.Color(roof), h.style >= 6 ? 1 : 0.78)
        .getHex();
      facade = b;
      dress(h, tile, wall);
      add(
        box,
        palace && id === 4 ? stonework.slate : stonework.facades[id],
        wall,
        X,
        H / 2,
        Z,
        w,
        H,
        l,
      );
      if (id === 4 && (palace || h.style === 0 || (H > 47 && h.style !== 6))) {
        const wings = palace ? 6 : 3;
        for (const side of [-1, 1])
          for (let i = 0; i < wings; i++) {
            const px = X + (i / (wings - 1) - 0.5) * (w - 4),
              pz = Z + side * (l / 2 + 0.28);
            const tall = H * (0.82 + Math.cos(i * 1.7) * 0.06);
            add(box, brick, ink, px, H * 0.5, pz, 1.7, tall, 0.71);
            add(
              box,
              light,
              palace ? 0xa7faff : 0xffce8f,
              px,
              H * 0.59,
              pz + side * 0.42,
              0.37,
              tall * 0.66,
              0.24,
            );
            for (const t of [-1, 1]) {
              add(
                drum,
                brick,
                cream,
                px + t * 0.96,
                H * 0.5,
                pz,
                0.39,
                H,
                0.39,
              );
              if (Math.abs(px - X) > 4)
                add(
                  spire,
                  metal,
                  gold,
                  px + t * 0.96,
                  H - 1.73,
                  pz,
                  0.42,
                  3.45,
                  0.42,
                );
            }
          }
        for (const y of [H * 0.26, H * 0.48, H * 0.73, H * 0.91]) {
          add(box, metal, gold, X, y, Z, w + 2.25, 0.48, l + 2.25);
          add(box, brick, cream, X, y - 0.72, Z, w + 2.04, 0.92, l + 2.04);
        }
      }
      // Break up long vertical walls with recessed bays, copper valances,
      // dormers and rising stone buttresses. Leave the roof centre walkable.
      if (id === 4 && H > 44 && h.style !== 6) {
        const layers = Math.min(4, Math.floor(H / 23));
        for (const side of [-1, 1]) {
          for (let row = 1; row <= layers; row++) {
            const y = (H * row) / (layers + 1),
              x0 = X + side * (w * 0.5 + 0.51);
            add(box, stonework.slate, cream, x0, y, Z, 1.31, 0.74, l + 0.5);
            add(box, metal, tile, x0, y - 0.64, Z, 1.65, 0.72, l + 0.17);
            add(box, metal, gold, x0, y - 0.87, Z, 1.77, 0.13, l + 0.12);
            for (const n of [-1, 1]) {
              const zz = Z + l * 0.33 * n;
              add(box, stonework.slate, wall, x0, y - 2.4, zz, 1.23, 4.6, 1.3);
              add(box, metal, gold, x0, y - 4.2, zz, 1.56, 0.32, 1.47);
              add(
                box,
                brick,
                tile,
                x0 + side * 0.68,
                y - 5.61,
                zz,
                0.12,
                6.72,
                1.88,
              );
              add(
                box,
                metal,
                gold,
                x0 + side * 0.76,
                y - 6.74,
                zz,
                0.09,
                1,
                1,
                0.785,
              );
            }
          }
          for (const end of [-1, 1]) {
            const ax = X + side * (w * 0.5 - 0.65),
              az = Z + end * (l * 0.5 - 0.59);
            const level = H * (palace ? 0.84 : 0.68);
            add(
              drum,
              stonework.facades[id],
              wall,
              ax,
              level * 0.5,
              az,
              2.31,
              level,
              2.31,
            );
            add(drum, metal, gold, ax, level, az, 2.62, 0.8, 2.62);
            add(spire, metal, tile, ax, level + 4, az, 2.83, 8, 2.83);
            add(spire, metal, gold, ax, level + 8, az, 0.29, 3, 0.29);
          }
        }
      }
      if (palace && id === 4) {
        for (const sign of [-1, 1]) {
          const ax = X + sign * 6;
          add(
            box,
            brick,
            roof,
            ax,
            H * 0.71,
            Z + l / 2 + 1.42,
            4.8,
            H * 0.31,
            0.25,
          );
          add(
            box,
            metal,
            gold,
            ax,
            H * 0.72,
            Z + l / 2 + 1.63,
            2.9,
            2.9,
            0.34,
            0,
            0,
            Math.PI / 4,
          );
          add(box, metal, gold, ax, H * 0.69, Z + l / 2 + 1.62, 0.28, 23, 0.27);
        }
        // A rose window with radial ribs above the upper ward.
        for (let n = 0; n < 16; n++) {
          const a = (n * TAU) / 16;
          add(
            box,
            metal,
            gold,
            X + Math.cos(a) * 5.5,
            H * 0.63 + Math.sin(a) * 5.5,
            Z + l * 0.5 + 2.4,
            5.24,
            0.14,
            0.29,
            0,
            0,
            a,
          );
          add(
            orb,
            light,
            n % 2 ? 0xffdc88 : 0x81f2ff,
            X + Math.cos(a) * 7,
            H * 0.63 + Math.sin(a) * 7,
            Z + l * 0.5 + 2.66,
            0.38,
            0.38,
            0.37,
          );
        }
        for (const sign of [-1, 1]) {
          const fx = X + sign * 10.68;
          add(
            drum,
            stonework.facades[id],
            0xffe5cb,
            fx,
            H * 0.385,
            Z + 14.9,
            3.11,
            H * 0.77,
            3.11,
          );
          add(drum, metal, gold, fx, H * 0.77, Z + 14.9, 3.52, 0.86, 3.52);
          add(spire, metal, roof, fx, H * 0.77 + 6.9, Z + 14.9, 3.72, 14, 3.72);
          add(spire, metal, gold, fx, H * 0.77 + 14.1, Z + 14.9, 0.57, 5, 0.57);
        }
        const disc = new T.Mesh(
          new T.TorusGeometry(7, 0.45, 10, 64),
          new T.MeshStandardMaterial({ color: gold, emissive: 0x93521a }),
        );
        disc.position.set(
          X,
          H * 0.63,
          Z + l * 0.5 - cfg.parkour.facadeDepth * 0.05,
        );
        disc.scale.z = cfg.parkour.facadeDepth * 0.1;
        softenForeground(disc.material);
        scene.add(disc);
        add(
          orb,
          light,
          local.trim,
          X,
          H * 0.63,
          Z + l * 0.5 + 2.3,
          2.45,
          2.45,
          1.32,
        );
        const lum = glow(local.trim, 22);
        lum.position.set(X, H * 0.63, Z + l * 0.5 + 4);
        scene.add(lum);
      }
      if ((id === 4 || id === 0) && (h.style === 2 || h.style === 4)) {
        const edge = Z + l / 2;
        for (const y of [H * 0.48, H * 0.79]) {
          add(box, brick, cream, X, y, edge + 0.48, w + 0.8, 0.49, 2.17);
          add(box, metal, brass, X, y + 0.85, edge + 1.4, w, 0.09, 0.12);
          for (let j = -4; j <= 4; j++)
            add(
              box,
              metal,
              ink,
              X + (j * w) / 8,
              y + 0.46,
              edge + 1.38,
              0.085,
              0.91,
              0.085,
            );
        }
      }
      if (h.style === 6) {
        for (const sign of [-1, 1])
          for (let n = 0; n < 4; n++) {
            const px = X + sign * (w / 2 - 0.35),
              pz = Z + 5 - n * 3.1;
            add(drum, metal, gold, px, H + 0.19, pz, 0.24, 0.39, 0.24);
            add(orb, light, 0x8ffaff, px, H + 0.46, pz, 0.21, 0.12, 0.21);
            add(
              box,
              metal,
              gold,
              X + sign * 2.9,
              H + 0.074,
              pz,
              0.09,
              0.04,
              3.1,
            );
          }
        add(drum, metal, gold, X, H + 0.047, Z - 4.77, 2.07, 0.006, 2.07);
        add(drum, brick, ink, X, H + 0.053, Z - 4.77, 1.85, 0.006, 1.85);
        add(drum, light, local.trim, X, H + 0.059, Z - 4.77, 1.52, 0.006, 1.52);
        add(drum, brick, ink, X, H + 0.065, Z - 4.77, 1.44, 0.006, 1.44);
      }
      add(box, stonework.roof, tile, X, H - 0.27, Z, w + 0.7, 0.55, l + 0.7);
      for (const [y, offset, col, thick] of [
        [H - 0.66, 1.12, gold, 0.2],
        [H - 1.15, 0.5, ink, 0.7],
        [0.65, 0.23, 0x76635b, 1.3],
        [4, 0.8, cream, 0.27],
      ]) {
        add(box, brick, col, X, y, Z, w + offset, thick, l + offset);
      }
      for (const sign of [-1, 1]) {
        add(
          box,
          metal,
          gold,
          X + sign * (w / 2 - 0.28),
          H + 0.045,
          Z,
          0.135,
          0.07,
          l,
        );
        add(
          box,
          metal,
          gold,
          X,
          H + 0.045,
          Z + sign * (l / 2 - 0.28),
          w,
          0.07,
          0.135,
        );
        for (const end of [-1, 1]) {
          const ax = X + sign * (w * 0.5 - 0.24),
            az = Z + end * (l * 0.5 - 0.24);
          add(box, brick, id === 4 ? cream : tile, ax, H / 2, az, 1, H, 1);
          add(box, metal, gold, ax, H - 0.63, az, 1.28, 1.26, 1.28);
          if ((id === 4 || id === 8) && (h.style === 7 || h.style === 0)) {
            const tx = X + sign * (b.w - cfg.parkour.turretInset),
              tz = Z + end * (b.d - cfg.parkour.turretInset);
            const { shaft, radius, spike } = turretProfile(h, sign === end),
              shoulder = H + shaft;
            add(drum, brick, cream, tx, shoulder / 2, tz, 1.22, shoulder, 1.22);
            add(spire, metal, tile, tx, shoulder + 3.45, tz, radius, 7, radius);
            add(spire, metal, gold, tx, shoulder + spike - 1, tz, 0.4, 2, 0.4);
          }
        }
        // The east and west faces frame the long avenues. Quarter colours
        // and hanging lamps stay visible at walking height as well.
        if (Math.abs(X - x) < 30 && Math.abs(Z - z) > 44) {
          const px = X + sign * (w * 0.5 + 0.21);
          add(box, metal, tile, px, 1.26, Z, 0.44, 2.52, l * 0.875);
          add(box, metal, gold, px, 2.47, Z, 0.5, 0.14, l * 0.89);
          for (const u of [-1, 1]) {
            const pz = Z + u * l * 0.32;
            add(box, metal, brass, px + sign * 1.35, 7.91, pz, 3.1, 0.13, 0.13);
            add(
              box,
              brick,
              roof,
              px + sign * 1.46,
              6.36,
              pz,
              1.64,
              3.02,
              0.084,
            );
            add(
              box,
              metal,
              local.trim,
              px + sign * 1.46,
              6.45,
              pz,
              0.68,
              0.68,
              0.13,
              0,
              0,
              0.785,
            );
            add(box, metal, gold, px + sign * 1.46, 5.11, pz, 1.68, 0.12, 0.12);
            add(
              drum,
              metal,
              brass,
              px + sign * 2.76,
              7.34,
              pz,
              0.037,
              1.15,
              0.037,
            );
            add(
              orb,
              light,
              local.trim,
              px + sign * 2.76,
              6.78,
              pz,
              0.28,
              0.49,
              0.28,
            );
            for (let a = -2; a <= 2; a++) {
              add(
                box,
                brick,
                a % 2 ? local.wall : roof,
                px + sign * 0.62,
                3.36,
                pz + a * 0.97,
                1.77,
                0.18,
                0.99,
                0,
                0,
                -sign * 0.28,
              );
              add(
                box,
                metal,
                gold,
                px + sign * 1.46,
                3.07,
                pz + a * 0.97,
                0.14,
                0.27,
                0.99,
              );
            }
          }
          for (let n = -3; n <= 3; n++) {
            add(
              box,
              brick,
              local.wall,
              px + sign * 0.24,
              1.34,
              Z + n * 2,
              0.16,
              1.45,
              1.45,
            );
            add(
              box,
              metal,
              roof,
              px + sign * 0.34,
              1.34,
              Z + n * 2,
              0.071,
              0.79,
              0.79,
              0.785,
            );
          }
        }
        // Scalloped shop awnings and lanterns face the pedestrian lanes.
        const z0 = Z + sign * (l / 2 + 1.1);
        add(
          box,
          brick,
          ink,
          X,
          1.83,
          Z + sign * (l / 2 + 0.06),
          2.24,
          3.65,
          0.19,
        );
        add(
          box,
          metal,
          brass,
          X,
          1.68,
          Z + sign * (l / 2 + 0.18),
          1.89,
          3.36,
          0.17,
        );
        add(box, brick, tile, X, 3.83, z0, 8, 0.2, 2.62, 0.27 * sign);
        add(box, metal, gold, X, 3.43, z0 + sign * 1.2, 8.05, 0.21, 0.18);
        for (const u of [-1, 1]) {
          add(
            box,
            metal,
            ink,
            X + u * 3.8,
            1.74,
            z0 + sign * 0.99,
            0.105,
            3.5,
            0.105,
          );
          add(
            drum,
            light,
            0xffcf81,
            X + u * 3.52,
            2.75,
            z0 + sign * 0.96,
            0.174,
            0.55,
            0.174,
          );
        }
        if (h.style === 4 || h.style === 2) {
          add(
            box,
            brick,
            roof,
            X + sign * (w / 2 + 0.076),
            H - 5,
            Z,
            0.19,
            6,
            2.08,
          );
          add(
            box,
            metal,
            gold,
            X + sign * (w / 2 + 0.2),
            H - 4,
            Z,
            0.09,
            1.1,
            1.1,
            Math.PI / 4,
          );
        }
      }
      facade = undefined;
      if (h.top) {
        const R = h.top.w,
          high = H + h.roof * 0.62;
        facade = h.top;
        // Solid square stairwell inside the lantern, including its walkable corners.
        add(
          box,
          brick,
          wall,
          X,
          H + h.roof * 0.31,
          Z,
          R * 2,
          h.roof * 0.62,
          R * 2,
        );
        for (const step of h.crown ?? []) {
          facade = step;
          const height = step.thickness!;
          // Recess the core so the different domes, vents and boughs
          // remain visible between the gallery posts. The cornice is a
          // continuous landing, supported at all four physical corners.
          const width = step.w,
            cy = step.p.y - height / 2;
          add(box, glass, 0x78bace, X, cy, Z, step.w * 2, height, step.d * 2);
          for (const sx of [-1, 1])
            for (const sz of [-1, 1]) {
              add(
                box,
                metal,
                tile,
                X + sx * width * 0.91,
                cy,
                Z + sz * width * 0.91,
                width * 0.18,
                height,
                width * 0.18,
              );
              add(
                box,
                metal,
                gold,
                X + sx * width * 0.91,
                step.p.y - 0.36,
                Z + sz * width * 0.91,
                width * 0.24,
                0.29,
                width * 0.24,
              );
            }
          add(
            box,
            metal,
            tile,
            X,
            step.p.y - 0.19,
            Z,
            step.w * 2,
            0.38,
            step.d * 2,
          );
          add(
            box,
            metal,
            tile,
            X,
            step.p.y - height / 2,
            Z,
            step.w * 1.3,
            height,
            step.d * 1.3,
          );
          add(
            box,
            metal,
            gold,
            X,
            step.p.y - 0.065,
            Z,
            step.w * 2 + 0.08,
            0.13,
            step.d * 2 + 0.08,
          );
        }
        // Inlay the windows on all four stairwell faces. A radial ring of
        // windows disappears into the corners of a square tower.
        facade = h.top;
        for (let i = 0; i < 4; i++) {
          const a = (i * TAU) / 4;
          for (const lane of [-1, 0, 1]) {
            const offset = lane * R * 0.57;
            const pane = (
              mat: T.Material,
              color: number,
              depth: number,
              width: number,
              height: number,
            ) =>
              add(
                box,
                mat,
                color,
                X + (R + depth) * Math.cos(a) - offset * Math.sin(a),
                H + h.roof * 0.32,
                Z + (R + depth) * Math.sin(a) + offset * Math.cos(a),
                0.12,
                h.roof * height,
                R * width,
                0,
                -a,
              );
            pane(brick, ink, 0, 0.32, 0.49);
            pane(metal, gold, 0.13, 0.23, 0.4);
            pane(light, local.trim, 0.26, 0.14, 0.37);
          }
        }
        facade = undefined;
        lantern = h;
        add(drum, metal, gold, X, high - 0.28, Z, R * 1.19, 0.56, R * 1.19);
        const landmarkSite =
          palace || (Math.abs(X - x) === 22 && Z - z === 110);
        if (landmarkSite && id !== 3 && (palace || id !== 4))
          animation.push(
            landmark(
              scene,
              id,
              X,
              h.crown![1].p.y + cfg.parkour.landmarkClearance,
              Z,
              palace,
              softenForeground,
            ),
          );
        // Vary the silhouette from street to skyline, leaving the walkable
        // strip and the terrace around every central lantern unobstructed.
        if (id === 0 || id === 2 || id === 7) {
          const stack = id === 7;
          for (let j = 0; j < 3; j++) {
            const radius = R * (1.16 - 0.14 * j);
            add(
              drum,
              metal,
              j === 1 ? tile : gold,
              X,
              high + 2.7 * j,
              Z,
              radius,
              0.51,
              radius,
            );
            add(
              drum,
              j === 1 && id !== 2 ? light : brick,
              j === 1 ? local.trim : tile,
              X,
              high + 1.34 + 2.7 * j,
              Z,
              radius * 0.76,
              2.64,
              radius * 0.76,
            );
          }
          if (stack) {
            for (let j = 0; j < 3; j++) {
              const y = high + 4.4 + j * 1.17;
              const px = X + (j - 1) * R * 0.54;
              add(drum, brick, 0x462737, px, y, Z, R * 0.22, 9, R * 0.22);
              add(drum, metal, brass, px, y + 4.5, Z, R * 0.27, 0.88, R * 0.27);
              add(
                spire,
                light,
                j === 1 ? 0xffce5d : local.trim,
                px,
                y + 5.8,
                Z,
                R * 0.21,
                2.28,
                R * 0.21,
                0,
                0,
                -0.11,
              );
            }
          } else add(spire, metal, tile, X, high + 9, Z, R, 3.75, R);
        } else if (id === 3) {
          const scale = palace ? 3.23 : 1;
          add(
            drum,
            brick,
            0x6f4630,
            X,
            high + 4 * scale,
            Z,
            1.95 * scale,
            8.3 * scale,
            1.95 * scale,
          );
          for (let i = 0; i < 10; i++) {
            const a = (TAU * i) / 10,
              q = scale * (4.5 + 2.5 * Math.sin(i * 27) ** 2),
              px = X + q * Math.cos(a),
              pz = Z + q * Math.sin(a),
              Y = high + scale * (7 + 2.9 * Math.cos(i * 17));
            add(
              drum,
              brick,
              0x714524,
              (X + px) / 2,
              Y - 2 * scale,
              (Z + pz) / 2,
              0.62 * scale,
              9.5 * scale,
              0.62 * scale,
              0,
              -a,
              -0.95,
            );
            add(
              crown,
              brick,
              i % 2 ? local.tree : 0x8ab738,
              px,
              Y,
              pz,
              scale * 4.1,
              scale * 2.17,
              scale * 3.9,
              0,
              a,
            );
            for (let j = 0; j < 10; j++) {
              const u = j * 2.4 + i;
              const xx = px + 3.4 * scale * Math.sin(u),
                zz = pz + scale * 3.2 * Math.cos(u);
              const tint = j % 3 ? 0x4f8c39 : 0xb6c651;
              add(
                leafCard,
                leaves,
                tint,
                xx,
                Y + scale * Math.sin(j * 0.9),
                zz,
                5.41 * scale,
                4.6 * scale,
                1,
                -0.3,
                u,
                0.9,
              );
              if (j % 3 === 0)
                add(
                  crown,
                  brick,
                  tint,
                  xx,
                  Y + 0.8 * scale,
                  zz,
                  2.4 * scale,
                  1.56 * scale,
                  2.19 * scale,
                  0.1,
                  u,
                  0.18,
                );
            }
            for (let j = 0; j < 3; j++) {
              const length = scale * (2 + ((i + j) % 5));
              add(
                spire,
                brick,
                j === 1 ? 0x6da133 : 0x30654e,
                px + j - 1,
                Y - length * 0.6,
                pz + 3 * scale,
                0.54 * scale,
                length,
                0.47 * scale,
                3.14,
              );
            }
          }
        } else if (id === 5) {
          const h = palace ? 5 : 3;
          for (let i = 0; i < h; i++) {
            const dx = R * (1.73 - i * 0.224);
            add(
              spire,
              metal,
              i % 2 ? 0xce5349 : tile,
              X,
              high + i * 3.16 + 1.79,
              Z,
              dx,
              4.96,
              dx,
            );
            add(drum, metal, gold, X, high + i * 3.16 - 0.59, Z, dx, 0.41, dx);
            for (let j = 0; j < 6; j++) {
              const a = (j * TAU) / 6;
              add(
                orb,
                light,
                j % 2 ? local.trim : 0xffce53,
                X + dx * Math.sin(a),
                high + i * 3.16 - 1.4,
                Z + dx * Math.cos(a),
                0.34,
                0.65,
                0.34,
              );
            }
          }
        } else if (id === 6) {
          for (let i = -2; i <= 2; i++) {
            const h = (palace ? 30 : 13) / (Math.abs(i) * 0.55 + 1);
            const px = X + i * R * 0.49,
              theta = -i * 0.16;
            add(
              spire,
              metal,
              i % 2 ? 0x544185 : tile,
              px,
              high + h / 2 - 1,
              Z,
              R * 0.62,
              h,
              R * 0.77,
              0,
              0,
              theta,
            );
            add(
              spire,
              light,
              local.trim,
              px,
              high + h / 2,
              Z + R * 0.46,
              0.21,
              h,
              0.14,
              0,
              0,
              theta,
            );
          }
        } else if (id === 8) {
          for (let i = 0; i < 10; i++) {
            const a = (TAU * i) / 10,
              dx = palace ? 11 : 4.29;
            add(
              orb,
              metal,
              i % 2 ? 0xed8493 : tile,
              X + dx * Math.cos(a),
              high + 4,
              Z + dx * Math.sin(a),
              dx * 0.41,
              dx * 1.31,
              dx * 0.53,
              0,
              -a,
              -0.62,
            );
          }
          add(
            orb,
            metal,
            0xffd2cb,
            X,
            high + 3.5,
            Z,
            R * 1.11,
            R * 1.57,
            R * 1.11,
          );
        } else if (id === 1 || h.style === 1 || palace) {
          add(orb, metal, tile, X, high, Z, R * 1.1, R * 1.26, R * 1.1);
          if (id === 1)
            for (let j = 0; j < 3; j++)
              add(
                drum,
                metal,
                gold,
                X,
                high + j * 1.4,
                Z,
                R * (1.126 - 0.071 * j),
                0.17,
                R * (1.126 - 0.071 * j),
              );
        } else
          add(
            spire,
            metal,
            tile,
            X,
            high + h.roof * 0.19,
            Z,
            R * 1.19,
            h.roof * 0.38,
            R * 1.19,
          );
        if (id !== 3 && id !== 7)
          add(spire, metal, gold, X, H + h.roof, Z, 0.72, 6, 0.72);
        lantern = undefined;
        if (palace) {
          const g = glow(local.trim, 30);
          g.position.set(X, H + 27, Z);
          scene.add(g);
          if (id === 4) {
            add(drum, light, 0x73ffff, X, H + 106, Z, 0.47, 212, 0.47);
            halo(X, H + 33, Z, 36, 0.17);
            halo(X, H + 43, Z, 21, -0.27);
          }
        }
      } else if (h.style !== 6) {
        if (
          (id === 4 || id === 1 || id === 3) &&
          (h.style === 3 || h.style === 2)
        ) {
          for (const side of [-1, 1]) {
            // Leave the centre of each wall open for skyway traffic.
            for (const t of [-1, 1]) {
              const fx = X + side * (w / 2 - cfg.parkour.dormerInset),
                fz = Z + l * t * 0.29;
              add(
                box,
                stonework.slate,
                wall,
                fx,
                H + 0.81,
                fz,
                2.8,
                1.92,
                2.99,
              );
              add(
                box,
                brick,
                ink,
                fx + side * 1.43,
                H + 1,
                fz,
                0.15,
                1.23,
                1.45,
              );
              add(
                box,
                light,
                0xf3bc71,
                fx + side * 1.53,
                H + 1,
                fz,
                0.05,
                0.86,
                0.8,
              );
              add(box, metal, tile, fx, H + 2.26, fz, 3.2, 1.69, 1.69, 0.785);
              add(box, metal, gold, fx, H + 3.48, fz, 3.35, 0.1, 0.18);
            }
          }
        }
        // Inlaid slate at deck height leaves the whole perimeter runnable.
        for (const side of [-1, 1]) {
          add(
            box,
            stonework.slate,
            tile,
            X + side * (w * 0.5 - 1.5),
            H - 0.03,
            Z,
            3,
            0.1,
            l,
          );
          add(
            box,
            stonework.slate,
            tile,
            X,
            H - 0.03,
            Z + side * (l * 0.5 - 1.5),
            w - 6,
            0.1,
            3,
          );
        }
        add(
          box,
          brick,
          0x876e62,
          X + b.w * cfg.parkour.chimneyX,
          H + 1.34,
          Z + b.d * cfg.parkour.chimneyZ,
          1.23,
          2.68,
          1.2,
        );
        add(
          box,
          brick,
          cream,
          X + b.w * cfg.parkour.chimneyX,
          H + 2.65,
          Z + b.d * cfg.parkour.chimneyZ,
          1.5,
          0.29,
          1.5,
        );
      }
    }
    // Walkable stone troughs with clipped evergreens. The same bounds
    // drive foot support, camera obstruction and the extents of the foliage.
    for (const { bed, shrubs } of d.gardens) {
      const { x: X, y: H, z: Z } = bed.p;
      const height = bed.thickness!;
      add(
        box,
        brick,
        cream,
        X,
        H - height / 2,
        Z,
        2 * bed.w,
        height,
        2 * bed.d,
      );
      add(
        box,
        brick,
        0x38573d,
        X,
        H - 0.016,
        Z,
        2 * bed.w - 0.21,
        0.06,
        2 * bed.d - 0.21,
      );
      add(
        box,
        metal,
        gold,
        X,
        H - 0.12,
        Z,
        2 * bed.w + 0.04,
        0.07,
        2 * bed.d + 0.04,
      );
      for (const bush of shrubs) {
        const { x: tx, z: tz } = bush.p;
        const radius = bush.w,
          size = bush.thickness!;
        const tone = id === 8 ? 0xb95376 : local.tree;
        add(
          drum,
          brick,
          0x53352b,
          tx,
          H + size * 0.24,
          tz,
          radius * 0.45,
          size * 0.48,
          radius * 0.45,
        );
        add(
          crown,
          brick,
          tone,
          tx,
          H + size * 0.6,
          tz,
          radius,
          size * 0.4,
          radius,
        );
        for (let j = 0; j < 8; j++) {
          const angle = (j * TAU) / 8;
          add(
            leafCard,
            leaves,
            j % 3 ? tone : 0x86a449,
            tx + radius * 0.6 * Math.cos(angle),
            H + size * 0.6,
            tz + radius * 0.6 * Math.sin(angle),
            radius * 1.33,
            size * 0.74,
            1,
            0,
            -angle + Math.PI / 2,
          );
        }
      }
    }
    for (let i = -4; i <= 4; i++)
      for (const s of [-1, 1]) {
        if (i === 0 || i === 3) continue;
        for (const j of [0, 1]) {
          const tx = x + (j ? 44 * i : s * 7),
            tz = z + (j ? s * 7 : 44 * i),
            height = 6 + r() * 5;
          prop = {
            box: new T.Box3(
              new V(tx - 0.54, 0, tz - 0.54),
              new V(tx + 0.54, 0.7 * height, tz + 0.54),
            ),
            parts: [],
            hidden: false,
          };
          props.push(prop);
          tree(
            tx,
            tz,
            height,
            id === 8 ? 0xb95376 : i % 2 ? 0x51753b : 0x265447,
          );
          prop = undefined;
        }
      }
    batch(d);
    add(box, brick, 0x70687a, x, -23, z, half * 2, 46, half * 2);
    for (const h of d.houses) {
      const b = h.base;
      add(
        box,
        stonework.facades[id],
        local.wall,
        b.p.x,
        b.p.y / 2,
        b.p.z,
        b.w * 2,
        b.p.y,
        b.d * 2,
      );
      if (h.top)
        add(
          spire,
          metal,
          roof,
          b.p.x,
          b.p.y + h.roof * 0.5,
          b.p.z,
          b.w * 0.62,
          h.roof,
          b.w * 0.62,
        );
    }
    batch(d, true);
  }
  for (const bridge of map.bridges) {
    const { x, z } = bridge.p,
      horizontal = bridge.w > bridge.d;
    add(box, stonework.plaza, cream, x, -2, z, bridge.w * 2, 4, bridge.d * 2);
    for (const s of [-1, 1]) {
      const X = x + (horizontal ? 0 : s * bridge.w),
        Z = z + (horizontal ? s * bridge.d : 0);
      add(
        box,
        metal,
        gold,
        X,
        -0.31,
        Z,
        horizontal ? 2 * bridge.w : 0.18,
        0.49,
        horizontal ? 0.18 : 2 * bridge.d,
      );
      add(
        box,
        light,
        0xffd87a,
        X,
        -3.64,
        Z,
        horizontal ? 2 * bridge.w : 0.13,
        0.12,
        horizontal ? 0.13 : 2 * bridge.d,
      );
    }
  }
  for (const { shaft, cap } of map.piers) {
    const { x, y, z } = shaft.p,
      h = shaft.thickness!,
      w = 2 * shaft.w,
      crown = cap.thickness!,
      lamp = cap.w * 2;
    add(box, stonework.slate, cream, x, y - h / 2, z, w, h, w);
    for (const at of [y - h + 0.4, -4.35, y - 0.36]) {
      add(box, metal, ink, x, at, z, w + 0.09, 0.66, w + 0.09);
      add(box, metal, gold, x, at, z, w + 0.13, 0.19, w + 0.13);
    }
    add(box, stonework.slate, ink, x, y + crown / 2, z, lamp, crown, lamp);
    for (const sign of [-1, 1]) {
      add(
        box,
        light,
        0xffd87a,
        x + sign * cap.w,
        y + crown / 2,
        z,
        0.04,
        crown * 0.74,
        lamp * 0.41,
      );
      add(
        box,
        light,
        0xffd87a,
        x,
        y + crown / 2,
        z + sign * cap.w,
        lamp * 0.41,
        crown * 0.74,
        0.04,
      );
    }
    add(box, metal, gold, x, cap.p.y - 0.18, z, lamp + 0.06, 0.36, lamp + 0.06);
  }
  for (let i = 0; i < 170; i++) {
    const a = r() * TAU,
      rad =
        (span + 410 + r() * 365) /
        Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))),
      x = Math.cos(a) * rad,
      z = Math.sin(a) * rad,
      h = r() * 182 - 40,
      w = 13 + r() * 59;
    add(rock, brick, 0x675e75, x, h - 64, z, w, 68, w, 0.13, r());
    add(rock, brick, 0x476c50, x, h - 5, z, w * 0.85, 13, w * 0.84);
    for (let j = 0; j < 6; j++)
      add(
        spire,
        brick,
        j % 3 ? cream : gold,
        x + (r() - 0.5) * w,
        h + 14,
        z + (r() - 0.5) * w,
        5,
        30 + r() * 65,
        5,
      );
  }
  batch();
  return {
    clearSightline,
    reflect(map: T.Texture) {
      for (const surface of [...stonework.facades, stonework.roof, glass]) {
        if (surface.envMap === map) continue;
        surface.envMap = map;
        surface.needsUpdate = true;
      }
    },
    update(t: number, p: V) {
      for (const entry of ranges) {
        const far =
          Math.hypot(entry.x - p.x, entry.z - p.z) > cfg.life.cityRange;
        entry.obj.visible = far === entry.lod;
      }
      for (const fn of animation) fn(t);
    },
    dispose() {
      leaves.map?.dispose();
      stonework.maps.forEach((m) => m.dispose());
    },
  };
}
