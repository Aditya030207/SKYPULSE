import { frontage } from "./glazing";
import { REALISM_CONFIG as cfg } from "../realism";
import * as T from "three";
import { rng } from "./kingdom";

// Draw the city stonework at source resolution, then tile it by world metres.
function paint(
  size: number,
  fn: (g: CanvasRenderingContext2D, r: () => number) => void,
) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!,
    r = rng(101);
  fn(g, r);
  const pixels = g.getImageData(0, 0, size, size);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const a = (r() - 0.5) * 21;
    for (let k = 0; k < 3; k++) pixels.data[i + k] += a;
  }
  g.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
function masonry(
  c: CanvasRenderingContext2D,
  r: () => number,
  w: number,
  h: number,
  bright: boolean,
) {
  c.fillStyle = bright ? "#948478" : "#3c4050";
  c.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y += h)
    for (let x = -w * ((y / h) % 2) * 0.5; x < 1024; x += w) {
      const l = (bright ? 82 : 59) + r() * 10;
      c.fillStyle = "hsl(38 19% " + l + "%)";
      c.fillRect(x + 1, y + 1, w - 2, h - 2);
      c.fillStyle = "#ffffff55";
      c.fillRect(x + 1, y + 1, w - 2, 2);
      c.fillStyle = "#15152e26";
      c.fillRect(x + 2, y + h - 4, w - 3, 3);
    }
}
export function stone() {
  const facade = paint(1024, (c, r) => {
    masonry(c, r, 64, 32, true);
    function arch(
      x: number,
      y: number,
      w: number,
      h: number,
      col: string | CanvasGradient,
    ) {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(x - w, y);
      c.lineTo(x - w, y - h + w);
      c.arc(x, y - h + w, w, Math.PI, 2 * Math.PI);
      c.lineTo(x + w, y);
      c.closePath();
      c.fill();
    }
    for (let y = 0; y < 1024; y += 256) {
      const shade = c.createLinearGradient(0, y, 0, y + 256);
      shade.addColorStop(0, "#301d39a6");
      shade.addColorStop(0.35, "#7c5e4a13");
      shade.addColorStop(1, "#4c335637");
      c.fillStyle = shade;
      c.fillRect(0, y, 1024, 256);
      for (let x = 0; x < 1024; x += 256) {
        c.save();
        c.translate(x + 128, y);
        for (const s of [-1, 1]) {
          c.fillStyle = "#756155";
          c.fillRect(111 * s - 9, 0, 18, 256);
          c.fillStyle = "#f1d293";
          c.fillRect(111 * s - 7, 0, 12, 256);
          c.fillStyle = "#fff0d0";
          c.fillRect(111 * s - 6, 0, 5, 256);
          for (const t of [22, 36, 201, 213]) {
            c.fillStyle = "#795937";
            c.fillRect(111 * s - 14, t, 28, 9);
            c.fillStyle = "#fff2cf";
            c.fillRect(111 * s - 15, t, 30, 4);
          }
        }
        const lit = r() < 0.39,
          glass = c.createLinearGradient(0, 58, 0, 209);
        glass.addColorStop(0, lit ? "#a14c22" : "#192039");
        glass.addColorStop(0.6, lit ? "#ffcc61" : "#426088");
        glass.addColorStop(1, lit ? "#fff1bc" : "#29243a");
        c.shadowBlur = 14;
        c.shadowColor = "#241728";
        c.shadowOffsetY = 6;
        arch(0, 217, 83, 197, "#ae8e65");
        c.shadowBlur = 0;
        c.shadowOffsetY = 0;
        arch(0, 217, 78, 192, "#fff2d2");
        arch(0, 218, 69, 184, "#795638");
        arch(0, 214, 64, 175, "#27263c");
        for (const s of [-1, 1]) {
          arch(s * 29, 205, 26, 131, "#d8aa69");
          arch(s * 29, 203, 22, 123, glass);
          c.fillStyle = "#292137";
          c.fillRect(s * 29 - 1.5, 84, 3, 122);
          for (let n = 0; n < 3; n++)
            c.fillRect(s * 29 - 22, 122 + 28 * n, 44, 4);
        }
        c.fillStyle = "#f8d487";
        c.beginPath();
        c.arc(0, 66, 18, 0, 7);
        c.fill();
        c.fillStyle = glass;
        c.beginPath();
        c.arc(0, 66, 14, 0, 7);
        c.fill();
        for (const [j, col] of [
          "#66463b",
          "#ecbe79",
          "#fff3cb",
          "#ae804a",
        ].entries()) {
          c.fillStyle = col;
          c.fillRect(-86, 214 + j * 4, 172, 4);
          c.fillRect(-128, 235 + j * 5, 256, 6);
        }
        c.restore();
      }
    }
  });
  const plaza = paint(1024, (c, r) => {
    masonry(c, r, 64, 48, false);
    for (let i = 0; i < 14; i++) {
      const rad = 460 - i * 8;
      c.strokeStyle =
        i % 4 === 0 ? "#fff2c8" : i % 2 === 0 ? "#bd915c" : "#615748";
      c.lineWidth = i % 2 ? 2 : 5;
      c.beginPath();
      c.arc(512, 512, rad, 0, 7);
      c.stroke();
    }
    for (let i = 0; i < 8; i++) {
      c.save();
      c.translate(512, 512);
      c.rotate((Math.PI * i) / 4);
      c.beginPath();
      c.moveTo(0, -348);
      c.lineTo(58, -120);
      c.lineTo(0, -60);
      c.lineTo(-58, -120);
      c.closePath();
      c.fillStyle = "#44516799";
      c.fill();
      c.lineWidth = 6;
      c.strokeStyle = "#deb771";
      c.stroke();
      c.restore();
    }
  });
  const slate = paint(1024, (c, r) => {
    masonry(c, r, 64, 32, false);
  });
  function tiler(
    map: T.Texture,
    period: number,
    wall = false,
    wet = false,
    inset = false,
  ) {
    const R = cfg.reflection;
    const mat = new T.MeshStandardMaterial({
      map,
      roughness: R.dryRoughness,
      envMapIntensity: R.intensity * (wet ? R.wetIntensity : 1),
    });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
 vec3 basis = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vec2 span = abs(normal.y)>.8 ? basis.xz : vec2(abs(normal.z)>.8?basis.x:basis.z,basis.y);
 vMapUv=uv*${wall ? "max(vec2(.25),floor(span/15.2*4.+.5)*.25)" : "span/" + period.toFixed(2)};
 ${wall ? "if(abs(normal.y)>.8)vMapUv=vec2(.03,.04);" : ""}`,
      );
      // The arched glass shares the instanced masonry UVs. Mask the exact
      // two panes, tracery and round light painted in each 256-pixel tile.
      if (wall || wet) {
        s.uniforms.finish = {
          value: new T.Vector3(
            wet ? R.wetRoughness : R.glassRoughness,
            wet ? R.wetMetalness : R.glassMetalness,
            R.wetVariation,
          ),
        };
        s.fragmentShader =
          "uniform vec3 finish;\n" +
          s.fragmentShader.replace(
            "#include <metalnessmap_fragment>",
            `#include <metalnessmap_fragment>
          ${
            inset
              ? `
             float finishMask=1.-smoothstep(.77,.98,diffuseColor.a);
             float gloss=finish.x;
             totalEmissiveRadiance+=vec3(1.,.47,.14)*(1.-smoothstep(.41,.62,diffuseColor.a))*${cfg.life.warmGlass.toFixed(3)};
             diffuseColor.a=1.;
            `
              : wall
                ? `
            vec2 pane=fract(vMapUv*4.)*256.;
            pane.y=256.-pane.y;
            pane.x=abs(pane.x-128.);
            vec2 jamb=vec2(abs(pane.x-29.),min(0.,pane.y-102.));
            float twin=step(length(jamb),22.)*step(pane.y,203.);
            float bars=step(122.,pane.y)*step(mod(pane.y-122.,28.),4.);
            twin*=step(1.5,jamb.x)*(1.-bars);
            float finishMask=max(twin,step(length(pane-vec2(0.,66.)),14.));
            float gloss=finish.x;
          `
                : `
            float finishMask=1.;
            float gloss=finish.x+finish.z*texture2D(map,vMapUv).r;
          `
          }
          roughnessFactor=mix(roughnessFactor,gloss,finishMask);
          metalnessFactor=mix(metalnessFactor,finish.y,finishMask);`,
          );
      }
      if (wall)
        s.vertexShader = s.vertexShader.replace(
          "#include <color_vertex>",
          "#include <color_vertex>\n vColor.xyz *= mix(vec3(.35,.33,.46), vec3(1.),clamp(position.y+.57,0.,1.));",
        );
    };
    mat.customProgramCacheKey = () => [period, wall, wet, inset].join("/");
    return mat;
  }
  const fronts = Array.from({ length: 9 }, (_, id) =>
    id === 4 ? facade : paint(512, (c, r) => frontage(c, r, id)),
  );
  return {
    facades: fronts.map((map, id) => tiler(map, 15.2, true, false, id !== 4)),
    roof: tiler(slate, 10, false, true),
    plaza: tiler(plaza, 22),
    slate: tiler(slate, 10),
    maps: [...fronts, plaza, slate],
  };
}
export function foliage() {
  const map = paint(512, (c, r) => {
    for (let i = 0; i < 30; i++) {
      const theta = i * 2.4,
        dist = 68 + r() * 146;
      const x = 256 + Math.cos(theta) * dist,
        y = 256 + Math.sin(theta) * dist;
      c.strokeStyle = "#55463c";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(256, 292);
      c.quadraticCurveTo(x * 0.5 + 128, y * 0.5 + 197, x, y);
      c.stroke();
      for (let j = 0; j < 21; j++) {
        const a = j * 2.4 + r() * 0.6,
          d = 4 + r() * 37;
        const X = x + Math.cos(a) * d,
          Y = y + Math.sin(a) * d;
        c.save();
        c.translate(X, Y);
        c.rotate(a + Math.PI * 0.5 + 0.5 * r());
        const l = 7 + 12 * r(),
          w = 4 + 7 * r();
        c.fillStyle =
          "hsl(70 18% " + (47 + 33 * r() + 18 * (1 - Y / 512)) + "%)";
        c.beginPath();
        c.moveTo(0, l);
        c.quadraticCurveTo(w * 1.58, 0, 0, -l);
        c.quadraticCurveTo(-w * 1.53, -l * 0.4, 0, l);
        c.fill();
        c.fillStyle = "#28283135";
        c.fill();
        c.beginPath();
        c.moveTo(0, l);
        c.quadraticCurveTo(w * 1.58, 0, 0, -l);
        c.fillStyle = "#fff6ca61";
        c.fill();
        c.restore();
      }
    }
  });
  map.anisotropy = 1;
  return new T.MeshStandardMaterial({
    map,
    alphaTest: 0.34,
    side: T.DoubleSide,
    roughness: 0.9,
  });
}
