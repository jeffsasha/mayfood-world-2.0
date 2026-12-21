// Christmas trees: [x, y, floor elevation, height, radius, seed]. The indoor ones are solid for staff, vehicles and visitors.
export const TREES = { street: [168, -49, -3.55, 37, 10, 3], market: [155, 12, 0, 19, 5.2, 5], reception: [114.5, 12.4, 0, 7.6, 1.8, 7], staging: [142, 130.9, 0, 15, 4.3, 9] };
export const TREE_BOXES = ['market', 'reception', 'staging'].map((k) => { const [x, y, , , r] = TREES[k], q = r * (k === 'reception' ? .9 : 1.12); return [x - q, y - q, x + q, y + q]; });
