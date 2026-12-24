// Everything the player reads: hearts, stamina, the quest tracker,
// compass, minimap with the gold road-route, the full parchment map,
// title, dialogue, quest log, pause and victory panels.

import { WORLD, LANDMARKS, PALETTE, CONTROLS } from './config.js';
import { ROADS, LAKE, shoreX, biomeAt } from './world.js';
import { QUEST_STAGES, SIDE_GOALS } from './quests.js';
import { clamp } from './random.js';

function panel(ctx, x, y, w, h, r = 16, fill = 'rgba(22,34,42,0.78)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(243,229,195,0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function text(ctx, str, x, y, { size = 16, color = '#f6ecd2', weight = 600, align = 'left', font = 'system-ui, sans-serif' } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function heart(ctx, x, y, s, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = filled ? '#e8505e' : 'rgba(246,236,210,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.bezierCurveTo(-13, -2, -8, -12, 0, -5);
  ctx.bezierCurveTo(8, -12, 13, -2, 0, 8);
  ctx.fill();
  if (filled) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(-4, -5, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawHud(ctx, view, info) {
  const { player, stage, target, route, hour, biomeName, toast, interactLabel, discovered } = info;
  // --- Top-left: hero status ---
  panel(ctx, 16, 14, 252, 104);
  for (let i = 0; i < player.maxHp; i++) {
    heart(ctx, 42 + i * 27, 40, 1.15, i < Math.ceil(player.hp));
  }
  // Stamina bar
  ctx.fillStyle = 'rgba(246,236,210,0.2)';
  ctx.beginPath(); ctx.roundRect(30, 62, 196, 11, 6); ctx.fill();
  ctx.fillStyle = player.stamina < 22 ? '#e07b39' : '#5ec96e';
  ctx.beginPath();
  ctx.roundRect(30, 62, 196 * clamp(player.stamina / player.maxStamina, 0, 1), 11, 6);
  ctx.fill();
  // XP bar + level
  ctx.fillStyle = 'rgba(246,236,210,0.2)';
  ctx.beginPath(); ctx.roundRect(30, 82, 196, 8, 4); ctx.fill();
  ctx.fillStyle = '#7fd4e8';
  ctx.beginPath();
  ctx.roundRect(30, 82, 196 * clamp(player.xp / player.xpNext, 0, 1), 8, 4);
  ctx.fill();
  text(ctx, `Lv ${player.level}`, 240, 86, { size: 15, weight: 800, align: 'right', color: '#a8e6f5' });
  text(ctx, player.riding ? `Riding ${player.ridingName}` : biomeName, 30, 104, { size: 13.5, color: '#cfe3d8' });

  // --- Top-centre: quest tracker ---
  const qw = Math.min(560, view.w * 0.46);
  panel(ctx, view.w / 2 - qw / 2, 14, qw, 78);
  text(ctx, stage.title.toUpperCase(), view.w / 2, 36, { size: 13, weight: 800, align: 'center', color: PALETTE.goldBright });
  const distTxt = target
    ? `  ·  ${Math.round(Math.hypot(target.x - player.x, target.y - player.y) / 10)} m`
    : '';
  text(ctx, `◆ ${stage.task}${distTxt}`, view.w / 2, 62, { size: 17.5, weight: 700, align: 'center' });

  // Compass strip under the tracker
  const cw = 300;
  const cx = view.w / 2;
  panel(ctx, cx - cw / 2, 100, cw, 26, 13, 'rgba(22,34,42,0.55)');
  const heading = ((Math.atan2(Math.cos(player.angle), -Math.sin(player.angle)) * 180 / Math.PI) + 360) % 360;
  const dirs = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']];
  for (const [deg, label] of dirs) {
    let rel = ((deg - heading + 540) % 360) - 180;
    if (Math.abs(rel) > 82) continue;
    const x = cx + rel * 1.72;
    const alpha = 1 - Math.abs(rel) / 95;
    ctx.globalAlpha = alpha;
    text(ctx, label, x, 114, { size: label.length === 1 ? 15 : 12, weight: 800, align: 'center', color: label === 'N' ? '#ff8a94' : '#f6ecd2' });
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = PALETTE.goldBright;
  ctx.beginPath();
  ctx.moveTo(cx - 6, 100); ctx.lineTo(cx + 6, 100); ctx.lineTo(cx, 109);
  ctx.closePath();
  ctx.fill();

  // --- Top-right: minimap ---
  drawMinimap(ctx, view.w - 238, 14, 222, 168, info);

  // --- Bottom-left: controls reminder ---
  panel(ctx, 16, view.h - 66, 332, 52, 14, 'rgba(22,34,42,0.6)');
  text(ctx, 'WASD move · SHIFT sprint · SPACE sword', 30, view.h - 49, { size: 13.5 });
  text(ctx, 'E talk / mount · M map · Q quests · F tonic', 30, view.h - 29, { size: 13.5 });

  // --- Bottom-right: purse, shards, clock ---
  panel(ctx, view.w - 268, view.h - 66, 252, 52, 14, 'rgba(22,34,42,0.6)');
  const hh = Math.floor(hour);
  const mm = Math.floor((hour - hh) * 60);
  const clock = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const sunIcon = hour > 6.2 && hour < 19.4 ? '☀' : '☾';
  text(ctx, `◎ ${player.coins}   ◆ ${player.shards}/3 shards   ⚗ ${player.tonics}`, view.w - 252, view.h - 49, { size: 15, weight: 700 });
  text(ctx, `${sunIcon} ${clock} · ${discovered.size}/10 landmarks found`, view.w - 252, view.h - 29, { size: 13.5, color: '#cfe3d8' });

  // Objective edge arrow when the target is off-screen
  if (target && info.targetOffscreen) {
    const a = Math.atan2(target.y - player.y, target.x - player.x);
    const ex = clamp(view.w / 2 + Math.cos(a) * (view.w / 2 - 70), 56, view.w - 56);
    const ey = clamp(view.h / 2 + Math.sin(a) * (view.h / 2 - 70), 150, view.h - 90);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(a);
    ctx.fillStyle = PALETTE.goldBright;
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-12, -13); ctx.lineTo(-5, 0); ctx.lineTo(-12, 13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text(ctx, target.label, ex, ey + 28, { size: 13, weight: 700, align: 'center', color: PALETTE.goldBright });
  }

  // Interact prompt
  if (interactLabel) {
    ctx.font = '700 16px system-ui, sans-serif';
    const w = ctx.measureText(interactLabel).width + 54;
    panel(ctx, view.w / 2 - w / 2, view.h - 128, w, 40, 20, 'rgba(22,34,42,0.85)');
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.roundRect(view.w / 2 - w / 2 + 10, view.h - 120, 26, 24, 7); ctx.fill();
    text(ctx, 'E', view.w / 2 - w / 2 + 23, view.h - 107, { size: 15, weight: 800, align: 'center', color: '#5a3d10' });
    text(ctx, interactLabel, view.w / 2 - w / 2 + 46, view.h - 107, { size: 16, weight: 700 });
  }

  // Toast banner
  if (toast && toast.t > 0) {
    const alpha = clamp(Math.min(toast.t, 0.6) / 0.6, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.font = '700 19px system-ui, sans-serif';
    const w = Math.min(view.w - 80, ctx.measureText(toast.text).width + 56);
    panel(ctx, view.w / 2 - w / 2, 142, w, 46, 23, 'rgba(58,44,18,0.88)');
    text(ctx, toast.text, view.w / 2, 166, { size: 19, weight: 700, align: 'center', color: '#ffe9b0' });
    ctx.globalAlpha = 1;
  }

  if (info.touchMode) drawTouchButtons(ctx, view, info);
}

function drawTouchButtons(ctx, view, info) {
  const buttons = [
    ['E', view.w - 84, view.h - 190],
    ['⚔', view.w - 160, view.h - 140],
    ['M', view.w - 84, view.h - 270],
  ];
  for (const [label, x, y] of buttons) {
    ctx.fillStyle = 'rgba(22,34,42,0.55)';
    ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(243,229,195,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, label, x, y + 1, { size: 20, weight: 800, align: 'center' });
  }
  text(ctx, 'drag left side to move', 110, view.h - 120, { size: 13, align: 'center', color: 'rgba(246,236,210,0.8)' });
}

const MAP_BIOME_COLORS = {
  meadow: '#8fbf6a', forest: '#4e8a4c', snow: '#eef4f8', desert: '#ecd29a',
  beach: '#eed9a4', highland: '#9ab86c', water: '#3d9db8',
};

export function drawMapCanvas(ctx, x, y, w, h, info, { labels = false } = {}) {
  const sx = (wx) => x + (wx / WORLD.w) * w;
  const sy = (wy) => y + (wy / WORLD.h) * h;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, labels ? 18 : 12);
  ctx.clip();
  const cellW = w / 72;
  const cellH = h / 52;
  for (let j = 0; j < 52; j++) {
    for (let i = 0; i < 72; i++) {
      const wx = (i + 0.5) * WORLD.w / 72;
      const wy = (j + 0.5) * WORLD.h / 52;
      ctx.fillStyle = MAP_BIOME_COLORS[biomeAt(wx, wy)];
      ctx.fillRect(x + i * cellW, y + j * cellH, cellW + 1, cellH + 1);
    }
  }
  // Roads
  ctx.strokeStyle = 'rgba(146,112,64,0.9)';
  ctx.lineWidth = labels ? 3.4 : 2;
  ctx.lineJoin = 'round';
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([rx, ry], i) => (i === 0 ? ctx.moveTo(sx(rx), sy(ry)) : ctx.lineTo(sx(rx), sy(ry))));
    ctx.stroke();
  }
  // Gold quest route along the roads
  if (info.route && info.route.length > 1) {
    ctx.strokeStyle = '#f2b63c';
    ctx.lineWidth = labels ? 5 : 3.4;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -(info.time * 26) % 17;
    ctx.beginPath();
    info.route.forEach(([rx, ry], i) => (i === 0 ? ctx.moveTo(sx(rx), sy(ry)) : ctx.lineTo(sx(rx), sy(ry))));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Landmarks
  for (const l of LANDMARKS) {
    const found = info.discovered.has(l.id);
    ctx.fillStyle = found ? '#22303c' : 'rgba(34,48,60,0.45)';
    ctx.beginPath();
    ctx.arc(sx(l.x), sy(l.y), labels ? 13 : 8.5, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, found ? l.icon : '?', sx(l.x), sy(l.y) + 0.5, {
      size: labels ? 14 : 10, weight: 800, align: 'center', color: '#ffd968',
    });
    if (labels) {
      text(ctx, l.name, sx(l.x), sy(l.y) + 24, {
        size: 14.5, weight: 700, align: 'center', color: '#2c3a2e',
      });
    }
  }
  // Shards still waiting
  for (const s of info.shards) {
    if (s.taken) continue;
    ctx.fillStyle = '#ffd968';
    const px = sx(s.x);
    const py = sy(s.y) + Math.sin(info.time * 3) * 2;
    ctx.beginPath();
    ctx.moveTo(px, py - 9); ctx.lineTo(px + 6, py); ctx.lineTo(px, py + 9); ctx.lineTo(px - 6, py);
    ctx.closePath();
    ctx.fill();
  }
  // Target pulse
  if (info.target) {
    const r = (labels ? 17 : 12) + Math.sin(info.time * 4) * 3.4;
    ctx.strokeStyle = '#d64550';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx(info.target.x), sy(info.target.y), r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Player arrow
  const px = sx(info.player.x);
  const py = sy(info.player.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(info.player.angle);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#14666b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(labels ? 15 : 11, 0);
  ctx.lineTo(labels ? -10 : -8, labels ? -8.5 : -6.5);
  ctx.lineTo(labels ? -5 : -4, 0);
  ctx.lineTo(labels ? -10 : -8, labels ? 8.5 : 6.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(90,64,38,0.8)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, labels ? 18 : 12);
  ctx.stroke();
}

function drawMinimap(ctx, x, y, w, h, info) {
  panel(ctx, x - 8, y - 8, w + 16, h + 16, 18);
  drawMapCanvas(ctx, x, y, w, h, info);
  text(ctx, 'AURELIA VALE · M', x + w / 2, y + h + 22, { size: 11.5, weight: 800, align: 'center', color: '#cfe3d8' });
}

export function drawFullMap(ctx, view, info) {
  ctx.fillStyle = 'rgba(16,26,32,0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = Math.min(view.w - 90, (view.h - 150) * (WORLD.w / WORLD.h));
  const h = w * (WORLD.h / WORLD.w);
  const x = view.w / 2 - w / 2;
  const y = view.h / 2 - h / 2 + 16;
  panel(ctx, x - 22, y - 64, w + 44, h + 118, 22, 'rgba(243,229,195,0.96)');
  text(ctx, '✦  AURELIA VALE  ✦', view.w / 2, y - 38, {
    size: 30, weight: 800, align: 'center', color: '#4a3524', font: 'Georgia, serif',
  });
  drawMapCanvas(ctx, x, y, w, h, info, { labels: true });
  const stage = info.stage;
  text(ctx, `${stage.title} — ${stage.task}`, view.w / 2, y + h + 20, {
    size: 16.5, weight: 700, align: 'center', color: '#4a3524',
  });
  text(ctx, 'Gold dashes: your road route · red ring: objective · M / Esc to close', view.w / 2, y + h + 42, {
    size: 13.5, align: 'center', color: '#7a623d',
  });
}

export function drawTitle(ctx, view, info) {
  const grad = ctx.createLinearGradient(0, 0, 0, view.h);
  grad.addColorStop(0, 'rgba(18,32,52,0.42)');
  grad.addColorStop(0.55, 'rgba(18,32,52,0.12)');
  grad.addColorStop(1, 'rgba(18,32,52,0.62)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.w, view.h);
  const cx = view.w / 2;
  text(ctx, '✦  A N   O P E N   W O R L D   ✦', cx, view.h * 0.16, {
    size: 16, weight: 800, align: 'center', color: '#ffd968',
  });
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 5;
  text(ctx, 'AURELIA VALE', cx, view.h * 0.27, {
    size: Math.min(96, view.w * 0.085), weight: 800, align: 'center',
    color: '#fff6e0', font: 'Georgia, "Times New Roman", serif',
  });
  ctx.restore();
  text(ctx, '— The Sunken Crown —', cx, view.h * 0.27 + 58, {
    size: 27, weight: 600, align: 'center', color: '#ffe9b0', font: 'Georgia, serif',
  });
  text(ctx, 'Cross meadows, pine forest, snowfields and desert. Ride, sail,', cx, view.h * 0.27 + 102, {
    size: 18, align: 'center', color: '#f6ecd2',
  });
  text(ctx, 'gather the three Sun Shards, wake the Lighthouse of Dawn,', cx, view.h * 0.27 + 128, {
    size: 18, align: 'center', color: '#f6ecd2',
  });
  text(ctx, 'and claim the crown the guardians keep.', cx, view.h * 0.27 + 154, {
    size: 18, align: 'center', color: '#f6ecd2',
  });
  // Start button
  const bw = 320;
  const bh = 60;
  const bx = cx - bw / 2;
  const by = view.h * 0.72;
  const hover = info.mouse.x >= bx && info.mouse.x <= bx + bw && info.mouse.y >= by && info.mouse.y <= by + bh;
  ctx.fillStyle = hover ? '#ffc44d' : '#f2b63c';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 30); ctx.fill();
  ctx.strokeStyle = '#8a5f14';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  text(ctx, info.hasSave ? '▶  Continue the journey' : '▶  Begin the journey', cx, by + bh / 2 + 1, {
    size: 21, weight: 800, align: 'center', color: '#4a3208',
  });
  info.titleButton = { x: bx, y: by, w: bw, h: bh };
  text(ctx, 'or press ENTER', cx, by + bh + 26, { size: 14.5, align: 'center', color: '#e8dcc0' });
  text(ctx, 'WASD move · SHIFT sprint · SPACE sword · E talk & mount · M map · Q quests', cx, view.h - 34, {
    size: 15.5, weight: 700, align: 'center', color: '#f6ecd2',
  });
}

export function drawDialogue(ctx, view, dialogue) {
  const w = Math.min(760, view.w - 80);
  const x = view.w / 2 - w / 2;
  const y = view.h - 196;
  panel(ctx, x, y, w, 128, 18, 'rgba(24,36,44,0.92)');
  ctx.fillStyle = dialogue.cloak || PALETTE.gold;
  ctx.beginPath(); ctx.arc(x + 52, y + 58, 32, 0, Math.PI * 2); ctx.fill();
  text(ctx, dialogue.name[0], x + 52, y + 60, { size: 30, weight: 800, align: 'center', color: '#fff6e0', font: 'Georgia, serif' });
  text(ctx, dialogue.name, x + 102, y + 30, { size: 19, weight: 800, color: PALETTE.goldBright });
  text(ctx, dialogue.role || '', x + 102 + ctx.measureText(dialogue.name).width + 34, y + 31, { size: 13.5, color: '#a8c4b8' });
  // Word-wrap the line
  ctx.font = '500 17.5px system-ui, sans-serif';
  const words = dialogue.line.split(' ');
  const lines = [];
  let cur = '';
  for (const word of words) {
    if (ctx.measureText(`${cur} ${word}`).width > w - 140 && cur) { lines.push(cur); cur = word; }
    else cur = cur ? `${cur} ${word}` : word;
  }
  if (cur) lines.push(cur);
  lines.slice(0, 3).forEach((line, i) => {
    text(ctx, line, x + 102, y + 62 + i * 25, { size: 17.5, weight: 500 });
  });
  text(ctx, dialogue.more ? 'E / Click — next ▸' : 'E / Click — farewell', x + w - 18, y + 108, {
    size: 13.5, weight: 700, align: 'right', color: '#ffd968',
  });
}

export function drawQuestLog(ctx, view, info) {
  ctx.fillStyle = 'rgba(16,26,32,0.66)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = Math.min(680, view.w - 70);
  const h = Math.min(560, view.h - 70);
  const x = view.w / 2 - w / 2;
  const y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 20, 'rgba(243,229,195,0.97)');
  text(ctx, 'Quest Journal', view.w / 2, y + 42, {
    size: 30, weight: 800, align: 'center', color: '#4a3524', font: 'Georgia, serif',
  });
  let cy = y + 88;
  QUEST_STAGES.slice(0, 5).forEach((stage, i) => {
    const done = i < info.questStage;
    const current = i === info.questStage;
    ctx.globalAlpha = done ? 0.55 : 1;
    text(ctx, done ? '✓' : current ? '◆' : '◇', x + 42, cy, {
      size: 19, weight: 800, align: 'center', color: done ? '#2f7f4a' : current ? '#b8543f' : '#8a7a5c',
    });
    text(ctx, stage.title, x + 68, cy, {
      size: 17.5, weight: 800, color: current ? '#7a2e1d' : '#4a3524',
    });
    text(ctx, stage.task, x + 68, cy + 24, { size: 14.5, weight: 500, color: '#6b5636' });
    ctx.globalAlpha = 1;
    cy += 58;
  });
  cy += 8;
  text(ctx, 'Side goals — for those who wander', x + 42, cy, { size: 16, weight: 800, color: '#4a3524' });
  cy += 30;
  const progress = {
    lore: info.loreRead, coins: Math.min(info.player.coins, 60),
    landmarks: info.discovered.size, level: info.player.level,
  };
  for (const goal of SIDE_GOALS) {
    const value = progress[goal.id] ?? 0;
    text(ctx, `${value >= goal.total ? '✓' : '◇'}  ${goal.label}`, x + 42, cy, { size: 15, weight: 600, color: '#4a3524' });
    text(ctx, `${Math.min(value, goal.total)} / ${goal.total}`, x + w - 42, cy, {
      size: 15, weight: 800, align: 'right', color: '#7a623d',
    });
    cy += 27;
  }
  text(ctx, 'Q / Esc to close', view.w / 2, y + h - 26, { size: 13.5, align: 'center', color: '#8a7a5c' });
}

export function drawPause(ctx, view, info) {
  ctx.fillStyle = 'rgba(16,26,32,0.66)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = 460;
  const h = 470;
  const x = view.w / 2 - w / 2;
  const y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 20, 'rgba(243,229,195,0.97)');
  text(ctx, 'Paused', view.w / 2, y + 46, {
    size: 34, weight: 800, align: 'center', color: '#4a3524', font: 'Georgia, serif',
  });
  let cy = y + 96;
  for (const [key, action] of CONTROLS) {
    text(ctx, key, x + 44, cy, { size: 15.5, weight: 800, color: '#7a2e1d' });
    text(ctx, action, x + w - 44, cy, { size: 15.5, weight: 600, align: 'right', color: '#4a3524' });
    cy += 31;
  }
  text(ctx, `Sound: ${info.muted ? 'muted (N to unmute)' : 'on (N to mute)'}`, view.w / 2, cy + 12, {
    size: 14.5, align: 'center', color: '#6b5636',
  });
  text(ctx, 'P / Esc to resume · progress saves itself', view.w / 2, y + h - 28, {
    size: 13.5, align: 'center', color: '#8a7a5c',
  });
}

export function drawVictory(ctx, view, info) {
  const grad = ctx.createLinearGradient(0, 0, 0, view.h);
  grad.addColorStop(0, 'rgba(58,44,18,0.35)');
  grad.addColorStop(1, 'rgba(24,36,44,0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.w, view.h);
  const cx = view.w / 2;
  text(ctx, '♛', cx, view.h * 0.24, { size: 84, align: 'center', color: '#ffd968' });
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 18;
  text(ctx, 'THE SUNKEN CROWN IS YOURS', cx, view.h * 0.24 + 84, {
    size: Math.min(52, view.w * 0.052), weight: 800, align: 'center',
    color: '#fff6e0', font: 'Georgia, serif',
  });
  ctx.restore();
  const p = info.player;
  const mins = Math.floor(info.playSeconds / 60);
  const secs = Math.floor(info.playSeconds % 60);
  text(ctx, `Level ${p.level} · ${p.coins} sun coins · ${info.loreRead}/10 lore stones · ${info.discovered.size}/10 landmarks · ${mins}m ${secs}s`, cx, view.h * 0.24 + 132, {
    size: 18, weight: 700, align: 'center', color: '#ffe9b0',
  });
  text(ctx, 'The lighthouse burns, the guardians rest, and every road in the vale is open.', cx, view.h * 0.24 + 166, {
    size: 17, align: 'center', color: '#f6ecd2',
  });
  text(ctx, 'ENTER — keep wandering the vale      R — begin a new journey', cx, view.h * 0.72, {
    size: 18, weight: 800, align: 'center', color: '#ffd968',
  });
}

export function drawDeath(ctx, view) {
  ctx.fillStyle = 'rgba(40,16,20,0.62)';
  ctx.fillRect(0, 0, view.w, view.h);
  text(ctx, 'The vale catches you…', view.w / 2, view.h * 0.42, {
    size: 44, weight: 800, align: 'center', color: '#fff6e0', font: 'Georgia, serif',
  });
  text(ctx, 'You wake at the Emberfall well, a few coins lighter. The road remains.', view.w / 2, view.h * 0.42 + 52, {
    size: 17.5, align: 'center', color: '#f0d8d8',
  });
  text(ctx, 'ENTER — rise again', view.w / 2, view.h * 0.42 + 104, {
    size: 18, weight: 800, align: 'center', color: '#ffd968',
  });
}
