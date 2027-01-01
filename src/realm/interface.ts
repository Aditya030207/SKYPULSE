import { bossTitle } from "../game/bosses";
import { favor } from "./favors";
import { REALISM_CONFIG as cfg } from "../realism";
import { chapterTitle, questLabel } from "./story";
import { evade } from "../game/combat";
import { customs, residentsPerWard } from "./customs";
import {
  type Gear,
  gear,
  available,
  level,
  attributes,
  health,
  recoveryBonus,
  light,
  skins,
  weapons,
  wings,
} from "./loadout";
import type { RealmView } from "./view";
import { names } from "./kingdom";
import { clamp, type Keys } from "../game/movement";
import { display, reticle } from "../ui/hud";
export const heroes = ["Lyra", "Cael"];
export function selection(view: RealmView) {
  const i = view.g.data.hero;
  return `<section class="choose"><div class="realmLabel">${view.g.data.story.tracking ? "THE NINTH BELL" : "FREE ROAM"} &nbsp; / &nbsp; THE NINE ISLES</div>
 <h1>${heroes[i]}</h1><div class="roleLabel">${i ? "The storm guard" : "The sky courier"}</div>
 <div class="twins">${heroes.map((n, j) => `<button data-do="pick:${j}" class="${i === j ? "chosen" : ""}">${n}<small>${j ? "Male" : "Female"}</small></button>`).join("")}</div>
 <p>Hold ${display(view.world.settings.bindings.grapple)} to swing. Release to launch. Both runners share your progress and equipment.</p>
 <button class="enter" data-do="roam">${view.g.data.story.tracking && view.g.data.story.away ? "Resume skyway" : "Enter kingdom"} &nbsp; ↗</button>
 <button data-do="leave" class="realmBack">← &nbsp; Main menu</button></section>
 <div class="modelTurn" aria-label="Drag to rotate the runner"></div>
 <div class="inspect"><button data-do="turn">↻ Rotate</button><button data-do="lens">${view.portrait.zoom ? "Full body" : "Portrait"}</button><button data-do="visor">Visor ${view.portrait.visor ? "up" : "down"}</button></div>`;
}
export function atlas(view: RealmView) {
  const { data, district } = view.g;
  return `<section class="panel wide"><div class="realmLabel">AUREL &nbsp; / &nbsp; ${data.visits.length} OF 9 DISTRICTS &nbsp; · &nbsp; ${data.favors.length} / 54 JOBS &nbsp; · &nbsp; ${data.seals.length} / 45 SEALS &nbsp; · &nbsp; ${data.letters.length} / 9 LETTERS</div>
 <h1>The Nine Isles</h1>
 <button class="storyLink" data-do="journal"><b>◇ &nbsp; ${data.story.tracking ? questLabel(view.g) : (favor(view.g)?.description ?? "Free roam")}</b> &nbsp; · &nbsp; Journal [J]</button>
 <div class="isles">${names.map((n, i) => `<button class="chip ${i === district.id ? "active" : ""}" data-do="travel:${i}"><span>${n}<small>LV ${customs[i].level} · ${view.g.mission?.city === i ? "◆ Story" : i === data.delivery ? "Deliver here" : customs[i].landmark}</small></span><b>◇ ${data.seals.filter((x) => Math.floor(x / 5) === i).length}/5</b></button>`).join("")}</div>
 <p>${names[district.id]} · ${customs[district.id].trade} ${customs[district.id].resident} at the gate &nbsp; / &nbsp; ${view.g.wildlife.length} ${customs[district.id].beast} encounters left</p>
 <div class="twins">${view.g.onPath ? '<button data-do="gear">Equipment</button><button data-do="retry">Retry checkpoint</button>' : ""}<button data-do="roam">Resume</button><button data-do="forge">Armory</button><button data-do="street">Street level</button><button data-do="hunt" ${view.g.wildlife.length ? "" : "disabled"}>${view.g.wildlife.length ? "Track beast" : "Hunt clear"}</button><button data-do="choose">Change hero</button><button data-do="controls">Controls</button><button data-do="settings">Settings</button><button data-do="leave">Main menu</button></div></section>`;
}
export function compass(view: RealmView, k: Keys) {
  const g = view.g,
    { r, district: d, data } = g,
    p = r.p,
    bind = view.world.settings.bindings;
  if (g.death > 0)
    return `<div class="fallen" style="--fade:${clamp((0.44 - g.death) * 2.3, 0, 1)}"><div><strong>Fallen</strong>Returning to ${names[data.ward]} · XP retained</div></div>`;
  const key = (id: keyof typeof bind) => "<kbd>" + display(bind[id]) + "</kbd>";
  const mission = g.mission;
  const side = favor(g);
  const target = mission?.point ?? side?.point ?? g.target;
  const local = (x: number, z: number) =>
    ((x - p.x) * 0.29 + 50).toFixed(1) +
    "% " +
    ((z - p.z) * 0.29 + 50).toFixed(1) +
    "%";
  function pin(x: number, z: number, className: string) {
    const [left, top] = local(x, z).split(" ");
    return (
      '<i class="' +
      className +
      '" style="left:' +
      left +
      ";top:" +
      top +
      '"></i>'
    );
  }
  let dots = "";
  for (const h of d.houses) {
    const b = h.base;
    if (Math.abs(b.p.x - p.x) > 194 || Math.abs(b.p.z - p.z) > 194) continue;
    dots +=
      '<i style="left:' +
      ((b.p.x - p.x) * 0.29 + 50) +
      "%;top:" +
      ((b.p.z - p.z) * 0.29 + 50) +
      "%;width:" +
      b.w * 0.58 +
      "%;height:" +
      b.d * 0.58 +
      "%;opacity:" +
      clamp(0.35 + b.p.y * 0.01, 0.4, 1) +
      '"></i>';
  }
  for (let j = 0; j < 5; j++)
    if (!data.seals.includes(d.id * 5 + j))
      dots += pin(d.seals[j].x, d.seals[j].z, "amber");
  for (const n of g.active)
    if (n.p.distanceTo(p) < 55)
      dots += pin(
        n.p.x,
        n.p.z,
        n.id % residentsPerWard === 80 ? "guide" : "citizen",
      );
  for (const m of g.wildlife) dots += pin(m.p.x, m.p.z, "beast");
  let goal = "";
  if (mission?.here || (!mission && side?.here))
    dots += pin(target!.x, target!.z, "storyPin");
  if (target) {
    const dir = target.clone().sub(p),
      distance = dir.length(),
      screen = target.clone().project(view.camera);
    if (screen.z > 1) {
      screen.x = screen.x > 0 ? -1 : 1;
      screen.y = 0;
    }
    const range = mission
      ? 9
      : data.delivery >= 0
        ? Math.min(28, 12000 / innerWidth)
        : 5;
    const left = clamp(screen.x * 50 + 50, range, 100 - range),
      top = clamp(50 - screen.y * 50, 18, 79);
    const title = mission
      ? ""
      : data.delivery >= 0
        ? "Letter · " + names[data.delivery]
        : "";
    if (
      distance > 5 &&
      !(
        mission?.kind === "hunt" &&
        distance < 36 &&
        screen.z <= 1 &&
        Math.abs(screen.x) < 0.92 &&
        Math.abs(screen.y) < 0.92
      )
    )
      goal = `<div class="sealMark" style="left:${left}%;top:${top}%"><b>${left === range ? "‹" : left === 100 - range ? "›" : "◇"}</b> ${title} ${Math.round(distance)} m</div>`;
  }
  const enemy = g.fight.enemies.some(
    (m) => m.phase !== "idle" && m.p.distanceTo(p) < 28,
  );
  const hint = g.current
    ? "Ascending · " + key("jump") + " Leave current"
    : mission?.close && mission.kind === "meet"
      ? key("use") + " Speak · " + mission.label.slice(5).split(" ")[0]
      : mission?.close && mission.kind === "depart"
        ? key("use") + " " + mission.label
        : side?.close
          ? key("use") + " Deliver · " + side.receiver.name
          : !enemy && !r.rope && g.nearby
            ? key("use") + " Talk · " + g.nearby.name + " / " + g.nearby.job
            : r.rope
              ? g.shotProgress < 1
                ? "Firing grapple"
                : "Release " + key("grapple") + " to launch"
              : enemy &&
                  !g.dive &&
                  !r.glide &&
                  (g.cityTime > 6 || r.ground !== d.gate)
                ? key("blade") +
                  " Blade &nbsp; " +
                  key("shoot") +
                  " Light &nbsp; " +
                  key("track") +
                  " Lock &nbsp; " +
                  key("dodge") +
                  " Dash"
                : r.wall
                  ? "Wall run &nbsp; " + key("jump") + " Kick off"
                  : g.dive
                    ? "Diving &nbsp; " + key("grapple") + " Catch a line"
                    : r.glide
                      ? "Gliding &nbsp; · &nbsp; Release " +
                        key("jump") +
                        " to drop"
                      : !r.ground
                        ? key("grapple") +
                          " Swing &nbsp; " +
                          key("power") +
                          " Dive &nbsp; " +
                          key("jump") +
                          " Glide"
                        : g.cityTime < 16
                          ? key("forward") +
                            " + " +
                            key("grapple") +
                            " Hold to swing &nbsp; " +
                            key("jump") +
                            " Jump &nbsp; " +
                            key("sprint") +
                            " Sprint"
                          : key("grapple") +
                            " Swing &nbsp; " +
                            key("dodge") +
                            " Air dash &nbsp; " +
                            key("gear") +
                            " Map";
  // Show just the closest audible conversation. Player dialogue, combat
  // and intervening buildings take precedence over ambient subtitles.
  let overheard = "";
  if (
    g.ttl <= 0 &&
    g.dialogue <= 0 &&
    !enemy &&
    !r.rope &&
    r.speed < 8 &&
    g.fight.hurt <= 0 &&
    p.y < 4
  ) {
    let closest = cfg.life.captionRadius;
    for (const n of g.active) {
      if (!n.activity.line || n.motion.brace > 0.15) continue;
      const dist = n.p.distanceTo(p);
      if (dist >= closest) continue;
      const head = n.p.clone();
      head.y += 2.13;
      const screen = head.clone().project(view.camera);
      if (
        screen.z > 1 ||
        Math.abs(screen.x) > 0.71 ||
        Math.abs(screen.y) > 0.69
      )
        continue;
      if (r.physics.clearance(r.chest, head) < r.chest.distanceTo(head) - 0.4)
        continue;
      closest = dist;
      overheard = `<div class="overheard" style="left:${50 + screen.x * 50}%;top:${50 - screen.y * 50}%"><b>${n.name}</b> ${n.activity.line}</div>`;
    }
  }
  const story = mission
    ? `<div class="storyGoal"><small>◆ &nbsp; ${chapterTitle(data.story)} &nbsp; · &nbsp; J</small><strong>${mission.label}</strong><span>${names[mission.city]} &nbsp; / &nbsp; ${Math.ceil(mission.distance)} m${!mission.here ? " &nbsp; · &nbsp; " + display(bind.gear) + " map" : ""}</span></div>`
    : side
      ? `<div class="storyGoal"><small>LOCAL REQUEST &nbsp; · &nbsp; J</small><strong>${side.label}</strong><span>${names[side.city]} &nbsp; / &nbsp; ${Math.ceil(side.point.distanceTo(p))} m</span></div>`
      : "";
  return `<div class="explore">${overheard}${story}${combatHud(view, k.yaw)}<div class="radar"><div style="transform:rotate(${-k.yaw}rad)">${dots}</div><em>▲</em></div><div class="place"><strong>${names[d.id]}</strong><small>${key("gear")} Map &nbsp; ◇ ${data.seals.length} / 45</small></div><div class="velocity">${Math.round(g.speed * 3.6)} <small>KM/H &nbsp; · &nbsp; ${Math.round(p.y)} M</small></div>${goal}<div class="flightKeys">${hint}</div>${g.atLimit ? '<div class="dispatch mapLimit" role="status">Map limit reached</div>' : g.ttl > 0 ? '<div class="dispatch">' + g.notice + "</div>" : ""}</div>`;
}

