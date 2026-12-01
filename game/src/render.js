// NEON VOID — Canvas rendering: hand-drawn vector/neon art, no assets.
// draw(ctx, world) paints one frame: starfield, shards, pickups, enemies,
// bullets, the ship, the HUD, and the title / game-over screens.

import { ARENA, PALETTE, TUNING, ENEMIES } from './config.js';

function glow(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

function noGlow(ctx) {
  ctx.shadowBlur = 0;
}

// --- shapes ---------------------------------------------------------------

function drawShip(ctx, x, y, angle, color, scale = 1, flame = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  if (flame > 0) {
    ctx.beginPath();
    ctx.moveTo(-12, 5);
    ctx.lineTo(-12 - 10 - flame * 14, 0);
    ctx.lineTo(-12, -5);
    ctx.closePath();
    ctx.fillStyle = '#ff9f1c';
    glow(ctx, '#ff9f1c', 12);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, 10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, -10);
  ctx.closePath();
  ctx.fillStyle = color;
  glow(ctx, color, 14);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(4, 0, 4, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.playerCore;
  ctx.fill();
  ctx.restore();
  noGlow(ctx);
}

function drawEnemy(ctx, e) {
  const def = ENEMIES[e.type];
  const color = def.color;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  glow(ctx, color, 12);
  if (e.type === 'mite') {
    // Spiky drifter: an 8-point star.
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + e.phase * 0.6;
      const r = i % 2 === 0 ? e.radius : e.radius * 0.55;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (e.type === 'dart') {
    ctx.rotate(e.angle);
    ctx.beginPath();
    ctx.moveTo(e.radius + 4, 0);
    ctx.lineTo(-e.radius, e.radius * 0.8);
    ctx.lineTo(-e.radius * 0.4, 0);
    ctx.lineTo(-e.radius, -e.radius * 0.8);
    ctx.closePath();
    ctx.fill();
  } else if (e.type === 'splitter') {
    // Hexagon with a pulsing core: it splits when it dies.
    ctx.rotate(e.phase * 0.4);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * e.radius;
      const py = Math.sin(a) * e.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.35 + Math.sin(e.phase * 4) * 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'spitter') {
    // Diamond with a barrel aimed at the player.
    ctx.rotate(e.angle);
    ctx.beginPath();
    ctx.moveTo(e.radius, 0);
    ctx.lineTo(0, e.radius * 0.8);
    ctx.lineTo(-e.radius, 0);
    ctx.lineTo(0, -e.radius * 0.8);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(e.radius + 6, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Damage flash: a splitter/darter/spitter at 1 hp shows a white ring.
  if (e.hp === 1 && def.hp > 1) {
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
  noGlow(ctx);
}

function drawShard(ctx, s, time) {
  const pulse = 0.7 + Math.sin(time * 6 + s.x) * 0.3;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(time * 2 + s.y);
  ctx.fillStyle = PALETTE.shard;
  glow(ctx, PALETTE.shard, 10);
  ctx.globalAlpha = pulse;
  ctx.fillRect(-4, -4, 8, 8);
  ctx.restore();
  ctx.globalAlpha = 1;
  noGlow(ctx);
}

function drawPickup(ctx, pk, time) {
  const bob = Math.sin(time * 3 + pk.x) * 3;
  const colors = { shield: PALETTE.shield, rapid: PALETTE.rapid, nova: PALETTE.nova };
  const labels = { shield: 'S', rapid: 'R', nova: 'N' };
  const color = colors[pk.kind];
  ctx.save();
  ctx.translate(pk.x, pk.y + bob);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  glow(ctx, color, 14);
  ctx.beginPath();
  ctx.arc(0, 0, TUNING.pickupRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labels[pk.kind], 0, 1);
  ctx.restore();
  noGlow(ctx);
}

// --- screens --------------------------------------------------------------

function drawBackground(ctx, world) {
  const g = ctx.createRadialGradient(640, 360, 80, 640, 360, 900);
  g.addColorStop(0, '#0a0d24');
  g.addColorStop(1, PALETTE.background);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  // Faint grid.
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= ARENA.width; x += 80) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ARENA.height);
  }
  for (let y = 0; y <= ARENA.height; y += 80) {
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA.width, y);
  }
  ctx.stroke();
  // Stars.
  for (const s of world.stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(world.time * 0.7 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, world) {
  const p = world.player;
  ctx.textBaseline = 'alphabetic';
  // Lives as ship icons, top-left.
  for (let i = 0; i < world.lives; i++) {
    drawShip(ctx, 30 + i * 34, 34, -Math.PI / 2, PALETTE.player, 0.7, 0);
  }
  if (p.shield) {
    ctx.save();
    ctx.strokeStyle = PALETTE.shield;
    ctx.lineWidth = 2;
    glow(ctx, PALETTE.shield, 10);
    ctx.beginPath();
    ctx.arc(30 + world.lives * 34 + 8, 34, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    noGlow(ctx);
  }
  // Score, top centre.
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(world.score).padStart(6, '0'), ARENA.width / 2, 44);
  // Combo meter under the score.
  const comboFrac = world.killsSinceHit / TUNING.comboKillsPerStep;
  ctx.font = 'bold 16px monospace';
  ctx.fillStyle = world.combo > 1 ? PALETTE.shard : PALETTE.hudDim;
  ctx.fillText(`COMBO x${world.combo}`, ARENA.width / 2, 68);
  ctx.fillStyle = '#16203d';
  ctx.fillRect(ARENA.width / 2 - 60, 76, 120, 6);
  ctx.fillStyle = PALETTE.shard;
  ctx.fillRect(ARENA.width / 2 - 60, 76, 120 * comboFrac, 6);
  // Wave, top-right.
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`WAVE ${world.wave}`, ARENA.width - 28, 40);
  // Rapid timer.
  if (world.time < p.rapidUntil) {
    ctx.fillStyle = PALETTE.rapid;
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`RAPID ${Math.ceil(p.rapidUntil - world.time)}s`, ARENA.width - 28, 64);
  }
  // Shards banked, bottom-left.
  ctx.fillStyle = PALETTE.shard;
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`◆ ${world.shards} shards`, 24, ARENA.height - 22);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.textAlign = 'right';
  ctx.fillText(`${world.kills} kills`, ARENA.width - 24, ARENA.height - 22);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(5, 6, 15, 0.72)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.title;
  ctx.font = 'bold 96px monospace';
  glow(ctx, PALETTE.title, 28);
  ctx.fillText('NEON VOID', ARENA.width / 2, 250);
  noGlow(ctx);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '20px monospace';
  ctx.fillText('You are the last salvage ship in a dead starfield.', ARENA.width / 2, 300);
  ctx.fillText('Blast the swarm. Bank the shards. Do not get hit.', ARENA.width / 2, 332);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '17px monospace';
  ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      HOLD CLICK / SPACE — fire', ARENA.width / 2, 400);
  ctx.fillText('Shield absorbs a hit  ·  Rapid doubles fire  ·  Nova clears the screen', ARENA.width / 2, 428);
  ctx.fillText('8 kills without a hit raises your combo — up to x5', ARENA.width / 2, 456);
  if (Math.sin(world.time * 3) > -0.2) {
    ctx.fillStyle = PALETTE.shard;
    ctx.font = 'bold 24px monospace';
    ctx.fillText('— PRESS ENTER TO LAUNCH —', ARENA.width / 2, 540);
  }
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(5, 6, 15, 0.78)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  const s = world.finalStats ?? {
    score: world.score, wave: world.wave, kills: world.kills,
    shards: world.shards, bestCombo: world.bestCombo,
  };
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = 'bold 64px monospace';
  glow(ctx, PALETTE.danger, 24);
  ctx.fillText('SIGNAL LOST', ARENA.width / 2, 210);
  noGlow(ctx);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 30px monospace';
  ctx.fillText(`FINAL SCORE  ${s.score}`, ARENA.width / 2, 290);
  ctx.font = '20px monospace';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(`Waves cleared  ${Math.max(0, s.wave - 1)}      Kills  ${s.kills}`, ARENA.width / 2, 340);
  ctx.fillText(`Shards banked  ${s.shards}      Best combo  x${s.bestCombo}`, ARENA.width / 2, 372);
  if (Math.sin(world.time * 3) > -0.2) {
    ctx.fillStyle = PALETTE.shard;
    ctx.font = 'bold 24px monospace';
    ctx.fillText('— PRESS R TO FLY AGAIN —', ARENA.width / 2, 460);
  }
}

// --- the frame ------------------------------------------------------------

export function draw(ctx, world) {
  drawBackground(ctx, world);
  if (world.screen === 'title') {
    // A few drifters behind the title so it is not an empty void.
    for (const e of world.enemies) drawEnemy(ctx, e);
    drawTitle(ctx, world);
    return;
  }
  for (const s of world.shardDrops) drawShard(ctx, s, world.time);
  for (const pk of world.pickups) drawPickup(ctx, pk, world.time);
  for (const e of world.enemies) drawEnemy(ctx, e);
  // Player bullets.
  ctx.fillStyle = PALETTE.bullet;
  glow(ctx, PALETTE.bullet, 8);
  for (const b of world.bullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, TUNING.bulletRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  noGlow(ctx);
  // Enemy bullets.
  ctx.fillStyle = PALETTE.enemyBullet;
  glow(ctx, PALETTE.enemyBullet, 8);
  for (const b of world.ebullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, TUNING.enemyBulletRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  noGlow(ctx);
  // The ship (blinking while invulnerable).
  const p = world.player;
  if (world.screen === 'playing' && (p.invuln <= 0 || Math.sin(world.time * 18) > 0)) {
    const speed = Math.hypot(p.vx, p.vy);
    drawShip(ctx, p.x, p.y, p.angle, PALETTE.player, 1, speed / TUNING.playerMaxSpeed);
    if (p.shield) {
      ctx.save();
      ctx.strokeStyle = PALETTE.shield;
      ctx.lineWidth = 2;
      glow(ctx, PALETTE.shield, 12);
      ctx.beginPath();
      ctx.arc(p.x, p.y, TUNING.playerRadius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      noGlow(ctx);
    }
  }
  drawHud(ctx, world);
  if (world.screen === 'gameover') drawGameOver(ctx, world);
}
