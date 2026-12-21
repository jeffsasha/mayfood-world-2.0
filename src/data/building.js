// Single source of truth for the building. Units: feet.
// Plan coords: x = distance from grid 1 toward grid 9; y = distance from grid A (street) toward grid E (truck court).
// Elevation: 0 = finished floor.
//
// Provenance tags used across the model:
//   V = verified: dimensioned or labelled on a source drawing
//   M = measured: scaled from a drawing, or from a site photo
//   A = assumption: not documented in the files supplied

export const W = 366, D = 185;
export const GRID_X = [0, 27, 79, 131, 183, 235, 287, 339, 366];      // V  grids 1-9
export const GRID_Y = [0, 25, 75, 125, 185];                           // V  grids A-E
export const LEVEL = {
  grade: -4,          // V  dock platform 1200 mm
  parapet: 39.2,      // M  A8.001 axonometric (43.2' above grade)
  slotTop: 37.7,      // M  A8.001
  roofFront: 36,      // M  A8.001
  roofRear: 32.2,     // M  A8.001 (36' eave above grade)
  coldClear: 28,      // V  LK-03 section
  coldTop: 28.5,      // V  LK-03 (8989 mm less 304 mm floor build-up)
  office: 10,         // A  partition / ceiling height
};
export const EXT_T = 0.75;                                             // M
export const roofAt = (y) => LEVEL.roofFront + (LEVEL.roofRear - LEVEL.roofFront) * (y / D);

// ───────────────────────── openings along exterior walls: [from, to, sill, head, kind]
const dock = (c) => [c - 4.5, c + 4.5, 0, 10, 'dock'];                 // V  2740 x 3050 mm doors
export const DRY_DOCKS = [33.6, 46.5, 59.6, 72.5, 85.6, 98.6];
export const COLD_DOCKS = [254.6, 267.5, 280.4, 293.4, 306.5, 319.5, 332.6, 345.7];
const win = (c, w = 4) => [c - w / 2, c + w / 2, 2.5, 8, 'window'];
const slot = (a, b) => [a, b, LEVEL.slotTop, LEVEL.parapet, 'slot'];   // M  parapet notch at each dark reveal
export const FRONT = [
  slot(21, 27), slot(156, 162), slot(204, 210), slot(339, 345),
  [2.5, 15.6, 2.5, 8.5, 'glazing'],
  ...[31.8, 39.6, 53, 66.3, 74.2, 83.5, 91.4, 103.2, 108.9].map((c) => win(c)),
  [116.6, 128.6, 0, 9.6, 'entry'],
  [168, 180.4, 0, 9.6, 'entry'], [186.2, 198.6, 0, 9.6, 'entry'],
  [276.4, 279.6, 0, 7, 'man'],
];
export const REAR = [
  [19.8, 23, 0, 7, 'man'],
  ...DRY_DOCKS.map(dock),
  [107.5, 110.7, 0, 7, 'man'],
  [115, 127, 0, 14, 'drive'],                                          // V  3660 x 4270 mm
  [133.5, 143.5, 2.5, 8, 'window'], [146, 149.2, 0, 7, 'man'], [158.5, 167.5, 2.5, 8, 'window'],
  [198, 204, 0, 7, 'man'], [217, 220.2, 0, 7, 'man'], [223.6, 226.8, 0, 7, 'man'],
  ...COLD_DOCKS.map(dock),
  [355.6, 358.8, 0, 7, 'man'],
  ...[[40, 1], [66, 1], [92, 1], [170, 1], [196, 1], [222, 1]].flatMap(([c]) =>
    [[c - 11, c - 2.5, 24.8, 29.3, 'louver'], [c + 2, c + 10.5, 24.8, 29.3, 'window']]),
];
export const SIDE1 = [ // grid 1
  slot(41.8, 47.5),
  [1.8, 14, 2.5, 8.5, 'glazing'], [52, 55.2, 0, 7, 'man'], [120.1, 123.3, 0, 7, 'man'],
];
export const SIDE9 = [ // grid 9
  slot(41.8, 47.5),
  [29.2, 32.4, 0, 7, 'man'], [148.4, 151.6, 0, 7, 'man'],
];

