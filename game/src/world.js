// Lantern Vale world data: one hand-placed valley, generated decoration.
// The vale is 3600 x 2600 world units. A river cuts it north to south,
// a coast road and a mountain pass cross it, and seven landmarks anchor
// the courier route the player walks (or rides) from task to task.

export const WORLD = { w: 3600, h: 2600 };

export const LANDMARKS = [
  { id: 'village', name: 'Emberwick Village', x: 620, y: 1500, kind: 'village',
    blurb: 'Lantern-lit cottages where every route begins.' },
  { id: 'windmill', name: 'Old Mill Hill', x: 1180, y: 760, kind: 'windmill',
    blurb: 'The miller grinds star-wheat for the whole vale.' },
  { id: 'lighthouse', name: 'Gullspire Light', x: 3180, y: 560, kind: 'lighthouse',
    blurb: 'Its beam sweeps the eastern sea all night.' },
  { id: 'arch', name: 'The Singing Arch', x: 2050, y: 1180, kind: 'arch',
    blurb: 'Wind through the stone hums a low, kind note.' },
  { id: 'tower', name: 'Frostwatch Tower', x: 760, y: 360, kind: 'tower',
    blurb: 'A watchtower above the pine snowline.' },
  { id: 'market', name: 'Sunmarket', x: 2380, y: 1960, kind: 'market',
    blurb: 'Striped awnings, spice sacks and loud haggling.' },
  { id: 'falls', name: 'Mirror Falls', x: 1620, y: 2220, kind: 'falls',
    blurb: 'A waterfall that throws rainbows at noon.' },
  { id: 'harbor', name: 'Saltrope Harbor', x: 3120, y: 1780, kind: 'harbor',
    blurb: 'Fishing boats and gulls on every post.' },
];

// The courier route: each task sends the player to the next landmark,
// so finishing the game means crossing the whole world on foot or by cart.
export const TASKS = [
  { to: 'windmill', item: 'a sack of star-wheat', from: 'Emberwick Village' },
  { to: 'tower', item: 'a warm wool cloak', from: 'Old Mill Hill' },
  { to: 'arch', item: 'a tuning fork of river silver', from: 'Frostwatch Tower' },
  { to: 'market', item: 'a basket of singing plums', from: 'The Singing Arch' },
  { to: 'harbor', item: 'a crate of market spices', from: 'Sunmarket' },
  { to: 'lighthouse', item: 'a keg of lamp oil', from: 'Saltrope Harbor' },
  { to: 'falls', item: 'a polished signal mirror', from: 'Gullspire Light' },
  { to: 'village', item: 'a jar of rainbow mist', from: 'Mirror Falls' },
];

export const NPCS = [
  { name: 'Mira the Baker', x: 700, y: 1420, color: '#e07a5f', home: 'village',
    line: 'Fresh buns for the road, courier?' },
  { name: 'Old Tam', x: 1120, y: 830, color: '#81b29a', home: 'windmill',
    line: 'Wind is fair today. The sails agree.' },
  { name: 'Warden Sella', x: 820, y: 430, color: '#5f7adb', home: 'tower',
    line: 'I can see the whole vale from up here.' },
  { name: 'Pip the Trader', x: 2320, y: 1900, color: '#f2cc8f', home: 'market',
    line: 'Best prices this side of the river!' },
  { name: 'Captain Rook', x: 3060, y: 1720, color: '#3d8bfd', home: 'harbor',
    line: 'Tide is turning. Mind the gulls.' },
  { name: 'Keeper Ana', x: 3120, y: 640, color: '#e9c46a', home: 'lighthouse',
    line: 'The light never sleeps, so I barely do.' },
];

// Roads are polylines the renderer strokes as worn dirt paths; the route
// marker in game follows the same lines so the map reads honestly.
export const ROADS = [
  [[620, 1500], [900, 1280], [1180, 900], [1180, 760]],
  [[1180, 760], [980, 560], [760, 380]],
  [[760, 380], [1250, 620], [1700, 940], [2050, 1180]],
  [[2050, 1180], [2250, 1550], [2380, 1960]],
  [[2380, 1960], [2750, 1880], [3120, 1780]],
  [[3120, 1780], [3200, 1200], [3180, 560]],
  [[3180, 560], [2650, 900], [2200, 1500], [1620, 2220]],
  [[1620, 2220], [1100, 1950], [620, 1500]],
  [[620, 1500], [1300, 1500], [1900, 1500], [2380, 1960]],
];

