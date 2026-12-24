// Aurelia Vale — The Sunken Crown.
// A complete open-world adventure in plain static files: cross a
// 3,600 × 2,600 vale on foot, on horseback and by boat; gather the
// three Sun Shards, wake the Lighthouse of Dawn, face the Crown
// guardians and claim the crown. No build step, no assets, no network.

import { WORLD, TUNING, LANDMARKS, landmark } from './config.js';
import {
  biomeAt, BIOME_NAMES, isWater, buildStructures, buildProps,
  buildPickups, SUN_SHARDS, LORE_STONES, routeTo, distToRoad,
} from './world.js';
import { NPCS, ENEMY_TYPES, buildEnemies, buildVehicles } from './entities.js';
import { stageOf, questTarget } from './quests.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createGround, drawGround, drawWaterLife, drawStructure, drawProp, worldToScreen } from './render-world.js';
import {
  drawPlayer, drawNPC, drawEnemy, drawVehicle, drawPickup,
  drawShard, drawLoreStone, drawBeacon,
} from './render-actors.js';
import {
  drawHud, drawFullMap, drawTitle, drawDialogue, drawQuestLog,
  drawPause, drawVictory, drawDeath,
} from './hud.js';
import { clamp, dist, angleLerp } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const view = { w: 1280, h: 720 };
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.floor(view.w * dpr);
  canvas.height = Math.floor(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// --- World state -------------------------------------------------------------
const structures = buildStructures();
const props = buildProps(structures);
const ground = createGround();
const SAVE_KEY = 'aurelia-vale-save-v1';

function freshState() {
  return {
    mode: 'title', // title | playing | map | quests | pause | dialogue | victory | dead
    time: 0,
    hour: TUNING.startHour,
    playSeconds: 0,
    questStage: 0,
    lighthouseLit: false,
    guardiansDefeated: 0,
    loreRead: 0,
    discovered: new Set(['village']),
    toast: null,
    dialogue: null,
    particles: [],
    floaters: [],
    route: [],
    routeTimer: 0,
    saveTimer: 0,
    titleButton: null,
    player: {
      x: 650, y: 1840, vx: 0, vy: 0, angle: -Math.PI / 2,
      hp: 6, maxHp: 6, stamina: 100, maxStamina: 100,
      coins: 12, tonics: 2, shards: 0, level: 1, xp: 0, xpNext: 40,
      moving: false, walkPhase: 0, swingT: 0, swingCd: 0, hurtT: 0,
      riding: null, ridingName: '', stepT: 0, swimming: false,
    },
    npcs: NPCS.map((n) => ({ ...n, angle: 0, moving: false, walkPhase: 0, waitT: Math.random() * 2, tx: n.x, ty: n.y, questMark: false })),
    enemies: buildEnemies(),
    vehicles: buildVehicles(),
    pickups: buildPickups(),
    shards: SUN_SHARDS.map((s) => ({ ...s, taken: false })),
    lore: LORE_STONES.map((s) => ({ ...s, read: false })),
    cam: { x: 650, y: 1750, zoom: 1 },
  };
}

let state = freshState();

function saveGame() {
  if (shotMode) return;
  try {
    const p = state.player;
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      questStage: state.questStage, lighthouseLit: state.lighthouseLit,
      guardiansDefeated: state.guardiansDefeated, loreRead: state.loreRead,
      discovered: [...state.discovered], hour: state.hour,
      playSeconds: state.playSeconds,
      player: {
        x: p.x, y: p.y, hp: p.hp, maxHp: p.maxHp, coins: p.coins,
        tonics: p.tonics, shards: p.shards, level: p.level, xp: p.xp, xpNext: p.xpNext,
      },
      shardsTaken: state.shards.map((s) => s.taken),
      loreReadFlags: state.lore.map((s) => s.read),
      guardiansDead: state.enemies.filter((e) => e.type === 'guardian').map((e) => e.dead),
    }));
  } catch { /* private mode: the vale simply forgets */ }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    state.questStage = data.questStage ?? 0;
    state.lighthouseLit = !!data.lighthouseLit;
    state.guardiansDefeated = data.guardiansDefeated ?? 0;
    state.loreRead = data.loreRead ?? 0;
    state.discovered = new Set(data.discovered || ['village']);
    state.hour = data.hour ?? TUNING.startHour;
    state.playSeconds = data.playSeconds ?? 0;
    Object.assign(state.player, data.player || {});
    (data.shardsTaken || []).forEach((taken, i) => { if (state.shards[i]) state.shards[i].taken = taken; });
    (data.loreReadFlags || []).forEach((read, i) => { if (state.lore[i]) state.lore[i].read = read; });
    const guardians = state.enemies.filter((e) => e.type === 'guardian');
    (data.guardiansDead || []).forEach((dead, i) => { if (guardians[i]) guardians[i].dead = dead; });
    state.cam.x = state.player.x;
    state.cam.y = state.player.y;
    return true;
  } catch {
    return false;
  }
}

const hasSave = !shotMode && !!localStorage.getItem(SAVE_KEY);