// ───────────────────────── interior walls: [x1,y1,x2,y2, opts]
// openings 'o': [from,to,sill,head,kind] measured from x1/y1
const O = LEVEL.office;
export const WALLS = [
  // full-height demising walls
  { n: 'grid4', p: [131, .75, 131, 125], h: 'roof', t: .6, k: 'gyp', o: [[1, 12.3, 1, 9, 'store'], [13, 16, 0, 7, 'door'], [23, 26, 0, 7, 'door'], [29.1, 53.3, 2.5, 9, 'store'], [54, 57, 0, 7, 'door'], [57.6, 64, 0, 8, 'door2']] },
  { n: 'gridD', p: [131, 125, 235, 125], h: 'roof', t: .7, k: 'gyp', o: [[83.5, 86.8, 0, 7, 'door']] },
  { n: 'grid6', p: [235.3, .75, 235.3, 184.25], h: 'roof', t: .7, k: 'imp', o: [[25.5, 33, 0, 10, 'open'], [139.2, 151.2, 0, 14, 'roll'], [154, 166, 0, 14, 'roll'], [178, 181.2, 0, 8.9, 'cold']] },
  // cold storage box, insulated panels
  { n: 'cold-n', p: [235.6, 137.4, 364.6, 137.4], h: 'cold', t: .5, k: 'imp', o: [[52.9, 61.9, 0, 10, 'roll'], [67.4, 76.4, 0, 10, 'roll']] },
  { n: 'cold-s', p: [235.6, 35.3, 364.6, 35.3], h: 'cold', t: .5, k: 'imp', o: [[53.2, 56.4, 0, 8.9, 'cold'], [59.9, 68.9, 0, 10, 'roll']] },
  { n: 'cooler-e', p: [286.6, 35.6, 286.6, 137.1], h: 'cold', t: .33, k: 'imp', o: [[6.2, 15.2, 0, 10, 'roll'], [46, 55, 0, 10, 'roll'], [78, 87, 0, 10, 'roll']] },
  { n: 'freezer-w', p: [314, 35.6, 314, 137.1], h: 'cold', t: .5, k: 'imp', o: [[6.3, 15.3, 0, 10, 'slide'], [46, 55, 0, 10, 'slide'], [77.2, 86.2, 0, 10, 'slide']] },
  { n: 'c12', p: [235.6, 111.7, 286.4, 111.7], h: 'cold', t: .33, k: 'imp' },
  { n: 'c23', p: [235.6, 61, 286.4, 61], h: 'cold', t: .33, k: 'imp' },
  { n: 'f12', p: [314.3, 111.7, 364.6, 111.7], h: 'cold', t: .5, k: 'imp' },
  { n: 'f23', p: [314.3, 61, 364.6, 61], h: 'cold', t: .5, k: 'imp' },
  // deli
  { p: [235.7, 25, 272, 25], h: O, t: .33, k: 'imp', o: [[14.5, 21.8, 0, 8, 'open']] },
  { p: [272, .75, 272, 25.2], h: O, t: .33, k: 'imp' },
  // office block
  { p: [.75, 35.8, 105, 35.8], h: O, t: .6, k: 'gyp', o: [[42.4, 45.6, 0, 7, 'door'], [58.2, 61.4, 0, 7, 'door'], [95.7, 98.9, 0, 7, 'door']] },
  { p: [105, 35.5, 105, 58], h: O, t: .7, k: 'gyp' },
  { p: [104.7, 57.7, 130.7, 57.7], h: O, t: .7, k: 'gyp' },
  { p: [105, 16.6, 105, 35.5], h: O, t: .4, k: 'gyp', o: [[1.8, 8.6, 0, 8, 'open']] },
  { p: [96.2, 16.6, 130.7, 16.6], h: O, t: .4, k: 'gyp', o: [[5.8, 8.6, 0, 8, 'open'], [30.8, 34, 0, 7, 'door']] },
  { p: [14, 23.4, 14, 35.5], h: O, t: .35, k: 'gyp' }, { p: [15.4, 23.4, 15.4, 35.5], h: O, t: .35, k: 'gyp' },
  { p: [8.8, 23.2, 20.6, 23.2], h: O, t: .5, k: 'gyp' },
  { p: [11.6, 16.7, 11.6, 23], h: O, t: .5, k: 'gyp', o: [[.5, 3.7, 0, 7, 'door']] },
  { p: [18, 16.7, 18, 23], h: O, t: .5, k: 'gyp', o: [[.5, 3.7, 0, 7, 'door']] },
  { p: [.75, 16.6, 11.6, 16.6], h: O, t: .5, k: 'gyp' }, { p: [17.8, 16.6, 41.3, 16.6], h: O, t: .5, k: 'gyp' },
  { p: [28.3, 16.6, 28.3, 35.5], h: O, t: .5, k: 'gyp' },
  { p: [28.3, 23.1, 41.3, 23.1], h: O, t: .4, k: 'gyp' },
  { p: [41.4, 16.6, 41.4, 35.5], h: O, t: .4, k: 'gyp', o: [[3.2, 6.2, 0, 7, 'door'], [7.1, 10.1, 0, 7, 'door'], [10.3, 16.6, .3, 8, 'store']] },
  { p: [46.8, 16.6, 46.8, 35.5], h: O, t: .4, k: 'gyp', o: [[.6, 5.6, .3, 8, 'store'], [6, 9, 0, 7, 'door'], [9.9, 12.9, 0, 7, 'door'], [13.1, 18.6, .3, 8, 'store']] },
  { p: [46.8, 26.1, 58.2, 26.1], h: O, t: .4, k: 'gyp' }, { p: [46.8, 16.6, 58.4, 16.6], h: O, t: .4, k: 'gyp' },
  { p: [58.4, 16.4, 58.4, 35.5], h: O, t: .5, k: 'gyp' },
  { p: [61.8, 26.1, 79, 26.1], h: O, t: .6, k: 'gyp' },
  { p: [79, 16.6, 79, 35.5], h: O, t: .5, k: 'gyp' },
  { p: [79, 16.6, 96.2, 16.6], h: O, t: .4, k: 'gyp', o: [[2, 13.4, .3, 8, 'store'], [13.6, 16.6, 0, 7, 'door']] },
  { p: [96.2, 16.6, 96.2, 35.5], h: O, t: .4, k: 'gyp' },
  { p: [96.2, 31.2, 104.8, 31.2], h: O, t: .4, k: 'gyp' },
  { p: [96.2, 24.7, 104.8, 24.7], h: O, t: .4, k: 'gyp', o: [[5.4, 8.4, 0, 7, 'door']] },
  { p: [11.6, 11.1, 11.6, 16.6], h: O, t: .4, k: 'gyp' },
  { p: [11.6, 11.1, 26.8, 11.1], h: O, t: .4, k: 'gyp', o: [[6.2, 11.6, .3, 8, 'store'], [11.8, 14.8, 0, 7, 'door']] },
  { p: [27, 11.1, 58.2, 11.1], h: O, t: .4, k: 'gyp', o: [[.5, 3.5, 0, 7, 'door'], [3.8, 9.8, .3, 8, 'store'], [11, 14, 0, 7, 'door'], [14.3, 20.2, .3, 8, 'store'], [21.3, 27.3, .3, 8, 'store'], [27.5, 30.5, 0, 7, 'door']] },
  { p: [78.9, 11.1, 111.4, 11.1], h: O, t: .4, k: 'gyp', o: [[.4, 3.4, 0, 7, 'door'], [3.6, 9.6, .3, 8, 'store'], [10.6, 16, .3, 8, 'store'], [16.4, 19.4, 0, 7, 'door'], [20.4, 23.4, 0, 7, 'door'], [23.7, 31.8, .3, 8, 'store']] },
  ...[26.9, 37.5, 47.8, 58.2, 78.8, 88.9, 98.7].map((x) => ({ p: [x, .75, x, 11.1], h: O, t: .4, k: 'gyp' })),
  { p: [111.4, .75, 111.4, 16.6], h: O, t: .4, k: 'gyp', o: [[12.2, 15.2, 0, 7, 'door']] },
  // retail restrooms
  { p: [218, 112, 218, 124.7], h: O, t: .5, k: 'gyp' }, { p: [218, 112, 235, 112], h: O, t: .5, k: 'gyp' },
  { p: [218, 117.4, 235, 117.4], h: O, t: .4, k: 'gyp', o: [[4.8, 7.8, 0, 7, 'door'], [10, 13, 0, 7, 'door']] },
  { p: [226.4, 117.4, 226.4, 124.7], h: O, t: .4, k: 'gyp' },
  // will call block at street front
  { p: [210.7, 25.3, 235, 25.3], h: O, t: .5, k: 'gyp', o: [[14, 23, 0, 9, 'open']] },
  { p: [210.7, .75, 210.7, 25.3], h: O, t: .5, k: 'gyp', o: [[.6, 3.6, 0, 7, 'door'], [12.4, 15.4, 0, 7, 'door'], [16.4, 19.4, 0, 7, 'door']] },
  { p: [210.7, 17.2, 227.3, 17.2], h: O, t: .4, k: 'gyp', o: [[12.9, 15.9, 0, 7, 'door']] },
  { p: [227.3, .75, 227.3, 17.2], h: O, t: .4, k: 'gyp' },
  { p: [210.7, 8.6, 227.3, 8.6], h: O, t: .4, k: 'gyp', o: [[.5, 11.4, 3.5, 8, 'store']] },
  // rear support rooms
  { p: [131.4, 162.8, 191.6, 162.8], h: O, t: .5, k: 'gyp', o: [[13.7, 16.9, 0, 7, 'door'], [37.8, 41, 0, 7, 'door'], [44.3, 53.6, 0, 9, 'roll']] },
  { p: [131, 162.6, 131, 184.2], h: O, t: .5, k: 'gyp', o: [[4, 13, 3, 8, 'store']] },
  { p: [144.8, 162.8, 144.8, 184.2], h: O, t: .4, k: 'gyp', o: [[1.8, 4.8, 0, 7, 'door'], [5.8, 8.8, 0, 7, 'door'], [15.6, 18.6, 0, 8, 'open']] },
  { p: [131.4, 176, 144.6, 176], h: O, t: .4, k: 'gyp', o: [[.6, 12.6, 3.5, 8, 'store']] },
  { p: [139.5, 162.8, 139.5, 168.4], h: O, t: .4, k: 'gyp' }, { p: [139.5, 168.4, 144.6, 168.4], h: O, t: .4, k: 'gyp' },
  { p: [150, 162.8, 150, 184.2], h: O, t: .4, k: 'gyp', o: [[3.4, 6.4, 0, 7, 'door'], [9, 12, 0, 7, 'door'], [17.4, 20.4, 0, 7, 'door']] },
  { p: [157, 162.8, 157, 179.2], h: O, t: .4, k: 'gyp' }, { p: [150, 179.2, 157, 179.2], h: O, t: .4, k: 'gyp' },
  { p: [150, 170.8, 157, 170.8], h: O, t: .5, k: 'gyp' },
  { p: [168.4, 162.8, 168.4, 184.2], h: O, t: .5, k: 'gyp' }, { p: [191.4, 162.8, 191.4, 184.2], h: O, t: .5, k: 'gyp' },
  { p: [191.8, 171, 222.6, 171], h: O, t: .6, k: 'cmu', o: [[26, 29, 0, 7, 'door']] },
  { p: [209.6, 171, 209.6, 184.2], h: O, t: .6, k: 'cmu' }, { p: [222.4, 171, 222.4, 184.2], h: O, t: .6, k: 'cmu' },
];

