# Mayfood World 2.0: living warehouse upgrade

Branch `living-warehouse`, local only. `main` (`5c11888`) is the live site, and **pushing `main` auto-deploys it**.
Nothing on this branch may be pushed until the owner has reviewed it and approved explicitly.

## Run and check
- `npm run dev` then http://localhost:5199/ (modes: `?view=cutaway|exterior|structure|plan|walk|opening`)
- `npm run check` (model against drawings), `npm run build`, `npm run assets` (rebuild GLBs; optional name filter: `node scripts/build-assets.mjs reach`)
- `node scripts/check-ops.mjs [hours] [seed]` (collision test of the operations engine, currently FAILS, see below)

## Completed (visible in the site)
- `src/pbr.js`: surfaces generated on the GPU (albedo, normal, roughness, metalness, AO) plus detail maps. No downloads.
- `src/materials.js` `patch()`: shader edge bevels (from the `_edge` attribute written by `geo.js`), detail maps, floor-level grime, edge wear, Fresnel glass, carton tape/labels/print.
- `src/movers.js` `FloorReflection`: planar floor reflections in Walkthrough (High and Ultra).
- Modelled high-bay, cold-room and office fixtures; dock doors with tracks; hollow trailer; more detailed forklift; tractors no longer overlap trailers.
- `src/quality.js`: Performance, Balanced, High, Ultra. Chosen automatically; light bloom on High and Ultra.

## Partial (code exists, not connected to the page)
- **Quality presets**: work through `app.setQuality('ultra')` in the console. No selector in the panel yet.
- **Dock doors**: `B.doors.open[i]` (0 to 1) and `B.doors.place()` move them, but nothing drives them. `U.uDoors` daylight glow is also never set.
- **Mover shadows**: `MoverShadows` runs only when `app.ops.visible` is true. Moving meshes need `asMover()`. Untested with real movers.
- **Models**: worker (two looks, two detail levels, skinned to `src/ops/rig.js`), reach truck, pallet jack and tablet are built and loaded, never displayed or visually reviewed.
- **Operations engine** (`src/ops/`: `tape.js`, `trucks.js`, `layout.js`, `sim.js`), pure logic, plan coordinates in feet:
  - Truck routes for docks 46.5, 98.6, 267.5 and 293.4 clear the modelled site obstacles in a standalone swept-path test.
  - First 0.5 h soak run: people walk (487 trips), but only 3 forklift or reach-truck missions, 1 truck and 0 pallets put away.

## Known problems to fix first
1. Forklift missions stall almost immediately (one agent still for 1,800 s). Log why `dockTask`, `rackTask` and `schedule` return false. Check pallets left flagged `busy`/`in`/`out`, homes inside another agent's disc radius, and trucks never reaching `ready`.
2. Person rest spot at about (12.7, 13.5) touches the wall at x 11.4 to 11.8 (`LOOKS.office`).
3. Reach truck at (123.3, 114.6) clips a rack while turning: aisle centre 121.8 serves only one side, so shift its turning point or drop it.
4. Interior whites in Walkthrough are a little flat and bright. Reflections are faint. Grade again after daylight is connected.

## Remaining plan, in order
1. Get the soak test clean for 2 h on several seeds.
2. `src/ops/people.js`: skeleton from `BONES`, foot-locked gait with leg IK (stride about 4.6 ft at 4.4 ft/s), poses `walk idle carry pick lift place tablet tabwalk jack` plus seated and standing drivers, clothing coloured in the shader by rest position, detail level by distance.
3. `src/ops/view.js`: draw `Sim` with instanced parts (mast stages, forks, carried pallets) and trucks; hide or show rack pallets on `take`/`put`; drive dock doors and `uDoors`; expose `app.ops` with `visible` and `setQuality(Q)`. `racking()` must export its filled slots, tints and instance indices for this.
4. Scene clean-up when operations run: remove static vehicles that the engine replaces (`site.js` trailers except docks 72.5 and 319.5, the rig at 212, street cars, the car at (-19, 60)); the 3 mid-floor forklifts and stalls 1 and 2 in `equipment()`; staged pallets at x 40, 53, 79; widen the west driveway flare for the truck route; raise interior roll doors (`partitions()`, `o = .62`) to about .88 so masts clear.
5. Frame loop: render continuously while operations run, cap at `Q.fps`, stop when the tab is hidden.
6. Opening camera move on first load, then slow orbit; pause on any interaction; play/pause button; respect reduced motion. The wall cuts must follow the camera as it orbits.
7. Panel: "Operational activity" toggle and quality selector. Off returns to a still scene.
8. Add workers, vehicle movements and truck routes to the assumed list in `REGISTER` (`src/data/building.js`).
9. Test all modes, phone layout and speed; then before/after images from identical cameras and lighting.

## Notes
- The architectural reference image mentioned in the request never arrived (text only). Ask for it before final grading.
- The engine and workers are conceptual, not documented operations.
- West planting island sits behind dock 33.6, so that dock is not used for truck movement.
- Before version for comparisons: `git archive 5c11888`.