// Screenshot scenes: real game states, staged for the cover shots.
function stageShot(name) {
  const p = state.player;
  state.mode = 'playing';
  if (name === 'cover') {
    Object.assign(p, { x: 905, y: 1535, angle: -0.72, coins: 47, shards: 1, level: 3, hp: 7, maxHp: 7, xp: 55, xpNext: 90 });
    state.questStage = 1;
    state.shards[1].taken = true; // the Pinewatch shard is already gathered
    state.hour = 10.3;
    state.discovered = new Set(['village', 'windmill', 'market', 'forest']);
    const horse = state.vehicles[0];
    horse.x = 795; horse.y = 1625; horse.angle = -0.7;
    state.cam.zoom = 0.82;
    toast('◆ Sun Shard found — 1 of 3. The road climbs to Windmill Hill.');
  } else if (name === 'map') {
    Object.assign(p, { x: 1520, y: 1750, angle: -Math.PI / 2, coins: 83, shards: 2, level: 4, hp: 8, maxHp: 8 });
    state.questStage = 1;
    state.shards[0].taken = true;
    state.shards[1].taken = true;
    state.hour = 11.1;
    state.discovered = new Set(['village', 'windmill', 'market', 'forest', 'harbor', 'ruins', 'bridge']);
    state.mode = 'map';
  } else if (name === 'ride') {
    Object.assign(p, { x: 2330, y: 1138, angle: 0.08, coins: 121, shards: 3, level: 5, hp: 9, maxHp: 9 });
    state.questStage = 2;
    state.shards.forEach((s) => { s.taken = true; });
    state.hour = 17.7;
    state.discovered = new Set(['village', 'windmill', 'market', 'forest', 'harbor', 'ruins', 'bridge', 'castle']);
    const horse = state.vehicles[0];
    horse.x = p.x; horse.y = p.y; horse.angle = 0.08; horse.rider = true; horse.speedNow = 380;
    p.riding = 'horse';
    p.ridingName = 'Bramble the horse';
    p.moving = true;
    state.cam.zoom = 0.9;
  } else if (name === 'finale') {
    Object.assign(p, { x: 2880, y: 808, angle: -Math.PI / 2, coins: 164, shards: 3, level: 6, hp: 9, maxHp: 10, tonics: 3 });
    state.questStage = 3;
    state.shards.forEach((s) => { s.taken = true; });
    state.lighthouseLit = true;
    state.hour = 18.55;
    state.discovered = new Set(LANDMARKS.map((l) => l.id));
    state.cam.zoom = 0.85;
  }
  state.cam.x = p.x;
  state.cam.y = p.y;
  refreshRoute(true);
}

function toast(text, seconds = 4.2) {
  state.toast = { text, t: seconds };
  if (statusEl) statusEl.textContent = text;
}

function floater(x, y, text, color = '#ffd968') {
  state.floaters.push({ x, y, text, color, t: 1.25 });
}

function burst(x, y, color, n = 14, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      life: 0.55 + Math.random() * 0.5, maxLife: 1, color, size: 2.6 + Math.random() * 3.6,
    });
  }
}

// --- Collision & ground --------------------------------------------------------
function onBridgeOrDock(x, y) {
  for (const st of structures) {
    if (st.kind !== 'bridge' && st.kind !== 'dock') continue;
    if (Math.abs(x - st.x) < st.w / 2 && Math.abs(y - st.y) < st.h / 2) return true;
  }
  return false;
}

function groundIsWater(x, y) {
  return isWater(x, y) && !onBridgeOrDock(x, y);
}

function collides(x, y, radius, { vehicleKind = null } = {}) {
  if (x < 46 || y < 46 || x > WORLD.w - 46 || y > WORLD.h - 46) return true;
  const water = groundIsWater(x, y);
  if (vehicleKind === 'boat' && !water && !onBridgeOrDock(x, y)) return true;
  if (vehicleKind === 'horse' && water) return true;
  for (const st of structures) {
    if (!st.solid) continue;
    if (st.r) {
      if (dist(x, y, st.x, st.y) < st.r * 0.82 + radius) return true;
    } else if (st.w && st.h) {
      const hw = st.w / 2;
      const hh = st.h / 2;
      const cx = clamp(x, st.x - hw, st.x + hw);
      const cy = clamp(y, st.y - hh, st.y + hh);
      if (dist(x, y, cx, cy) < radius) return true;
    }
  }
  for (const prop of props) {
    if (!prop.solid) continue;
    if (Math.abs(prop.x - x) > 70 || Math.abs(prop.y - y) > 70) continue;
    if (dist(x, y, prop.x, prop.y) < prop.r * prop.s + radius * 0.8) return true;
  }
  return false;
}

function moveActor(actor, dx, dy, radius, opts) {
  if (!collides(actor.x + dx, actor.y, radius, opts)) actor.x += dx;
  if (!collides(actor.x, actor.y + dy, radius, opts)) actor.y += dy;
}

// --- Quests ---------------------------------------------------------------------
function advanceQuest(stage, message) {
  state.questStage = stage;
  toast(message, 5.2);
  audio.quest();
  burst(state.player.x, state.player.y - 40, '#ffd968', 26, 170);
  refreshRoute(true);
  saveGame();
}

function refreshRoute(force = false) {
  const target = questTarget(state, state.shards);
  state.route = target
    ? routeTo(state.player.x, state.player.y, target.x, target.y)
    : [];
  if (force) state.routeTimer = 0;
}