// ───────────────────────── pallet racking. One entry = one run of bays. V (April 9 2026 rack plan)
// [x0, y0, bays, dir] dir 'y': bays stack along y from y0 up; 'x': along x from x0.  depth 3.5', bay 8.33'
export const BAY = 8.33, RACK_D = 3.5;
const px = (p) => 235 + (p - 920) / 8.01, py = (p) => (1682 - p) / 8.01; // planR px → ft
const lx = (p) => (p - 151) / 9.03, ly = (p) => (1896 - p) / 9.03;       // planL px → ft
export const RACKS = {
  A: { levels: 4, height: 25.1, beams: [6.6, 12.85, 19.1, 24.6], load: 4, kind: 'dry', label: 'Dry Goods A',
    runs: [[164, 1369, 7], [204, 1369, 7], [358, 1445, 9], [401, 1445, 9], [529, 1445, 9], [657, 1445, 9], [700, 1445, 9], [828, 1445, 9], [871, 1445, 9], [1000, 1294, 7], [1128, 1294, 7], [1171, 1294, 7], [1299, 1294, 7]]
      .map(([x, y, n]) => [lx(x), ly(y), n, 'y']) },
  B: { levels: 2, height: 11.8, beams: [4.4, 8.75], load: 3, kind: 'retail', label: 'Retail racking',
    runs: [...[322, 358, 470, 510, 622, 658].map((x) => [px(x), py(1155), 3, 'y']),
      ...[173, 210, 322, 358, 470, 510].map((x) => [px(x), py(1515), 4, 'y']),
      ...[622, 658].map((x) => [px(x), py(1448), 3, 'y'])] },
  C: { levels: 3, height: 21.16, beams: [6.4, 12.8, 19.2], load: 5.33, kind: 'cold', label: 'Cold storage racking',
    runs: [
      ...[622, 658, 778].map((y) => [px(965), py(y), 5, 'x']), ...[1231, 1267, 1387].map((y) => [px(965), py(y), 5, 'x']),
      ...[1231, 1267, 1387].map((y) => [px(1591), py(y), 5, 'x']),
      ...[940, 976].map((x) => [px(x), py(1158), 5, 'y']), ...[1881, 1917].map((x) => [px(x), py(1158), 5, 'y']),
      ...[1092, 1138, 1253, 1289, 1563, 1599, 1712, 1768].flatMap((x) => [[px(x), py(932), 2, 'y'], [px(x), py(1184), 2, 'y']]),
      ...[1563, 1599, 1712, 1768].map((x) => [px(x), py(661), 1, 'y', 1]), ...[1881, 1917].map((x) => [px(x), py(728), 2, 'y', 1]),
    ] }, // 5th value 1 = one extra short bay (1420 mm) at the low-y end
};

