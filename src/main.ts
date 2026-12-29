import { spendPoint, equip, health } from "./realm/loadout";
import { RealmView } from "./realm/view";
import { Journey } from "./realm/journey";
import {
  armory,
  selection,
  atlas as cityMap,
  compass,
} from "./realm/interface";
import { routes, label, recordKey, indexOfRoute } from "./game/routes";
import "./ui/style.css";
import { World } from "./art/world";
import { keys, dt, clamp } from "./game/movement";
import { Game, clock } from "./game/game";
import {
  type Save,
  regions,
  preferences,
  abilities,
  skills,
  buy,
  blank,
  read,
  write,
  decode,
  defaults,
} from "./game/progress";
import { icon } from "./ui/icons";
import { hud, display } from "./ui/hud";
import { Mix } from "./audio";
const menu = document.querySelector<HTMLElement>("#menu")!,
  overlay = document.querySelector<HTMLElement>("#hud")!,
  o = preferences(),
  audio = new Mix(o),
  k = keys();
let world: World,
  game: Game,
  screen = "home",
  binding = "",
  saved = decode(read("slot")),
  muted = read("muted") === "true",
  volume = o.master || 0.8,
  locked = false;
if (muted) o.master = 0;
const action = (cmd: string, label: string, symbol: string, main = false) =>
  `<button data-do="${cmd}" class="action ${main ? "primary" : ""}">${icon(symbol)}${label}</button>`;
const small = (cmd: string, label: string) =>
  `<button class="small" data-do="${cmd}">${label}</button>`;
const chip = (cmd: string, text: string, active = false) =>
  `<button class="chip ${active ? "active" : ""}" data-do="${cmd}">${text}</button>`;
const setOptions = () => {
  write("settings", { ...o, master: muted ? volume : o.master });
  write("muted", muted);
  audio.update();
};
let realm: RealmView | undefined;
function save() {
  if (realm) {
    realm.g.save();
    return;
  }
  if (game) {
    saved = game.s;
    if (!write("slot", saved))
      game.say("Local storage unavailable · progress is temporary");
  }
}
const labels: Record<string, string> = {
  power: "Pulse ability",
  use: "Interact",
  track: "Lock / release target",
  trial: "Start / retry trial",
  shoot: "Gauntlet",
  gear: "Equipment",
  sprint: "Sprint / dash",
  walk: "Hold to walk",
  jump: "Jump / glide",
  grapple: "Grapple",
  blade: "Stormblade",
};
let submenu = "home";
// Escape can be consumed by the browser and is not a reliable activation
// gesture for pointer lock. Keep capture independent of the simulation.
const captureHint = document.createElement("div");
captureHint.className = "mouseHint";
captureHint.hidden = true;
captureHint.textContent = "Click to capture mouse · Drag to look";
document.body.append(captureHint);
let lostAt = -Infinity,
  captureRequest = 0,
  waiting = false,
  dragOnly = false;