// --- Interactions -----------------------------------------------------------------
function nearestInteract() {
  const p = state.player;
  if (p.riding) {
    const v = state.vehicles.find((veh) => veh.id === p.riding);
    return { kind: 'dismount', label: `Dismount ${v ? v.name : ''}`, vehicle: v };
  }
  let best = null;
  let bd = TUNING.interactRange;
  for (const npc of state.npcs) {
    const d = dist(p.x, p.y, npc.x, npc.y);
    if (d < bd) { bd = d; best = { kind: 'npc', label: `Talk to ${npc.name}`, npc }; }
  }
  for (const v of state.vehicles) {
    const d = dist(p.x, p.y, v.x, v.y);
    if (d < bd + 26) {
      bd = d;
      best = {
        kind: 'mount', vehicle: v,
        label: v.kind === 'horse' ? `Ride ${v.name}` : `Sail ${v.name}`,
      };
    }
  }
  for (const stone of state.lore) {
    const d = dist(p.x, p.y, stone.x, stone.y);
    if (d < bd) { bd = d; best = { kind: 'lore', label: 'Read the lore stone', stone }; }
  }
  const altar = landmark('shrine');
  if (state.questStage === 4 && dist(p.x, p.y, altar.x, altar.y) < 120) {
    return { kind: 'crown', label: 'Claim the Sunken Crown' };
  }
  for (const st of structures) {
    if (st.kind !== 'signpost') continue;
    const d = dist(p.x, p.y, st.x, st.y);
    if (d < bd) { bd = d; best = { kind: 'sign', label: `Read sign — ${st.name}`, sign: st }; }
  }
  return best;
}

function openDialogue(name, role, cloak, lines, onDone) {
  state.mode = 'dialogue';
  state.dialogue = { name, role, cloak, lines, index: 0, line: lines[0], more: lines.length > 1, onDone };
  audio.talk();
}

function talkTo(npc) {
  const stage = state.questStage;
  if (npc.id === 'mara' && stage === 0) {
    openDialogue(npc.name, npc.role, npc.cloak, [
      'You came. The Sunken Crown is waking, and the vale needs a road-walker.',
      'Gather the three Sun Shards — Windmill Hill, the Pinewatch tower, the Sunken Ruins. The gold route on your map follows the real roads.',
      'Then wake the Lighthouse of Dawn, cross Lantern Bridge, and face the Crown guardians. Bramble, my horse, is in the stable yard. She is yours.',
    ], () => advanceQuest(1, 'Chapter II — Gather the 3 Sun Shards'));
    return;
  }
  if (npc.id === 'ilya' && stage === 2) {
    openDialogue(npc.name, npc.role, npc.cloak, [
      'Three shards, still warm from the road. Stand back, hero — dawn is a direction, and tonight we point it at the shrine.',
      'The lamp wakes! Its beam holds the Crown road open. Cross Lantern Bridge, climb to the shrine, and mind the guardians — they bow before they strike.',
    ], () => {
      state.lighthouseLit = true;
      audio.bell();
      advanceQuest(3, 'Chapter IV — Defeat the 3 guardians of the Crown Shrine');
    });
    return;
  }
  if (npc.id === 'ilya' && stage === 1) {
    openDialogue(npc.name, npc.role, npc.cloak, [
      `You carry ${state.player.shards} of 3 Sun Shards. The lamp needs all three — windmill, watchtower, ruins.`,
      ...npc.lines.slice(1),
    ]);
    return;
  }
  openDialogue(npc.name, npc.role, npc.cloak, npc.lines);
}

function doInteract() {
  const hit = nearestInteract();
  if (!hit) return;
  const p = state.player;
  if (hit.kind === 'npc') talkTo(hit.npc);
  else if (hit.kind === 'mount') {
    p.riding = hit.vehicle.id;
    p.ridingName = hit.vehicle.name;
    hit.vehicle.rider = true;
    p.x = hit.vehicle.x;
    p.y = hit.vehicle.y;
    audio.mount();
    toast(hit.vehicle.kind === 'horse'
      ? 'Riding Bramble — SHIFT to gallop, E to dismount'
      : 'Sailing Noor’s boat — E to step ashore', 3.4);
  } else if (hit.kind === 'dismount') {
    const v = hit.vehicle;
    p.riding = null;
    p.ridingName = '';
    if (v) {
      v.rider = false;
      v.speedNow = 0;
      // Step off beside the vehicle, onto dry ground if we can
      const spots = [[54, 26], [-54, 26], [54, -26], [-54, -26], [0, 64], [0, -64]];
      for (const [ox, oy] of spots) {
        if (!collides(v.x + ox, v.y + oy, TUNING.playerRadius) && !groundIsWater(v.x + ox, v.y + oy)) {
          p.x = v.x + ox;
          p.y = v.y + oy;
          break;
        }
      }
    }
    audio.mount();
  } else if (hit.kind === 'lore') {
    const stone = hit.stone;
    if (!stone.read) {
      stone.read = true;
      state.loreRead++;
      gainXp(14);
      floater(stone.x, stone.y - 78, `Lore stone ${state.loreRead}/10`, '#a8e6f5');
      audio.pickup();
      saveGame();
    }
    openDialogue('Lore Stone', `${state.loreRead} of 10 read`, '#67727e', [stone.text]);
  } else if (hit.kind === 'sign') {
    const here = landmark(LANDMARKS.find((l) => l.name === hit.sign.name)?.id || 'village');
    const target = questTarget(state, state.shards);
    const lines = [`${hit.sign.name}. The roads of the vale meet here.`];
    if (target) {
      lines.push(`Your quest leads to ${target.label}, ${Math.round(dist(p.x, p.y, target.x, target.y) / 10)} m away. Follow the gold dashes on the map (M).`);
    }
    openDialogue('Signpost', here.name, '#8a623d', lines);
  } else if (hit.kind === 'crown') {
    state.questStage = 5;
    state.mode = 'victory';
    audio.victory();
    burst(p.x, p.y - 60, '#ffd968', 60, 260);
    burst(p.x, p.y - 60, '#ff8a94', 34, 200);
    saveGame();
  }
}