// ───────────────────────── refrigerated display. V sizes (equipment schedule), V positions (April 9 plan)
// type, x0,y0,x1,y1, units, facing
export const CASES = [
  ['upright', 136.5, 121, 210.6, 124, 6, 'S', 'LF37H/G-M01'],
  ['uprightF', 132.4, 67.7, 135.5, 119.2, 4, 'E', 'LB39AF/X-L01'],
  ['uprightF', 231.4, 39.8, 234.5, 111.9, 6, 'W', 'LB39AF/X-L01 + LB24AF/X-L01'],
  ['island', 145.7, 70.2, 151.9, 107.7, 5, 'N', 'HN25A/ZTB-U + HW18A/ZTB-U'],
  ['island', 214.9, 65.7, 221, 102, 5, 'N', 'HN25A/ZTB-U + HN21A/ZTB-U + HW18A/ZTB-U'],
  ['island', 217.1, 36.7, 220.6, 53.4, 2, 'N', 'ZX25A-M/L01'],
];
export const FRUIT = { x0: 163.1, x1: 203.9, y0: 101.6, y1: 109.7, nx: 10, ny: 2 };
export const CONDENSERS = [[159.5, 162.8], [165.2, 168.8], [170.8, 175.8], [178.2, 183.2], [185, 190.2]]; // V pads behind grid E
export const FORKLIFTS = Array.from({ length: 10 }, (_, i) => [9.6, 175.4 - i * 6]);                     // V stalls