export const RIVER = [
  [1750, -60], [1680, 420], [1820, 900], [1760, 1400],
  [1880, 1900], [1800, 2350], [1860, 2660],
];

export const BRIDGES = [
  { x: 1772, y: 1492, angle: 0 },
  { x: 1830, y: 2050, angle: 0.5 },
];

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function biomeAt(x, y) {
  if (x > 2920) return 'coast';
  if (y < 620 && x < 1500) return 'snow';
  if (x < 1250 && y < 1250) return 'pine';
  if (x > 2050 && y > 1650) return 'sand';
  if (y > 2050 && x < 1500) return 'meadow';
  return 'grass';
}

const nearRoadOrRiver = (x, y) => {
  const segDist = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  };
  for (const road of ROADS)
    for (let i = 0; i + 1 < road.length; i++)
      if (segDist(x, y, ...road[i], ...road[i + 1]) < 70) return true;
  for (let i = 0; i + 1 < RIVER.length; i++)
    if (segDist(x, y, ...RIVER[i], ...RIVER[i + 1]) < 95) return true;
  for (const lm of LANDMARKS)
    if (Math.hypot(x - lm.x, y - lm.y) < 190) return true;
  return false;
};

// Seeded decoration: same vale on every load, dense enough to feel alive,
// kept off roads, the river and landmark clearings.
export function buildDecor(seed = 20261224) {
  const rnd = mulberry(seed);
  const items = [];
  const kinds = {
    grass: ['oak', 'oak', 'bush', 'flowers', 'rock'],
    pine: ['pine', 'pine', 'pine', 'rock', 'bush'],
    snow: ['snowpine', 'snowpine', 'rock', 'ice'],
    sand: ['cactus', 'rock', 'palm', 'bush'],
    coast: ['palm', 'rock', 'bush', 'flowers'],
    meadow: ['flowers', 'flowers', 'oak', 'bush'],
  };
  for (let i = 0; i < 1500; i++) {
    const x = 60 + rnd() * (WORLD.w - 120);
    const y = 60 + rnd() * (WORLD.h - 120);
    if (nearRoadOrRiver(x, y)) continue;
    const pool = kinds[biomeAt(x, y)];
    items.push({
      kind: pool[Math.floor(rnd() * pool.length)],
      x, y, s: 0.75 + rnd() * 0.7, flip: rnd() < 0.5, hue: rnd(),
    });
  }
  const stars = [];
  for (let i = 0; i < 40; i++) {
    const x = 120 + rnd() * (WORLD.w - 240);
    const y = 120 + rnd() * (WORLD.h - 240);
    stars.push({ x, y, taken: false, bob: rnd() * Math.PI * 2 });
  }
  const houses = [];
  const villageSpots = [
    [520, 1400], [720, 1380], [500, 1580], [740, 1600], [610, 1320], [620, 1680],
  ];
  for (const [x, y] of villageSpots)
    houses.push({ x, y, w: 92, h: 74, roof: ['#b5523c', '#c96f4a', '#8f4a5a'][Math.floor(rnd() * 3)] });
  const marketSpots = [[2280, 1860], [2480, 1880], [2280, 2060], [2480, 2070], [2380, 1820]];
  for (const [x, y] of marketSpots)
    houses.push({ x, y, w: 84, h: 66, roof: ['#2a9d8f', '#e9c46a', '#e76f51'][Math.floor(rnd() * 3)], stall: true });
  const harborSpots = [[3020, 1880], [3220, 1900], [3020, 1680]];
  for (const [x, y] of harborSpots)
    houses.push({ x, y, w: 88, h: 70, roof: '#4361a8' });
  return { items, stars, houses };
}

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);