function capture() {
  const target = world.renderer.domElement;
  if (screen !== "play" || document.pointerLockElement || waiting) return;
  if (!target.requestPointerLock) {
    captureHint.textContent = "Drag to look · Arrow keys turn";
    captureHint.hidden = false;
    return;
  }
  const id = ++captureRequest;
  waiting = true;
  const fallback = () => {
    if (id !== captureRequest) return;
    waiting = false;
    captureHint.hidden = screen !== "play" || !!document.pointerLockElement;
    if (dragOnly) captureHint.textContent = "Drag to look · Arrow keys turn";
  };
  try {
    target.requestPointerLock()?.catch(fallback);
    window.setTimeout(fallback, 320);
  } catch {
    fallback();
  }
}
function reset() {
  k.down.clear();
  k.hit.clear();
}
function page(id: string) {
  if (screen === "play") {
    save();
    reset();
    locked = false;
    waiting = false;
    captureRequest++;
    dragOnly = false;
    captureHint.textContent = "Click to capture mouse · Drag to look";
    captureHint.hidden = true;
    if (document.pointerLockElement) document.exitPointerLock?.();
  }
  screen = id;
  binding = "";
  menu.hidden = false;
  overlay.hidden = true;
  menu.className = id === "home" ? "home" : "";
  audio.realm = undefined;
  audio.active = false;
  audio.update();
  if (realm && (id === "pause" || id === "choose" || id === "forge")) {
    menu.className = id === "choose" ? "chooseHero" : "";
    menu.innerHTML =
      id === "choose"
        ? selection(realm)
        : id === "forge"
          ? armory(realm)
          : cityMap(realm);
    if (id === "choose") realm.snap = true;
    return;
  }
  if (id === "home") {
    audio.track = "home";
    audio.update();
    menu.innerHTML = `<section class="front"><div class="brand" role="img" aria-label="SkyPulse Beyond the Storm"><div class="crest"><img src="./mark.svg" alt=""></div><div class="word"><span>SKY</span><span>PULSE</span></div><div class="subtitle">BEYOND THE STORM</div></div>
 <nav>${action("kingdom", "Open world", "play", true)}${saved ? action("continue", saved.won ? "Replay campaign" : "Continue campaign", "next") : ""}${action("new", "New campaign", saved ? "restart" : "gem")}${action("replay", "Level select", "next")}${action("controls", "Controls", "controls")}${action("settings", "Settings", "gear")}${action("credits", "Credits", "credits")}</nav></section>
 <footer><button data-do="sound">${icon(muted ? "mute" : "sound")} Sound ${muted ? "off" : "on"}</button><b></b>Desktop &nbsp; / &nbsp; Keyboard + Mouse<small>20 LEVELS · OPEN WORLD</small></footer>`;
    if (!o.reduced)
      for (let i = 0; i < 25; i++)
        menu.insertAdjacentHTML(
          "beforeend",
          `<i class="flare" style="left:${Math.random() * 96}%;bottom:${Math.random() * 90 - 16}%;animation-delay:-${Math.random() * 9}s"></i>`,
        );
    submenu = "home";
    return;
  }
  let title = "",
    body = "",
    back = "back",
    note = "SKYPULSE &nbsp; / &nbsp; BEYOND THE STORM",
    wide = false;
  if (id === "pause") {
    submenu = "pause";
    title = "Paused";
    note = label(game.index);
    body =
      `<p><strong>${game.route.focus}</strong> · ${game.route.brief}</p>` +
      "<nav>" +
      action("resume", "Resume", "play", true) +
      action(
        "retry",
        game.trial >= 0 ? "Leave trial" : "Restart checkpoint",
        "restart",
      ) +
      action("gear", "Equipment", "bolt") +
      action("controls", "Controls", "controls") +
      action("settings", "Settings", "gear") +
      action("home", "Main menu", "back") +
      "</nav>";
    back = "";
  } else if (id === "reset") {
    title = "Start over?";
    body =
      "<p>A new game replaces your campaign, upgrades and trial records on this browser.</p>" +
      action("start", "Replace save", "restart", true);
  } else if (id === "credits") {
    title = "Credits";
    body =
      "<h3>Created by Aditya Arora</h3><p>Original game and world design with AI-assisted development. Runners, the campaign city and machines built in Blender. Pilot and resident faces use adapted CC0 MakeHuman geometry and textures. Open World cities rendered with Three.js. Traversal inspiration from Swingverse by Thompson Labs. Game powered by Three.js and Jolt Physics.</p><p>Key art and cloud panorama created with OpenAI image generation. Original instrumental music and ambience created with Sound.</p><p>Orbitron, Barlow and Barlow Condensed under the SIL Open Font License.</p>";
  } else if (id === "controls") {
    title = "Controls";
    wide = true;
    body =
      '<p>Move the mouse to look and aim. In Open World, hold Grapple to swing and release to launch. Run into a wall to climb. Use Pulse to dive, Equipment for the map and I for the Armory. In Campaign, tap Grapple to latch or release. Click a binding to change it.</p><div class="grid">' +
      Object.entries(o.bindings)
        .map(([a, b]) =>
          chip(
            "key:" + a,
            (labels[a] || a.charAt(0).toUpperCase() + a.slice(1)) +
              "<kbd>" +
              display(b) +
              "</kbd>",
          ),
        )
        .join("") +
      "</div><p>Escape pauses or returns. Arrow keys turn the camera. Target lock follows an enemy until you release it or grapple away.</p>" +
      small("default", "Reset controls");
  } else if (id === "settings") {
    title = "Settings";
    wide = true;
    body =
      '<div class="grid">' +
      [
        ["quality", "Graphics"],
        ["fov", "Field of view", 45, 94, 1],
        ["sensitivity", "Look speed", 0.2, 3, 0.1],
        ["offset", "Shoulder offset"],
        ["invert", "Invert Y"],
        ["toggle", "Toggle sprint"],
        ["reduced", "Reduce motion"],
        ["master", "Master volume"],
        ["music", "Music"],
        ["effects", "Effects"],
        ["ambient", "Ambience"],
      ]
        .map(([key, name, min = 0, max = 1, step = 0.05]) => {
          const val = o[key as keyof typeof o];
          return `<label class="row">${name} ${key === "quality" ? '<select data-opt="quality">' + ["Low", "Medium", "High", "Ultra"].map((x, i) => '<option value="' + i + '" ' + (i === val ? "selected" : "") + ">" + x + "</option>").join("") + "</select>" : typeof val === "boolean" ? `<input type="checkbox" data-opt="${key}" ${val ? "checked" : ""}>` : `<input type="range" data-opt="${key}" min="${min}" max="${max}" step="${step}" value="${val}">`}</label>`;
        })
        .join("") +
      "</div>";
  } else if (id === "gear") {
    const s = game.s;
    wide = true;
    note = s.shards + " FRAGMENTS  /  " + regions[s.region];
    title = "Equipment";
    body = `<p>Stormblade &nbsp; / &nbsp; Gauntlet &nbsp; / &nbsp; Grapple ${game.r.wings ? " &nbsp; / &nbsp; Glide Wings" : ""}</p><div class="grid">${abilities.map((a, i) => chip("ability:" + i, `<span>${a}<br><small>${["Kinetic shock", "Stun nearby foes", "Place a grapple point", "Six seconds of boost"][i]}</small></span><b>${i > s.reach ? "Locked" : i === s.ability ? "Equipped" : ["25", "40", "30", "Full"][i]}</b>`, s.ability === i)).join("")}</div>`;
    for (let j = 0; j < 3; j++)
      body +=
        "<h3>" +
        ["Traversal", "Combat", "Pulse technology"][j] +
        '</h3><div class="grid">' +
        skills
          .slice(j * 4, j * 4 + 4)
          .map(([name, desc], i) =>
            chip(
              "buy:" + (j * 4 + i),
              `<span>${name} &nbsp; <small>${desc}</small></span><b>${s.skills.includes(name) ? "✓" : (i >= 2 ? 2 : 1) + " ◇"}</b>`,
              s.skills.includes(name),
            ),
          )
          .join("") +
        "</div>";
    body += small("skin", "Armor  /  " + ["Ivory", "Ember", "Lagoon"][s.skin]);
    back = "resume";
  } else if (id === "clear" || id === "ending" || id === "result") {
    const s = game.s;
    note = label(game.index) + " &nbsp; / &nbsp; " + clock(s.elapsed);
    title =
      id === "result"
        ? (game.trial < 12 ? "Gold" : game.trial < 20 ? "Silver" : "Bronze") +
          " · " +
          clock(game.trial)
        : id === "ending"
          ? "The islands rise"
          : "Route clear";
    body =
      id === "result"
        ? "<p>Personal best &nbsp; " +
          clock(s.bests[game.key]) +
          "</p>" +
          action("trial", "Run again", "restart", true) +
          action("retry", "Return to story", "back")
        : id === "ending"
          ? `<p>The Leviathan releases its last charge. One by one, the islands rise above the storm. For the first time in years, our engines fall silent. We’re still in the sky.</p><h3>Sky Runner &nbsp; / &nbsp; ${s.falls} recoveries</h3><p>Created by Aditya Arora · Music by Sound · Built with Three.js, Jolt Physics and Blender</p>${action("continue", "Replay a level", "restart", true)}${action("home", "Main menu", "back")}`
          : `<p>${!s.slot ? ["Glide Wings and Storm Burst online. ", "Pulse Anchor acquired. ", "Overdrive unlocked. "][s.region] : ""}${routes[game.index + 1].brief}</p>${action("next", label(game.index + 1), "next", true)}${action("home", "Main menu", "back")}`;
    back = "";
  } else if (id === "replay") {
    submenu = "home";
    title = "Level select";
    wide = true;
    const limit = saved?.unlocked ?? 0;
    note = "Campaign   /   " + (limit + 1) + " of " + routes.length + " open";
    body =
      '<p>Restart an open level with your gear and best times. This replaces the current checkpoint.</p><div class="atlas">' +
      regions
        .map(
          (name, r) =>
            "<section><h3>" +
            name +
            "</h3>" +
            routes
              .map((q, i) => {
                if (q.region !== r) return "";
                const best = saved?.bests[recordKey(q)];
                return `<button class="chip" ${i <= limit ? 'data-do="region:' + i + '"' : "disabled"}><b>${String(i + 1).padStart(2, "0")}</b><span>${q.name}<small class="focusLine">${q.focus}${best ? " · " + clock(best) : ""}</small></span></button>`;
              })
              .join("") +
            "</section>",
        )
        .join("") +
      "</div>";
  }
  menu.innerHTML = `<section class="panel ${wide ? "wide" : ""}"><div class="label">${note}</div><h1>${title}</h1>${body}${back ? '<div class="bottom">' + small(back, icon("back") + " Back") + '<span class="label">ESC</span></div>' : ""}</section>`;
}
function resume() {
  if (!realm && (screen === "settings" || world.settings.quality !== quality))
    world.load(game);
  quality = o.quality;
  screen = "play";
  menu.hidden = true;
  overlay.hidden = false;
  reset();
  prev = performance.now();
  acc = 0;
  audio.track = realm
    ? "flight"
    : ["flight", "forge", "storm", "home"][game.s.region];
  audio.realm = realm?.g;
  audio.active = true;
  audio.update();
  capture();
}
let quality = o.quality;
function launch(s: Save) {
  game?.dispose();
  game = new Game(s, save, (name, p) => {
    audio.play(name, p);
    if (!["step", "warn", "miss", "empty", "jet"].includes(name))
      world.emit(name, p);
  });
  world.load(game);
  quality = o.quality;
  k.yaw = 0;
  k.pitch = -0.144;
  game.r.facing = 0;
  save();
  resume();
}
async function openKingdom() {
  page("loading");
  menu.innerHTML = '<div class="load">OPENING THE NINE ISLES…</div>';
  await new Promise((resolve) => setTimeout(resolve, 35));
  try {
    const view = new RealmView(
      new Journey((name, p) => audio.play(name, p)),
      world,
    );
    realm = view;
    await view.init();
    k.yaw = 0;
    k.pitch = -0.142;
    prev = performance.now();
    page("choose");
  } catch (error) {
    console.error(error);
    realm?.g.r.physics.dispose();
    realm?.dispose();
    realm = undefined;
    menu.innerHTML =
      '<section class="panel"><h1>Unable to load the kingdom</h1>' +
      small("home", "Back to main menu") +
      "</section>";
  }
}
function go(id: string) {
  audio.start();
  audio.play("ui");
  const [cmd, param] = id.split(":"),
    i = Number(param);
  if (cmd === "kingdom") {
    void openKingdom();
    return;
  }
  if (realm) {
    const g = realm.g;
    if (cmd === "leave" || cmd === "home") {
      g.save();
      g.r.physics.dispose();
      realm.dispose();
      realm = undefined;
      page("home");
      return;
    }
    if (cmd === "forge" || cmd === "pause") {
      page(cmd);
      return;
    }
    if (
      screen === "forge" &&
      ["stat", "skin", "weapon", "wing", "refund"].includes(cmd)
    ) {
      const p = g.data.profile,
        last = health(p);
      if (cmd === "stat") spendPoint(p, i);
      if (cmd === "refund") p.stats.fill(0);
      if (cmd === "skin" || cmd === "weapon" || cmd === "wing")
        equip(p, cmd, i);
      g.r.hp = Math.min(health(p), g.r.hp + Math.max(0, health(p) - last));
      g.ttl = 0;
      g.save();
      const scroll = menu.querySelector(".panel")?.scrollTop || 0;
      page("forge");
      menu.querySelector(".panel")!.scrollTop = scroll;
      return;
    }
    if (screen === "choose" && ["turn", "lens", "visor"].includes(cmd)) {
      const viewer = realm.portrait;
      if (cmd === "turn") viewer.angle += Math.PI / 2;
      if (cmd === "lens") viewer.zoom = !viewer.zoom;
      if (cmd === "visor") viewer.visor = !viewer.visor;
      page("choose");
      return;
    }
    if (cmd === "pick") {
      realm.portrait.angle = 0;
      g.data.hero = i;
      page("choose");
      return;
    }
    if (cmd === "choose") {
      k.yaw = 0;
      k.pitch = -0.142;
      g.travel(g.data.ward);
      page("choose");
      return;
    }
    if (cmd === "hunt") g.track(k);
    if (cmd === "street" || cmd === "travel") {
      g.travel(cmd === "street" ? g.district.id : i, cmd === "street");
      k.yaw = 0;
      k.pitch = cmd === "street" ? -0.05 : -0.142;
      realm.snap = true;
    }
    if (cmd === "back" && screen === "choose") {
      go("leave");
      return;
    }
    g.save();
    if (cmd === "hunt") realm.snap = true;
    resume();
    return;
  }
  if (cmd === "sound") {
    if (!muted) volume = o.master || 0.8;
    muted = !muted;
    o.master = muted ? 0 : volume;
    setOptions();
    page("home");
  } else if (cmd === "new") saved ? page("reset") : launch(blank());
  else if (cmd === "start") launch(blank());
  else if (cmd === "continue" && saved) {
    if (saved.won) page("replay");
    else if (saved.flags.includes("cleared"))
      go("region:" + (indexOfRoute(saved) + 1));
    else launch(saved);
  } else if (cmd === "next" || cmd === "region") {
    const s = cmd === "next" ? game.s : (saved ?? blank());
    const index = cmd === "next" ? game.index + 1 : i;
    if (index > s.unlocked || !routes[index]) return;
    s.region = routes[index].region;
    s.slot = routes[index].slot;
    s.flags = [];
    s.cp = 0;
    s.won = false;
    launch(s);
  } else if (cmd === "retry" || cmd === "trial") {
    game.state = "play";
    game.trial = -1;
    game.finale = 0;
    game.respawn();
    k.yaw = 0;
    k.pitch = -0.15;
    resume();
    if (cmd === "trial") k.hit.add("trial");
  } else if (cmd === "key") {
    page("controls");
    binding = param;
    menu.querySelector('[data-do="key:' + param + '"] kbd')!.textContent =
      "Press a key";
  } else if (cmd === "default") {
    o.bindings = { ...defaults };
    setOptions();
    page("controls");
  } else if (cmd === "ability" || cmd === "buy" || cmd === "skin") {
    const s = game.s;
    if (cmd === "buy") buy(s, i);
    if (cmd === "ability" && i <= s.reach) s.ability = i;
    if (cmd === "skin") s.skin = (s.skin + 1) % 3;
    save();
    page("gear");
  } else if (cmd === "back") {
    if (screen === "pause" || screen === "gear") resume();
    else page(submenu);
  } else if (cmd === "resume") resume();
  else page(cmd);
}
menu.onclick = (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (b?.dataset.do) go(b.dataset.do);
};
menu.oninput = (e) => {
  const el = e.target as HTMLInputElement,
    key = el.dataset.opt;
  if (key) {
    Object.assign(o, {
      [key]: el.type === "checkbox" ? el.checked : Number(el.value),
    });
    if (key === "master") {
      muted = !o.master;
      volume = o.master || 0.8;
    }
    setOptions();
  }
};
function input(code: string, down: boolean) {
  if (binding && down) {
    if (code === "Escape") {
      page("controls");
      return;
    }
    if (
      !/^(Key[A-Z]|Digit[0-9]|ShiftLeft|ShiftRight|Space|Tab|Mouse[012])$/.test(
        code,
      )
    )
      return;
    const b: Record<string, string> = o.bindings,
      old = Object.keys(b).find((x) => b[x] === code);
    if (old) b[old] = b[binding];
    b[binding] = code;
    setOptions();
    page("controls");
    return;
  }
  if (screen === "loading") return;
  if (down && code === "Escape") {
    if (screen === "play") page("pause");
    else if (screen === "pause" || screen === "gear" || screen === "forge") {
      if (performance.now() - lostAt > 32) resume();
    } else if (!["home", "result", "clear", "ending"].includes(screen))
      go("back");
    return;
  }
  const act =
    Object.entries(o.bindings).find(([a, c]) => c === code)?.[0] || code;
  if (realm && down && act === "KeyI") {
    if (screen === "forge") resume();
    else if (screen === "play" || screen === "pause") page("forge");
    return;
  }
  if (realm && down && (act === "gear" || act === "KeyM")) {
    if (screen === "play" || screen === "forge") page("pause");
    else if (screen === "pause") resume();
    return;
  }
  if (act === "gear" && down && ["play", "gear"].includes(screen)) {
    screen === "gear" ? resume() : page("gear");
    return;
  }
  if (screen !== "play") return;
  if (down) {
    k.hit.add(act);
    if (o.toggle && act === "sprint" && k.down.has(act)) k.down.delete(act);
    else k.down.add(act);
  } else if (!o.toggle || act !== "sprint") k.down.delete(act);
}
onkeydown = (e) => {
  if (screen === "play" || binding || (screen === "gear" && e.code === "Tab"))
    e.preventDefault();
  if (!e.repeat) {
    if (
      screen === "play" &&
      e.isTrusted &&
      !locked &&
      ["KeyW", "KeyA", "KeyS", "KeyD", "Space"].includes(e.code)
    )
      capture();
    input(e.code, true);
  }
};
onkeyup = (e) => input(e.code, false);
onmousedown = (e) => {
  if (
    screen === "play" &&
    e.isTrusted &&
    !dragOnly &&
    !document.pointerLockElement &&
    e.button === 0 &&
    typeof world.renderer.domElement.requestPointerLock === "function"
  ) {
    // Consume the recapture click, never spend stamina or fire the blade.
    dragOnly = true;
    capture();
    return;
  }
  if (screen === "play" || binding) input("Mouse" + e.button, true);
};
onmouseup = (e) => input("Mouse" + e.button, false);
oncontextmenu = (e) => e.preventDefault();
onmousemove = (e) => {
  if (
    realm &&
    screen === "choose" &&
    e.buttons & 1 &&
    (e.target as HTMLElement)?.classList?.contains("modelTurn")
  )
    realm.portrait.angle += e.movementX * 0.012;
  if (screen === "play" && (document.pointerLockElement || e.buttons > 0)) {
    k.yaw += e.movementX * 0.0026 * o.sensitivity;
    k.pitch = clamp(
      k.pitch - e.movementY * 0.0024 * o.sensitivity * (o.invert ? -1 : 1),
      -1.1,
      1.05,
    );
  }
};
document.onpointerlockerror = () => {
  if (screen === "play" && !document.pointerLockElement) {
    waiting = false;
    captureHint.hidden = false;
  }
};
document.onpointerlockchange = () => {
  if (document.pointerLockElement) {
    captureRequest++;
    captureHint.hidden = true;
    waiting = false;
    if (screen !== "play") {
      document.exitPointerLock();
      return;
    }
    dragOnly = false;
    locked = true;
  } else if (locked && screen === "play") {
    lostAt = performance.now();
    page("pause");
  }
};
onblur = () => {
  reset();
  if (screen === "play") page("pause");
};
document.onvisibilitychange = () => {
  if (document.hidden && screen === "play") page("pause");
};
onresize = () => world?.resize();
let prev = 0,
  acc = 0,
  uiTime = 0;