// ───────────────────────── rooms / clickable zones
const z = (id, name, rect, o) => ({ id, name, rect, ...o });
export const ZONES = [
  z('dry', 'Dry Goods Storage', [.75, 36, 130.7, 184], { no: 'Area A', major: 1, at: [66, 108], h: 27, cap: '1,050 pallets', text: 'Selective pallet racking on 8 ft bays, four beam levels plus floor. Six dock doors and one drive-in door serve the truck court.', facts: [['Racking', '105 bays, 301.2 in high'], ['Beam load', '5,000 lb per level'], ['Main aisle', '128 in clear'], ['Docks', '6 dock-high, 1 drive-in']], src: 'Rack layout plan, 9 Apr 2026' }),
  z('retail', 'Retail Market', [131.3, .75, 235, 124.6], { no: '147', major: 1, at: [185, 60], h: 14, cap: '288 pallets', text: 'Warehouse-format market with refrigerated display on three sides, island freezers and a central fruit section.', facts: [['Racking', '48 bays, 141.7 in high'], ['Glass-door coolers', '6 units, 2 to 8 °C'], ['Glass-door freezers', '10 units, −18 °C'], ['Island freezers', '22 units, −18 °C']], src: 'Rack layout plan, 9 Apr 2026; equipment schedule' }),
  z('staging', 'Dry Goods Staging', [131.3, 125.4, 235, 184], { no: 'Area B', at: [185, 146], h: 8, text: 'Open floor between the dry docks, the rear support rooms and the cold dock.', facts: [['Link to cold dock', 'Two 12 × 14 ft insulated roll doors']], src: 'Rack layout plan; door schedule' }),
  z('colddock', 'Cold Dock', [235.6, 137.7, 365, 184], { no: '161', major: 1, at: [300, 162], h: 14, text: 'Refrigerated receiving floor with eight dock positions on telescopic-lip levelers.', facts: [['Docks', '8, each 9 × 10 ft'], ['Levelers', '2,500 × 2,000 mm telescopic lip']], src: 'Cold storage plan; dock equipment drawings' }),
  z('c1', 'Cooler 1', [235.8, 112, 286.4, 137.1], { no: '162', at: [261, 124.5], h: 29, temp: '33 to 35 °F', text: 'Seafood cooler.', facts: [['Racking', '15 bays, 253.9 in high'], ['Clear height', '28 ft 2 in'], ['Envelope', '100 mm PIR panel']], src: 'LK-03 section; cold storage plan' }),
  z('c2', 'Cooler 2', [235.8, 61.2, 286.4, 111.5], { no: '163', at: [261, 86], h: 29, temp: '32 to 38 °F', text: 'Vegetable cooler.', facts: [['Racking', '26 bays, 253.9 in high'], ['Clear height', '28 ft 2 in'], ['Envelope', '100 mm PIR panel']], src: 'LK-03 section; cold storage plan' }),
  z('c3', 'Cooler 3', [235.8, 35.6, 286.4, 60.8], { no: '164', at: [261, 48], h: 29, temp: '45 °F', text: 'Fruit cooler.', facts: [['Racking', '15 bays, 253.9 in high'], ['Clear height', '28 ft 2 in'], ['Envelope', '100 mm PIR panel']], src: 'LK-03 section; cold storage plan' }),
  z('f1', 'Freezer 1', [314.3, 112, 364.5, 137.1], { no: '165', at: [339, 124.5], h: 29, temp: '0 to 13 °F', text: 'Noodle and dumpling freezer with biparting electric sliding door.', facts: [['Racking', '8 full bays, 6 short bays'], ['Clear height', '28 ft'], ['Envelope', '150 mm PIR panel']], src: 'LK-03 section; cold storage plan' }),
  z('f2', 'Freezer 2', [314.3, 61.3, 364.5, 111.4], { no: '166', at: [339, 86], h: 29, temp: '0 to 13 °F', text: 'Meat freezer, the largest of the three, with biparting electric sliding door.', facts: [['Racking', '26 bays, 253.9 in high'], ['Clear height', '28 ft'], ['Envelope', '150 mm PIR panel']], src: 'LK-03 section; cold storage plan' }),
  z('f3', 'Freezer 3', [314.3, 35.6, 364.5, 60.7], { no: '167', at: [339, 48], h: 29, temp: '0 to 13 °F', text: 'Frozen seafood, with biparting electric sliding door.', facts: [['Racking', '15 bays, 253.9 in high'], ['Clear height', '28 ft'], ['Envelope', '150 mm PIR panel']], src: 'LK-03 section; cold storage plan' }),
  z('hall', 'Cold Hallway', [286.8, 35.6, 313.7, 137.1], { no: '168', at: [300, 86], h: 6, text: 'Forklift spine between the coolers and freezers, linking the cold dock to cold display.', facts: [['Width', '27 ft'], ['Doors', '9 × 10 ft high-speed roll doors']], src: 'Cold storage plan' }),
  z('display', 'Cold Display', [235.8, .75, 365, 35], { no: '149', major: 1, at: [320, 17], h: 12, temp: '46 to 59 °F', text: 'Chilled preparation and display hall along the street front.', facts: [['Link to hallway', '9 × 10 ft high-speed door']], src: 'Cold storage plan' }),
  z('deli', 'Deli Display', [235.8, .75, 271.8, 24.8], { no: '148', at: [254, 12.5], h: 11, temp: '40 to 48 °F', text: 'Enclosed deli display room opening onto cold display.', facts: [], src: 'Cold storage plan' }),
  z('office', 'SKW Realty Office', [.75, .75, 130.7, 35.5], { no: '100 to 122', major: 1, at: [55, 18], h: 12, text: 'Single-storey office suite: reception, seven private offices, open office for sixteen, two conference rooms, test kitchen and break room.', facts: [['Open office', '16 workstations'], ['Conference', 'Rooms 111 and 116'], ['Partition height', '10 ft, assumed']], src: 'Cold storage plan, office layer' }),
  z('reception', 'Reception', [111.6, .75, 130.7, 16.4], { no: '100', at: [121, 8], h: 10.5, text: 'Street entrance to the offices.', facts: [], src: 'Cold storage plan, office layer' }),
  z('openoffice', 'Open Office', [105.3, 16.8, 130.7, 57.5], { no: '120', at: [118, 37], h: 10.5, text: 'Sixteen workstations with a glazed wall to the market.', facts: [], src: 'Cold storage plan, office layer' }),
  z('support', 'Support Rooms', [131.3, 163, 222.4, 184], { no: '130 to 139', at: [178, 174], h: 11, text: 'Driver waiting, will call, break room, packaging, fire pump and electrical rooms.', facts: [], src: 'Rack layout plan; cold storage plan' }),
  z('court', 'Truck Court', [0, 186, 366, 300], { at: [190, 245], h: 4, ext: 1, text: 'Concrete court serving fourteen dock positions and the drive-in ramp.', facts: [['Dock height', '1,200 mm platform'], ['Ramp', '18 × 55 ft']], src: 'Site aerials, 2026. Extents measured from photo' }),
  z('parking', 'Customer Parking', [20, -44, 330, -6], { at: [270, -24], h: 4, ext: 1, text: 'Street-front parking facing Stancliff Road.', facts: [['Striping', 'Conceptual']], src: 'Site aerials, 2026' }),
  z('yard', 'Refrigeration Yard', [341, 198, 368, 241], { at: [355, 219], h: 19, ext: 1, text: 'Evaporative condensers on two steel platforms.', facts: [['Platforms', '10 ft high, sheets S-1 and S-2'], ['Location', 'Approximate, from aerial']], src: 'S-1, S-2; site aerial' }),
];
export const ROOMS = [ // plan-view labels only
  ['101', 'Office', 105, 6], ['102', 'Office', 93.8, 6], ['103', 'Office', 83.8, 6], ['104', 'Break Room', 68.6, 10], ['105', 'Office', 53, 6], ['106', 'Office', 42.6, 6], ['107', 'Office', 32.2, 6],
  ['108', 'Yoga', 10, 8], ['109', 'WC', 7, 29], ['110', 'WC', 22, 29], ['111', 'Conf.', 35, 29], ['112', 'IT', 35, 20], ['113', 'Office', 52.5, 31], ['114', 'Office', 52.5, 21], ['115', 'Kitchen', 68.6, 31], ['116', 'Conference', 87.5, 26],
  ['117', 'Jan.', 100.6, 33.2], ['118', 'File', 100.6, 28], ['119', 'Print', 100.6, 20.5], ['144', 'Reception', 219, 4.6], ['145', 'Will Call', 219, 13], ['146', 'Storage', 231, 12],
  ['130', 'Waiting', 138, 180], ['136', 'Will Call', 138, 172], ['132', 'Break', 162.8, 174], ['137', 'Packaging', 180, 174], ['138', 'Fire Pump', 200.6, 178], ['139', 'Electrical', 216, 178],
];

