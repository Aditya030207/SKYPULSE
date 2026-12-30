import { Kit } from "../art/mesh";
import { V } from "../game/movement";
import * as T from "three";

// Patterns are in the existing skeleton's joint spaces, in metres. A hem
// can flare, twist and fold without introducing another mesh per resident.
type Ring = [height: number, width: number, depth: number, z?: number];
type Point = (u: number, v: number) => V;
const { sin, cos, PI } = Math;
function panel(k: Kit, colour: number, cols: number, rows: number, at: Point) {
  let last: V[] = [];
  for (let j = 0; j <= rows; j++) {
    const line: V[] = [];
    for (let i = 0; i <= cols; i++) {
      const p = at(i / cols, j / rows);
      line.push(p);
      if (i && j) {
        k.tri(last[i - 1], line[i - 1], p, colour);
        k.tri(last[i - 1], p, last[i], colour);
      }
    }
    last = line;
  }
}
function cut(k: Kit, c: number, rings: Ring[], pleat = 0, n = 16, slant = 0) {
  panel(k, c, n, rings.length - 1, (u, v) => {
    const [y, w, d, z = 0] = rings[Math.round(v * (rings.length - 1))];
    const a = u * PI * 2,
      fold = pleat * sin(a * 6 + v * 3);
    return new V(
      sin(a) * (w + fold),
      y + slant * sin(a),
      z - cos(a) * (d + fold),
    );
  });
}
const gold = 0xd9ae68,
  boot = 0x36262a,
  hide = 0x754632,
  ivory = 0xd6b996;
const sphere = new T.SphereGeometry(1, 10, 7);
export function bead(
  k: Kit,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  k.add(sphere, c, new V(x, y, z), new V(w, h, d));
}
const shoulder: Ring[] = [
  [0.756, 0.241, 0.177, 0.003],
  [0.779, 0.239, 0.175, 0.004],
  [0.87, 0.222, 0.163, 0.005],
  [1.028, 0.16, 0.108],
  [1.107, 0.153, 0.108],
  [1.24, 0.179, 0.125, -0.005],
  [1.323, 0.19, 0.132, -0.005],
  [1.383, 0.203, 0.101],
  [1.419, 0.139, 0.089],
  [1.451, 0.069, 0.07, -0.005],
];
// Keep the upper leatherwork fitted to the surface as the chest tapers.
function front(x: number, y: number, offset: number) {
  const j = shoulder.findIndex(([h]) => h >= y);
  const b = shoulder[j],
    a = shoulder[Math.max(0, j - 1)];
  const f = (y - a[0]) / (b[0] - a[0] || 1);
  const w = a[1] + (b[1] - a[1]) * f,
    d = a[2] + (b[2] - a[2]) * f;
  return new V(
    x,
    y,
    (a[3] || 0) * (1 - f) +
      (b[3] || 0) * f -
      d * Math.sqrt(Math.max(0.04, 1 - (x / w) ** 2)) -
      offset,
  );
}

