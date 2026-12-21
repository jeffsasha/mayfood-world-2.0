# Mayfood World 2.0: living warehouse upgrade

Branch `living-warehouse`, local only. `main` (`5c11888`) is the live site, and **pushing `main` auto-deploys it**.
Nothing on this branch may be pushed until the owner has reviewed it and approved explicitly.

## Run and check
- `npm run dev` then http://localhost:5199/ (modes: `?view=cutaway|exterior|structure|plan|walk|opening`)
- `npm run check` (model against drawings), `npm run build`, `npm run assets` (rebuild GLBs; optional name filter: `node scripts/build-assets.mjs reach`)
- `node scripts/check-ops.mjs [hours] [seed]` (collision and stall test of the operations engine, passes)
- `npm run check:adapt` (adaptive-resolution controller on simulated phones and desktops, passes)
- Add `?debug` to the address for the performance overlay (stays on in that browser until `?debug=0`).
- Phone on the same Wi-Fi: `npm run build && npx vite preview --host --port 5230`, then open http://<this Mac's LAN address>:5230/?debug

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

## Mobile performance pass (2026-12-17, published 2026-12-21)
Measured in headless Chrome on this Mac with iPhone emulation (390x844 at 3x, iPhone user agent), 25 Mbps network and the CPU slowed 4x. The GPU is the Mac's, so absolute times on a real iPhone will be higher; the overlay (`?debug`) shows the real numbers on the phone.

| | before (b8270c9) | after |
|---|---|---|
| Time to first interactive view | 6.4 s | 2.5 s |
| Downloaded before first view | 11.5 MB | 1.5 MB |
| Operations running | 6.4 s | 5.5 s |
| All models in | 6.4 s | 3.2 s after the view |
| Models downloaded on phones | 9.9 MB | 7.9 MB (full-detail heads only on demand) |
| Phone resolution with activity on | DPR 1.0 falling to 0.55 (214x464 buffer) | DPR 1.5 (585x1266 buffer) |

Findings and changes
1. Adaptive resolution (P0, fixed). The old rule lowered resolution whenever the average frame spacing passed 22 ms with activity on, and a 30 fps cap is 33 ms, so every phone fell to 0.55 even when each frame drew in 5 ms. The recovery threshold (14 ms) could never be met on a 60 Hz screen either. `src/adapt.js` now takes only the spacing between frames drawn back to back, relative to the target frame time (down at 1.22x target or sustained misses, up only after 4 s under 1.08x). A level that fails is blocked for 30 s, then 90 s, up to 10 min. Phone ladder: DPR 1.5 with AO, 1.3 with AO, 1.3 without AO, 1.15, 1.0, 0.85 (start 1.3). AO goes before resolution. Desktop presets keep every effect, step only resolution, and never exceed the screen's own density (as before). A still image is refined to full quality. Motion uses the real elapsed time, so the 30 fps cap does not change animation or orbit speed. `scripts/check-adapt.mjs` covers fast, mid, slow, very slow and noisy phones plus desktops; the old rule is reproduced there too.
2. Blocking model loading (P0, fixed). `src/assets.js`: the building, site, materials and light volumes appear first; the 40 models stream in by importance (rack loads, site, interiors, operations, close-up heads), 3 downloads at a time, at most one handed to the GPU per frame. Seeded layouts are unchanged (colours are drawn at construction). Operations start once their models land; until then the switch still works. Full-detail worker heads (2 MB) load on phones only when a worker is seen up close. Real byte progress from `public/models/sizes.json` (written before each build) in a small "Loading details" note.
3. Material maps (P0, evaluated). The 46 GPU-generated maps take 44 ms on this Mac at both 512 and 2048 px: the cost is compiling 18 small shaders, not filling pixels. Baked files would add 2+ MB of downloads (more than they save on a phone connection) and compress the normal maps; a KTX2 encoder would also need an outside tool. Kept on the GPU; quality changes now regenerate only maps whose size changes (switching back and forth costs 0 ms). The real phone time is in the overlay ("materials").
4. Shadows and post (P1). Phones: moving-object shadow maps refresh at half the frame rate; their shader filtering drops from 9 to 4 taps (sun) and 20 to 8 (overhead), via `uLite`. Measured on desktop High: AO about 18% of the frame, moving shadows plus figures about 30%, the cheaper filtering saves about 3 ms. Only the current mode's composer is kept at screen size; the floor mirror stays 8 px except in Walkthrough with reflections. Half-float buffers are kept: they carry the HDR range into AgX tone mapping, and dropping them changes the look. SMAA is a single pass inside the final effect pass and was not split out.
5. Operations (P1). Workers outside the view are no longer drawn (fixed bounds) and animate every 6th frame, distant ones every 2nd, with the time in between carried over. Instance buffers upload only when a matrix or tint changes. Per-frame allocations removed. Simulation profile (30 min at 30 fps): mean 0.015-0.05 ms per step; occasional single plans take 4-11 ms (about 50 times per 30 min with the 12-person phone crew). That is not enough to justify a Web Worker; capping plans per step made no consistent difference and was reverted. Rendering stops when the page is hidden; on return the timing restarts so nothing jumps.
6. Auto-orbit: unchanged (105 s per turn), now also capped at the target frame rate on phones with speed kept by real elapsed time; the opening glide still runs at full rate.

Not yet measured: a real iPhone. Simplified contact shadows for distant workers were not added; the cheaper filtering covered most of the cost.

## Known limits
1. Wheels do not spin and tractor front wheels do not steer.
2. In Walkthrough, vehicles and workers do not react to the visitor and can pass through the camera.
3. Faces are simple close up.

## Remaining plan, in order
1. Final lighting grade in Walkthrough (whites a little flat, reflections faint).
2. Read the `?debug` overlay on a real iPhone (fps, DPR level, materials and first-frame times) and tune the phone ladder from it.
3. Before and after images from identical cameras and lighting.

## Notes
- The owner said on 2026-12-17 that no architectural reference image is needed. Do not ask for it; grade by eye.
- The engine and workers are conceptual, not documented operations.
- West planting island sits behind dock 33.6, so that dock is not used for truck movement.
- Before version for comparisons: `git archive 5c11888`.