// ───────────────────────── provenance register (reference only, not shown on the site)
export const REGISTER = {
  verified: [
    'Overall footprint 366 × 185 ft and column grid 1 to 9, A to E',
    'Cold storage clear height 28 ft, PIR panel thickness 100 and 150 mm',
    'Rack positions, bay sizes, levels and pallet capacities',
    'Refrigerated display models, sizes and positions',
    'Room numbers and partition layout',
    'Dock doors, roll doors, sliding doors and leveler sizes',
    'Condenser platform size and 10 ft height',
  ],
  measured: [
    'Parapet 43 ft and rear eave 36 ft above grade, scaled from A8.001',
    'Facade bands, reveals, canopies and window positions, scaled from A8.001',
    'Joist direction and 5 ft 9 in spacing, from the 23 March 2026 aerial',
    'Paint colors, paving, pond and driveways, from 2026 aerials',
  ],
  assumed: [
    'Office partition and ceiling height, 10 ft',
    'Joist and girder depth, column size, deck profile',
    'Light fixture positions and sprinkler mains',
    'Landscaping, parking striping, vehicles and merchandise',
    'Floor and wall finishes inside the offices and market',
    'Operational activity: workers, lift trucks, staging, dock assignments, truck routes and timing',
    'West driveway apron and median opening, widened for truck turns',
    'Cold display hall is shown unfurnished: no layout in the files',
  ],
  conflicts: [
    'Retail racking: plan title says 288 pallets, elevation sheet says 480. The model follows the 48 bays drawn',
    'Cold racking: sheet lists 103 full bays, plan draws 105. The model follows the plan, which matches 864 pallets',
    'Facade: A8.001 shows green accents, the built walls are grey and white. The model follows the built walls',
  ],
};
