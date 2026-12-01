// NEON VOID — the rules. No DOM, no audio, no canvas in here: this module
// is pure game logic over a seeded RNG, so the same seed and the same
// inputs replay the exact same game. The browser loop and the headless
// simulation both drive it through createWorld / startGame / stepWorld.
//
// Scoring: a kill is worth its enemy score; it also drops one green shard
// worth 10 x combo. Kills without taking a hit raise the combo one step
// per 8 kills (up to x5); a hit resets the combo to x1. Clearing a wave
// pays 250 x the wave just cleared.

import { ARENA, TUNING, ENEMIES, waveComposition } from './config.js';
import { Rng } from './random.js';

export function createWorld(seed = 1) {
  const rng = new Rng(seed);
  const stars = [];
  for (let i = 0; i < 110; i++) {
    stars.push({
      x: rng.range(0, ARENA.width),
      y: rng.range(0, ARENA.height),
      r: rng.range(0.6, 2.2),
      tw: rng.range(0, Math.PI * 2),
    });
  }
  return {
    seed,
    rng,
    screen: 'title', // 'title' | 'playing' | 'gameover'
    time: 0,
    score: 0,
    lives: TUNING.lives,
    wave: 1,
    kills: 0,
    shards: 0,
    combo: 1,
    bestCombo: 1,
    killsSinceHit: 0,
    player: freshPlayer(),
    enemies: [],
    bullets: [],
    ebullets: [],
    shardDrops: [],
    pickups: [],
    spawnQueue: [],
    spawnTimer: 0,
    stars,
    events: [], // sound/event names produced by the last step
    finalStats: null, // filled when the game ends
  };
}

function freshPlayer() {
  return {
    x: ARENA.width / 2,
    y: ARENA.height / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    invuln: 0,
    shield: false,
    rapidUntil: -1,
    fireCooldown: 0,
  };
}

// (Re)start a run: fresh score, lives, wave 1 and a full spawn queue.
export function startGame(world) {
  world.screen = 'playing';
  world.time = 0;
  world.score = 0;
  world.lives = TUNING.lives;
  world.wave = 1;
  world.kills = 0;
  world.shards = 0;
  world.combo = 1;
  world.bestCombo = 1;
  world.killsSinceHit = 0;
  world.player = freshPlayer();
  world.enemies = [];
  world.bullets = [];
  world.ebullets = [];
  world.shardDrops = [];
  world.pickups = [];
  world.spawnQueue = buildSpawnQueue(world);
  world.spawnTimer = 0.4;
  world.events = [];
  world.finalStats = null;
}

function buildSpawnQueue(world) {
  const comp = waveComposition(world.wave);
  const queue = [];
  for (const [type, count] of Object.entries(comp)) {
    for (let i = 0; i < count; i++) queue.push(type);
  }
  // Shuffle with the seeded RNG so the order is fixed for a seed.
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(world.rng.float() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  return queue;
}

function spawnEnemy(world, type) {
  const def = ENEMIES[type];
  const edge = world.rng.int(0, 3);
  const m = TUNING.spawnEdgeMargin;
  let x, y;
  if (edge === 0) { x = world.rng.range(m, ARENA.width - m); y = m; }
  else if (edge === 1) { x = world.rng.range(m, ARENA.width - m); y = ARENA.height - m; }
  else if (edge === 2) { x = m; y = world.rng.range(m, ARENA.height - m); }
  else { x = ARENA.width - m; y = world.rng.range(m, ARENA.height - m); }
  world.enemies.push({
    type,
    x, y,
    vx: 0, vy: 0,
    hp: def.hp,
    radius: def.radius,
    angle: 0,
    phase: world.rng.range(0, Math.PI * 2),
    shootTimer: world.rng.range(1, def.shootInterval ?? 2),
  });
}

function dropShard(world, x, y) {
  const a = world.rng.range(0, Math.PI * 2);
  const sp = world.rng.range(30, 90);
  world.shardDrops.push({
    x, y,
    vx: Math.cos(a) * sp,
    vy: Math.sin(a) * sp,
    life: TUNING.shardLife,
  });
}

function dropPickup(world, x, y) {
  const kind = world.rng.pick(['shield', 'rapid', 'nova']);
  world.pickups.push({ kind, x, y, vx: 0, vy: 0, life: TUNING.pickupLife });
}

// Destroy an enemy: score, combo progress, shard and maybe a pickup.
// A splitter also bursts into mites. Options let Nova kills skip drops.
function killEnemy(world, index, { drops = true } = {}) {
  const enemy = world.enemies[index];
  if (!enemy) return;
  const def = ENEMIES[enemy.type];
  world.enemies.splice(index, 1);
  world.kills++;
  world.killsSinceHit++;
  if (world.killsSinceHit >= TUNING.comboKillsPerStep) {
    world.killsSinceHit = 0;
    world.combo = Math.min(TUNING.comboMax, world.combo + 1);
    world.bestCombo = Math.max(world.bestCombo, world.combo);
  }
  world.score += def.score;
  world.events.push('enemyDie');
  if (drops) {
    dropShard(world, enemy.x, enemy.y);
    if (world.rng.chance(TUNING.pickupDropChance)) dropPickup(world, enemy.x, enemy.y);
  }
  if (def.spawns) {
    for (let i = 0; i < def.spawnCount; i++) {
      const miteDef = ENEMIES[def.spawns];
      const a = world.rng.range(0, Math.PI * 2);
      world.enemies.push({
        type: def.spawns,
        x: enemy.x + Math.cos(a) * 24,
        y: enemy.y + Math.sin(a) * 24,
        vx: 0, vy: 0,
        hp: miteDef.hp,
        radius: miteDef.radius,
        angle: 0,
        phase: world.rng.range(0, Math.PI * 2),
        shootTimer: 0,
      });
    }
  }
}

// The Nova pickup: every enemy on screen is destroyed at once.
export function novaClear(world) {
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    killEnemy(world, i, { drops: false });
  }
  world.events.push('nova');
}

