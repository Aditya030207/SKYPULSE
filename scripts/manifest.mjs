import fs from "node:fs";
const { assets } = JSON.parse(fs.readFileSync("ASSETS.json"));
const groups = {
  runner: "public/assets/runner.glb",
  clips: "src/art/runner.ts",
  enemies: "src/art/machines.ts",
  ships: "src/art/port.ts",
  wild: "src/art/terrain.ts",
  industrial: "src/art/port.ts",
  ancient: "src/art/terrain.ts",
  props: "src/art/world.ts",
  ui: "src/main.ts",
  fx: "src/art/world.ts",
  sound: "src/audio.ts",
};
const deferred =
  "ships/scout ships/carrier ships/turret wild/roots wild/river industrial/walkway industrial/bridge industrial/stair industrial/vent industrial/hatch industrial/door ancient/bridge ancient/statue props/health props/upgrade-station ui/gear-icons ui/skill-icons ui/regions fx/debris sound/engines sound/machinery sound/waterfall music/combat".split(
    " ",
  );
const partial =
  "clips/turn clips/takeoff clips/attach clips/release clips/hard-land clips/aerial-hit clips/dodge clips/victory ships/controls wild/moss props/checkpoint props/trial-marker props/artifact ui/medals fx/boss-damage sound/charge sound/enemy-alert sound/boss sound/victory".split(
    " ",
  );
const known = {
  "clips/mantle": "src/realm/view.ts",
  "clips/hard-land": "src/realm/view.ts",
  "sound/latch": "src/realm/acoustics.ts",
  "sound/glide": "src/realm/acoustics.ts",
  "sound/tension": "src/realm/acoustics.ts",
  "ships/controls": "src/art/machines.ts",
  "ui/logo": "public/mark.svg",
  "ui/menu": "public/assets/poster.jpg",
  "ui/HUD": "src/ui/hud.ts",
  "ui/reticle": "src/ui/hud.ts",
  "ui/objectives": "src/ui/hud.ts",
  "wild/cloud": "public/assets/sky.jpg",
  "wild/waterfall": "src/art/world.ts",
  "industrial/lift": "src/art/port.ts",
  "enemies/drone": "src/art/machines.ts",
  "enemies/guardian": "src/art/guardian.ts",
  "enemies/sentinel": "src/art/machines.ts",
  "enemies/armor-siphon": "src/art/leviathan.ts",
  "enemies/boss-core": "src/art/leviathan.ts",
  "fx/boss-damage": "src/art/leviathan.ts",
  "fx/lightning": "src/art/strikes.ts",
  "enemies/leviathan": "src/art/leviathan.ts",
  "ancient/rings": "src/art/world.ts",
  "ancient/arena": "src/art/world.ts",
  "fx/mist": "src/art/film.ts",
  "props/anchor": "src/art/machines.ts",
  "props/terminal": "src/art/machines.ts",
};
for (const [name, file] of Object.entries({
  "music/menu": "home",
  "music/emerald": "flight",
  "music/ironhaven": "forge",
  "music/stormbelt": "storm",
  "music/crown": "home",
  "music/leviathan": "leviathan",
  "music/ending": "home",
  "sound/wind": "wind",
  "sound/grapple-launch": "arc",
  "sound/melee": "blade",
  "sound/defeat": "burst",
  "sound/thunder": "burst",
  "sound/boss": "burst",
  "sound/abilities": "burst",
  "sound/victory": "home",
}))
  known[name] = "public/assets/" + file + ".mp3";