function frame(now: number) {
  if (
    screen === "choose" &&
    realm &&
    !document.hidden &&
    now - prev >= 1000 / 32
  ) {
    const t = clamp((now - prev) / 1000, 0, 0.1);
    prev = now;
    realm.g.cityTime += t;
    realm.g.r.time += t;
    realm.draw(k, t, 1, true);
  }
  if (screen === "play") {
    const t = clamp((now - prev) / 1000, 0, 0.1);
    prev = now;
    acc += t;
    while (acc >= dt) {
      k.yaw +=
        dt *
        2 *
        (Number(k.down.has("ArrowRight")) - Number(k.down.has("ArrowLeft")));
      k.pitch = clamp(
        k.pitch +
          dt *
            (Number(k.down.has("ArrowUp")) - Number(k.down.has("ArrowDown"))),
        -1.1,
        1.05,
      );
      if (realm) realm.g.tick(k, o.reduced);
      else game.tick(k);
      k.hit.clear();
      acc -= dt;
    }
    if (realm) {
      realm.draw(k, t, acc / dt);
      if (now - uiTime > 65) {
        overlay.innerHTML = compass(realm, k);
        uiTime = now;
        audio.yaw = k.yaw;
        audio.pos.copy(realm.g.r.p);
        audio.wind = 0;
        audio.update();
      }
      requestAnimationFrame(frame);
      return;
    }
    world.frame(game, k, t, acc / dt);
    if (
      game.s.region === 3 &&
      game.phase > 0 &&
      !game.finale &&
      audio.track !== "leviathan"
    ) {
      audio.track = "leviathan";
      audio.update();
    }
    if (game.finale && audio.track !== "home") {
      audio.track = "home";
      audio.update();
    }
    if (now - uiTime > 25) {
      overlay.innerHTML = hud(game, k, world);
      uiTime = now;
      audio.yaw = k.yaw;
      audio.pos.copy(game.r.p);
      audio.wind = game.r.speed * 0.46;
      audio.update();
    }
    if (game.state !== "play") page(game.state);
  }
  requestAnimationFrame(frame);
}
try {
  world = new World(o);
  await world.init();
  page("home");
  requestAnimationFrame(frame);
} catch (err) {
  menu.innerHTML =
    '<div class="panel"><h1>Startup failed</h1><p>Enable WebGL 2 and reload from an HTTP server.</p></div>';
  console.error(err);
}
