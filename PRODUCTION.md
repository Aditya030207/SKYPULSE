# Production and acceptance checklist

## Art direction
01 sets the four region palettes and landmarks. 02 governs character proportions, wing hinges and sockets. 03 governs silhouettes, vulnerable cores and the open deck. 04 is a concept target for character size, framing and HUD. Reconstruct the space as playable 3D. Keep targets readable against clouds. Use cyan #18C8D6 for Pulse, amber #F4A641 for warnings, ivory #E9E2D0 and steel #182737 for machinery, green #477E54 and violet #67528F for region accents. Reinforce colors with shapes and sound.

Generate isolated original views per subject before sending references to Meshy. Use game topology, separate moving parts, verify silhouette and inspect textured exports. In Blender fix origins, metre scale, UV seams, rig weights, sockets, animation blending and collision proxies. Bake high-poly detail into normal and occlusion maps. Export optimized GLB and retain sources separately. Record source, rights, cost, size, LODs, dependencies and verification per asset.

Use PBR base color, roughness, normal and emissive maps. Test ACES Filmic exposure and soft directional shadows. Instance repeated foliage, debris and architecture. Use noise for animated clouds and falls, pooled mist and trails, height fog and restrained bloom. Try selective shafts, Fresnel, storm HDRI, foliage translucency, caustics or planar water reflections only if measured results justify them. Leave motion blur off by default. Profile Low through Ultra for resolution scale, shadows, fog, particles, reflections and vegetation.

## Engineering
Use TypeScript, Vite, Three.js, Rapier, GLTFLoader, AnimationMixer, Web Audio, IndexedDB, Vitest and Playwright. Isolate input, movement, camera, physics, combat, AI, missions, streaming, rendering, effects, UI and persistence. Keep balance in typed data. Use fixed simulation steps with interpolation, collision filtering and selective continuous detection. Pool effects, cull by distance, compress textures, preload nearby routes and dispose unloaded resources.

Implement New Game, Continue, Controls, Settings, Credits, pause, checkpoint restart, load progress, failure recovery, equipment, results and ending screens. Confirm destructive resets. Keep health, Pulse, ability costs, prompts, aim and relevant objectives legible. Save versioned checkpoint, region, objectives, gear, skills, resources, finds, records, settings and controls. Recover gracefully from corrupt data. Unlock audio on user input. Mix positional effects and original Sound music with transitions and independent volume controls.

## Verify in order
1. Audit tools and rules. Create README, AGENTS.md and living design, art, audio, technical, level, roadmap, decision, issue and test documents. Track assets from ASSETS.json.
2. Prototype movement. Compare identical jumps and releases at 30, 60 and 120 rendered FPS. Verify walls block anchors, the camera avoids geometry and loss of focus clears movement. Repeat rapid attach and detach, falling and checkpoint recovery.
3. Test Pulse caps, repeated input farming, damage windows, projectiles, enemies losing sight and rewards granted once. Verify every skill purchase and prerequisite.
4. Finish Emerald. Record the opening from a clean save. Check route visibility and HUD against 04. Complete an optional time trial and verify the best time after refresh.
5. Board Ironhaven from two angles. Stand still on deck, jump, grapple and dismount while it moves. Confirm inherited velocity and objective persistence after death.
6. Cross Stormbelt without optional purchases. Verify wind, lightning warnings, safe landing, relays in unusual orders and backtracking.
7. Restart each Leviathan phase after death. Finish the story from a fresh save without debug shortcuts. Confirm credits and replay.
8. Run unit, integration and browser suites on the production build. Capture console errors, failed assets and real screenshots. Check resize, pointer lock, remaps, reset, muted audio, invalid saves and reloads. Keep debug hooks out of release.
9. Profile startup, frame times, memory growth and repeated transitions on recorded hardware. Target 60 FPS on capable desktops. Report actual browser coverage for Chrome, Edge, Firefox and Safari. Distinguish simulated tests from hands-on checks.
10. Fix release blockers, rerun regressions and checkpoint each stable change. Package source, assets, build, test evidence, known issues, performance report, credits, real gameplay captures and deploy instructions. Verify the hosted build when authorized.
