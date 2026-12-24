// Drawing the living vale: the hero, villagers, creatures, the horse
// and the boat, pickups and the quest beacon. All vector art, all
// animated from the game clock — no image assets anywhere.

import { PALETTE } from './config.js';

function shadow(ctx, rx, ry, alpha = 0.24) {
  ctx.fillStyle = `rgba(24,40,34,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(rx * 0.3, ry * 0.5, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function person(ctx, { cloak, skin, hair, walkPhase, moving, angle, scale = 1 }) {
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 3.4 : Math.sin(walkPhase * 0.4) * 0.8;
  const swing = moving ? Math.sin(walkPhase) * 9 : 0;
  ctx.save();
  ctx.scale(scale, scale);
  shadow(ctx, 17, 7);
  // Boots
  ctx.fillStyle = '#4a3524';
  ctx.beginPath(); ctx.ellipse(-7, 2 + swing * 0.55, 6, 4.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(7, 2 - swing * 0.55, 6, 4.4, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak body, leaning a touch into the walk
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-15, 2 - bob);
  ctx.quadraticCurveTo(-17, -30 - bob, -8, -40 - bob);
  ctx.lineTo(8, -40 - bob);
  ctx.quadraticCurveTo(17, -30 - bob, 15, 2 - bob);
  ctx.quadraticCurveTo(0, 8 - bob, -15, 2 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.moveTo(-15, 2 - bob);
  ctx.quadraticCurveTo(-17, -30 - bob, -8, -40 - bob);
  ctx.lineTo(-2, -40 - bob);
  ctx.quadraticCurveTo(-7, -18 - bob, -5, 4 - bob);
  ctx.closePath();
  ctx.fill();
  // Belt and satchel
  ctx.fillStyle = '#65452a';
  ctx.fillRect(-13, -18 - bob, 26, 5);
  ctx.fillStyle = '#a8845c';
  ctx.fillRect(7, -14 - bob, 11, 12);
  // Arms
  ctx.strokeStyle = cloak;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-13, -34 - bob);
  ctx.lineTo(-19, -16 - bob + swing * 0.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(13, -34 - bob);
  ctx.lineTo(19, -16 - bob - swing * 0.7);
  ctx.stroke();
  // Head, hair, and a face that looks where it walks
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -52 - bob, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -56 - bob, 13.4, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(0, -50 - bob, -13, -52 - bob);
  ctx.closePath();
  ctx.fill();
  const lookX = Math.cos(angle) * 3.4;
  const lookY = Math.sin(angle) * 2.2;
  ctx.fillStyle = '#22303c';
  ctx.beginPath(); ctx.arc(-4.6 + lookX, -51 - bob + lookY, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4.6 + lookX, -51 - bob + lookY, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  return bob;
}

export function drawPlayer(ctx, player, time) {
  ctx.save();
  ctx.translate(player.x, player.y);
  if (player.hurtT > 0 && Math.floor(time * 18) % 2 === 0) ctx.globalAlpha = 0.45;
  const bob = person(ctx, {
    cloak: '#1f8a8c', skin: '#e8b48c', hair: '#7a3b22',
    walkPhase: player.walkPhase, moving: player.moving, angle: player.angle,
  });
  // The hero's red scarf, streaming behind the run
  ctx.strokeStyle = '#d64550';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  const flutter = Math.sin(time * 7) * (player.moving ? 6 : 2);
  ctx.beginPath();
  ctx.moveTo(-Math.cos(player.angle) * 8, -42 - bob);
  ctx.quadraticCurveTo(
    -Math.cos(player.angle) * 30, -36 - bob + flutter,
    -Math.cos(player.angle) * 46, -26 - bob - flutter,
  );
  ctx.stroke();
  // Sword: sheathed at rest, a bright arc mid-swing
  if (player.swingT > 0) {
    const p = 1 - player.swingT / 0.22;
    const a = player.angle - 1.15 + p * 2.3;
    ctx.save();
    ctx.strokeStyle = 'rgba(220,245,255,0.75)';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.arc(0, -26, 56, player.angle - 1.15, a);
    ctx.stroke();
    ctx.translate(Math.cos(a) * 30, -26 + Math.sin(a) * 30);
    ctx.rotate(a);
    ctx.fillStyle = '#e8f2f8';
    ctx.beginPath();
    ctx.moveTo(0, -3.4); ctx.lineTo(44, 0); ctx.lineTo(0, 3.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2b63c';
    ctx.fillRect(-4, -7, 5, 14);
    ctx.restore();
  } else if (!player.riding) {
    ctx.save();
    ctx.translate(16, -22 - bob);
    ctx.rotate(0.7);
    ctx.fillStyle = '#c9d6de';
    ctx.fillRect(0, -2.4, 30, 4.8);
    ctx.fillStyle = '#f2b63c';
    ctx.fillRect(-3, -6, 4, 12);
    ctx.restore();
  }
  ctx.restore();
}

export function drawNPC(ctx, npc, time) {
  ctx.save();
  ctx.translate(npc.x, npc.y);
  person(ctx, {
    cloak: npc.cloak, skin: npc.skin, hair: npc.hair,
    walkPhase: npc.walkPhase, moving: npc.moving, angle: npc.angle,
  });
  // Name plate
  ctx.font = '600 13px system-ui, sans-serif';
  const w = ctx.measureText(npc.name).width + 16;
  ctx.fillStyle = 'rgba(24,36,44,0.72)';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -92, w, 20, 10);
  ctx.fill();
  ctx.fillStyle = '#f6ecd2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(npc.name, 0, -81);
  // A bobbing "!" when this villager holds the current quest
  if (npc.questMark) {
    const bobY = Math.sin(time * 3.4) * 4;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(0, -112 + bobY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3d10';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText('!', 0, -111 + bobY);
  }
  ctx.restore();
}

export function drawEnemy(ctx, enemy, time) {
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  if (enemy.hurtT > 0) ctx.translate((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
  const flash = enemy.hurtT > 0.08;
  if (enemy.type === 'slime') {
    const squash = 1 + Math.sin(time * 6 + enemy.seed * 20) * 0.14;
    shadow(ctx, 20, 8);
    ctx.scale(2 - squash > 1.14 ? 1.14 : 2 - squash, squash);
    ctx.fillStyle = flash ? '#ffffff' : '#5ec96e';
    ctx.beginPath();
    ctx.ellipse(0, -14, 21, 17, 0, Math.PI, 0);
    ctx.quadraticCurveTo(21, 2, 0, 2);
    ctx.quadraticCurveTo(-21, 2, -21, -14);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(-8, -24, 7, 4.6, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d4028';
    ctx.beginPath(); ctx.arc(-6, -15, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(6, -15, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (enemy.type === 'wolf') {
    shadow(ctx, 24, 9);
    ctx.scale(Math.cos(enemy.angle) < 0 ? -1 : 1, 1);
    const run = enemy.state === 'chase' ? Math.sin(time * 13 + enemy.seed * 9) * 7 : 0;
    ctx.strokeStyle = flash ? '#fff' : '#5d6a76';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, -12); ctx.lineTo(-18, 2 + run);
    ctx.moveTo(14, -12); ctx.lineTo(18, 2 - run);
    ctx.stroke();
    ctx.fillStyle = flash ? '#fff' : '#6e7c89';
    ctx.beginPath();
    ctx.ellipse(0, -20, 27, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(27, -27, 13, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#55636f';
    ctx.beginPath();
    ctx.moveTo(20, -36); ctx.lineTo(24, -48); ctx.lineTo(29, -36);
    ctx.moveTo(31, -36); ctx.lineTo(36, -47); ctx.lineTo(39, -34);
    ctx.fill();
    ctx.strokeStyle = flash ? '#fff' : '#55636f';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-26, -24);
    ctx.quadraticCurveTo(-42, -30 + run * 0.4, -46, -16);
    ctx.stroke();
    ctx.fillStyle = '#ffb03a';
    ctx.beginPath(); ctx.arc(31, -29, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#22303c';
    ctx.beginPath(); ctx.arc(39, -24, 3, 0, Math.PI * 2); ctx.fill();
  } else if (enemy.type === 'bandit') {
    person(ctx, {
      cloak: flash ? '#e8e8e8' : '#5a4a52', skin: '#c98a5e', hair: '#222222',
      walkPhase: enemy.walkPhase || 0, moving: enemy.state === 'chase', angle: enemy.angle,
    });
    ctx.fillStyle = '#d64550';
    ctx.fillRect(-13, -60, 26, 7);
    ctx.save();
    ctx.translate(18, -26);
    ctx.rotate(enemy.state === 'chase' ? Math.sin(time * 5) * 0.5 : 0.4);
    ctx.fillStyle = '#c9d6de';
    ctx.fillRect(0, -2, 26, 4);
    ctx.restore();
  } else if (enemy.type === 'frostWraith') {
    const hover = Math.sin(time * 2.6 + enemy.seed * 14) * 6;
    shadow(ctx, 18, 7, 0.16);
    ctx.translate(0, hover);
    ctx.fillStyle = flash ? '#ffffff' : 'rgba(190,228,245,0.92)';
    ctx.beginPath();
    ctx.moveTo(-17, 0);
    ctx.quadraticCurveTo(-19, -38, 0, -46);
    ctx.quadraticCurveTo(19, -38, 17, 0);
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(12 - i * 8, -10 - (i % 2) * 7, 6 - i * 8, 0);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1c4a66';
    ctx.beginPath(); ctx.arc(-6, -32, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(6, -32, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(140,210,240,0.9)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = time * 1.7 + i * 2.1 + enemy.seed * 8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 24, -22 + Math.sin(a) * 14);
      ctx.lineTo(Math.cos(a) * 30, -22 + Math.sin(a) * 18);
      ctx.stroke();
    }
  } else if (enemy.type === 'guardian') {
    shadow(ctx, 28, 11);
    const bob = enemy.state === 'chase' ? Math.abs(Math.sin(time * 7 + enemy.seed * 8)) * 3 : 0;
    ctx.translate(0, -bob);
    // Stone-and-gold armour, horned helm, tower shield, greatsword
    ctx.fillStyle = flash ? '#ffffff' : '#7c8794';
    ctx.beginPath();
    ctx.roundRect(-21, -52, 42, 54, 10);
    ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#98a4b0';
    ctx.beginPath();
    ctx.roundRect(-21, -52, 18, 54, 9);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(-21, -34, 42, 7);
    ctx.beginPath(); ctx.arc(0, -44, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#8d97a3';
    ctx.beginPath(); ctx.arc(0, -66, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-13, -74); ctx.quadraticCurveTo(-30, -82, -32, -64);
    ctx.moveTo(13, -74); ctx.quadraticCurveTo(30, -82, 32, -64);
    ctx.stroke();
    ctx.fillStyle = '#ffd968';
    ctx.beginPath(); ctx.arc(-6, -66, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(6, -66, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#5d6a76';
    ctx.beginPath();
    ctx.roundRect(-44, -48, 24, 52, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('♛', -32, -16);
    ctx.save();
    ctx.translate(24, -36);
    ctx.rotate(enemy.attackT > 0 ? -1.2 + (0.4 - enemy.attackT) * 4 : 0.5);
    ctx.fillStyle = '#e8f2f8';
    ctx.beginPath();
    ctx.moveTo(0, -4); ctx.lineTo(58, 0); ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(-4, -9, 5, 18);
    ctx.restore();
  }
  // Health bar once wounded
  if (enemy.hp < enemy.maxHp && enemy.hp > 0) {
    const w = enemy.type === 'guardian' ? 58 : 42;
    const yTop = enemy.type === 'guardian' ? -104 : -66;
    ctx.fillStyle = 'rgba(24,36,44,0.75)';
    ctx.beginPath(); ctx.roundRect(-w / 2, yTop, w, 8, 4); ctx.fill();
    ctx.fillStyle = '#d64550';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 1.5, yTop + 1.5, (w - 3) * Math.max(0, enemy.hp / enemy.maxHp), 5, 2.5);
    ctx.fill();
  }
  ctx.restore();
}

export function drawVehicle(ctx, vehicle, time, playerRiding) {
  ctx.save();
  ctx.translate(vehicle.x, vehicle.y);
  const flip = Math.cos(vehicle.angle) < 0 ? -1 : 1;
  if (vehicle.kind === 'horse') {
    shadow(ctx, 38, 13);
    ctx.scale(flip, 1);
    const gallop = playerRiding && vehicle.speedNow > 30
      ? Math.sin(time * 11) * 10 : Math.sin(time * 1.6) * 1.6;
    ctx.strokeStyle = '#6e4526';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-24, -16); ctx.lineTo(-30, 8 + gallop);
    ctx.moveTo(-14, -16); ctx.lineTo(-12, 8 - gallop);
    ctx.moveTo(22, -16); ctx.lineTo(28, 8 - gallop);
    ctx.moveTo(30, -16); ctx.lineTo(36, 8 + gallop);
    ctx.stroke();
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath();
    ctx.ellipse(0, -30, 42, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9c6a3e';
    ctx.beginPath();
    ctx.ellipse(-6, -36, 34, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    // Neck, head, mane, tail
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath();
    ctx.moveTo(30, -44); ctx.lineTo(56, -72); ctx.lineTo(72, -62); ctx.lineTo(46, -28);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(68, -64, 17, 10.5, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a2f1a';
    ctx.beginPath();
    ctx.moveTo(34, -50); ctx.lineTo(54, -78); ctx.lineTo(60, -70); ctx.lineTo(44, -40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4a2f1a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-42, -36);
    ctx.quadraticCurveTo(-58, -18 + gallop * 0.5, -54, 4);
    ctx.stroke();
    ctx.fillStyle = '#22303c';
    ctx.beginPath(); ctx.arc(64, -68, 3, 0, Math.PI * 2); ctx.fill();
    // Saddle blanket
    ctx.fillStyle = '#d64550';
    ctx.beginPath();
    ctx.roundRect(-18, -50, 36, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#f2b63c';
    ctx.fillRect(-18, -32, 36, 5);
    ctx.fillStyle = '#65452a';
    ctx.beginPath();
    ctx.roundRect(-12, -56, 24, 12, 5);
    ctx.fill();
  } else if (vehicle.kind === 'boat') {
    const bob = Math.sin(time * 1.8) * 3;
    ctx.translate(0, bob);
    ctx.fillStyle = 'rgba(20,70,90,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 16, 58, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(flip, 1);
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath();
    ctx.moveTo(-56, -8);
    ctx.quadraticCurveTo(-44, 18, 0, 20);
    ctx.quadraticCurveTo(48, 18, 62, -14);
    ctx.lineTo(48, -16);
    ctx.quadraticCurveTo(0, -4, -44, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a87444';
    ctx.beginPath();
    ctx.moveTo(-44, -14);
    ctx.quadraticCurveTo(0, -4, 48, -16);
    ctx.lineTo(42, -8);
    ctx.quadraticCurveTo(0, 2, -38, -7);
    ctx.closePath();
    ctx.fill();
    // Mast and striped sail
    ctx.strokeStyle = '#65452a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(2, -10); ctx.lineTo(2, -96);
    ctx.stroke();
    const billow = Math.sin(time * 2.2) * 5;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#fff6e0' : '#1f8a8c';
      ctx.beginPath();
      ctx.moveTo(5, -94 + i * 19);
      ctx.quadraticCurveTo(38 + billow, -86 + i * 19, 5, -76 + i * 19);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#d64550';
    ctx.beginPath();
    ctx.moveTo(2, -96); ctx.lineTo(28, -90 + billow * 0.4); ctx.lineTo(2, -84);
    ctx.closePath();
    ctx.fill();
    // Lantern at the stern
    ctx.fillStyle = '#ffd968';
    ctx.beginPath(); ctx.arc(-50, -22, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawPickup(ctx, pickup, time) {
  ctx.save();
  ctx.translate(pickup.x, pickup.y + Math.sin(time * 3 + pickup.seed * 20) * 3.4);
  if (pickup.kind === 'coin') {
    const spin = Math.abs(Math.cos(time * 3.4 + pickup.seed * 20));
    ctx.fillStyle = 'rgba(242,182,60,0.3)';
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2b63c';
    ctx.beginPath(); ctx.ellipse(0, 0, 4 + spin * 7, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd968';
    ctx.beginPath(); ctx.ellipse(0, 0, 2 + spin * 4.6, 7.6, 0, 0, Math.PI * 2); ctx.fill();
  } else if (pickup.kind === 'heart') {
    ctx.fillStyle = 'rgba(214,69,80,0.28)';
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d64550';
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.bezierCurveTo(-17, -2, -11, -15, 0, -7);
    ctx.bezierCurveTo(11, -15, 17, -2, 0, 11);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(-5, -6, 3.4, 0, Math.PI * 2); ctx.fill();
  } else if (pickup.kind === 'tonic') {
    ctx.fillStyle = 'rgba(90,200,160,0.3)';
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2f9c7a';
    ctx.beginPath(); ctx.roundRect(-8, -8, 16, 20, 6); ctx.fill();
    ctx.fillStyle = '#c9a86a';
    ctx.fillRect(-4, -15, 8, 8);
    ctx.fillStyle = '#eafff4';
    ctx.fillRect(-1.6, -4, 3.2, 11);
    ctx.fillRect(-5.4, 0, 10.8, 3.2);
  }
  ctx.restore();
}

export function drawShard(ctx, shard, time) {
  ctx.save();
  ctx.translate(shard.x, shard.y);
  // Beacon pillar so a shard reads from across the vale
  const beam = ctx.createLinearGradient(0, -340, 0, 0);
  beam.addColorStop(0, 'rgba(255,217,104,0)');
  beam.addColorStop(1, 'rgba(255,217,104,0.4)');
  ctx.fillStyle = beam;
  ctx.fillRect(-13, -340, 26, 340);
  const bob = Math.sin(time * 2.4) * 7;
  const glow = ctx.createRadialGradient(0, -46 + bob, 3, 0, -46 + bob, 64);
  glow.addColorStop(0, 'rgba(255,217,104,0.65)');
  glow.addColorStop(1, 'rgba(255,217,104,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, -46 + bob, 64, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd968';
  ctx.beginPath();
  ctx.moveTo(0, -84 + bob);
  ctx.lineTo(17, -46 + bob);
  ctx.lineTo(0, -10 + bob);
  ctx.lineTo(-17, -46 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.moveTo(0, -84 + bob);
  ctx.lineTo(17, -46 + bob);
  ctx.lineTo(0, -46 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawLoreStone(ctx, stone, read, time) {
  ctx.save();
  ctx.translate(stone.x, stone.y);
  shadow(ctx, 24, 9);
  ctx.fillStyle = '#9aa5ae';
  ctx.beginPath();
  ctx.roundRect(-17, -58, 34, 62, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.roundRect(-17, -58, 13, 62, 10);
  ctx.fill();
  ctx.strokeStyle = read ? 'rgba(120,140,150,0.7)' : `rgba(242,182,60,${0.65 + Math.sin(time * 2.6) * 0.3})`;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(0, -38, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-9, -18); ctx.lineTo(9, -18);
  ctx.moveTo(-9, -10); ctx.lineTo(5, -10);
  ctx.stroke();
  ctx.restore();
}

export function drawBeacon(ctx, x, y, time, label) {
  ctx.save();
  ctx.translate(x, y);
  const beam = ctx.createLinearGradient(0, -420, 0, 0);
  beam.addColorStop(0, 'rgba(255,217,104,0)');
  beam.addColorStop(1, 'rgba(255,217,104,0.34)');
  ctx.fillStyle = beam;
  ctx.fillRect(-17, -420, 34, 420);
  ctx.strokeStyle = `rgba(255,217,104,${0.75 + Math.sin(time * 3.2) * 0.25})`;
  ctx.lineWidth = 4;
  const ring = 44 + Math.sin(time * 3.2) * 8;
  ctx.beginPath();
  ctx.ellipse(0, 4, ring, ring * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Floating quest diamond
  const bob = Math.sin(time * 2.8) * 6;
  ctx.fillStyle = '#ffd968';
  ctx.beginPath();
  ctx.moveTo(0, -128 + bob);
  ctx.lineTo(15, -106 + bob);
  ctx.lineTo(0, -84 + bob);
  ctx.lineTo(-15, -106 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a5f14';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  if (label) {
    ctx.font = '700 15px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 22;
    ctx.fillStyle = 'rgba(24,36,44,0.78)';
    ctx.beginPath();
    ctx.roundRect(-w / 2, -162 + bob, w, 25, 12);
    ctx.fill();
    ctx.fillStyle = '#ffd968';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, -149 + bob);
  }
  ctx.restore();
}
