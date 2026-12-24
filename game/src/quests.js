// The main quest: five chapters that pull the player across the whole
// vale — village, wild places, lighthouse, shrine — plus side goals
// that reward wandering off the road.

export const QUEST_STAGES = [
  {
    id: 'elder',
    title: 'Chapter I — The Elder’s Road',
    task: 'Speak with Elder Mara in Emberfall Village',
    detail: 'The Sunken Crown is waking. Mara knows the road it demands.',
    target: { x: 650, y: 1680, label: 'Elder Mara' },
  },
  {
    id: 'shards',
    title: 'Chapter II — Three Sun Shards',
    task: 'Gather the 3 Sun Shards',
    detail: 'Windmill Hill, the Pinewatch tower and the Sunken Ruins each hold one.',
    target: null, // nearest remaining shard, resolved at runtime
  },
  {
    id: 'lighthouse',
    title: 'Chapter III — Wake the Dawn',
    task: 'Bring the shards to the Lighthouse of Dawn',
    detail: 'Keeper Ilya will wake the lamp. Its beam opens the Crown road.',
    target: { x: 3220, y: 1480, label: 'Lighthouse of Dawn' },
  },
  {
    id: 'guardians',
    title: 'Chapter IV — The Crown Guardians',
    task: 'Defeat the 3 guardians of the Crown Shrine',
    detail: 'Cross Lantern Bridge and climb the Crown road. They bow before they strike.',
    target: { x: 2880, y: 620, label: 'Crown Shrine' },
  },
  {
    id: 'crown',
    title: 'Chapter V — The Sunken Crown',
    task: 'Claim the Sunken Crown at the shrine altar',
    detail: 'The vale is watching. Take what the road has earned you.',
    target: { x: 2880, y: 620, label: 'Crown altar' },
  },
  {
    id: 'done',
    title: 'The Vale is Yours',
    task: 'Free-roam: lore stones, coins and every road remain',
    detail: 'You hold the Sunken Crown. Aurelia Vale is open, and it is yours to wander.',
    target: null,
  },
];

export const SIDE_GOALS = [
  { id: 'lore', label: 'Read the 10 lore stones', total: 10 },
  { id: 'coins', label: 'Gather sun coins on the roads', total: 60 },
  { id: 'landmarks', label: 'Discover all 10 landmarks', total: 10 },
  { id: 'level', label: 'Reach level 5', total: 5 },
];

export function stageOf(state) {
  return QUEST_STAGES[state.questStage] || QUEST_STAGES[QUEST_STAGES.length - 1];
}

// Where the gold route points right now.
export function questTarget(state, shards) {
  const stage = stageOf(state);
  if (stage.id === 'shards') {
    let best = null;
    let bd = Infinity;
    for (const s of shards) {
      if (s.taken) continue;
      const d = Math.hypot(s.x - state.player.x, s.y - state.player.y);
      if (d < bd) { bd = d; best = s; }
    }
    return best ? { x: best.x, y: best.y, label: `Sun Shard — ${best.place}` } : null;
  }
  return stage.target;
}