// --- Combat & rewards -------------------------------------------------------------
function gainXp(amount) {
  const p = state.player;
  p.xp += amount;
  while (p.xp >= p.xpNext) {
    p.xp -= p.xpNext;
    p.level++;
    p.xpNext = Math.round(p.xpNext * 1.55);
    p.maxHp = Math.min(12, p.maxHp + 1);
    p.hp = p.maxHp;
    toast(`Level ${p.level}! Your heart grows stronger.`, 3.6);
    audio.levelUp();
    burst(p.x, p.y - 44, '#a8e6f5', 34, 190);
  }
}

function damagePlayer(amount, fromX, fromY) {
  const p = state.player;
  if (p.hurtT > 0 || state.mode !== 'playing') return;
  p.hp -= amount;
  p.hurtT = 0.85;
  audio.hurt();
  burst(p.x, p.y - 30, '#e8505e', 12, 130);
  const a = Math.atan2(p.y - fromY, p.x - fromX);
  moveActor(p, Math.cos(a) * 34, Math.sin(a) * 34, TUNING.playerRadius);
  if (p.hp <= 0) {
    state.mode = 'dead';
    p.coins = Math.max(0, p.coins - 10);
    if (p.riding) {
      const v = state.vehicles.find((veh) => veh.id === p.riding);
      if (v) v.rider = false;
      p.riding = null;
      p.ridingName = '';
    }
  }
}

function swingSword() {
  const p = state.player;
  if (p.swingCd > 0 || p.riding) return;
  p.swingT = 0.22;
  p.swingCd = TUNING.swordCooldown;
  audio.swing();
  const damage = 1 + Math.floor(p.level / 3);
  for (const enemy of state.enemies) {
    if (enemy.dead) continue;
    const d = dist(p.x, p.y, enemy.x, enemy.y);
    if (d > TUNING.swordRange + ENEMY_TYPES[enemy.type].radius) continue;
    let diff = Math.atan2(enemy.y - p.y, enemy.x - p.x) - p.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > TUNING.swordArc / 2 + 0.35) continue;
    enemy.hp -= damage;
    enemy.hurtT = 0.28;
    enemy.state = 'chase';
    audio.hit();
    burst(enemy.x, enemy.y - 26, '#ffe9b0', 10, 140);
    const kb = enemy.type === 'guardian' ? 12 : 38;
    moveActor(enemy, Math.cos(p.angle) * kb, Math.sin(p.angle) * kb, ENEMY_TYPES[enemy.type].radius);
    if (enemy.hp <= 0) killEnemy(enemy);
  }
}

function killEnemy(enemy) {
  enemy.dead = true;
  enemy.respawnT = enemy.type === 'guardian' ? Infinity : 50;
  const def = ENEMY_TYPES[enemy.type];
  burst(enemy.x, enemy.y - 24, enemy.type === 'guardian' ? '#ffd968' : '#b8e6a8', 30, 200);
  floater(enemy.x, enemy.y - 74, `+${def.xp} XP`, '#a8e6f5');
  gainXp(def.xp);
  state.player.coins += def.coins;
  floater(enemy.x, enemy.y - 50, `+${def.coins} ◎`, '#ffd968');
  audio.pickup();
  if (enemy.type === 'guardian' && state.questStage === 3) {
    const shrineGuardians = state.enemies.filter(
      (e) => e.type === 'guardian' && dist(e.homeX, e.homeY, 2880, 620) < 320,
    );
    state.guardiansDefeated = shrineGuardians.filter((e) => e.dead).length;
    if (state.guardiansDefeated >= 3) {
      advanceQuest(4, 'Chapter V — Claim the Sunken Crown at the altar');
    } else {
      toast(`Guardian defeated — ${state.guardiansDefeated} of 3`, 3.6);
    }
  }
  saveGame();
}

