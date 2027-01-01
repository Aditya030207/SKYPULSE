import type * as T from "three";
import { REALISM_CONFIG as cfg } from "../realism";
import { customs } from "./customs";
import { turretProfile, type House } from "./kingdom";

type Add = (
  shape: T.BufferGeometry,
  surface: T.Material,
  colour: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rx?: number,
  ry?: number,
  rz?: number,
) => void;
type Shapes = Record<
  "box" | "drum" | "spire" | "rock" | "orb",
  T.BufferGeometry
> &
  Record<"metal" | "light" | "brick", T.Material>;

// All detail shares the capital's instanced batches. Build outwards from the
// facade, keeping the original roof deck and its central grapple lane clear.
export function architecture(
  add: Add,
  { box, drum, spire, rock, orb, metal, light, brick }: Shapes,
) {
  const white = 0xf8e9d3,
    iron = 0x293448,
    bronze = 0xbd7540,
    brass = 0xe3b65f,
    wood = 0x613927;
  return (h: House, tile: number, stone: number) => {
    if (h.style === 6) return;
    const { base: b, ward: id } = h,
      { x, y: H, z } = b.p,
      w = b.w,
      d = b.d;
    const { trim, tree } = customs[id];
    const ring = (y: number, depth: number, height: number, col: number) =>
      add(
        box,
        metal,
        col,
        x,
        y,
        z,
        2 * w + depth * 2,
        height,
        2 * d + depth * 2,
      );
    const stories = Math.max(2, Math.min(5, Math.round(H / 15)));
    if (id === 0) {
      // Weather decks and lantern rooms on wave-washed, banded towers.
      for (let i = 1; i < stories; i++) {
        const y = (H * i) / stories;
        ring(y, 1, 0.61, tile);
        ring(y + 0.36, 1.08, 0.16, white);
      }
    }
    for (const side of [-1, 1]) {
      const face = z + side * (d + 0.48);
      const beam = (
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        thick: number,
        col: number,
        dz = 0,
      ) => {
        add(
          box,
          metal,
          col,
          x + (x0 + x1) / 2,
          (y0 + y1) / 2,
          face + side * dz,
          thick,
          Math.hypot(x1 - x0, y1 - y0),
          0.54,
          0,
          0,
          -Math.atan2(x1 - x0, y1 - y0),
        );
      };
      if (id === 4) {
        // Royal porticos, brass capitals and triangular pediments.
        const y = Math.min(10, H * 0.58);
        for (let k = -2; k <= 2; k++)
          if (k) {
            const xx = x + k * w * 0.36;
            add(drum, brick, white, xx, y / 2, face, 0.51, y, 0.51);
            for (const yy of [0.59, y - 0.6])
              add(drum, metal, brass, xx, yy, face, 0.68, 0.55, 0.68);
          }
        add(box, brick, white, x, y, face, w * 1.78, 0.81, 1.34);
        for (const e of [-1, 1])
          beam(0, y + 3.4, e * w * 0.88, y + 0.38, 0.58, brass, 0.25);
        add(
          drum,
          metal,
          brass,
          x,
          y + 1.37,
          face,
          0.83,
          0.68,
          0.83,
          Math.PI / 2,
        );
      }
      if (id === 1) {
        // Double lancets rising from clustered piers to the roof tracery.
        for (const e of [-1, 1]) {
          const m = e * w * 0.48;
          for (const j of [-1, 1]) {
            const u = m + w * j * 0.34;
            beam(u, 1, u, H * 0.71, 0.72, white);
            beam(u, H * 0.71, m, H - 0.93, 0.73, white);
            beam(u * 0.94, H * 0.69, m, H - 2.6, 0.15, brass, 0.23);
          }
          add(
            drum,
            metal,
            tile,
            x + m,
            H * 0.72,
            face,
            w * 0.15,
            0.78,
            w * 0.15,
            Math.PI / 2,
          );
          add(
            drum,
            light,
            trim,
            x + m,
            H * 0.72,
            face + 0.42 * side,
            w * 0.112,
            0.12,
            w * 0.112,
            Math.PI / 2,
          );
        }
      }
      if (id === 2 || id === 6) {
        // Riveted copper trusses and cut-glass diagrids use different pitch.
        for (let i = 0; i < stories; i++) {
          const y1 = (H * i) / stories + 1,
            y2 = (H * (i + 1)) / stories - 1;
          for (const sign of [-1, 1]) {
            const u = sign * w * 0.81;
            if (id === 2) {
              beam(u, y1, -u, y2, 0.53, 0x386560);
              add(
                drum,
                metal,
                bronze,
                x + u,
                y1,
                face,
                0.69,
                1.2,
                0.69,
                Math.PI / 2,
              );
            } else {
              beam(
                i % 2 ? 0 : u,
                y1 - 0.86,
                i % 2 ? u : 0,
                y2 + 0.86,
                1.46,
                iron,
              );
              beam(
                i % 2 ? 0 : u,
                y1 - 0.86,
                i % 2 ? u : 0,
                y2 + 0.86,
                0.15,
                trim,
                0.31,
              );
            }
          }
          if (id === 2)
            add(box, metal, bronze, x, y2 + 0.43, face, 2 * w, 0.89, 1.28);
        }
      }
      if (id === 3 || id === 5 || id === 8) {
        for (let i = 1; i <= stories; i++) {
          const y = (H * i) / stories - 2;
          if (id === 3) {
            const cx = x + side * (i % 2 ? 1 : -1) * w * 0.25;
            add(box, brick, wood, cx, y, face, 1.36 * w, 1.2, 1.8);
            add(box, metal, bronze, cx, y - 0.4, face, 1.4 * w, 0.12, 1.91);
            for (let j = -2; j <= 2; j++) {
              const xx = cx + j * w * 0.26,
                len = 2 + (((j + 2) * 3 + i) % 5),
                col = (j + i) % 2 ? tree : 0x739343;
              add(
                rock,
                brick,
                col,
                xx,
                y + 0.81,
                face,
                w * 0.19,
                1 + 0.25 * Math.cos(j + i),
                1.27,
                0,
                j,
              );
              add(
                spire,
                brick,
                col,
                xx,
                y + 0.8 - len * 0.5,
                face + side * 0.93,
                0.72,
                len,
                0.53,
                Math.PI,
              );
            }
          } else if (id === 5) {
            const cx = x + side * (i % 2 ? 1 : -1) * w * 0.32;
            add(box, brick, wood, cx, y - 1.78, face, w * 0.96, 3.2, 1.21);
            for (let j = -4; j <= 4; j++) {
              const xx = cx + w * 0.105 * j;
              add(
                box,
                brick,
                j % 2 ? white : tile,
                xx,
                y + 0.26,
                face + 0.74 * side,
                0.107 * w,
                0.13,
                2.2,
                0.32 * side,
              );
              add(
                box,
                metal,
                brass,
                xx,
                y - 1.59,
                face + 0.65 * side,
                0.07,
                2.41,
                0.12,
              );
            }
            for (let j = 0; j < 3; j++)
              add(
                box,
                metal,
                bronze,
                cx,
                y - 0.75 - j * 0.84,
                face + 0.66 * side,
                w * 0.94,
                0.11,
                0.12,
              );
          } else {
            for (const j of [-1, 0, 1]) {
              const xx = x + w * 0.62 * j;
              add(drum, brick, white, xx, y - 3, face, w * 0.303, 0.65, 1.71);
              add(
                drum,
                metal,
                bronze,
                xx,
                y - 2.64,
                face,
                w * 0.308,
                0.15,
                1.77,
              );
              add(orb, metal, tile, xx, y, face, w * 0.316, 1.94, 1.68);
              add(
                drum,
                light,
                0xffd793,
                xx,
                y - 0.97,
                face + side * 1.37,
                0.24,
                0.99,
                0.24,
              );
            }
          }
        }
      }
      if (id === 7) {
        for (let j = -2; j <= 2; j++) {
          const xx = x + w * 0.324 * j,
            height = H * (0.61 - 0.087 * Math.abs(j));
          add(
            box,
            metal,
            iron,
            xx,
            height / 2 + 3,
            face,
            w * 0.22,
            height,
            1.15,
          );
          add(
            box,
            light,
            0xff943a,
            xx,
            height / 2 + 3,
            face + side * 0.61,
            0.34,
            height - 0.57,
            0.11,
          );
          for (let k = 1; k <= 4; k++)
            add(
              box,
              metal,
              bronze,
              xx,
              3 + (height * k) / 5,
              face,
              w * 0.238,
              0.38,
              1.48,
            );
        }
      }
      for (const e of [-1, 1]) {
        const inset = cfg.parkour.turretInset;
        const cx = x + (w - inset) * e,
          cz = z + (d - inset) * side;
        const profile = turretProfile(h, e === side);
        const top = H + profile.rise;
        if (id === 0) {
          add(drum, brick, white, cx, top * 0.49, cz, 1.38, top * 0.98, 1.38);
          for (const level of [0.45, 0.85, 0.93, 1])
            add(drum, metal, tile, cx, top * level, cz, 1.47, 1.36, 1.47);
          add(drum, light, trim, cx, top + 1.14, cz, 1.1, 1.58, 1.1);
          add(
            spire,
            metal,
            tile,
            cx,
            top + 2.5,
            cz,
            profile.radius,
            1.49,
            profile.radius,
          );
        } else if (id === 1 || id === 6) {
          const rise = profile.spike - 1;
          add(
            box,
            metal,
            id === 1 ? white : iron,
            cx,
            top / 2,
            cz,
            1.49,
            top,
            1.49,
          );
          add(
            spire,
            metal,
            tile,
            cx,
            top + rise * 0.5,
            cz,
            profile.radius,
            rise,
            profile.radius,
          );
          add(spire, metal, trim, cx, top + rise, cz, 0.24, 2, 0.24);
        } else if (id === 2 || id === 7) {
          const y = H + profile.shaft - 0.28,
            radius = profile.radius - 0.21;
          add(
            drum,
            metal,
            id === 2 ? bronze : iron,
            cx,
            y / 2,
            cz,
            radius,
            y,
            radius,
          );
          for (const l of [0.25, 0.55, 0.78, 0.96, 1])
            add(
              drum,
              metal,
              id === 2 ? tile : bronze,
              cx,
              y * l,
              cz,
              radius + 0.21,
              0.56,
              radius + 0.21,
            );
          if (id === 7)
            add(
              drum,
              light,
              0xff862f,
              cx,
              y - 0.67,
              cz,
              radius + 0.04,
              0.4,
              radius + 0.04,
            );
        } else if (id === 5) {
          add(box, brick, stone, cx, top * 0.5, cz, 1.87, top, 1.87);
          add(box, metal, wood, cx, top + 1.22, cz, 1.61, 2.66, 1.61);
          for (const i of [-1, 1])
            add(box, brick, stone, cx + 0.8 * i, top + 1.22, cz, 0.26, 3, 2.1);
          add(box, brick, tile, cx, top + 2.75, cz, 2.36, 0.51, 2.36);
        }
      }
    }
  };
}
