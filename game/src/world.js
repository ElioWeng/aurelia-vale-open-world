// The vale itself: terrain, water, roads, buildings and every prop.
// Everything is generated from one seed, so Aurelia Vale is a real,
// learnable place — the same forest, the same shortcut, every run.

import { WORLD, LANDMARKS, landmark } from './config.js';
import { mulberry32, valueNoise, clamp, dist } from './random.js';

// --- Water shapes -----------------------------------------------------------
export const LAKE = { x: 2380, y: 1980, rx: 540, ry: 340 };
export const RIVER = [
  [2050, -40], [1980, 360], [2030, 720], [1980, 1080],
  [2060, 1420], [2180, 1700], [2320, 1880],
];
export const RIVER_WIDTH = 92;

export function shoreX(y) {
  // The eastern sea shore, wandering like a real coastline.
  return 3120 + Math.sin(y * 0.0016) * 130 + Math.sin(y * 0.0042 + 1.7) * 55;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export function distToPolyline(px, py, line) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    best = Math.min(best, distToSegment(px, py, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]));
  }
  return best;
}

export function isWater(x, y) {
  if (x > shoreX(y)) return true; // the eastern sea
  const lx = (x - LAKE.x) / LAKE.rx;
  const ly = (y - LAKE.y) / LAKE.ry;
  if (lx * lx + ly * ly < 1) return true; // Lake Miren
  if (distToPolyline(x, y, RIVER) < RIVER_WIDTH / 2) return true;
  return false;
}

export function biomeAt(x, y) {
  if (isWater(x, y)) return 'water';
  if (x > shoreX(y) - 90) return 'beach';
  const lakeEdge = Math.hypot((x - LAKE.x) / (LAKE.rx + 70), (y - LAKE.y) / (LAKE.ry + 70));
  if (lakeEdge < 1) return 'beach';
  if (y < 620 - valueNoise(x, y, 500, 31) * 260) return 'snow';
  if (y > 2020 + valueNoise(x, y, 460, 47) * 200 && x < 2350) return 'desert';
  if (dist(x, y, 720, 760) < 560 || dist(x, y, 420, 1150) < 380) return 'forest';
  if (x > 2520 && y < 1050) return 'highland';
  return 'meadow';
}

export const BIOME_NAMES = {
  water: 'Open Water', beach: 'Sunshore', snow: 'Frostpeak Snowfields',
  desert: 'Amber Dunes', forest: 'Pinewatch Forest', highland: 'Crown Highlands',
  meadow: 'Emberfall Meadows',
};

// --- Roads: the route network ----------------------------------------------
export const ROADS = [
  // village -> windmill -> market -> bridge -> lighthouse (the Dawn Road)
  [[650, 1750], [860, 1560], [1080, 1330], [1290, 1490], [1520, 1680], [1740, 1450], [1980, 1080], [2280, 1120], [2620, 1260], [2960, 1390], [3220, 1480]],
  // village -> forest -> castle (the Pine Road)
  [[650, 1750], [600, 1420], [660, 1080], [720, 760], [1040, 620], [1420, 500], [1780, 430]],
  // market -> ruins (the Amber Road)
  [[1520, 1680], [1460, 1980], [1350, 2280]],
  // market -> harbor
  [[1520, 1680], [1780, 1820], [2050, 1900]],
  // bridge -> shrine (the Crown Stair road)
  [[1980, 1080], [2320, 880], [2620, 720], [2880, 620]],
  // castle -> bridge (the Frost Road)
  [[1780, 430], [1920, 740], [1980, 1080]],
  // harbor -> lighthouse shore road
  [[2050, 1900], [2520, 1780], [2920, 1640], [3220, 1480]],
];

export function distToRoad(x, y) {
  let best = Infinity;
  for (const road of ROADS) best = Math.min(best, distToPolyline(x, y, road));
  return best;
}

