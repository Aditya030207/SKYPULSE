import * as T from "three";
import { Chase } from "../src/game/camera";
import { V, deck, keys, Runner, dt } from "../src/game/movement";
const view = new T.WebGLRenderer(),
  scene = new T.Scene(),
  cam = new Chase(),
  r = new Runner(),
  k = keys(),
  decks = [deck(0, 0, 0), deck(0, 1, -32, 10), deck(4, 2, -65)],
  anchors = [new V(0, 9, -21), new V(4, 9, -54)];
r.reset(decks[0]);
view.setSize(innerWidth, innerHeight);
cam.aspect = innerWidth / innerHeight;
document.body.append(view.domElement);
function mesh(p: V, w: number, h: number, d: number, color: number) {
  const obj = new T.Mesh(
    new T.BoxGeometry(w, h, d),
    new T.MeshNormalMaterial(),
  );
  obj.position.copy(p);
  scene.add(obj);
  return obj;
}
decks.forEach((b) =>
  mesh(b.p.clone().setY(b.p.y - 0.5), b.w * 2, 1, b.d * 2, 0),
);
anchors.forEach((a) => mesh(a, 1, 1, 1, 0));
const doll = mesh(r.p, 0.6, 1.8, 0.5, 0);
const map: Record<string, string> = {
  KeyW: "forward",
  KeyE: "grapple",
  Space: "jump",
  ShiftLeft: "sprint",
  KeyD: "right",
  KeyA: "left",
};
onkeydown = (e) => {
  if (!e.repeat) {
    k.down.add(map[e.code]);
    k.hit.add(map[e.code]);
  }
};
onkeyup = (e) => k.down.delete(map[e.code]);
let last = 0,
  acc = 0;
view.setAnimationLoop((t) => {
  acc += Math.min(0.1, (t - last) / 1000);
  last = t;
  while (acc >= dt) {
    r.tick(k, decks, [], anchors, false);
    k.hit.clear();
    acc -= dt;
    if (r.p.y < -14) r.reset(decks[0]);
  }
  doll.position.copy(r.p);
  doll.position.y += 0.9;
  cam.follow(r, k, [], 1 / 60, acc / dt);
  view.render(scene, cam);
  document.title = r.p
    .toArray()
    .map((v) => v.toFixed(2))
    .join(",");
});