// --- Update -------------------------------------------------------------------------
function updatePlayer(dt) {
  const p = state.player;
  const axis = input.axis();
  const sprinting = input.down('shift') && p.stamina > 1 && (axis.x || axis.y);
  p.swimming = !p.riding && groundIsWater(p.x, p.y);
  let speed = TUNING.walkSpeed;
  if (p.riding === 'horse') speed = sprinting ? TUNING.horseSpeed * 1.28 : TUNING.horseSpeed;
  else if (p.riding === 'boat') speed = sprinting ? TUNING.boatSpeed * 1.22 : TUNING.boatSpeed;
  else if (p.swimming) speed = TUNING.swimSpeed;
  else if (sprinting) speed = TUNING.sprintSpeed;
  if (!p.riding && distToRoad(p.x, p.y) < 30 && !p.swimming) speed *= 1.12; // roads are fast

  p.moving = !!(axis.x || axis.y);
  if (p.moving) {
    const targetAngle = Math.atan2(axis.y, axis.x);
    p.angle = angleLerp(p.angle, targetAngle, clamp(dt * 11, 0, 1));
    p.walkPhase += dt * (p.riding ? 9 : sprinting ? 13 : 9.5);
    const vehicle = state.vehicles.find((v) => v.id === p.riding);
    moveActor(p, axis.x * speed * dt, axis.y * speed * dt, TUNING.playerRadius, {
      vehicleKind: vehicle ? vehicle.kind : null,
    });
    if (vehicle) {
      vehicle.x = p.x;
      vehicle.y = p.y;
      vehicle.angle = p.angle;
      vehicle.speedNow = speed;
    }
    p.stepT -= dt;
    if (p.stepT <= 0) {
      p.stepT = p.riding ? 0.3 : sprinting ? 0.24 : 0.34;
      const biome = biomeAt(p.x, p.y);
      audio.step(p.swimming ? 'water' : biome === 'snow' ? 'snow' : 'ground');
      if (p.swimming || p.riding === 'boat') {
        burst(p.x, p.y + 8, 'rgba(191,234,242,0.9)', 3, 46);
      }
    }
  } else {
    const vehicle = state.vehicles.find((v) => v.id === p.riding);
    if (vehicle) vehicle.speedNow = 0;
  }
  if (sprinting && !p.riding) p.stamina = Math.max(0, p.stamina - dt * 26);
  else p.stamina = Math.min(p.maxStamina, p.stamina + dt * (p.moving ? 13 : 22));
  p.swingT = Math.max(0, p.swingT - dt);
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);

  // Pickups
  for (const pickup of state.pickups) {
    if (pickup.taken) continue;
    if (dist(p.x, p.y, pickup.x, pickup.y) > 40) continue;
    pickup.taken = true;
    if (pickup.kind === 'coin') {
      p.coins++;
      audio.coin();
      burst(pickup.x, pickup.y, '#ffd968', 6, 80);
    } else if (pickup.kind === 'heart') {
      p.hp = Math.min(p.maxHp, p.hp + 2);
      floater(p.x, p.y - 76, '+2 ♥', '#ff8a94');
      audio.pickup();
    } else if (pickup.kind === 'tonic') {
      p.tonics++;
      floater(p.x, p.y - 76, '+1 tonic (F)', '#7fe8c0');
      audio.pickup();
    }
  }
  // Sun Shards
  for (const shard of state.shards) {
    if (shard.taken || dist(p.x, p.y, shard.x, shard.y) > 58) continue;
    shard.taken = true;
    p.shards++;
    burst(shard.x, shard.y - 46, '#ffd968', 42, 240);
    gainXp(30);
    audio.quest();
    if (p.shards >= 3 && state.questStage === 1) {
      advanceQuest(2, 'Chapter III — Bring the shards to the Lighthouse of Dawn');
    } else {
      toast(`◆ Sun Shard gathered — ${p.shards} of 3 (${shard.place})`, 4.4);
      refreshRoute(true);
    }
    saveGame();
  }
  // Landmark discovery
  for (const l of LANDMARKS) {
    if (state.discovered.has(l.id)) continue;
    if (dist(p.x, p.y, l.x, l.y) < 270) {
      state.discovered.add(l.id);
      toast(`✦ Discovered ${l.name} (${state.discovered.size}/10)`, 3.8);
      gainXp(10);
      audio.pickup();
      saveGame();
    }
  }
}

function updateNPCs(dt) {
  const target = questTarget(state, state.shards);
  for (const npc of state.npcs) {
    npc.questMark = !!target && dist(npc.x, npc.y, target.x, target.y) < 90
      && (state.questStage === 0 || state.questStage === 2);
    if (state.mode === 'dialogue' && state.dialogue?.name === npc.name) {
      npc.moving = false;
      npc.angle = Math.atan2(state.player.y - npc.y, state.player.x - npc.x);
      continue;
    }
    npc.waitT -= dt;
    const d = dist(npc.x, npc.y, npc.tx, npc.ty);
    if (d < 12 || npc.waitT < -6) {
      npc.moving = false;
      if (npc.waitT <= 0) {
        npc.waitT = 2 + Math.random() * 3.5;
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * npc.wander;
        npc.tx = npc.home[0] + Math.cos(a) * r;
        npc.ty = npc.home[1] + Math.sin(a) * r;
      }
    } else {
      npc.moving = true;
      npc.angle = angleLerp(npc.angle, Math.atan2(npc.ty - npc.y, npc.tx - npc.x), clamp(dt * 6, 0, 1));
      npc.walkPhase += dt * 8;
      moveActor(npc, Math.cos(npc.angle) * 62 * dt, Math.sin(npc.angle) * 62 * dt, 15);
    }
  }
}

function updateEnemies(dt) {
  const p = state.player;
  for (const enemy of state.enemies) {
    if (enemy.dead) {
      if (enemy.respawnT !== Infinity) {
        enemy.respawnT -= dt;
        if (enemy.respawnT <= 0 && dist(p.x, p.y, enemy.homeX, enemy.homeY) > 520) {
          enemy.dead = false;
          enemy.hp = enemy.maxHp;
          enemy.x = enemy.homeX;
          enemy.y = enemy.homeY;
        }
      }
      continue;
    }
    const def = ENEMY_TYPES[enemy.type];
    enemy.hurtT = Math.max(0, enemy.hurtT - dt);
    enemy.attackT = Math.max(0, enemy.attackT - dt);
    const dPlayer = dist(enemy.x, enemy.y, p.x, p.y);
    const dHome = dist(enemy.x, enemy.y, enemy.homeX, enemy.homeY);
    if (enemy.state !== 'chase' && dPlayer < def.aggro && state.mode === 'playing') {
      enemy.state = 'chase';
    }
    if (enemy.state === 'chase' && (dPlayer > def.aggro * 1.9 || dHome > 620)) {
      enemy.state = 'return';
    }
    let tx = null;
    let ty = null;
    let speed = def.speed;
    if (enemy.state === 'chase') {
      tx = p.x; ty = p.y;
      if (dPlayer < def.radius + 34) {
        speed = 0;
        if (enemy.attackT <= 0 && state.mode === 'playing') {
          enemy.attackT = enemy.type === 'guardian' ? 1.15 : 0.9;
          damagePlayer(def.damage, enemy.x, enemy.y);
        }
      }
    } else if (enemy.state === 'return') {
      tx = enemy.homeX; ty = enemy.homeY;
      speed = def.speed * 0.8;
      if (dHome < 16) enemy.state = 'idle';
    } else {
      enemy.wanderT -= dt;
      if (enemy.wanderT <= 0) {
        enemy.wanderT = 2 + Math.random() * 3;
        enemy.wanderAngle = Math.random() * Math.PI * 2;
      }
      if (dHome < 130) {
        tx = enemy.x + Math.cos(enemy.wanderAngle || 0) * 60;
        ty = enemy.y + Math.sin(enemy.wanderAngle || 0) * 60;
        speed = def.speed * 0.32;
      } else {
        tx = enemy.homeX; ty = enemy.homeY;
        speed = def.speed * 0.5;
      }
    }
    if (tx !== null && speed > 0) {
      const a = Math.atan2(ty - enemy.y, tx - enemy.x);
      enemy.angle = angleLerp(enemy.angle, a, clamp(dt * 7, 0, 1));
      enemy.walkPhase = (enemy.walkPhase || 0) + dt * 9;
      const nx = enemy.x + Math.cos(a) * speed * dt;
      const ny = enemy.y + Math.sin(a) * speed * dt;
      if (!groundIsWater(nx, ny)) moveActor(enemy, nx - enemy.x, ny - enemy.y, def.radius * 0.8);
    }
  }
}

