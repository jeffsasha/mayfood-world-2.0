# Mayfood World 2.0

Interactive 3D model of the Mayfoods warehouse, 10510 Stancliff Road, Houston.

Live site: https://jeffsasha.github.io/mayfood-world-2.0/

```
npm install
npm run dev        # http://localhost:5199
npm run build      # static site in dist/, host anywhere
npm run check      # compares bay counts, pallets, docks and footprint with the drawings
```

Open a mode directly with `?view=` and one of `cutaway`, `exterior`, `structure`, `plan`, `walk`, `opening`.

## Where things live

| Path | Contents |
| --- | --- |
| `src/data/building.js` | All dimensions, walls, doors, racks, zones and the source register. Edit here first |
| `src/model/` | Turns that data into the building and site |
| `src/materials.js`, `src/textures.js`, `src/environment.js` | Materials, procedural textures, lighting presets |
| `src/main.js` | Renderer, modes, cameras, section planes |
| `src/opening.js` | Grand Opening scene, conceptual only |
| `public/models/*.glb` | Vehicles, trees, pallets, cases, furniture, in metres |
| `public/baked/` | Baked interior light and sky visibility |

Every dimension in `building.js` is tagged V (printed on a drawing), M (measured from a drawing or aerial) or A (assumed).

## Replacing an asset

Open the GLB in Blender, keep the file name, scale (metres) and origin at floor centre, and reuse the existing material names so the site applies its own materials. `npm run assets` regenerates every GLB and overwrites manual edits, so skip it once you have replaced any.

## After changing walls, racks or lights

Run `npm run check`, then `npm run bake` (about 10 seconds) so the interior lighting matches the new layout.