const records = assets.map(({ id }) => {
  const [group] = id.split("/"),
    path = known[id] || groups[group];
  if (deferred.includes(id) || !path)
    return { id, status: "deferred", path: null, verified: false };
  const format = path.split(".").pop(),
    external = format === "mp3" || format === "jpg";
  const source =
    format === "mp3"
      ? "OpenAI Sound, original recording"
      : format === "jpg"
        ? "OpenAI image generation"
        : format === "glb"
          ? "assets-source/runner.py via Blender 5.3 with CC0 MakeHuman face data"
          : "Original project code";
  const deps =
    format === "mp3"
      ? ["src/audio.ts"]
      : format === "glb"
        ? ["src/art/runner.ts"]
        : group === "clips"
          ? ["public/assets/runner.glb"]
          : path.startsWith("src/art/")
            ? ["three", "src/art/mesh.ts"]
            : [];
  return {
    id,
    path,
    format,
    source,
    rights: external
      ? "Generated for this project, subject to service terms"
      : format === "glb"
        ? "Project design with CC0 MakeHuman face assets. See public/licenses/makehuman.txt"
        : "Project original",
    bytesInSharedFile: fs.statSync(path).size,
    status: partial.includes(id) ? "shared or simplified" : "integrated",
    dependencies: deps,
    verified: format === "mp3" || format === "jpg" || format === "glb",
    validation:
      format === "mp3"
        ? "Decoded and auditioned"
        : format === "jpg" || format === "glb"
          ? "Checked in browser"
          : "Shared implementation, see tests and capture coverage",
  };
});
fs.writeFileSync(
  "docs/ASSET_MANIFEST.json",
  JSON.stringify(
    {
      scope:
        "IDs follow supplied ASSETS.json. Shared paths are counted once for package budgets. Verified denotes a checked file, not every pose or gameplay event.",
      pipeline: {
        cost: "No Meshy credits or purchases used",
        geometry:
          "Two articulated hero GLBs, indexed UV meshes with rigid joint transforms. Environment meshes generated per route. Target 500k visible triangles and under 500 calls. Distance culling instead of separate GLB LODs.",
        animation:
          "Retargeted CMU samples, procedural contacts, pose blending and constrained dynamics. See public/licenses/motion.txt.",
        delivery:
          "Three GLBs, two JPEGs, nine MP3s, WOFF2 fonts and bundled TypeScript.",
      },
      openWorld: {
        source: "assets-source/runner.py",
        editable: ["assets-source/runner.blend", "assets-source/cael.blend"],
        additionalModel: "public/assets/cael.glb",
        additionalBytes: fs.statSync("public/assets/cael.glb").size,
        runtime: [
          "src/realm",
          "src/realism.ts",
          "src/realm/performance.ts",
          "src/realm/captures.ts",
          "src/realm/gait.ts",
          "src/realm/citizens.ts",
          "src/realm/beasts.ts",
          "src/art/actorMotion.ts",
          "src/art/attackPose.ts",
          "src/realm/fall.ts",
          "src/art/wind.ts",
          "src/art/strand.ts",
          "src/art/hair.ts",
          "src/art/film.ts",
          "src/art/skin.ts",
        ],
        provenance:
          "Original costumes, rigs and environment. Head surfaces and skin textures adapted from CC0 MakeHuman assets (see public/licenses/makehuman.txt).",
        coverage: [
          "scripts/realm.mjs",
          "scripts/districts.mjs",
          "scripts/actors.mjs",
        ],
      },
      bossModels: {
        source: [
          "src/art/guardian.ts",
          "src/art/leviathan.ts",
          "src/art/regalia.ts",
        ],
        provenance:
          "Original procedural Three.js geometry and articulated animation. No external downloads or asset fees.",
        coverage: [
          "scripts/guardian-check.mjs",
          "scripts/boss-run.mjs",
          "scripts/actors.mjs",
        ],
      },
      sceneryAndMachines: {
        source: "assets-source/utopia.py",
        editable: "assets-source/utopia.blend",
        path: "public/assets/utopia.glb",
        bytes: fs.statSync("public/assets/utopia.glb").size,
        subjects: ["Aurelia", "Kestrel", "Bulwark"],
        runtime: "src/art/utopia.ts",
      },
      assets: records,
    },
    null,
    2,
  ),
);
