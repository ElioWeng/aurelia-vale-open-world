// Aurelia Vale — shared constants for the open world.
// One place for the world's size, palette and tuning so every other
// module (terrain, rendering, quests, HUD) agrees on the same numbers.

export const WORLD = { w: 3600, h: 2600 };
export const TILE = 40;

export const PALETTE = {
  ink: '#22303c',
  parchment: '#f3e5c3',
  parchmentDark: '#d9c08d',
  gold: '#f2b63c',
  goldBright: '#ffd968',
  ruby: '#d64550',
  teal: '#1f8a8c',
  deepTeal: '#14666b',
  meadow: '#79b657',
  meadowDark: '#5d9c46',
  meadowLight: '#93c96e',
  forestFloor: '#4e8a4c',
  pine: '#2e6b46',
  pineDark: '#1f5136',
  sand: '#e8cf96',
  sandDark: '#d9b978',
  snow: '#eef4f8',
  snowShade: '#cfdfec',
  rock: '#8d97a3',
  rockDark: '#67727e',
  water: '#3d9db8',
  waterDeep: '#22708c',
  waterFoam: '#bfeaf2',
  road: '#d8bd8a',
  roadEdge: '#b99a63',
  roofRed: '#b8543f',
  roofBlue: '#3f6d9e',
  roofTeal: '#2f7f7a',
  wallCream: '#f0e2c4',
  wallStone: '#c9c2b2',
  wood: '#8a623d',
  woodDark: '#65452a',
};

export const TUNING = {
  walkSpeed: 205,
  sprintSpeed: 320,
  swimSpeed: 95,
  horseSpeed: 430,
  boatSpeed: 360,
  playerRadius: 16,
  swordRange: 74,
  swordArc: 1.9,
  swordCooldown: 0.34,
  interactRange: 78,
  dayLengthSec: 480,
  startHour: 9.4,
};

export const CONTROLS = [
  ['W A S D / Arrows', 'Move'],
  ['SHIFT', 'Sprint (stamina)'],
  ['SPACE / Click', 'Swing sword'],
  ['E', 'Talk · read · mount · use'],
  ['M', 'World map'],
  ['Q', 'Quest log'],
  ['P / Esc', 'Pause'],
  ['Mouse wheel', 'Zoom camera'],
  ['F', 'Drink tonic (heal)'],
];

// The named places of the vale. Roads, the minimap, the full map,
// quest markers and signposts all read from this one list.
export const LANDMARKS = [
  { id: 'village', name: 'Emberfall Village', x: 650, y: 1750, icon: '⌂', kind: 'town' },
  { id: 'windmill', name: 'Windmill Hill', x: 1080, y: 1330, icon: '✦', kind: 'mill' },
  { id: 'market', name: 'Sunpetal Market', x: 1520, y: 1680, icon: '⚖', kind: 'market' },
  { id: 'forest', name: 'Pinewatch Forest', x: 720, y: 760, icon: '♣', kind: 'forest' },
  { id: 'castle', name: 'Frostpeak Castle', x: 1780, y: 430, icon: '♜', kind: 'castle' },
  { id: 'bridge', name: 'Lantern Bridge', x: 1980, y: 1080, icon: '═', kind: 'bridge' },
  { id: 'harbor', name: 'Miren Harbor', x: 2050, y: 1900, icon: '⚓', kind: 'harbor' },
  { id: 'ruins', name: 'Sunken Ruins', x: 1350, y: 2280, icon: 'Ω', kind: 'ruins' },
  { id: 'lighthouse', name: 'Lighthouse of Dawn', x: 3220, y: 1480, icon: '☀', kind: 'lighthouse' },
  { id: 'shrine', name: 'Crown Shrine', x: 2880, y: 620, icon: '♛', kind: 'shrine' },
];

export function landmark(id) {
  return LANDMARKS.find((l) => l.id === id);
}
