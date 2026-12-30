import type { Atmosphere } from "../art/film";
import * as T from "three";
import { V } from "../game/movement";
import { halo, dispose } from "../art/mesh";
import type { character } from "../art/runner";
import { REALISM_CONFIG } from "../realism";

const P = REALISM_CONFIG.portrait;
export class Portrait {
  stage = new T.Scene();
  camera = new T.PerspectiveCamera(29, 1, 0.04, 14);
  angle = 0;
  zoom = true;
  visor = false;
  focus = 1;
  constructor() {
    const bg = document.createElement("canvas");
    bg.width = 1536;
    bg.height = 900;
    const g = bg.getContext("2d")!;
    const light = g.createRadialGradient(1040, 389, 42, 1040, 396, 685);
    light.addColorStop(0, "#97bcca");
    light.addColorStop(0.37, "#4a7588");
    light.addColorStop(0.82, "#183347");
    light.addColorStop(1, "#061525");
    g.fillStyle = light;
    g.fillRect(0, 0, 1536, 900);
    for (let j = 0; j < 3; j++) {
      g.strokeStyle = j === 1 ? "#ffe3ad77" : "#ffe3ad33";
      g.beginPath();
      g.arc(1040, 390, [298, 327, 337][j], 0, Math.PI * 2);
      g.stroke();
    }
    for (let i = 0; i < 120; i++) {
      const a = (Math.PI * i) / 60;
      g.beginPath();
      g.moveTo(1040 + 327 * Math.cos(a), 390 + 327 * Math.sin(a));
      const r = i % 5 ? 331 : 343;
      g.lineTo(1040 + r * Math.cos(a), 390 + r * Math.sin(a));
      g.stroke();
    }
    const sky = new T.CanvasTexture(bg);
    sky.colorSpace = T.SRGBColorSpace;
    this.stage.background = sky;
    const add = (c: number, power: number, x: number, y: number, z: number) => {
      const lamp = new T.DirectionalLight(c, power);
      lamp.position.set(x, y, z);
      this.stage.add(lamp);
    };
    this.stage.add(new T.HemisphereLight(0xddeaf8, 0xb99489, P.lights.ambient));
    add(0xfff1ea, P.lights.key, -0.51, 0.68, 1.1);
    add(0x9cdbff, P.lights.coolRim, 1, 0.43, -0.68);
    add(0xffc99a, P.lights.warmRim, -0.75, 0.32, -0.96);
    const shade = new T.Mesh(
      new T.PlaneGeometry(1.34, 0.56),
      new T.MeshBasicMaterial({
        map: halo,
        color: 0x091422,
        transparent: true,
        depthWrite: false,
      }),
    );
    shade.rotation.x = -Math.PI / 2;
    this.stage.add(shade);
  }
  dispose() {
    (this.stage.background as T.Texture).dispose();
    dispose(this.stage);
  }
  render(
    renderer: T.WebGLRenderer,
    h: Awaited<ReturnType<typeof character>>,
    t: number,
    delta: number,
    male: boolean,
    reduced: boolean,
    film: Atmosphere,
    quality: number,
  ) {
    const c = this.camera,
      j = h.joints;
    const wave = reduced ? 0 : Math.sin(t * 1.67);
    this.focus +=
      (Number(this.zoom) - this.focus) *
      (reduced ? 1 : 1 - Math.exp(-delta * 10));
    const u = this.focus;
    h.scene.rotation.y =
      Math.PI + this.angle + P.angle[Number(male)] + wave * 0.018;
    j.goggles.rotation.x = this.visor ? 0 : 0.96;
    j.goggles.visible = this.visor;
    j.hips.rotation.y = male ? 0.02 : 0.14;
    j.chest.rotation.y = male ? 0.18 : -0.18;
    j.head.rotation.y = P.gaze[Number(male)] + wave * 0.026;
    j.head.rotation.x = -0.085 + 0.017 * wave;
    j.head.rotation.z = male ? -0.046 : 0.052;
    j.thighR.rotation.z = male ? 0.21 : 0.14;
    j.thighL.rotation.z = -0.135;
    j.footR.rotation.y = -0.23;
    j.footL.rotation.y = 0.15;
    j.armL.rotation.set(-0.26, 0.12, male ? -0.25 : -0.48);
    j.armR.rotation.set(-0.17, -0.16, 0.23);
    j.foreR.rotation.set(male ? 1.02 : 0.51, 0.05, -0.22);
    j.foreL.rotation.set(male ? 0.5 : 0.81, 0, male ? 0.19 : 0.78);
    const parent = h.scene.parent!,
      pos = h.scene.position.clone(),
      rotation = h.scene.rotation.clone();
    h.scene.position.set(0, 0, 0);
    this.stage.add(h.scene);
    c.aspect = innerWidth / innerHeight;
    c.position.set(0, 1.28 + u * 0.28, 4.44 - P.cameraTravel * u);
    c.lookAt(new V(0, 0.924 + P.cameraRise * u, 0));
    c.setViewOffset(
      innerWidth,
      innerHeight,
      -innerWidth * 0.188,
      0,
      innerWidth,
      innerHeight,
    );
    c.updateProjectionMatrix();
    film.draw(renderer, this.stage, c, t, quality, reduced);
    parent.add(h.scene);
    h.scene.position.copy(pos);
    h.scene.rotation.copy(rotation);
  }
}