// Road graph over landmarks, so the quest route follows real roads
// instead of pointing through a lake.
const ROAD_EDGES = [
  ['village', 'windmill'], ['windmill', 'market'], ['market', 'bridge'],
  ['bridge', 'lighthouse'], ['village', 'forest'], ['forest', 'castle'],
  ['market', 'ruins'], ['market', 'harbor'], ['bridge', 'shrine'],
  ['castle', 'bridge'], ['harbor', 'lighthouse'],
];

function nearestLandmark(x, y) {
  let best = LANDMARKS[0];
  let bd = Infinity;
  for (const l of LANDMARKS) {
    const d = dist(x, y, l.x, l.y);
    if (d < bd) { bd = d; best = l; }
  }
  return best;
}

export function routeTo(px, py, tx, ty) {
  const start = nearestLandmark(px, py);
  const goal = nearestLandmark(tx, ty);
  if (start.id === goal.id) return [[px, py], [tx, ty]];
  const prev = new Map([[start.id, null]]);
  const queue = [start.id];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === goal.id) break;
    for (const [a, b] of ROAD_EDGES) {
      const next = a === cur ? b : b === cur ? a : null;
      if (next && !prev.has(next)) { prev.set(next, cur); queue.push(next); }
    }
  }
  const ids = [];
  let cur = goal.id;
  while (cur) { ids.unshift(cur); cur = prev.get(cur); }
  const pts = [[px, py]];
  for (const id of ids) { const l = landmark(id); pts.push([l.x, l.y]); }
  pts.push([tx, ty]);
  return pts;
}

// --- Buildings ---------------------------------------------------------------
function house(x, y, w, h, roof, name = '') {
  return { kind: 'house', x, y, w, h, roof, name, solid: true };
}

export function buildStructures() {
  const s = [];
  // Emberfall Village — a ring of cottages around the well green.
  s.push(house(520, 1620, 118, 92, '#b8543f', 'Mara’s cottage'));
  s.push(house(790, 1600, 108, 88, '#3f6d9e', 'Bakery'));
  s.push(house(500, 1900, 112, 90, '#2f7f7a', 'Stable'));
  s.push(house(820, 1880, 122, 94, '#b8543f', 'Inn of the Ember'));
  s.push(house(660, 1560, 96, 80, '#8a5aa0', 'Herb shop'));
  s.push({ kind: 'well', x: 650, y: 1750, r: 34, solid: true });
  s.push({ kind: 'stableYard', x: 520, y: 2010, w: 190, h: 90, solid: false });
  // Windmill Hill
  s.push({ kind: 'windmill', x: 1080, y: 1330, r: 58, solid: true });
  s.push(house(930, 1460, 96, 78, '#b8543f', 'Miller’s house'));
  // Sunpetal Market — striped stalls around a fountain plaza.
  const stallColors = ['#d64550', '#f2b63c', '#1f8a8c', '#8a5aa0', '#3f6d9e', '#e07b39'];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.35;
    s.push({
      kind: 'stall', x: 1520 + Math.cos(a) * 185, y: 1680 + Math.sin(a) * 150,
      w: 92, h: 66, roof: stallColors[i % stallColors.length], solid: true,
    });
  }
  s.push({ kind: 'fountain', x: 1520, y: 1680, r: 52, solid: true });
  s.push(house(1320, 1500, 110, 88, '#3f6d9e', 'Guild hall'));
  s.push(house(1740, 1560, 104, 84, '#b8543f', 'Smithy'));
  // Pinewatch ranger lodge + watchtower
  s.push(house(720, 700, 118, 92, '#2f7f7a', 'Ranger lodge'));
  s.push({ kind: 'tower', x: 520, y: 560, r: 40, solid: true, name: 'Pinewatch tower' });
  // Frostpeak Castle
  s.push({ kind: 'castle', x: 1780, y: 430, w: 330, h: 230, solid: true });
  // Lantern Bridge over the river
  s.push({ kind: 'bridge', x: 1980, y: 1080, w: 300, h: 92, solid: false });
  // Miren Harbor — dock, boathouse, crates
  s.push({ kind: 'dock', x: 2120, y: 1930, w: 260, h: 54, solid: false });
  s.push(house(1980, 1780, 108, 84, '#3f6d9e', 'Boathouse'));
  s.push(house(1880, 2020, 100, 80, '#b8543f', 'Fishmonger'));
  // Sunken Ruins — broken colonnade
  for (let i = 0; i < 7; i++) {
    s.push({ kind: 'pillar', x: 1180 + i * 58, y: 2180 + (i % 2) * 26, r: 20, h: 54 + (i % 3) * 26, solid: true });
    s.push({ kind: 'pillar', x: 1180 + i * 58, y: 2380 - (i % 2) * 20, r: 20, h: 40 + ((i + 1) % 3) * 30, solid: true });
  }
  s.push({ kind: 'altar', x: 1350, y: 2280, r: 46, solid: true, name: 'Sun altar' });
  // Lighthouse of Dawn
  s.push({ kind: 'lighthouse', x: 3220, y: 1480, r: 52, solid: true });
  s.push(house(3080, 1600, 96, 78, '#d64550', 'Keeper’s house'));
  // Crown Shrine — ring of standing stones and the crown altar
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    s.push({ kind: 'standingStone', x: 2880 + Math.cos(a) * 190, y: 620 + Math.sin(a) * 155, r: 26, h: 86, solid: true });
  }
  s.push({ kind: 'crownAltar', x: 2880, y: 620, r: 54, solid: true, name: 'Crown altar' });
  // Signposts at every landmark, pointing the way onward.
  for (const l of LANDMARKS) {
    s.push({ kind: 'signpost', x: l.x + 70, y: l.y + 64, r: 10, solid: false, name: l.name });
  }
  return s;
}