function updateAmbient(dt) {
  // Drifting petals, leaves and snow around the camera
  if (Math.random() < dt * 7) {
    const p = state.player;
    const biome = biomeAt(p.x, p.y);
    const color = biome === 'snow' ? '#ffffff'
      : biome === 'desert' ? '#e8cf96'
        : biome === 'forest' ? '#7fb86a' : '#f6c8d8';
    state.particles.push({
      x: state.cam.x + (Math.random() - 0.5) * view.w / state.cam.zoom,
      y: state.cam.y - view.h / state.cam.zoom / 2 - 20,
      vx: 22 + Math.random() * 30, vy: 34 + Math.random() * 30,
      life: 3.4, maxLife: 3.4, color, size: 2.4 + Math.random() * 2.6, ambient: true,
    });
  }
  for (const particle of state.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    if (!particle.ambient) particle.vy += 260 * dt;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);
  for (const floaterItem of state.floaters) {
    floaterItem.t -= dt;
    floaterItem.y -= dt * 42;
  }
  state.floaters = state.floaters.filter((f) => f.t > 0);
  if (state.toast) {
    state.toast.t -= dt;
    if (state.toast.t <= 0) state.toast = null;
  }
}

function nightFactor(hour) {
  // 0 at noon, 1 in deep night, smooth through dawn and dusk
  const sun = Math.sin(((hour - 6) / 12) * Math.PI);
  return clamp(1 - Math.max(0, sun) * 1.65, 0, 1);
}

function update(dt) {
  state.time += dt;
  audio.update(dt, state.mode === 'playing' || state.mode === 'title');
  updateAmbient(dt);

  if (input.wasPressed('n')) {
    toast(audio.toggleMute() ? 'Sound muted' : 'Sound on', 1.8);
  }

  if (state.mode === 'title') {
    // A slow aerial drift over the vale behind the title
    const t = state.time * 0.045;
    state.cam.x = 1800 + Math.cos(t) * 980;
    state.cam.y = 1300 + Math.sin(t * 1.3) * 560;
    state.cam.zoom = 0.62;
    updateNPCs(dt);
    const btn = state.titleButton;
    const clickedStart = btn && input.mouse.clicked
      && input.mouse.x >= btn.x && input.mouse.x <= btn.x + btn.w
      && input.mouse.y >= btn.y && input.mouse.y <= btn.y + btn.h;
    if (input.wasPressed('enter') || input.wasPressed('space') || clickedStart) {
      audio.unlock();
      if (hasSave) loadGame();
      state.mode = 'playing';
      state.cam.zoom = 1;
      state.cam.x = state.player.x;
      state.cam.y = state.player.y;
      refreshRoute(true);
      toast(stageOf(state).title + ' — ' + stageOf(state).task, 4.6);
    }
    return;
  }

  if (state.mode === 'dialogue') {
    updateNPCs(dt);
    if (input.wasPressed('e') || input.wasPressed('enter') || input.wasPressed('space') || input.mouse.clicked) {
      const d = state.dialogue;
      d.index++;
      if (d.index >= d.lines.length) {
        const onDone = d.onDone;
        state.dialogue = null;
        state.mode = 'playing';
        if (onDone) onDone();
      } else {
        d.line = d.lines[d.index];
        d.more = d.index < d.lines.length - 1;
        audio.talk();
      }
    }
    return;
  }

  if (state.mode === 'map' || state.mode === 'quests' || state.mode === 'pause') {
    const closeKey = state.mode === 'map' ? 'm' : state.mode === 'quests' ? 'q' : 'p';
    if (input.wasPressed(closeKey) || input.wasPressed('escape') || input.wasPressed('enter')) {
      state.mode = 'playing';
    }
    return;
  }

  if (state.mode === 'victory') {
    if (input.wasPressed('enter')) state.mode = 'playing';
    if (input.wasPressed('r')) {
      try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
      state = freshState();
      state.mode = 'playing';
      refreshRoute(true);
    }
    return;
  }

  if (state.mode === 'dead') {
    if (input.wasPressed('enter') || input.mouse.clicked) {
      const p = state.player;
      p.x = 650;
      p.y = 1840;
      p.hp = p.maxHp;
      p.hurtT = 1.2;
      state.mode = 'playing';
      state.cam.x = p.x;
      state.cam.y = p.y;
      toast('You wake at the Emberfall well. The road remains.', 3.6);
      saveGame();
    }
    return;
  }

  // Playing
  state.playSeconds += dt;
  state.hour = (state.hour + dt * 24 / TUNING.dayLengthSec) % 24;
  if (input.wasPressed('m')) { state.mode = 'map'; return; }
  if (input.wasPressed('q')) { state.mode = 'quests'; return; }
  if (input.wasPressed('p') || input.wasPressed('escape')) { state.mode = 'pause'; return; }
  if (input.wheelDelta) {
    state.cam.zoom = clamp(state.cam.zoom - input.wheelDelta * 0.09, 0.72, 1.4);
  }
  if (input.wasPressed('e')) doInteract();
  if (state.mode !== 'playing') return; // dialogue opened
  if (input.wasPressed('f')) {
    const p = state.player;
    if (p.tonics > 0 && p.hp < p.maxHp) {
      p.tonics--;
      p.hp = Math.min(p.maxHp, p.hp + 3);
      floater(p.x, p.y - 78, '+3 ♥ tonic', '#7fe8c0');
      audio.pickup();
    } else if (p.tonics <= 0) {
      toast('No tonics — Bram keeps some by the market fountain', 2.6);
    }
  }
  if (input.wasPressed('space')) swingSword();
  if (input.mouse.clicked) {
    const p = state.player;
    const worldMouseX = state.cam.x + (input.mouse.x - view.w / 2) / state.cam.zoom;
    const worldMouseY = state.cam.y + (input.mouse.y - view.h / 2) / state.cam.zoom;
    p.angle = Math.atan2(worldMouseY - p.y, worldMouseX - p.x);
    swingSword();
  }

  updatePlayer(dt);
  updateNPCs(dt);
  updateEnemies(dt);

  // Camera follows with a look-ahead toward the road ahead
  const p = state.player;
  const lookX = p.x + Math.cos(p.angle) * (p.moving ? 64 : 0);
  const lookY = p.y + Math.sin(p.angle) * (p.moving ? 44 : 0);
  const follow = clamp(dt * 4.6, 0, 1);
  state.cam.x += (lookX - state.cam.x) * follow;
  state.cam.y += (lookY - state.cam.y) * follow;
  const vw = view.w / state.cam.zoom;
  const vh = view.h / state.cam.zoom;
  state.cam.x = clamp(state.cam.x, vw / 2 - 120, WORLD.w - vw / 2 + 120);
  state.cam.y = clamp(state.cam.y, vh / 2 - 120, WORLD.h - vh / 2 + 120);

  state.routeTimer -= dt;
  if (state.routeTimer <= 0) {
    state.routeTimer = 0.6;
    refreshRoute();
  }
  state.saveTimer -= dt;
  if (state.saveTimer <= 0) {
    state.saveTimer = 6;
    saveGame();
  }
}

