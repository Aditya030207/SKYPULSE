// Tiles are four storeys square. Store the glass finish in the unused alpha
// channel of the opaque wall, so tracery stays matte at every distance.
export function frontage(
  c: CanvasRenderingContext2D,
  random: () => number,
  id: number,
) {
  const ink = "#202737",
    trim = [
      "#446482",
      "#958575",
      "#845235",
      "#635341",
      "",
      "#794934",
      "#536079",
      "#874e3d",
      "#bb7e68",
    ][id];
  function rect(color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  const course = [16, 21, 8, 16, 0, 32, 64, 8, 16][id];
  for (let y = 0; y < 512; y += course) {
    for (let x = -((y / course) % 2) * course; x < 512; x += course * 2) {
      const l = 83 + random() * 16;
      rect("hsl(36 15% " + l + "%)", x, y, course * 2, course);
      rect("#37251330", x, y, course * 2, 1);
      rect("#1c151221", x, y, 1, course);
      rect("#ffffff58", x, y + 1, course * 2, 1);
    }
  }
  const cathedrals = id === 1,
    iron = id === 2 || id === 7,
    wood = id === 3 || id === 5;
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(i * 128 + 64, j * 128);
      const lit = random() < (id === 7 ? 0.49 : 0.21);
      const w = [42, 29, 48, 43, 0, 38, 54, 37, 40][id];
      const path = new Path2D();
      path.moveTo(-w, 104);
      switch (id) {
        case 0:
          path.lineTo(-w, 53);
          path.arc(0, 53, w, Math.PI, 2 * Math.PI);
          break;
        case 1:
          path.lineTo(-w, 49);
          path.quadraticCurveTo(-26, 23, 0, 7);
          path.quadraticCurveTo(26, 23, w, 49);
          break;
        case 6:
          path.lineTo(-w, 31);
          path.lineTo(-34, 10);
          path.lineTo(w, 10);
          path.lineTo(w, 84);
          path.lineTo(34, 104);
          break;
        case 8:
          path.lineTo(-w, 50);
          for (const x of [-28, 0, 28])
            path.bezierCurveTo(
              x - 17,
              11 + Math.abs(x),
              x + 17,
              11 + Math.abs(x),
              x + 12,
              x === 28 ? 50 : 30,
            );
          break;
        case 7:
          path.lineTo(-w, 37);
          path.quadraticCurveTo(0, 5, w, 37);
          break;
        default:
          path.lineTo(-w, 21);
          path.lineTo(w, 21);
      }
      if (id !== 6) path.lineTo(w, 104);
      path.closePath();
      c.shadowColor = "#160d0ad1";
      c.shadowBlur = 5;
      c.shadowOffsetY = 6;
      c.lineWidth = 14;
      c.strokeStyle = wood || iron ? trim : "#d4cabc";
      c.stroke(path);
      c.shadowColor = "transparent";
      c.lineWidth = 7;
      c.strokeStyle = ink;
      c.stroke(path);
      c.save();
      c.clip(path);
      c.clearRect(-60, 1, 120, 107);
      const glass = c.createLinearGradient(0, 20, 12, 112);
      glass.addColorStop(0, lit ? "#ffb154" : "#182330");
      glass.addColorStop(
        0.48,
        lit ? "#ffdc8c" : id === 6 ? "#7185ac" : "#749daa",
      );
      glass.addColorStop(1, lit ? "#ad5629" : "#1c3245");
      c.globalAlpha = lit ? 0.36 : 0.72;
      c.fillStyle = glass;
      c.fillRect(-60, 0, 120, 110);
      c.globalAlpha = 1;
      const bars = cathedrals ? 3 : iron || id === 5 ? 5 : id === 6 ? 1 : 4;
      for (let k = 1; k < bars; k++)
        rect(ink, (k * 2 * w) / bars - w - 1.6, 4, 3.2, 106);
      if (id !== 6)
        for (let y = iron ? 29 : 48; y < 100; y += iron ? 16 : 33)
          rect(ink, -w, y, 2 * w, 3);
      if (cathedrals || id === 0) {
        c.beginPath();
        c.arc(0, cathedrals ? 31 : 41, cathedrals ? 11 : 19, 0, Math.PI * 2);
        c.lineWidth = 3;
        c.strokeStyle = "#ceb080";
        c.stroke();
      }
      if (id === 5)
        for (let k = 22; k < 47; k += 5) rect("#482711", -w, k, w * 2, 3);
      c.restore();
      rect("#14121a73", -w - 11, 111, w * 2 + 22, 7);
      rect(trim, -w - 10, 106, w * 2 + 20, 6);
      rect("#f8dcb2", -w - 10, 106, w * 2 + 20, 1.8);
      if (wood || iron || id === 6) {
        rect(trim, -64, 0, 6, 128);
        rect(trim, -64, 123, 128, 5);
        if (id === 3 || id === 5) {
          rect(trim, -55, 17, 110, 6);
          rect("#c29057", -55, 17, 110, 2);
        }
      }
      for (let k = 0; k < 9; k++)
        rect(
          "#150d080c",
          -51 + 102 * random(),
          115,
          random() * 4,
          13 * random(),
        );
      c.restore();
    }
}