// --- Scatter props ------------------------------------------------------------
export function buildProps(structures) {
  const rand = mulberry32(20261224);
  const props = [];
  const clearOf = (x, y, pad) => {
    if (distToRoad(x, y) < 58 + pad) return false;
    for (const l of LANDMARKS) if (dist(x, y, l.x, l.y) < 150 + pad && l.kind !== 'forest') return false;
    for (const st of structures) {
      const r = (st.r || Math.max(st.w || 0, st.h || 0) / 2) + 26 + pad;
      if (dist(x, y, st.x, st.y) < r) return false;
    }
    return true;
  };
  let guard = 0;
  while (props.length < 1500 && guard++ < 30000) {
    const x = 60 + rand() * (WORLD.w - 120);
    const y = 60 + rand() * (WORLD.h - 120);
    const biome = biomeAt(x, y);
    if (biome === 'water') continue;
    const roll = rand();
    let kind = null;
    if (biome === 'forest') kind = roll < 0.78 ? 'pine' : roll < 0.9 ? 'mushroom' : 'rock';
    else if (biome === 'snow') kind = roll < 0.4 ? 'snowPine' : roll < 0.62 ? 'rock' : roll < 0.8 ? 'crystal' : 'snowman';
    else if (biome === 'desert') kind = roll < 0.34 ? 'cactus' : roll < 0.62 ? 'rock' : roll < 0.82 ? 'bones' : 'shrub';
    else if (biome === 'beach') kind = roll < 0.4 ? 'palm' : roll < 0.7 ? 'shell' : 'rock';
    else if (biome === 'highland') kind = roll < 0.42 ? 'pine' : roll < 0.78 ? 'rock' : 'crystal';
    else kind = roll < 0.3 ? 'oak' : roll < 0.52 ? 'flowers' : roll < 0.72 ? 'grass' : roll < 0.86 ? 'shrub' : 'rock';
    const solid = ['pine', 'snowPine', 'oak', 'palm', 'cactus', 'rock', 'crystal'].includes(kind);
    if (!clearOf(x, y, solid ? 14 : 0)) continue;
    props.push({ kind, x, y, s: 0.62 + rand() * 0.52, seed: rand(), solid, r: solid ? 15 : 0, biome });
  }
  // Reeds and lilies along the water edges.
  for (let i = 0; i < 260; i++) {
    const a = rand() * Math.PI * 2;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * (0.94 + rand() * 0.1);
    const y = LAKE.y + Math.sin(a) * LAKE.ry * (0.94 + rand() * 0.1);
    props.push({ kind: rand() < 0.6 ? 'reed' : 'lily', x, y, s: 0.8 + rand() * 0.6, seed: rand(), solid: false, r: 0 });
  }
  // Lamp posts along the Dawn Road — they glow at dusk.
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i];
      const [bx, by] = road[i + 1];
      const len = dist(ax, ay, bx, by);
      const steps = Math.floor(len / 330);
      for (let k = 1; k <= steps; k++) {
        const t = k / (steps + 1);
        props.push({ kind: 'lamp', x: ax + (bx - ax) * t + 44, y: ay + (by - ay) * t + 30, s: 1, seed: rand(), solid: false, r: 0 });
      }
    }
  }
  props.sort((a, b) => a.y - b.y);
  return props;
}