export function jacket(k: Kit, coat: number, job: number, skin: number) {
  const apron = job === 1 || job === 2;
  cut(k, coat, shoulder, 0.0025, 24);
  cut(k, skin, [
    [1.39, 0.07, 0.061],
    [1.46, 0.055, 0.058],
    [1.562, 0.054, 0.06, -0.006],
  ]);
  cut(
    k,
    boot,
    [
      [1.018, 0.17, 0.119],
      [1.026, 0.174, 0.124],
      [1.076, 0.17, 0.122],
      [1.085, 0.161, 0.115],
    ],
    0,
    24,
    0.009,
  );
  k.box(gold, -0.022, 1.05, -0.126, 0.055, 0.043, 0.012);
  k.box(boot, -0.022, 1.05, -0.134, 0.032, 0.021, 0.007);
  // The waist cinches the fabric. A few curved seams follow the flare of
  // the coat and break up the smooth sides without affecting the joints.
  for (const side of [-1, 1]) {
    for (const [width, colour] of [
      [0.009, boot],
      [0.003, hide],
    ]) {
      panel(k, colour, 2, 10, (u, v) =>
        front(
          side * (0.122 + 0.041 * (1 - v) + u * width),
          0.766 + 0.248 * v,
          0.004 + width * 0.4,
        ),
      );
    }
    for (let fold = 0; fold < 3; fold++) {
      panel(k, coat, 3, 5, (u, v) =>
        front(
          side * (0.053 + 0.075 * v),
          1.097 + 0.024 * fold + 0.016 * u + v * v * 0.046,
          0.001 + 0.01 * sin(PI * u) * sin(PI * v),
        ),
      );
    }
  }
  // Curved belt pouch and rounded flap.
  for (const [y, h, dye] of [
    [0.95, 0.063, hide],
    [0.994, 0.029, boot],
  ]) {
    bead(k, dye, 0.155, y, -0.077, 0.056, h, 0.063);
  }
  bead(k, gold, 0.164, 0.977, -0.137, 0.009, 0.009, 0.005);
  for (const sign of [-1, 1]) {
    const lapel = (u: number, t: number) =>
      front(
        sign * (0.011 + t * 0.082 + u * (0.012 + 0.047 * t)),
        1.125 + t * 0.28,
        0.012 + 0.006 * sin(PI * u),
      );
    panel(k, apron ? hide : boot, 4, 12, lapel);
    panel(k, apron ? boot : gold, 1, 12, (u, t) =>
      lapel(0.08 * u, t).add(new V(0, 0, -0.002)),
    );
    // Centre vent and stitched piping at the hem, clear of the upper legs.
    panel(k, boot, 1, 6, (u, t) =>
      front(
        sign * (0.012 + 0.03 * (1 - t) + u * 0.005),
        0.76 + 0.25 * t,
        0.007,
      ),
    );
    // Bound shoulder and upper sleeve seam, meeting inside the arm cap.
    panel(k, job === 3 ? 0x626975 : hide, 6, 5, (u, t) => {
      const a = (u - 0.5) * 2.6;
      return new V(
        sign * (0.103 + 0.101 * t),
        1.398 + 0.026 * cos(a) - t * 0.016,
        0.079 * sin(a),
      );
    });
    bead(k, gold, 0.169 * sign, 1.415, -0.004, 0.008, 0.005, 0.008);
    if (job === 3) {
      for (let i = 0; i < 3; i++) {
        panel(k, i === 0 ? gold : 0x76808a, 6, 2, (u, v) =>
          front(
            sign * (0.047 + 0.105 * u),
            1.275 + 0.029 * i + 0.031 * v - 0.021 * sin(PI * u),
            0.029 + 0.008 * (1 - v),
          ),
        );
      }
    }
  }
  if (apron) {
    const bib = (u: number, t: number) =>
      front(
        (u - 0.5) * (0.173 + 0.125 * (1 - t)),
        1.09 + 0.255 * t,
        0.021 + 0.003 * cos(u * 23),
      );
    panel(k, job === 1 ? hide : 0x757552, 10, 10, bib);
    for (const u of [0.094, 0.906]) {
      const q = bib(u, 0.88);
      bead(k, gold, q.x, q.y, q.z - 0.003, 0.008, 0.008, 0.004);
    }
    panel(k, ivory, 10, 1, (u, t) =>
      bib(u, 0.945 + t * 0.025).add(new V(0, 0, -0.003)),
    );
    panel(k, job === 1 ? hide : 0x757552, 12, 6, (u, t) =>
      front((u - 0.5) * (0.314 - 0.064 * t), 0.766 + 0.25 * t, 0.014),
    );
  } else {
    for (let i = 0; i < 5; i++) {
      const { x, y, z } = front(0.004, 1.11 + 0.057 * i, 0.016);
      bead(k, gold, x, y, z, 0.007, 0.008, 0.005);
    }
    if (job !== 3) {
      panel(k, hide, 4, 16, (u, t) =>
        front(-0.145 + 0.266 * t + 0.031 * u, 1.073 + 0.336 * t, 0.026),
      );
      k.box(gold, 0.049, 1.295, -0.165, 0.047, 0.037, 0.008, 0, 0, -0.62);
      k.box(boot, 0.049, 1.295, -0.171, 0.033, 0.022, 0.006, 0, 0, -0.62);
      for (const u of [0.003, 0.027]) {
        panel(k, ivory, 1, 18, (v, t) =>
          front(-0.145 + 0.266 * t + u + 0.0013 * v, 1.073 + 0.336 * t, 0.028),
        );
      }
    }
  }
}
export function sleeve(k: Kit, c: number) {
  cut(
    k,
    c,
    [
      [-0.272, 0.041, 0.042],
      [-0.24, 0.058, 0.056],
      [-0.206, 0.061, 0.057],
      [-0.173, 0.064, 0.065],
      [-0.152, 0.059, 0.061],
      [-0.056, 0.067, 0.071],
      [0.002, 0.07, 0.076],
      [0.024, 0.051, 0.059],
      [0.035, 0.027, 0.038],
      [0.039, 0, 0],
    ],
    0.0025,
    14,
  );
  cut(
    k,
    boot,
    [
      [-0.162, 0.067, 0.07],
      [-0.128, 0.067, 0.071],
    ],
    0,
    14,
    0.009,
  );
  cut(
    k,
    gold,
    [
      [-0.14, 0.068, 0.072],
      [-0.134, 0.068, 0.072],
    ],
    0,
    14,
    0.009,
  );
}
export function cuff(k: Kit, c: number) {
  cut(
    k,
    c,
    [
      [-0.21, 0.042, 0.041],
      [-0.14, 0.051, 0.055],
      [-0.114, 0.061, 0.066],
      [-0.096, 0.056, 0.058],
      [-0.076, 0.065, 0.068],
      [-0.048, 0.061, 0.064],
      [0.002, 0.055, 0.055],
      [0.036, 0.032, 0.03],
    ],
    0.003,
    12,
  );
  cut(k, boot, [
    [-0.265, 0.033, 0.042],
    [-0.231, 0.044, 0.047],
    [-0.168, 0.051, 0.055],
    [-0.132, 0.062, 0.066],
    [-0.128, 0.05, 0.055],
  ]);
  cut(k, hide, [
    [-0.233, 0.048, 0.052],
    [-0.212, 0.046, 0.052],
  ]);
  cut(k, gold, [
    [-0.152, 0.06, 0.064],
    [-0.146, 0.062, 0.065],
  ]);
}
export function trousers(k: Kit) {
  cut(
    k,
    0x292836,
    [
      [-0.456, 0.032, 0.042],
      [-0.414, 0.062, 0.068],
      [-0.369, 0.072, 0.072],
      [-0.342, 0.067, 0.07],
      [-0.31, 0.074, 0.074],
      [-0.2, 0.078, 0.086],
      [-0.088, 0.09, 0.103],
      [0.02, 0.092, 0.099],
      [0.061, 0.077, 0.09],
    ],
    0.0025,
    14,
  );
}
export function gaiter(k: Kit) {
  cut(k, boot, [
    [-0.406, 0.047, 0.046],
    [-0.352, 0.049, 0.051],
    [-0.32, 0.054, 0.057],
    [-0.3, 0.049, 0.055],
    [-0.161, 0.063, 0.073, 0.005],
    [-0.09, 0.071, 0.079, 0.009],
    [0.004, 0.059, 0.066],
    [0.034, 0.047, 0.049],
  ]);
  cut(
    k,
    hide,
    [
      [-0.086, 0.075, 0.086, 0.008],
      [-0.074, 0.076, 0.086, 0.008],
      [-0.032, 0.074, 0.078],
      [-0.024, 0.057, 0.063],
    ],
    0,
    16,
    0.007,
  );
  cut(
    k,
    gold,
    [
      [-0.076, 0.077, 0.087, 0.008],
      [-0.071, 0.078, 0.088, 0.008],
    ],
    0,
    16,
    0.007,
  );
  cut(k, hide, [
    [-0.347, 0.055, 0.059],
    [-0.327, 0.055, 0.063],
  ]);
}
export function shoe(k: Kit) {
  cut(k, boot, [
    [-0.061, 0.062, 0.129, -0.043],
    [-0.044, 0.065, 0.129, -0.044],
    [-0.021, 0.062, 0.121, -0.04],
    [0.002, 0.055, 0.085, -0.017],
    [0.033, 0.05, 0.063],
    [0.068, 0.049, 0.055],
  ]);
  cut(k, 0x22181e, [
    [-0.075, 0, 0],
    [-0.075, 0.062, 0.13, -0.044],
    [-0.056, 0.066, 0.133, -0.044],
  ]);
}
export function scarf(k: Kit, job: number) {
  // The district dye is supplied per instance.
  cut(
    k,
    0x988877,
    [
      [1.389, 0.132, 0.11],
      [1.426, 0.13, 0.113],
      [1.469, 0.095, 0.096],
      [1.482, 0.05, 0.061],
    ],
    0.003,
    24,
    0.012,
  );
  cut(
    k,
    0xffffff,
    [
      [1.417, 0.126, 0.108],
      [1.434, 0.134, 0.118],
      [1.46, 0.108, 0.106],
      [1.466, 0.085, 0.091],
    ],
    0.002,
    22,
    -0.017,
  );
  // Wardens tuck their scarf inside the cuirass to free the outer scales.
  if (job === 3) return;
  panel(k, 0xe8d4b7, 5, 7, (u, t) =>
    front(
      0.084 + 0.047 * u - 0.021 * t - 0.009 * sin(PI * t),
      1.241 + t * 0.175 - 0.021 * u,
      0.039 + 0.005 * sin(u * 8 + 0.8 * t),
    ),
  );
}