function applyPickup(world, pickup) {
  const p = world.player;
  if (pickup.kind === 'shield') p.shield = true;
  else if (pickup.kind === 'rapid') p.rapidUntil = world.time + TUNING.rapidDuration;
  else if (pickup.kind === 'nova') novaClear(world);
  world.events.push('pickup');
}

// A hit on the player: a shield absorbs it, otherwise a life is lost,
// the combo resets and the ship gets brief invulnerability.
export function damagePlayer(world) {
  const p = world.player;
  if (p.invuln > 0 || world.screen !== 'playing') return;
  if (p.shield) {
    p.shield = false;
    p.invuln = TUNING.invulnSeconds;
    world.events.push('shieldBreak');
    return;
  }
  world.lives--;
  world.combo = 1;
  world.killsSinceHit = 0;
  p.invuln = TUNING.invulnSeconds;
  world.events.push('hit');
  if (world.lives <= 0) {
    world.screen = 'gameover';
    world.finalStats = {
      score: world.score,
      wave: world.wave,
      kills: world.kills,
      shards: world.shards,
      bestCombo: world.bestCombo,
    };
    world.events.push('gameOver');
  }
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

// One fixed tick of the game. `input` is a plain snapshot
// { up, down, left, right, fire, aimX, aimY }.
export function stepWorld(world, dt, input) {
  world.events = [];
  if (world.screen !== 'playing') return;
  world.time += dt;
  const p = world.player;
  const t = TUNING;

  // --- player movement: inertia + drag, clamped to the arena ---
  let ax = 0;
  let ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  if (ax !== 0 || ay !== 0) {
    const len = Math.hypot(ax, ay);
    ax = (ax / len) * t.playerAccel;
    ay = (ay / len) * t.playerAccel;
  }
  p.vx += ax * dt;
  p.vy += ay * dt;
  const damp = Math.exp(-t.playerDrag * dt);
  p.vx *= damp;
  p.vy *= damp;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > t.playerMaxSpeed) {
    p.vx = (p.vx / speed) * t.playerMaxSpeed;
    p.vy = (p.vy / speed) * t.playerMaxSpeed;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (p.x < t.playerRadius) { p.x = t.playerRadius; p.vx = 0; }
  if (p.x > ARENA.width - t.playerRadius) { p.x = ARENA.width - t.playerRadius; p.vx = 0; }
  if (p.y < t.playerRadius) { p.y = t.playerRadius; p.vy = 0; }
  if (p.y > ARENA.height - t.playerRadius) { p.y = ARENA.height - t.playerRadius; p.vy = 0; }
  p.angle = Math.atan2(input.aimY - p.y, input.aimX - p.x);
  if (p.invuln > 0) p.invuln -= dt;

  // --- firing ---
  p.fireCooldown -= dt;
  const rapid = world.time < p.rapidUntil;
  if (input.fire && p.fireCooldown <= 0) {
    p.fireCooldown = rapid ? t.rapidFireInterval : t.fireInterval;
    world.bullets.push({
      x: p.x + Math.cos(p.angle) * (t.playerRadius + 6),
      y: p.y + Math.sin(p.angle) * (t.playerRadius + 6),
      vx: Math.cos(p.angle) * t.bulletSpeed,
      vy: Math.sin(p.angle) * t.bulletSpeed,
      life: t.bulletLife,
    });
    world.events.push('shoot');
  }

  // --- spawning ---
  if (world.spawnQueue.length > 0) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      world.spawnTimer = t.spawnInterval;
      spawnEnemy(world, world.spawnQueue.shift());
    }
  }

  // --- enemies: steer, move, shoot ---
  for (const e of world.enemies) {
    const def = ENEMIES[e.type];
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d;
    const ny = dy / d;
    e.phase += dt;
    let mx = nx;
    let my = ny;
    if (def.behaviour === 'weave') {
      const wob = Math.sin(e.phase * 3.2) * 0.9;
      mx = nx - ny * wob;
      my = ny + nx * wob;
      const ml = Math.hypot(mx, my) || 1;
      mx /= ml;
      my /= ml;
    } else if (def.behaviour === 'shoot') {
      // Spitters hold a ~260px range and shoot back.
      const want = d < 220 ? -1 : 1;
      mx = nx * want;
      my = ny * want;
      e.shootTimer -= dt;
      if (e.shootTimer <= 0 && d < 520) {
        e.shootTimer = def.shootInterval;
        world.ebullets.push({
          x: e.x,
          y: e.y,
          vx: nx * t.enemyBulletSpeed,
          vy: ny * t.enemyBulletSpeed,
          life: 3,
        });
      }
    }
    e.vx = mx * def.speed;
    e.vy = my * def.speed;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.angle = Math.atan2(e.vy, e.vx);
  }

  // --- player bullets ---
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    let dead = b.life <= 0 || b.x < -20 || b.x > ARENA.width + 20 || b.y < -20 || b.y > ARENA.height + 20;
    if (!dead) {
      for (let j = world.enemies.length - 1; j >= 0; j--) {
        const e = world.enemies[j];
        const rr = e.radius + t.bulletRadius;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          e.hp -= 1;
          dead = true;
          if (e.hp <= 0) killEnemy(world, j);
          break;
        }
      }
    }
    if (dead) world.bullets.splice(i, 1);
  }

  // --- enemy bullets ---
  for (let i = world.ebullets.length - 1; i >= 0; i--) {
    const b = world.ebullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    let dead = b.life <= 0 || b.x < -20 || b.x > ARENA.width + 20 || b.y < -20 || b.y > ARENA.height + 20;
    if (!dead && p.invuln <= 0) {
      const rr = t.playerRadius + t.enemyBulletRadius;
      if (dist2(b.x, b.y, p.x, p.y) < rr * rr) {
        dead = true;
        damagePlayer(world);
      }
    }
    if (dead) world.ebullets.splice(i, 1);
  }

  // --- enemy rams ---
  if (p.invuln <= 0) {
    for (let j = world.enemies.length - 1; j >= 0; j--) {
      const e = world.enemies[j];
      const rr = e.radius + t.playerRadius;
      if (dist2(e.x, e.y, p.x, p.y) < rr * rr) {
        killEnemy(world, j);
        damagePlayer(world);
        break;
      }
    }
  }

  // A hit can end the run mid-tick: freeze the score at the moment of
  // death so the final stats match the score on the game-over screen.
  if (world.screen !== 'playing') return;

  // --- shards: drift, magnet, collect ---
  for (let i = world.shardDrops.length - 1; i >= 0; i--) {
    const s = world.shardDrops[i];
    s.life -= dt;
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < t.shardMagnetRadius) {
      const pull = 900 * (1 - d / t.shardMagnetRadius) + 120;
      s.vx += (dx / d) * pull * dt;
      s.vy += (dy / d) * pull * dt;
    }
    s.vx *= Math.exp(-1.5 * dt);
    s.vy *= Math.exp(-1.5 * dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (d < t.shardCollectRadius) {
      world.score += t.shardValue * world.combo;
      world.shards++;
      world.events.push('shard');
      world.shardDrops.splice(i, 1);
      continue;
    }
    if (s.life <= 0) world.shardDrops.splice(i, 1);
  }

  // --- pickups ---
  for (let i = world.pickups.length - 1; i >= 0; i--) {
    const pk = world.pickups[i];
    pk.life -= dt;
    const rr = t.pickupRadius + t.playerRadius;
    if (dist2(pk.x, pk.y, p.x, p.y) < rr * rr) {
      applyPickup(world, pk);
      world.pickups.splice(i, 1);
      continue;
    }
    if (pk.life <= 0) world.pickups.splice(i, 1);
  }

  // --- wave clear: queue empty and field empty pays the bonus ---
  if (world.screen === 'playing' && world.spawnQueue.length === 0 && world.enemies.length === 0) {
    world.score += t.waveClearBonus * world.wave;
    world.wave++;
    world.spawnQueue = buildSpawnQueue(world);
    world.spawnTimer = 0.8;
    world.events.push('waveClear');
  }
}

// A one-line snapshot for tests, screenshots and the debug hook.
export function summary(world) {
  return {
    screen: world.screen,
    score: world.score,
    lives: world.lives,
    wave: world.wave,
    kills: world.kills,
    shards: world.shards,
    combo: world.combo,
    bestCombo: world.bestCombo,
    enemies: world.enemies.length,
    bullets: world.bullets.length,
    shardsOnField: world.shardDrops.length,
    pickups: world.pickups.length,
    player: { x: Math.round(world.player.x), y: Math.round(world.player.y) },
  };
}