export function armory(view: RealmView) {
  const g = view.g,
    p = g.data.profile,
    lv = level(p);
  const fmt = (k: Gear, i: number, body: string, swatch = "") => {
    const item = gear[k][i],
      chosen = p[k] === i,
      locked = lv < item.level;
    return `<button class="loadItem ${chosen ? "worn" : ""}" ${locked ? "disabled" : 'data-do="' + k + ":" + i + '"'}>${swatch}<span>${item.name}<small>${body}</small></span><b>${locked ? "LV " + item.level : chosen ? "✓" : "+"}</b></button>`;
  };
  return `<section class="panel wide forge"><div class="realmLabel">${heroes[g.data.hero]} &nbsp; / &nbsp; SHARED PROGRESSION &nbsp; · &nbsp; LEVEL ${lv} &nbsp; · &nbsp; ${lv === 16 ? "MAX" : (p.xp % 100) + " / 100 XP"}</div>
 <div class="forgeTitle"><h1>Armory</h1><span>${available(p)} stat points</span></div>
 <p>Both runners earn two stat points per level. Hit an enemy during recovery for +${recoveryBonus(p)}% damage${lv < 16 ? " (+2% next level)" : ""}.</p>
 <div class="forgeColumns"><div><h3>Attributes</h3>${attributes.map(([name, desc], i) => `<button class="loadItem" data-do="stat:${i}" ${!available(p) || p.stats[i] >= 6 ? "disabled" : ""}><span>${name}<small>${desc}</small></span><b>${p.stats[i]} / 6 &nbsp; ＋</b></button>`).join("")}</div>
 <div><h3>Skins</h3>${skins.map((s, i) => fmt("skin", i, i === 0 ? "Original" : "Armor & aura", '<i style="background:#' + s.cloth.toString(16).padStart(6, "0") + ";border-color:#" + s.light.toString(16).padStart(6, "0") + '"></i>')).join("")}</div>
 <div><h3>Light weapons</h3>${weapons.map((w, i) => fmt("weapon", i, w.detail + " · " + Math.round(light(w.damage, p)) + " DMG")).join("")}
 <h3>Gliders</h3>${wings.map((w, i) => fmt("wing", i, w.speed + p.stats[5] + " m/s")).join("")}</div></div>
 <div class="twins"><button data-do="pause">Map</button><button data-do="refund" ${!p.stats.some(Boolean) ? "disabled" : ""}>Refund points</button><button data-do="roam" class="chosen">Resume</button></div></section>`;
}
function combatHud(view: RealmView, yaw: number) {
  const g = view.g,
    p = g.data.profile,
    f = g.fight;
  let html = "";
  for (const m of f.enemies) {
    if (
      m.p.distanceTo(g.r.p) > 43 ||
      (m.kind === "Guardian" && m.phase === "idle" && m !== f.focus)
    )
      continue;
    const q = m.p.clone();
    q.y += m.radius + (m.species ? 1.14 : 0.59);
    q.project(view.camera);
    const alert = m.phase === "alert",
      open = m.phase === "recover";
    if (q.z > 1 || Math.abs(q.x) > 0.89 || Math.abs(q.y) > 0.81) {
      if (alert) {
        const d = m.p.clone().sub(g.r.p);
        const angle = Math.atan2(d.x, -d.z) - yaw;
        html +=
          '<i class="threat" style="transform:translate(-50%,-50%) rotate(' +
          angle +
          'rad)"></i>';
      }
      continue;
    }
    const title = alert
      ? evade(m)
      : open
        ? "Counter +" + recoveryBonus(p) + "%"
        : m.specialTime && m.style
          ? m.style.skill + " · Move"
          : "LV " + m.level;
    html += `<div class="hostile ${alert ? "preparing" : open ? "exposed" : ""}" style="left:${50 + q.x * 50}%;top:${50 - q.y * 50}%">${m === f.focus ? "◆ " : ""}${bossTitle(m)} <b>${title}</b><div><i style="width:${(100 * m.hp) / m.max}%"></i></div>${alert ? '<em style="width:' + 100 * (1 - m.clock / m.warning) + '%"></em>' : ""}</div>`;
  }
  const hp = health(p);
  return (
    html +
    `<div class="vitals"><b>LV ${level(p)}</b> &nbsp; ${g.r.hp} / ${hp} HP <div><i style="width:${(100 * g.r.hp) / hp}%"></i></div><small>${weapons[p.weapon].name} · ${wings[p.wing].name}</small><small class="xpLine">${level(p) === 16 ? "MAX LV" : (p.xp % 100) + " / 100 XP"} · ${g.r.dash ? "Dash " + g.r.dash.toFixed(1) + "s" : "Dash ready"}</small></div>
 <div class="loadKey">${available(p) > 0 ? "+" + available(p) + " PTS &nbsp; " : ""}<kbd>I</kbd> Armory</div>
 ${f.hurt ? '<div class="hitFlare"></div>' : ""}
 ${!g.r.rope ? reticle(f) : ""}`
  );
}
