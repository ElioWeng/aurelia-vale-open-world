// People, creatures and vehicles of the vale.
// NPCs wander their home ground and talk; enemies guard the wild
// places; the horse and the boat are how the world is crossed.

export const NPCS = [
  {
    id: 'mara', name: 'Elder Mara', role: 'Village elder', x: 650, y: 1680,
    home: [650, 1720], wander: 90, cloak: '#8a5aa0', skin: '#e8b48c', hair: '#e8e2d4',
    lines: [
      'The Sunken Crown is waking, traveller. Three Sun Shards, one lighthouse, and the shrine beyond the bridge — that is the road.',
      'Follow the gold route on your map. It follows the real roads; the lake does not care for shortcuts.',
      'Take my horse from the stable yard if your feet tire. She answers to the name Bramble.',
    ],
  },
  {
    id: 'bram', name: 'Bram the Smith', role: 'Sunpetal smith', x: 1700, y: 1620,
    home: [1680, 1640], wander: 70, cloak: '#7a4a2b', skin: '#c98a5e', hair: '#3a2a1c',
    lines: [
      'Sword arm getting tired? Swing with SPACE or a click. Guardians hate that.',
      'Tonics mend you — press F. I keep a few by the market fountain.',
      'Wolves hunt the Pine Road at dusk. Slimes just hunt snacks. You are a snack.',
    ],
  },
  {
    id: 'fen', name: 'Ranger Fen', role: 'Pinewatch ranger', x: 760, y: 800,
    home: [740, 800], wander: 130, cloak: '#2e6b46', skin: '#e8b48c', hair: '#5a3a22',
    lines: [
      'A Sun Shard glints by the old watchtower, north-west of here. Mind the wolves.',
      'Sprint with SHIFT, but watch your stamina ring. The forest rewards the patient.',
      'Ten lore stones stand in the vale. Read them all and the vale reads you back.',
    ],
  },
  {
    id: 'noor', name: 'Fisher Noor', role: 'Miren fisher', x: 2080, y: 1860,
    home: [2060, 1870], wander: 80, cloak: '#1f8a8c', skin: '#a86a42', hair: '#222222',
    lines: [
      'My boat is yours, hero. Press E beside her and Lake Miren is a road, not a wall.',
      'You can swim, slowly. The boat is faster and your boots stay dry.',
      'The shore road to the lighthouse is long. The water way is honest and quick.',
    ],
  },
  {
    id: 'ilya', name: 'Keeper Ilya', role: 'Lighthouse keeper', x: 3180, y: 1560,
    home: [3170, 1560], wander: 70, cloak: '#d64550', skin: '#f0c8a0', hair: '#d8d8d8',
    lines: [
      'Bring me three Sun Shards and I will wake the lamp. Its beam opens the Crown road.',
      'The shrine guardians were knights once. They still bow before they strike.',
      'Dawn is not a time here. It is a direction. East, always east.',
    ],
  },
  {
    id: 'pip', name: 'Pip', role: 'Market runner', x: 1460, y: 1740,
    home: [1500, 1720], wander: 150, cloak: '#f2b63c', skin: '#e8b48c', hair: '#b8543f',
    lines: [
      'Coins on the roads! The Dawn Road pays for its own walking!',
      'I raced a horse to the bridge once. The horse is still telling the story.',
      'Press M for the big map. I drew half the landmarks. The good half.',
    ],
  },
];

export const ENEMY_TYPES = {
  slime: { hp: 3, speed: 62, damage: 1, xp: 6, coins: 2, radius: 18, aggro: 210, name: 'Meadow slime' },
  wolf: { hp: 5, speed: 138, damage: 1, xp: 12, coins: 3, radius: 18, aggro: 300, name: 'Pine wolf' },
  bandit: { hp: 7, speed: 104, damage: 1, xp: 18, coins: 8, radius: 17, aggro: 270, name: 'Road bandit' },
  guardian: { hp: 16, speed: 84, damage: 2, xp: 40, coins: 15, radius: 24, aggro: 340, name: 'Crown guardian' },
  frostWraith: { hp: 9, speed: 96, damage: 1, xp: 22, coins: 6, radius: 19, aggro: 300, name: 'Frost wraith' },
};

export function buildEnemies() {
  const spawns = [
    // meadow slimes near the start — a gentle first fight
    ['slime', 900, 1620], ['slime', 960, 1780], ['slime', 1240, 1560],
    ['slime', 2400, 1320], ['slime', 2620, 1180], ['slime', 1180, 1960],
    // wolves on the Pine Road and in the forest
    ['wolf', 640, 1120], ['wolf', 820, 640], ['wolf', 460, 700], ['wolf', 560, 470],
    // bandits watch the bridge and the Amber Road
    ['bandit', 1860, 1180], ['bandit', 2140, 990], ['bandit', 1430, 2060],
    // frost wraiths below the castle
    ['frostWraith', 1620, 560], ['frostWraith', 1960, 560], ['frostWraith', 1780, 300],
    // the three Crown guardians at the shrine
    ['guardian', 2760, 540], ['guardian', 3000, 540], ['guardian', 2880, 760],
    // a guardian sleeps in the ruins, by the third shard
    ['guardian', 1280, 2200],
  ];
  return spawns.map(([type, x, y], i) => ({
    id: `enemy-${i}`, type, x, y, homeX: x, homeY: y,
    hp: ENEMY_TYPES[type].hp, maxHp: ENEMY_TYPES[type].hp,
    vx: 0, vy: 0, angle: 0, state: 'idle', hurtT: 0, attackT: 0,
    wanderT: Math.random() * 2, seed: (i * 37 % 100) / 100, dead: false, respawnT: 0,
  }));
}

export function buildVehicles() {
  return [
    {
      id: 'horse', kind: 'horse', name: 'Bramble the horse',
      x: 520, y: 2020, angle: -0.4, rider: false, speedNow: 0,
    },
    {
      id: 'boat', kind: 'boat', name: 'Noor’s boat',
      x: 2220, y: 1940, angle: 0.2, rider: false, speedNow: 0,
    },
  ];
}