// --- Render ----------------------------------------------------------------------------
function render() {
  const cam = state.cam;
  const night = nightFactor(state.hour);
  drawGround(ctx, ground, cam, view);
  drawWaterLife(ctx, cam, view, state.time);

  // Gold route dashes on the road itself, leading the eye
  const target = questTarget(state, state.shards);
  if (state.mode !== 'title' && state.route.length > 1) {
    ctx.save();
    ctx.translate(view.w / 2, view.h / 2);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);
    ctx.strokeStyle = 'rgba(242,182,60,0.5)';
    ctx.lineWidth = 7;
    ctx.setLineDash([22, 26]);
    ctx.lineDashOffset = -(state.time * 60) % 48;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    state.route.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Depth-sorted world drawing
  const vw = view.w / cam.zoom;
  const vh = view.h / cam.zoom;
  const left = cam.x - vw / 2 - 340;
  const right = cam.x + vw / 2 + 340;
  const top = cam.y - vh / 2 - 420;
  const bottom = cam.y + vh / 2 + 220;
  const drawList = [];
  for (const prop of props) {
    if (prop.x < left || prop.x > right || prop.y < top || prop.y > bottom) continue;
    drawList.push({ y: prop.y, draw: () => drawProp(ctx, prop, state.time, night) });
  }
  for (const st of structures) {
    if (st.x < left - 200 || st.x > right + 200 || st.y < top - 200 || st.y > bottom + 200) continue;
    const sortY = st.kind === 'bridge' || st.kind === 'dock' || st.kind === 'stableYard' ? st.y - 400 : st.y + (st.h ? st.h / 2 : 30);
    drawList.push({ y: sortY, draw: () => drawStructure(ctx, st, state.time, night) });
  }
  for (const stone of state.lore) {
    if (stone.x < left || stone.x > right || stone.y < top || stone.y > bottom) continue;
    drawList.push({ y: stone.y, draw: () => drawLoreStone(ctx, stone, stone.read, state.time) });
  }
  for (const pickup of state.pickups) {
    if (pickup.taken || pickup.x < left || pickup.x > right || pickup.y < top || pickup.y > bottom) continue;
    drawList.push({ y: pickup.y - 30, draw: () => drawPickup(ctx, pickup, state.time) });
  }
  for (const shard of state.shards) {
    if (shard.taken) continue;
    drawList.push({ y: shard.y, draw: () => drawShard(ctx, shard, state.time) });
  }
  for (const vehicle of state.vehicles) {
    if (vehicle.rider) continue; // drawn with the player
    drawList.push({ y: vehicle.y, draw: () => drawVehicle(ctx, vehicle, state.time, false) });
  }
  for (const npc of state.npcs) {
    if (npc.x < left || npc.x > right || npc.y < top || npc.y > bottom) continue;
    drawList.push({ y: npc.y, draw: () => drawNPC(ctx, npc, state.time) });
  }
  for (const enemy of state.enemies) {
    if (enemy.dead || enemy.x < left || enemy.x > right || enemy.y < top || enemy.y > bottom) continue;
    drawList.push({ y: enemy.y, draw: () => drawEnemy(ctx, enemy, state.time) });
  }
  if (state.mode !== 'title') {
    const p = state.player;
    drawList.push({
      y: p.y + 1,
      draw: () => {
        if (p.riding) {
          const vehicle = state.vehicles.find((v) => v.id === p.riding);
          if (vehicle) drawVehicle(ctx, vehicle, state.time, true);
          ctx.save();
          ctx.translate(0, p.riding === 'horse' ? -34 : -16);
          drawPlayer(ctx, { ...p, x: p.x, y: p.y }, state.time);
          ctx.restore();
        } else if (p.swimming) {
          ctx.save();
          ctx.globalAlpha = 0.92;
          drawPlayer(ctx, p, state.time);
          ctx.restore();
          ctx.strokeStyle = 'rgba(191,234,242,0.85)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 2, 30 + Math.sin(state.time * 4) * 5, 12, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          drawPlayer(ctx, p, state.time);
        }
      },
    });
  }
  drawList.sort((a, b) => a.y - b.y);

  ctx.save();
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  for (const item of drawList) item.draw();
  // Quest beacon over the objective
  if (target && state.mode !== 'title' && state.questStage !== 1) {
    drawBeacon(ctx, target.x, target.y, state.time, target.label);
  }
  // Particles and floating text
  for (const particle of state.particles) {
    ctx.globalAlpha = clamp(particle.life / (particle.maxLife || 1), 0, 1);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = clamp(f.t, 0, 1);
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(24,36,44,0.7)';
    ctx.lineWidth = 3.4;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Lighthouse beam once lit, sweeping the coast
  if (state.lighthouseLit && state.mode !== 'title') {
    const lh = landmark('lighthouse');
    const origin = worldToScreen(cam, view, lh.x, lh.y - 246);
    const a = state.time * 0.32;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const dir of [a, a + Math.PI]) {
      const grad = ctx.createLinearGradient(origin.x, origin.y, origin.x + Math.cos(dir) * 620, origin.y + Math.sin(dir) * 620);
      grad.addColorStop(0, `rgba(255,230,160,${0.34 + night * 0.3})`);
      grad.addColorStop(1, 'rgba(255,230,160,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(origin.x + Math.cos(dir - 0.09) * 620, origin.y + Math.sin(dir - 0.09) * 620);
      ctx.lineTo(origin.x + Math.cos(dir + 0.09) * 620, origin.y + Math.sin(dir + 0.09) * 620);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Day / dusk / night grading
  if (night > 0.03) {
    ctx.fillStyle = `rgba(22,34,72,${night * 0.34})`;
    ctx.fillRect(0, 0, view.w, view.h);
    if (night > 0.45) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 90; i++) {
        const sx = (i * 173.3) % view.w;
        const sy = (i * 97.7) % (view.h * 0.5);
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 1.4 + i));
        ctx.globalAlpha = (night - 0.45) * tw;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }
  const dusk = clamp(1 - Math.abs(state.hour - 18.1) / 1.6, 0, 1)
    + clamp(1 - Math.abs(state.hour - 6.6) / 1.4, 0, 1);
  if (dusk > 0.03) {
    const grad = ctx.createLinearGradient(0, 0, 0, view.h);
    grad.addColorStop(0, `rgba(255,140,70,${dusk * 0.13})`);
    grad.addColorStop(1, `rgba(190,70,90,${dusk * 0.1})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  // Soft vignette
  const vig = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.52, view.w / 2, view.h / 2, view.h * 0.98);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(14,24,30,0.3)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, view.w, view.h);

  // --- Interface layers ---
  const info = {
    player: state.player,
    stage: stageOf(state),
    questStage: state.questStage,
    target,
    route: state.route,
    hour: state.hour,
    biomeName: BIOME_NAMES[biomeAt(state.player.x, state.player.y)],
    toast: state.toast,
    discovered: state.discovered,
    shards: state.shards,
    loreRead: state.loreRead,
    time: state.time,
    mouse: input.mouse,
    hasSave,
    muted: audio.muted,
    playSeconds: state.playSeconds,
    touchMode: input.touch.active,
    interactLabel: state.mode === 'playing' ? nearestInteract()?.label : null,
    targetOffscreen: false,
  };
  if (target) {
    const sp = worldToScreen(cam, view, target.x, target.y);
    info.targetOffscreen = sp.x < 40 || sp.x > view.w - 40 || sp.y < 130 || sp.y > view.h - 60;
  }
  if (state.mode === 'title') {
    drawTitle(ctx, view, info);
    state.titleButton = info.titleButton;
  } else {
    drawHud(ctx, view, info);
    if (state.mode === 'map') drawFullMap(ctx, view, info);
    else if (state.mode === 'quests') drawQuestLog(ctx, view, info);
    else if (state.mode === 'pause') drawPause(ctx, view, info);
    else if (state.mode === 'dialogue' && state.dialogue) drawDialogue(ctx, view, state.dialogue);
    else if (state.mode === 'victory') drawVictory(ctx, view, info);
    else if (state.mode === 'dead') drawDeath(ctx, view);
  }
}

// --- Boot ----------------------------------------------------------------------------
if (shotMode) stageShot(shotMode);
refreshRoute(true);

let last = performance.now();
let frames = 0;
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  render();
  input.endFrame();
  frames++;
  if (frames === 12) window.__valeReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for automated play-testing in a headless browser.
window.__vale = {
  get state() { return state; },
  stageShot,
  version: 'aurelia-vale-1.0.0',
};