// Swept locks are ribbons curled around the same head pivot as the face.
// The roots disappear into a fitted cap and the tips narrow at the ears.
export function style(k: Kit, job: number, hair: number, coat: number) {
  const high = [0x674238, 0x925337, 0x5e3932, 0xd6c1a3, 0x695451, 0x885438][
    job
  ];
  const long = job === 2 || job === 4;
  cut(
    k,
    hair,
    [
      [1.546, 0.055, 0.052, 0.038],
      [1.605, 0.078, 0.075, 0.025],
      [1.652, 0.08, 0.093, 0.002],
      [1.687, 0.078, 0.097, 0],
      [1.714, 0.057, 0.077, 0.013],
      [1.727, 0.026, 0.042, 0.016],
      [1.729, 0, 0, 0.019],
    ],
    0.001,
    24,
  );
  for (let i = 0; i < 40; i++) {
    const a = (i * 2 * PI) / 40,
      f = cos(a),
      s = sin(a);
    const fitted = job === 2 || job === 3 || job === 0 || job === 5;
    const h =
      1.602 + 0.061 * f + 0.006 * cos(4 * a + job) - 0.006 * sin(3 * a + job);
    const part = [-0.016, 0.021, 0.018, -0.012, -0.026, 0.031][job];
    const path = new T.CatmullRomCurve3([
      new V(-0.008, 1.715, 0.075),
      new V(
        0.047 * s + part * 0.83,
        1.715 + 0.012 * cos(3 * a + job),
        -0.061 * f + 0.013,
      ),
      new V(
        0.076 * s + part * 0.36,
        1.689 + 0.006 * cos(2 * a),
        -(fitted ? 0.092 : 0.102) * f + 0.001,
      ),
      new V(0.083 * s, h + 0.018, -(fitted ? 0.094 : 0.104) * f - 0.002),
      new V(0.077 * s, h - (long ? 0.015 : 0.003), -0.091 * f - 0.003),
    ]);
    const points = path.getPoints(6);
    panel(k, i % 7 === 1 ? high : hair, 3, 6, (u, v) => {
      const w = 0.012 * (0.035 + sin(v * PI) ** 0.56),
        b = (u - 0.5) * 2 * w;
      const lift = w * 0.48 * sin(PI * u);
      return points[Math.round(v * 6)]
        .clone()
        .add(new V(f * b + s * lift, lift * (1 - v), s * b - f * lift));
    });
  }
  for (const side of [-1, 1]) {
    bead(k, gold, 0.08 * side, 1.573, -0.008, 0.005, 0.011, 0.005);
    for (let i = 0; i < 5; i++) {
      const x = side * (0.076 + i * 0.002);
      const start = new V(x, 1.662, -0.053 + 0.008 * i);
      const middle = new V(x * 1.02, 1.606, -0.056 + 0.009 * i);
      const tip = new V(
        x * 0.92,
        1.58 - (long ? 0.061 : 0.008) + 0.01 * sin(i * 6.9),
        -0.05 + 0.008 * i,
      );
      k.beam(i === 1 ? high : hair, start, middle, 0.006, 0.8, 4);
      k.beam(hair, middle, tip, 0.005, 0.04, 4);
    }
  }
  if (job === 0) {
    cut(
      k,
      coat,
      [
        [1.658, 0.093, 0.11],
        [1.706, 0.104, 0.121, -0.009],
        [1.728, 0.095, 0.104, -0.017],
        [1.748, 0.058, 0.064, -0.014],
        [1.752, 0, 0],
      ],
      0.002,
      24,
      0.01,
    );
    cut(
      k,
      boot,
      [
        [1.654, 0.098, 0.117],
        [1.674, 0.099, 0.119],
      ],
      0,
      24,
      0.01,
    );
    panel(
      k,
      boot,
      16,
      3,
      (u, v) =>
        new V(
          0.094 * cos(PI * u),
          1.661 - 0.025 * v * sin(PI * u) + 0.01 * cos(PI * u),
          -0.027 - (0.078 + 0.058 * v) * sin(PI * u),
        ),
    );
    bead(k, gold, 0.035, 1.691, -0.117, 0.012, 0.016, 0.006);
  } else if (job === 1) {
    cut(k, boot, [
      [1.666, 0.089, 0.108],
      [1.687, 0.09, 0.109],
    ]);
    for (const s of [-1, 1]) {
      bead(k, hide, s * 0.039, 1.676, -0.106, 0.04, 0.036, 0.019);
      bead(k, gold, s * 0.039, 1.676, -0.117, 0.035, 0.032, 0.013);
      bead(k, 0x183e4b, s * 0.039, 1.676, -0.122, 0.031, 0.028, 0.011);
      bead(k, 0x89c1c2, s * 0.039 - 0.009, 1.687, -0.132, 0.007, 0.003, 0.002);
    }
  } else if (job === 2) {
    bead(k, hair, 0.004, 1.703, 0.112, 0.059, 0.058, 0.052);
    for (let i = 0; i < 7; i++) {
      const a = (i * PI * 2) / 7;
      bead(
        k,
        i % 2 ? high : hair,
        0.05 * cos(a),
        1.701 + 0.044 * sin(a),
        0.124,
        0.017,
        0.02,
        0.034,
      );
    }
    cut(
      k,
      0xa27848,
      [
        [1.663, 0.099, 0.12],
        [1.686, 0.099, 0.119],
        [1.693, 0.086, 0.111],
      ],
      0,
      24,
      -0.012,
    );
  } else if (job === 3) {
    cut(
      k,
      0x48596a,
      [
        [1.65, 0.096, 0.117],
        [1.69, 0.096, 0.116],
        [1.726, 0.074, 0.095],
        [1.75, 0.028, 0.051],
        [1.755, 0, 0],
      ],
      0,
      24,
    );
    cut(k, gold, [
      [1.654, 0.098, 0.12],
      [1.665, 0.099, 0.12],
    ]);
    k.beam(gold, new V(0, 1.656, -0.115), new V(0, 1.744, -0.058), 0.011, 0.4);
    for (const s of [-1, 1])
      k.beam(
        0x455464,
        new V(s * 0.09, 1.665, 0.002),
        new V(s * 0.079, 1.555, -0.029),
        0.026,
        0.49,
      );
  } else if (job === 4) {
    for (let i = 0; i < 9; i++)
      bead(
        k,
        i % 2 ? hair : high,
        0.01 * cos(2.8 * i),
        1.651 - 0.022 * i,
        0.092 + 0.006 * i,
        0.036 - 0.002 * i,
        0.028,
        0.026,
      );
    // Wire spectacles sit clear of the eyelids through the blink cycle.
    for (const s of [-1, 1]) {
      const ring = new T.TorusGeometry(0.021, 0.0016, 4, 18);
      k.add(
        ring,
        gold,
        new V(s * 0.033, 1.599, -0.113),
        new V(1, 0.86, 1),
        new T.Euler(0, -s * 0.21, 0),
      );
      k.beam(
        gold,
        new V(s * 0.054, 1.604, -0.109),
        new V(s * 0.08, 1.604, -0.006),
        0.0016,
      );
    }
    k.beam(gold, new V(-0.013, 1.6, -0.117), new V(0.013, 1.6, -0.117), 0.0018);
  } else {
    cut(
      k,
      coat,
      [
        [1.665, 0.094, 0.114],
        [1.69, 0.096, 0.117],
        [1.714, 0.08, 0.096],
      ],
      0.003,
      24,
      0.012,
    );
    cut(
      k,
      gold,
      [
        [1.68, 0.097, 0.12],
        [1.685, 0.097, 0.12],
      ],
      0,
      24,
      0.012,
    );
  }
}
export function distantFace(k: Kit, skin: number, hair: number) {
  cut(k, skin, [
    [1.494, 0.019, 0.029, -0.067],
    [1.511, 0.047, 0.059, -0.042],
    [1.54, 0.064, 0.072, -0.024],
    [1.579, 0.074, 0.084, -0.017],
    [1.62, 0.076, 0.093, -0.01],
    [1.668, 0.074, 0.087, -0.011],
  ]);
  bead(k, skin, 0, 1.568, -0.103, 0.012, 0.02, 0.014);
  for (const s of [-1, 1])
    bead(k, hair, 0.032 * s, 1.604, -0.096, 0.016, 0.006, 0.006);
}