// --- Pickups, shards and lore --------------------------------------------------
export function buildPickups() {
  const rand = mulberry32(99173);
  const pickups = [];
  // Sun coins strung along the roads, rewarding the travelled route.
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i];
      const [bx, by] = road[i + 1];
      const len = dist(ax, ay, bx, by);
      const n = Math.floor(len / 150);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        pickups.push({
          kind: 'coin', x: ax + (bx - ax) * t + (rand() - 0.5) * 46,
          y: ay + (by - ay) * t + (rand() - 0.5) * 46, taken: false, seed: rand(),
        });
      }
    }
  }
  // Heart fruit in the wild places, tonics near danger.
  const fruitSpots = [[420, 1150], [980, 900], [2400, 1500], [2780, 980], [1180, 2050], [3050, 1150]];
  for (const [x, y] of fruitSpots) pickups.push({ kind: 'heart', x, y, taken: false, seed: rand() });
  const tonicSpots = [[1520, 1560], [1980, 980], [2880, 820], [1350, 2140]];
  for (const [x, y] of tonicSpots) pickups.push({ kind: 'tonic', x, y, taken: false, seed: rand() });
  return pickups;
}

export const SUN_SHARDS = [
  { id: 'shard-windmill', x: 1080, y: 1180, place: 'Windmill Hill' },
  { id: 'shard-forest', x: 520, y: 500, place: 'Pinewatch tower' },
  { id: 'shard-ruins', x: 1350, y: 2280, place: 'the Sunken Ruins altar' },
];

export const LORE_STONES = [
  { x: 650, y: 1620, text: '“Emberfall was founded where the first hearth-fire refused to die.”' },
  { x: 1080, y: 1440, text: '“The windmill turns even on windless days. Nobody winds it.”' },
  { x: 720, y: 880, text: '“Pinewatch rangers count the trees. The count changes.”' },
  { x: 1780, y: 640, text: '“Frostpeak’s king traded his crown for one warm winter.”' },
  { x: 1980, y: 980, text: '“Every lantern on the bridge was lit by a traveller who made it home.”' },
  { x: 2050, y: 2020, text: '“Lake Miren reflects the sky of yesterday.”' },
  { x: 1350, y: 2120, text: '“The ruins sank in a night. The bells still ring under the sand.”' },
  { x: 3220, y: 1330, text: '“The Lighthouse of Dawn does not warn ships. It calls the sun.”' },
  { x: 2880, y: 450, text: '“Nine stones, three guardians, one crown. Choose the road, not the shortcut.”' },
  { x: 1520, y: 1820, text: '“At Sunpetal Market everything is for sale except the fountain’s wish.”' },
];
