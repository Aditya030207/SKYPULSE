// Distance travelled in metres drives a full cycle. The supporting sole
// moves backwards at street speed, so its position in the world stays fixed.
export const thighLength = 0.416,
  shinLength = 0.396;
export function footstep(distance: number | null, side: number, scale = 1) {
  const phase =
    distance === null
      ? 0.25
      : (((distance / (1.08 * scale) + (side > 0 ? 0.5 : 0)) % 1) + 1) % 1;
  const pass = Math.max(0, 2 * phase - 1);
  const lift = 0.129 * Math.sin(Math.PI * pass) ** 2;
  const z = phase < 0.5 ? 1.08 * phase - 0.27 : 0.27 * Math.cos(Math.PI * pass);
  const hip = 0.873 - 0.044 * Math.cos(2 * Math.PI * phase) ** 2;
  const drop = hip - 0.075 - lift;
  const a = thighLength,
    b = shinLength;
  const bend = -Math.acos(
    Math.min(
      1,
      Math.max(-1, (drop * drop + z * z - a * a - b * b) / (2 * a * b)),
    ),
  );
  const thigh =
    Math.atan2(-z, drop) -
    Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend));
  return { hip, thigh, bend, z, lift };
}
