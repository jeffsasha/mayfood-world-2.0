# Mayfood World 2.0: living warehouse upgrade

Branch `living-warehouse`, local only. `main` (`5c11888`) is the live site, and **pushing `main` auto-deploys it**.
Nothing on this branch may be pushed until the owner has reviewed it and approved explicitly.

## Run and check
- `npm run dev` then http://localhost:5199/ (modes: `?view=cutaway|exterior|structure|plan|walk|opening`)
- `npm run check` (model against drawings), `npm run build`, `npm run assets` (rebuild GLBs; optional name filter: `node scripts/build-assets.mjs reach`)
- `node scripts/check-ops.mjs [hours] [seed]` (collision and stall test of the operations engine, passes)

## Completed (visible in the site)
- `src/pbr.js`: surfaces generated on the GPU (albedo, normal, roughness, metalness, AO) plus detail maps. No downloads.
- `src/materials.js` `patch()`: shader edge bevels (from the `_edge` attribute written by `geo.js`), detail maps, floor-level grime, edge wear, Fresnel glass, carton tape/labels/print.
- `src/movers.js` `FloorReflection`: planar floor reflections in Walkthrough (High and Ultra).
- Modelled high-bay, cold-room and office fixtures; dock doors with tracks; hollow trailer; more detailed forklift; tractors no longer overlap trailers.
- `src/quality.js`: Performance, Balanced, High, Ultra. Chosen automatically; light bloom on High and Ultra.

## Operations (live in the page)
- `src/ops/sim.js` engine, `src/ops/people.js` workers (distance-driven gait, leg and arm IK, poses), `src/ops/view.js` drawing (`app.ops`): lift trucks with drivers, pallets in and out of real rack positions, tractor-trailers, dock doors, moving shadows.
- Truck button in the toolbar and a switch in View controls turn activity on or off (`app.setOps`, saved per browser). Off returns the parked vehicles. Starts off when the system asks for reduced motion. Not shown in Structure, Floor plan or Grand opening; people hidden in Exterior.
- 22 people on desktop, 12 on phones and the Performance preset (fixed at load). Graphics selector is in View controls.
- `node scripts/check-ops.mjs 2 <seed>` passes on 6 seeds, now also covering reach trucks while lifting and the pallet-jack load.
- Measured render cost at 1600 x 900, High, resolution scale 1: cutaway about 17 ms (13 with activity off), walkthrough about 21 ms (17.5 off). Live frame rate not measured: the preview pane was throttled.

## Exhibition camera (live)
- `src/orbit.js`: 5 s opening glide into the Cutaway overview, then one turn every 105 s around the building centre at a fixed distance and angle. Walls facing the camera lower as it passes. Stops on any touch, wheel or key; resumes after 15 s idle, Cutaway only, not while a zone card is open. Auto rotate button and panel switch (saved per browser); off by default with reduced motion.

## Known limits
1. Wheels do not spin and tractor front wheels do not steer.
2. In Walkthrough, vehicles and workers do not react to the visitor and can pass through the camera.
3. Faces are simple close up.

## Remaining plan, in order
1. Final lighting grade in Walkthrough (whites a little flat, reflections faint).
2. Test on a real phone and measure live frame rate on real machines.
3. Before and after images from identical cameras and lighting.

## Notes
- The owner said on 2026-12-17 that no architectural reference image is needed. Do not ask for it; grade by eye.
- The engine and workers are conceptual, not documented operations.
- West planting island sits behind dock 33.6, so that dock is not used for truck movement.
- Before version for comparisons: `git archive 5c11888`.
