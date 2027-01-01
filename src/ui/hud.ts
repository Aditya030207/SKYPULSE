import { bossTitle, stage } from "../game/bosses";
import { health, weapons } from "../realm/loadout";
import { evade, waveETA, type Combat } from "../game/combat";
import { icon } from "./icons";
import { clock, type Game } from "../game/game";
import { abilities, costs, defaults } from "../game/progress";
import { V, type Keys, clamp, flat } from "../game/movement";
import type { World } from "../art/world";
export const display = (key: string) =>
  ({
    Mouse0: "LMB",
    Mouse2: "RMB",
    Mouse1: "MMB",
    ShiftLeft: "Shift",
    ShiftRight: "R Shift",
  })[key] || key.replace(/^Key|^Digit/, "");
export function reticle(f: Combat) {
  const weapon = weapons[f.profile?.weapon ?? 0];
  const color = "#" + weapon.color.toString(16).padStart(6, "0");
  const charge = clamp(1 - f.shot / weapons[f.lastWeapon].gap, 0, 1);
  const ring = f.aiming
    ? '<i style="--charge:' + Math.round(charge * 360) + 'deg"></i>'
    : "";
  return (
    '<div class="aim' +
    (f.focus ? " tracking" : f.confirm ? " confirmed" : "") +
    '" style="--beam:' +
    color +
    '">' +
    ring +
    "</div>"
  );
}
export function hud(
  g: Game,
  k: Keys,
  w: World,
  camera: import("three").Camera = w.camera,
) {
  const { s, r, fight: f, map } = g,
    bindings = w.settings.bindings;
  const key = (name: keyof typeof defaults) =>
    "<kbd>" + display(bindings[name]) + "</kbd>";
  const rail = (n: number) =>
    '<div class="rail"><i style="width:' +
    clamp(n * 100, 0, 100) +
    '%"></i></div>';
  const ab = s.ability;
  let html =
    '<div class="quest"><div>' +
    "Skyway" +
    " &nbsp; / &nbsp; " +
    g.route.name +
    "</div>" +
    g.objective[1] +
    '</div><div class="bars"><div class="stat">' +
    icon("heart") +
    rail(r.hp / health(f.profile)) +
    "<span>" +
    r.hp +
    '</span></div><div class="stat">' +
    icon("bolt") +
    rail(r.energy / r.max) +
    "<span>" +
    Math.floor(r.energy) +
    '</span></div></div><div class="ability">' +
    key("power") +
    "<div>" +
    abilities[ab] +
    "<small>" +
    (f.power
      ? f.power.toFixed(1) + " s"
      : (ab === 3
          ? r.max
          : costs[ab] * (s.skills.includes("Circuit") ? 0.8 : 1)) + " Pulse") +
    "</small></div> &nbsp; " +
    key("gear") +
    " Gear</div>" +
    reticle(f);
  function mark(p: V, str: string, cls = "", edge = false) {
    const v = p.clone().project(camera);
    if (!edge && (v.z > 1 || v.y > 0.76)) return;
    if (v.z > 1) {
      v.x = v.x > 0 ? -1 : 1;
      v.y = -0.1;
    }
    if (edge) {
      v.x = clamp(v.x, -0.91, 0.91);
      v.y = clamp(v.y, -0.62, 0.7);
    }
    html +=
      '<div class="marker ' +
      cls +
      '" style="left:' +
      (50 + v.x * 50) +
      "%;top:" +
      (50 - v.y * 50) +
      '%">' +
      str +
      "</div>";
  }
  const a = r.target(k, g.anchors),
    dist = g.goal.distanceTo(r.p);
  const forward = flat(k.yaw),
    right = flat(k.yaw + Math.PI / 2);
  const direction = g.goal.clone().sub(r.p);
  const behind = direction.dot(forward) < -1;
  const left = direction.dot(right) < 0;
  const duel = g.phase > 0 && g.phase < 3 && g.trial < 0;
  if (!duel && !g.interact && dist > 4.5) {
    if (behind) {
      html +=
        '<div class="backtrack ' +
        (left ? "west" : "east") +
        '">' +
        (left ? "↶ " : "↷ ") +
        Math.ceil(dist) +
        " m · Behind</div>";
    } else if (!g.track)
      mark(
        g.goal.clone().add(new V(0, 3, 0)),
        icon("gem") + "<small>" + Math.ceil(dist) + " m</small>",
        "goal",
        true,
      );
  }
  if (!duel && a && !r.rope && !g.track) mark(a, key("grapple"), "hook", true);
  if (g.trial < 0)
    for (const m of f.enemies) {
      if (m !== f.focus && m.p.distanceTo(r.p) > 48) continue;
      if (m.shield) continue;
      const aimed = f.focus === m;
      const offset = m.p.clone().sub(r.p);
      const screen = m.p.clone().project(camera);
      if (
        m.phase === "alert" &&
        (screen.z > 1 || Math.abs(screen.x) > 0.93 || Math.abs(screen.y) > 0.78)
      ) {
        const angle = Math.atan2(offset.dot(right), offset.dot(forward));
        html +=
          '<i class="threat" style="transform:translate(-50%,-50%) rotate(' +
          angle +
          'rad)"></i>';
      }
      if (aimed)
        mark(m.p, '<i class="lock' + (f.confirm ? " scored" : "") + '"></i>');
      mark(
        m.p.clone().add(new V(0, m.radius + 1, 0)),
        (m.phase === "alert"
          ? '<b class="evade">' + evade(m).toUpperCase() + "</b>"
          : m.specialTime && m.style
            ? '<b class="evade">' + m.style.skill + " · MOVE</b>"
            : aimed || m.style
              ? '<b class="lockName">' + bossTitle(m) + "</b>"
              : "") +
          '<div style="width:4rem;font-size:.62rem;color:#ff6347">' +
          rail(m.hp / m.max) +
          "</div>",
      );
    }
  if (g.finale) return '<div class="notice">The islands are rising.</div>';
  let prompt = "",
    tip = "";
  if (duel)
    tip = g.opening
      ? "Iris unlocking"
      : key("track") +
        (g.track ? " Unlock camera" : " Track weak point") +
        " &nbsp; " +
        key("shoot") +
        " Fire";
  else if (g.interact) prompt = key("use") + " &nbsp; " + g.objective[1];
  else if (r.rope) prompt = key("grapple") + " Release";
  else if (g.track)
    tip =
      key("track") +
      " Release lock &nbsp; " +
      key("shoot") +
      " Fire &nbsp; " +
      key("dodge") +
      " Dodge";
  else if (f.enemies.some((m) => m.p.distanceTo(r.p) < 18) && g.trial < 0)
    tip =
      key("blade") +
      " Blade &nbsp; " +
      key("shoot") +
      " Fire &nbsp; " +
      key("track") +
      " Lock &nbsp; " +
      key("dodge") +
      " Dodge";
  else if (!s.slot && s.region === 0 && !g.has("relay") && r.p.z > -6)
    tip =
      key("forward") +
      key("left") +
      key("back") +
      key("right") +
      " Move &nbsp; " +
      key("sprint") +
      " Sprint &nbsp; " +
      key("jump") +
      " Jump";
  else if (
    r.ground &&
    !s.slot &&
    s.region === 0 &&
    !g.has("relay") &&
    dist > 22
  )
    tip = key("grapple") + " Latch onto the cyan ring";
  else if (r.glide)
    tip =
      "Gliding &nbsp; · &nbsp; Look down to dive &nbsp; · &nbsp; Release " +
      key("jump") +
      " to land";
  else if (!r.ground)
    tip =
      key("jump") +
      (r.wings ? " Hold to glide" : " Double jump") +
      " &nbsp; " +
      key("sprint") +
      " Dash";
  else if (behind && g.objective[2] && dist < 18)
    tip = "Turn back to the gold beacon";
  else if (a)
    tip = key("grapple") + " Grapple &nbsp; · &nbsp; Tap again to release";
  if (g.trial >= 0)
    html +=
      '<div class="trial">' +
      clock(g.trial) +
      " &nbsp; " +
      key("trial") +
      " Restart &nbsp; · &nbsp; Best " +
      (s.bests[g.key] ? clock(s.bests[g.key]) : "—") +
      "</div>";
  else if (s.region === 3 && g.phase > 0 && g.phase < 3) {
    const list = map.mobs.filter(
      (m) => m.kind === (g.phase === 1 ? "Siphon" : "Core"),
    );
    html +=
      '<div class="boss">Storm Leviathan &nbsp; / &nbsp; ' +
      (g.phase === 1
        ? "Siphons"
        : g.opening
          ? "Opening"
          : list[0] && stage(list[0]) === 3
            ? "III · Storm Eye"
            : "II · Exposed core") +
      '<div class="turbines">' +
      (g.opening
        ? rail(1 - g.opening)
        : list.map((m) => rail(m.hp / m.max)).join("")) +
      "</div>" +
      "</div>";
  } else
    html +=
      '<div class="trial">' +
      icon("gem") +
      " " +
      s.shards +
      " &nbsp; · &nbsp; " +
      key("trial") +
      " Trial</div>";
  const eta = f.zones.reduce((t, z) => Math.min(t, waveETA(z, r.p)), Infinity);
  if (eta > 0 && eta < Infinity) {
    tip =
      eta > 0.55
        ? "Shockwave in " + eta.toFixed(1) + " s"
        : r.ground
          ? '<b class="evade">' + key("jump") + " Jump now</b>"
          : "Stay above the ring";
  }
  if (f.hurt > 0)
    html +=
      '<div class="hurt" style="transform:translate(-50%,-50%) rotate(' +
      (f.direction - k.yaw) +
      'rad)"></div>';
  if (g.death > 0)
    return '<div class="notice">Signal lost &nbsp; / &nbsp; Returning to checkpoint</div>';
  return (
    html +
    (prompt ? '<div class="prompt">' + prompt + "</div>" : "") +
    (tip ? '<div class="hint">' + tip + "</div>" : "") +
    (g.noticeTime > 0 ? '<div class="notice">' + g.notice + "</div>" : "")
  );
}
