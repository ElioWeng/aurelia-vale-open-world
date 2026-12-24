// Rendering the vale: a pre-rendered terrain canvas (biomes, roads,
// shores) plus live-drawn structures and props, depth-sorted with the
// actors so the hero walks behind a lighthouse and in front of a fence.

import { WORLD, PALETTE } from './config.js';
import { biomeAt, isWater, ROADS, RIVER, LAKE, shoreX } from './world.js';
import { valueNoise, clamp } from './random.js';

const GROUND_SCALE = 0.5;

const BIOME_COLORS = {
  meadow: ['#7cb85a', '#74b052', '#86c164'],
  forest: ['#558c4c', '#4e8446', '#5f9854'],
  snow: ['#eef4f8', '#e4eef6', '#f6fafc'],
  desert: ['#ecd29a', '#e4c78c', '#f2dcab'],
  beach: ['#eed9a4', '#e6cd92', '#f4e3b2'],
  highland: ['#8fae62', '#84a258', '#9ab86c'],
  water: ['#3d9db8', '#3593ae', '#45a6c0'],
};

export function createGround() {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.w * GROUND_SCALE;
  canvas.height = WORLD.h * GROUND_SCALE;
  const g = canvas.getContext('2d');
  g.scale(GROUND_SCALE, GROUND_SCALE);
  const cell = 40;
  for (let y = 0; y < WORLD.h; y += cell) {
    for (let x = 0; x < WORLD.w; x += cell) {
      const biome = biomeAt(x + cell / 2, y + cell / 2);
      const colors = BIOME_COLORS[biome];
      const n = valueNoise(x, y, 260, 13);
      g.fillStyle = colors[n < 0.38 ? 0 : n < 0.68 ? 1 : 2];
      g.fillRect(x, y, cell + 1, cell + 1);
    }
  }
  // Soft biome blending: translucent noise blobs over the patchwork.
  for (let i = 0; i < 900; i++) {
    const x = valueNoise(i * 37, 11, 90, 71) * WORLD.w;
    const y = valueNoise(23, i * 53, 90, 97) * WORLD.h;
    if (isWater(x, y)) continue;
    g.fillStyle = i % 2 ? 'rgba(255,255,220,0.05)' : 'rgba(30,70,30,0.05)';
    g.beginPath();
    g.ellipse(x, y, 60 + (i % 7) * 22, 34 + (i % 5) * 16, i, 0, Math.PI * 2);
    g.fill();
  }
  // Deep water shading + foam edge on lake, river and sea.
  g.fillStyle = 'rgba(20,90,120,0.35)';
  g.beginPath();
  g.ellipse(LAKE.x, LAKE.y, LAKE.rx * 0.82, LAKE.ry * 0.82, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(shoreX(0) + 130, 0);
  for (let y = 0; y <= WORLD.h; y += 80) g.lineTo(shoreX(y) + 130, y);
  g.lineTo(WORLD.w, WORLD.h);
  g.lineTo(WORLD.w, 0);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(191,234,242,0.85)';
  g.lineWidth = 7;
  g.beginPath();
  g.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  for (let y = 0; y <= WORLD.h; y += 60) {
    const x = shoreX(y);
    if (y === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
  g.strokeStyle = 'rgba(191,234,242,0.5)';
  g.lineWidth = 5;
  g.beginPath();
  RIVER.forEach(([x, y], i) => (i === 0 ? g.moveTo(x - 46, y) : g.lineTo(x - 46, y)));
  g.stroke();
  g.beginPath();
  RIVER.forEach(([x, y], i) => (i === 0 ? g.moveTo(x + 46, y) : g.lineTo(x + 46, y)));
  g.stroke();
  // Roads: edge, surface, centre dashes worn by travellers.
  for (const road of ROADS) {
    for (const [width, color] of [[64, PALETTE.roadEdge], [52, PALETTE.road]]) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.beginPath();
      road.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      g.stroke();
    }
    g.strokeStyle = 'rgba(146,112,64,0.55)';
    g.lineWidth = 4;
    g.setLineDash([26, 30]);
    g.beginPath();
    road.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    g.stroke();
    g.setLineDash([]);
  }
  // Plaza discs under the village green and market fountain.
  for (const [x, y, r] of [[650, 1750, 150], [1520, 1680, 215], [2880, 620, 235], [1350, 2280, 200]]) {
    g.fillStyle = 'rgba(216,189,138,0.8)';
    g.beginPath();
    g.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(185,154,99,0.7)';
    g.lineWidth = 5;
    g.stroke();
  }
  // World edge: a soft vignette of wild hills so the border reads as
  // mountains, not a wall.
  const grad = g.createRadialGradient(WORLD.w / 2, WORLD.h / 2, WORLD.h * 0.42, WORLD.w / 2, WORLD.h / 2, WORLD.w * 0.62);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(38,58,66,0.4)');
  g.fillStyle = grad;
  g.fillRect(0, 0, WORLD.w, WORLD.h);
  return canvas;
}

export function drawGround(ctx, ground, cam, view) {
  const vw = view.w / cam.zoom;
  const vh = view.h / cam.zoom;
  const sx = clamp(cam.x - vw / 2, 0, WORLD.w - vw);
  const sy = clamp(cam.y - vh / 2, 0, WORLD.h - vh);
  ctx.fillStyle = '#2c5a68';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.drawImage(
    ground,
    sx * GROUND_SCALE, sy * GROUND_SCALE, vw * GROUND_SCALE, vh * GROUND_SCALE,
    (sx - (cam.x - vw / 2)) * cam.zoom, (sy - (cam.y - vh / 2)) * cam.zoom,
    view.w, view.h,
  );
}

export function worldToScreen(cam, view, x, y) {
  return {
    x: (x - cam.x) * cam.zoom + view.w / 2,
    y: (y - cam.y) * cam.zoom + view.h / 2,
  };
}

// Animated water sparkles and drifting cloud shadows, drawn live.
export function drawWaterLife(ctx, cam, view, time) {
  ctx.save();
  for (let i = 0; i < 70; i++) {
    const wx = ((i * 613.7 + Math.sin(time * 0.4 + i) * 26) % WORLD.w);
    const wy = ((i * 389.3 + time * 9) % WORLD.h);
    if (!isWater(wx, wy)) continue;
    const p = worldToScreen(cam, view, wx, wy);
    if (p.x < -40 || p.y < -20 || p.x > view.w + 40 || p.y > view.h + 20) continue;
    const tw = 0.35 + 0.3 * Math.sin(time * 2.2 + i * 1.7);
    ctx.strokeStyle = `rgba(220,248,255,${tw})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(p.x - 13 * cam.zoom, p.y);
    ctx.quadraticCurveTo(p.x, p.y - 5 * cam.zoom, p.x + 13 * cam.zoom, p.y);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const wx = ((i * 977 + time * 26) % (WORLD.w + 700)) - 350;
    const wy = 240 + i * 390 + Math.sin(time * 0.11 + i * 2) * 70;
    const p = worldToScreen(cam, view, wx, wy);
    const grad = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, 300 * cam.zoom);
    grad.addColorStop(0, 'rgba(30,50,60,0.13)');
    grad.addColorStop(1, 'rgba(30,50,60,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 320 * cam.zoom, 150 * cam.zoom, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function shadow(ctx, x, y, rx, ry, alpha = 0.22) {
  ctx.fillStyle = `rgba(24,40,34,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x + rx * 0.35, y + ry * 0.4, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function roofPrism(ctx, x, y, w, h, color) {
  // A pitched roof seen from the vale's high camera: two slopes + ridge.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 10, y - h * 0.18);
  ctx.lineTo(x, y - h * 0.78);
  ctx.lineTo(x + w / 2 + 10, y - h * 0.18);
  ctx.lineTo(x + w / 2, y + 6);
  ctx.lineTo(x - w / 2, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 10, y - h * 0.18);
  ctx.lineTo(x, y - h * 0.78);
  ctx.lineTo(x, y + 6);
  ctx.lineTo(x - w / 2, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,20,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - h * 0.78);
  ctx.lineTo(x, y + 6);
  ctx.stroke();
}

export function drawStructure(ctx, st, time, night) {
  const { x, y } = st;
  ctx.save();
  ctx.translate(x, y);
  if (st.kind === 'house') {
    shadow(ctx, 0, st.h / 2, st.w * 0.58, 20);
    ctx.fillStyle = PALETTE.wallCream;
    ctx.fillRect(-st.w / 2, -st.h * 0.18, st.w, st.h * 0.68);
    ctx.fillStyle = 'rgba(120,90,50,0.25)';
    ctx.fillRect(-st.w / 2, st.h * 0.34, st.w, st.h * 0.16);
    roofPrism(ctx, 0, 0, st.w, st.h, st.roof);
    ctx.fillStyle = PALETTE.woodDark;
    ctx.fillRect(-11, st.h * 0.08, 22, st.h * 0.42);
    ctx.fillStyle = night > 0.25 ? '#ffd968' : '#9fc6d8';
    ctx.fillRect(-st.w / 2 + 14, st.h * 0.02, 18, 18);
    ctx.fillRect(st.w / 2 - 32, st.h * 0.02, 18, 18);
    if (night > 0.25) {
      const glow = ctx.createRadialGradient(0, st.h * 0.1, 4, 0, st.h * 0.1, 80);
      glow.addColorStop(0, `rgba(255,200,90,${0.35 * night})`);
      glow.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, st.h * 0.1, 80, 0, Math.PI * 2);
      ctx.fill();
    }
    // Chimney smoke
    ctx.fillStyle = 'rgba(245,248,250,0.5)';
    for (let i = 0; i < 3; i++) {
      const t = (time * 0.24 + i / 3 + (x % 7) / 7) % 1;
      ctx.beginPath();
      ctx.arc(st.w * 0.28 + Math.sin(t * 9 + x) * 7, -st.h * 0.62 - t * 52, 6 + t * 13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7a6a58';
    ctx.fillRect(st.w * 0.28 - 7, -st.h * 0.68, 14, 22);
  } else if (st.kind === 'stall') {
    shadow(ctx, 0, st.h / 2, st.w * 0.55, 15);
    ctx.fillStyle = PALETTE.wood;
    ctx.fillRect(-st.w / 2, -6, st.w, st.h * 0.62);
    const goods = ['#d64550', '#f2b63c', '#79b657', '#8a5aa0', '#e07b39'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = goods[i % goods.length];
      ctx.beginPath();
      ctx.arc(-st.w / 2 + 14 + i * (st.w - 28) / 4, 8, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#fff6e0' : st.roof;
      ctx.beginPath();
      ctx.moveTo(-st.w / 2 - 8 + i * (st.w + 16) / 6, -8);
      ctx.lineTo(-st.w / 2 - 8 + (i + 0.5) * (st.w + 16) / 6, -st.h * 0.72);
      ctx.lineTo(-st.w / 2 - 8 + (i + 1) * (st.w + 16) / 6, -8);
      ctx.closePath();
      ctx.fill();
    }
  } else if (st.kind === 'well' || st.kind === 'fountain') {
    shadow(ctx, 0, 16, st.r + 8, 16);
    ctx.fillStyle = '#9aa5ae';
    ctx.beginPath();
    ctx.ellipse(0, 0, st.r, st.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d9db8';
    ctx.beginPath();
    ctx.ellipse(0, -3, st.r * 0.78, st.r * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,248,255,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -3, st.r * (0.4 + 0.12 * Math.sin(time * 2.4)), st.r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (st.kind === 'fountain') {
      ctx.fillStyle = '#c9c2b2';
      ctx.fillRect(-7, -58, 14, 52);
      ctx.fillStyle = 'rgba(191,234,242,0.9)';
      for (let i = 0; i < 7; i++) {
        const t = (time * 0.9 + i / 7) % 1;
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 30 * t, -58 + t * t * 46, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = PALETTE.woodDark;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-st.r, 0); ctx.lineTo(-st.r, -52);
      ctx.moveTo(st.r, 0); ctx.lineTo(st.r, -52);
      ctx.stroke();
      roofPrism(ctx, 0, -34, st.r * 2.1, 52, '#b8543f');
    }
  } else if (st.kind === 'windmill') {
    shadow(ctx, 0, 44, 66, 20);
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.moveTo(-42, 52); ctx.lineTo(-26, -118); ctx.lineTo(26, -118); ctx.lineTo(42, 52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(120,90,50,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, -118); ctx.lineTo(26, -118); ctx.lineTo(42, 52); ctx.lineTo(0, 52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8a5a3a';
    ctx.beginPath();
    ctx.moveTo(-34, -112); ctx.lineTo(0, -158); ctx.lineTo(34, -112);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.woodDark;
    ctx.fillRect(-11, 8, 22, 44);
    ctx.fillStyle = night > 0.25 ? '#ffd968' : '#9fc6d8';
    ctx.fillRect(-9, -84, 18, 20);
    // Turning sails
    ctx.save();
    ctx.translate(0, -104);
    ctx.rotate(time * 0.55);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#f6ecd2';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(13, -96); ctx.lineTo(40, -88); ctx.lineTo(9, -6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,64,38,0.6)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = '#65452a';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (st.kind === 'castle') {
    shadow(ctx, 0, st.h / 2, st.w * 0.56, 30);
    ctx.fillStyle = '#b9c0c9';
    ctx.fillRect(-st.w / 2, -st.h * 0.32, st.w, st.h * 0.82);
    ctx.fillStyle = '#a3adb8';
    for (let i = 0; i < 9; i++) ctx.fillRect(-st.w / 2 + i * st.w / 8 - 12, -st.h * 0.44, 24, 30);
    for (const sx of [-1, 1]) {
      ctx.fillStyle = '#c3cad2';
      ctx.fillRect(sx * st.w / 2 - 42, -st.h * 0.78, 84, st.h * 1.28);
      ctx.fillStyle = '#3f6d9e';
      ctx.beginPath();
      ctx.moveTo(sx * st.w / 2 - 52, -st.h * 0.74);
      ctx.lineTo(sx * st.w / 2, -st.h * 1.24);
      ctx.lineTo(sx * st.w / 2 + 52, -st.h * 0.74);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#eef4f8';
      ctx.beginPath();
      ctx.moveTo(sx * st.w / 2 - 18, -st.h * 1.02);
      ctx.lineTo(sx * st.w / 2, -st.h * 1.24);
      ctx.lineTo(sx * st.w / 2 + 18, -st.h * 1.02);
      ctx.closePath();
      ctx.fill();
      // Banner
      ctx.fillStyle = '#d64550';
      const wave = Math.sin(time * 3 + sx) * 4;
      ctx.beginPath();
      ctx.moveTo(sx * st.w / 2, -st.h * 1.24);
      ctx.lineTo(sx * st.w / 2 + 40, -st.h * 1.16 + wave);
      ctx.lineTo(sx * st.w / 2, -st.h * 1.06);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#4a3a2c';
    ctx.beginPath();
    ctx.moveTo(-34, st.h / 2);
    ctx.lineTo(-34, st.h * 0.08);
    ctx.quadraticCurveTo(0, -st.h * 0.12, 34, st.h * 0.08);
    ctx.lineTo(34, st.h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = night > 0.2 ? '#ffd968' : '#5d7484';
    for (const wx of [-110, -60, 60, 110]) ctx.fillRect(wx - 8, -st.h * 0.1, 16, 26);
  } else if (st.kind === 'lighthouse') {
    shadow(ctx, 0, 44, 62, 18);
    for (let i = 0; i < 5; i++) {
      const wBottom = 78 - i * 9;
      const wTop = 78 - (i + 1) * 9;
      const yBottom = 52 - i * 52;
      ctx.fillStyle = i % 2 ? '#f2ead8' : '#d64550';
      ctx.beginPath();
      ctx.moveTo(-wBottom / 2, yBottom);
      ctx.lineTo(-wTop / 2, yBottom - 52);
      ctx.lineTo(wTop / 2, yBottom - 52);
      ctx.lineTo(wBottom / 2, yBottom);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#33414e';
    ctx.fillRect(-30, -232, 60, 16);
    ctx.fillStyle = '#ffd968';
    ctx.fillRect(-20, -262, 40, 32);
    ctx.fillStyle = '#33414e';
    ctx.beginPath();
    ctx.moveTo(-28, -260); ctx.lineTo(0, -292); ctx.lineTo(28, -260);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4a3a2c';
    ctx.fillRect(-11, 14, 22, 38);
  } else if (st.kind === 'tower') {
    shadow(ctx, 0, 34, 48, 15);
    ctx.fillStyle = PALETTE.wood;
    ctx.fillRect(-30, -96, 60, 130);
    ctx.strokeStyle = PALETTE.woodDark;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-30, 30); ctx.lineTo(30, -60);
    ctx.moveTo(30, 30); ctx.lineTo(-30, -60);
    ctx.stroke();
    roofPrism(ctx, 0, -78, 84, 64, '#2e6b46');
  } else if (st.kind === 'bridge') {
    ctx.fillStyle = '#a8845c';
    ctx.fillRect(-st.w / 2, -st.h / 2, st.w, st.h);
    ctx.fillStyle = '#c09a6c';
    for (let i = 0; i < 12; i++) ctx.fillRect(-st.w / 2 + i * st.w / 12 + 2, -st.h / 2 + 4, st.w / 12 - 4, st.h - 8);
    ctx.fillStyle = PALETTE.woodDark;
    ctx.fillRect(-st.w / 2, -st.h / 2 - 8, st.w, 10);
    ctx.fillRect(-st.w / 2, st.h / 2 - 2, st.w, 10);
    for (const lx of [-st.w / 2 + 16, 0, st.w / 2 - 16]) {
      for (const ly of [-st.h / 2 - 12, st.h / 2 + 2]) {
        ctx.fillStyle = '#33414e';
        ctx.fillRect(lx - 3, ly - 26, 6, 28);
        ctx.fillStyle = '#ffd968';
        ctx.beginPath();
        ctx.arc(lx, ly - 32, 8, 0, Math.PI * 2);
        ctx.fill();
        if (night > 0.15) {
          const glow = ctx.createRadialGradient(lx, ly - 32, 2, lx, ly - 32, 70);
          glow.addColorStop(0, `rgba(255,205,90,${0.4 * night})`);
          glow.addColorStop(1, 'rgba(255,205,90,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(lx, ly - 32, 70, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (st.kind === 'dock') {
    ctx.fillStyle = '#a8845c';
    ctx.fillRect(-st.w / 2, -st.h / 2, st.w, st.h);
    ctx.strokeStyle = 'rgba(90,64,38,0.5)';
    ctx.lineWidth = 3;
    for (let i = 1; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(-st.w / 2 + i * st.w / 9, -st.h / 2);
      ctx.lineTo(-st.w / 2 + i * st.w / 9, st.h / 2);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.woodDark;
    for (const px of [-110, -40, 40, 110]) {
      ctx.beginPath();
      ctx.arc(px, st.h / 2 + 8, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (st.kind === 'pillar' || st.kind === 'standingStone') {
    shadow(ctx, 0, 12, 26, 10);
    ctx.fillStyle = st.kind === 'pillar' ? '#d8c9a4' : '#8d97a3';
    ctx.fillRect(-st.r * 0.72, -st.h, st.r * 1.44, st.h + 10);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-st.r * 0.72, -st.h, st.r * 0.5, st.h + 10);
    ctx.fillStyle = st.kind === 'pillar' ? '#c4b28a' : '#67727e';
    ctx.fillRect(-st.r * 0.9, -st.h - 10, st.r * 1.8, 12);
    if (st.kind === 'standingStone') {
      ctx.strokeStyle = 'rgba(242,182,60,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -st.h + 16);
      ctx.lineTo(0, -22);
      ctx.stroke();
    }
  } else if (st.kind === 'altar' || st.kind === 'crownAltar') {
    shadow(ctx, 0, 24, 62, 17);
    ctx.fillStyle = '#c9b98f';
    ctx.beginPath();
    ctx.ellipse(0, 8, 56, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2d2a8';
    ctx.beginPath();
    ctx.ellipse(0, -4, 44, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    if (st.kind === 'crownAltar') {
      // The Sunken Crown itself, hovering and turning.
      const bob = Math.sin(time * 1.8) * 6;
      const glow = ctx.createRadialGradient(0, -52 + bob, 4, 0, -52 + bob, 90);
      glow.addColorStop(0, 'rgba(255,217,104,0.55)');
      glow.addColorStop(1, 'rgba(255,217,104,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -52 + bob, 90, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2b63c';
      ctx.beginPath();
      ctx.moveTo(-30, -34 + bob);
      ctx.lineTo(-30, -66 + bob);
      ctx.lineTo(-15, -48 + bob);
      ctx.lineTo(0, -78 + bob);
      ctx.lineTo(15, -48 + bob);
      ctx.lineTo(30, -66 + bob);
      ctx.lineTo(30, -34 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d64550';
      ctx.beginPath(); ctx.arc(0, -44 + bob, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1f8a8c';
      ctx.beginPath(); ctx.arc(-18, -42 + bob, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(18, -42 + bob, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (st.kind === 'signpost') {
    ctx.fillStyle = PALETTE.woodDark;
    ctx.fillRect(-3, -44, 6, 48);
    ctx.fillStyle = '#c9a86a';
    ctx.beginPath();
    ctx.moveTo(-4, -46); ctx.lineTo(38, -40); ctx.lineTo(30, -30); ctx.lineTo(-4, -32);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(4, -28); ctx.lineTo(-34, -22); ctx.lineTo(-26, -13); ctx.lineTo(4, -15);
    ctx.closePath();
    ctx.fill();
  } else if (st.kind === 'stableYard') {
    ctx.strokeStyle = PALETTE.woodDark;
    ctx.lineWidth = 6;
    ctx.strokeRect(-st.w / 2, -st.h / 2, st.w, st.h);
    ctx.fillStyle = 'rgba(232,207,150,0.55)';
    ctx.fillRect(-st.w / 2, -st.h / 2, st.w, st.h);
    ctx.fillStyle = '#d9b978';
    for (const [hx, hy] of [[-50, 0], [30, -16], [58, 18]]) {
      ctx.beginPath();
      ctx.ellipse(hx, hy, 24, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawProp(ctx, prop, time, night) {
  const { x, y, s, seed } = prop;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const sway = Math.sin(time * 1.3 + seed * 17) * 2.2;
  if (prop.kind === 'pine' || prop.kind === 'snowPine') {
    shadow(ctx, 0, 8, 30, 11);
    ctx.fillStyle = '#5a3f28';
    ctx.fillRect(-5, -16, 10, 24);
    const tiers = prop.kind === 'snowPine'
      ? ['#2e6b5a', '#357a66', '#eef4f8']
      : ['#245c3a', '#2e6b46', '#3a7f52'];
    tiers.forEach((color, i) => {
      const w = 58 - i * 14;
      const top = -96 + i * 30;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + sway * (i + 1) * 0.4, top + 44);
      ctx.lineTo(sway * (i + 1) * 0.4, top);
      ctx.lineTo(w / 2 + sway * (i + 1) * 0.4, top + 44);
      ctx.closePath();
      ctx.fill();
    });
  } else if (prop.kind === 'oak') {
    shadow(ctx, 0, 10, 38, 13);
    ctx.fillStyle = '#6b4a2e';
    ctx.fillRect(-6, -30, 12, 38);
    const blobs = [[0, -62, 40], [-30, -44, 29], [30, -46, 31], [-12, -82, 28], [16, -80, 26]];
    const greens = ['#4e8a3c', '#5d9c46', '#6fae52', '#79b657', '#86c164'];
    blobs.forEach(([bx, by, r], i) => {
      ctx.fillStyle = greens[i % greens.length];
      ctx.beginPath();
      ctx.arc(bx + sway, by, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#d64550';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(Math.sin(seed * 40 + i * 2.4) * 34 + sway, -58 + Math.cos(seed * 31 + i * 1.9) * 24, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (prop.kind === 'palm') {
    shadow(ctx, 0, 8, 30, 10);
    ctx.strokeStyle = '#8a623d';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(10, -42, 22 + sway, -74);
    ctx.stroke();
    ctx.strokeStyle = '#3a9c52';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + seed;
      ctx.beginPath();
      ctx.moveTo(22 + sway, -74);
      ctx.quadraticCurveTo(
        22 + sway + Math.cos(a) * 34, -74 + Math.sin(a) * 16 - 14,
        22 + sway + Math.cos(a) * 56, -74 + Math.sin(a) * 26 + 12,
      );
      ctx.stroke();
    }
  } else if (prop.kind === 'rock') {
    shadow(ctx, 0, 8, 30, 11);
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(-28, 10); ctx.lineTo(-18, -20); ctx.lineTo(4, -32); ctx.lineTo(26, -12); ctx.lineTo(30, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(-18, -20); ctx.lineTo(4, -32); ctx.lineTo(10, -6); ctx.lineTo(-8, 4);
    ctx.closePath();
    ctx.fill();
  } else if (prop.kind === 'crystal') {
    shadow(ctx, 0, 8, 24, 9);
    for (const [dx, h, color] of [[-13, 40, '#7fd4e8'], [2, 58, '#a8e6f5'], [16, 34, '#5fb8d8']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(dx - 9, 10); ctx.lineTo(dx, -h); ctx.lineTo(dx + 9, 10);
      ctx.closePath();
      ctx.fill();
    }
  } else if (prop.kind === 'cactus') {
    shadow(ctx, 0, 8, 24, 9);
    ctx.fillStyle = '#3a8a52';
    ctx.beginPath();
    ctx.roundRect(-10, -58, 20, 66, 10);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-30, -40, 13, 30, 7);
    ctx.roundRect(18, -48, 13, 34, 7);
    ctx.fill();
    ctx.fillStyle = '#e87ba0';
    ctx.beginPath();
    ctx.arc(0, -60, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop.kind === 'flowers') {
    const colors = ['#e87ba0', '#ffd968', '#fff6e0', '#b48ce8', '#ff9a5c'];
    for (let i = 0; i < 9; i++) {
      const fx = Math.sin(seed * 90 + i * 2.7) * 30;
      const fy = Math.cos(seed * 70 + i * 3.1) * 16;
      ctx.fillStyle = colors[(i + Math.floor(seed * 5)) % colors.length];
      ctx.beginPath();
      ctx.arc(fx, fy, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (prop.kind === 'grass' || prop.kind === 'shrub' || prop.kind === 'reed') {
    const base = prop.kind === 'shrub' ? '#4e8a3c' : prop.kind === 'reed' ? '#5d9c6e' : '#6fae52';
    ctx.strokeStyle = base;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    const blades = prop.kind === 'shrub' ? 7 : 9;
    for (let i = 0; i < blades; i++) {
      const bx = (i - blades / 2) * 6;
      const h = (prop.kind === 'reed' ? 44 : 26) + ((seed * 37 + i * 13) % 14);
      ctx.beginPath();
      ctx.moveTo(bx, 6);
      ctx.quadraticCurveTo(bx + sway, -h * 0.6, bx + sway * 1.8 + (i - blades / 2) * 2, -h);
      ctx.stroke();
    }
    if (prop.kind === 'shrub') {
      ctx.fillStyle = '#d64550';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(Math.sin(seed * 50 + i * 2.2) * 20, -14 + Math.cos(seed * 40 + i) * 8, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (prop.kind === 'mushroom') {
    for (const [dx, r] of [[-12, 10], [6, 14], [20, 8]]) {
      ctx.fillStyle = '#f0e2c4';
      ctx.fillRect(dx - 3, -r * 0.7, 6, r * 0.9);
      ctx.fillStyle = '#c94f5e';
      ctx.beginPath();
      ctx.arc(dx, -r * 0.7, r, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#fff6e0';
      ctx.beginPath();
      ctx.arc(dx - r * 0.35, -r * 1.05, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (prop.kind === 'lily') {
    ctx.fillStyle = '#3a9c6e';
    ctx.beginPath();
    ctx.ellipse(0, Math.sin(time * 1.6 + seed * 20) * 2, 17, 11, seed * 3, 0.4, Math.PI * 2 - 0.4);
    ctx.fill();
    ctx.fillStyle = '#f2a8c4';
    ctx.beginPath();
    ctx.arc(4, -3, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop.kind === 'lamp') {
    ctx.fillStyle = '#33414e';
    ctx.fillRect(-3, -62, 6, 66);
    ctx.fillStyle = '#ffd968';
    ctx.beginPath();
    ctx.arc(0, -70, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#33414e';
    ctx.beginPath();
    ctx.moveTo(-13, -76); ctx.lineTo(0, -90); ctx.lineTo(13, -76);
    ctx.closePath();
    ctx.fill();
    if (night > 0.12) {
      const glow = ctx.createRadialGradient(0, -70, 2, 0, -70, 86);
      glow.addColorStop(0, `rgba(255,205,90,${0.42 * night})`);
      glow.addColorStop(1, 'rgba(255,205,90,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -70, 86, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (prop.kind === 'bones') {
    ctx.strokeStyle = '#f0e8d8';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(-18 + i * 12, 2, 17 - i * 2, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
  } else if (prop.kind === 'shell') {
    ctx.fillStyle = '#f6d8c8';
    ctx.beginPath();
    ctx.arc(0, 0, 9, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#e0a888';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(i * 4.4, -8);
      ctx.stroke();
    }
  } else if (prop.kind === 'snowman') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -8, 17, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -34, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e07b39';
    ctx.beginPath();
    ctx.moveTo(8, -34); ctx.lineTo(24, -31); ctx.lineTo(8, -29);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#22303c';
    ctx.beginPath(); ctx.arc(4, -38, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#65452a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, -16); ctx.lineTo(-32, -30);
    ctx.moveTo(14, -16); ctx.lineTo(32, -26);
    ctx.stroke();
  }
  ctx.restore();
}
