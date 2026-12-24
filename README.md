# Aurelia Vale — The Sunken Crown

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/ElioWeng/aurelia-vale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/ElioWeng/aurelia-vale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

A complete open-world adventure in plain static files — no build step, no
downloads, no image or audio assets. Every cottage, pine, guardian, wave and
note of music is drawn or synthesised in code.

## The journey

The Sunken Crown is waking. Cross a 3,600 × 2,600 vale — Emberfall Village,
Pinewatch Forest, Frostpeak Castle in the snowfields, the Amber Dunes and
their Sunken Ruins, Lake Miren, Lantern Bridge, and the Lighthouse of Dawn on
the eastern shore — on foot, on Bramble the horse, and by Noor's boat.

- **A five-chapter main quest** that pulls you across the whole map: speak
  with Elder Mara, gather the three Sun Shards (Windmill Hill, the Pinewatch
  tower, the Sunken Ruins), wake the Lighthouse of Dawn, defeat the three
  Crown guardians, and claim the crown at the shrine.
- **A real route, not a straight line.** The gold dashes on the minimap, the
  full parchment map (M) and the road itself follow the vale's road network —
  choosing the bridge, the shore road or the boat is a real decision.
- **A living world:** six named villagers who wander and talk, slimes, pine
  wolves, road bandits, frost wraiths and horned Crown guardians, a day/night
  cycle with lamp-lit roads and a sweeping lighthouse beam, drifting petals
  and snow, and a synthesised vale theme.
- **Systems that reward wandering:** sun coins strung along the roads, ten
  lore stones, ten discoverable landmarks, heart fruit, tonics, XP and
  levels, stamina sprinting, swimming, and a quest journal (Q) with side
  goals. Progress saves itself in the browser.

## Controls

| Key | Action |
| --- | --- |
| W A S D / Arrows | Move |
| SHIFT | Sprint (stamina) |
| SPACE / Click | Swing sword |
| E | Talk · read · mount · use |
| M | World map |
| Q | Quest journal |
| F | Drink a tonic (heal) |
| Mouse wheel | Zoom camera |
| P / Esc | Pause |
| N | Mute |

Touch: drag the left side to move; on-screen buttons appear for E, sword and map.

## Run it

Serve `game/` with any static server, or from the repository root:

```sh
node serve.ts   # http://localhost:8080
```

Hand the entry in (copies `game/` and `screenshots/` out and writes the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/src/config.js` — world size, palette, tuning, the ten landmarks
- `game/src/world.js` — terrain, water, the road network and route-finding, buildings, props, pickups
- `game/src/entities.js` — villagers, creatures and vehicles
- `game/src/quests.js` — the five chapters and side goals
- `game/src/render-world.js` — pre-rendered terrain, structures and props
- `game/src/render-actors.js` — hero, villagers, creatures, horse and boat, beacons
- `game/src/hud.js` — hearts, quest tracker, compass, minimap, full map, panels
- `game/src/input.js` / `game/src/audio.js` — keyboard, mouse, touch; synthesised sound
- `game/src/main.js` — game loop, movement, combat, quest logic, saving
- `main.ts` — hands the game in with the vendored make.fun dossier library

---

<sub>Entered on [make.fun](https://make.fun/?ref=22a9wfrs&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
