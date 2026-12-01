// NEON VOID — deterministic ?shot= scenes and the autopilot that plays them.
// Each scene is built by running the real rules with a fixed seed, so a
// screenshot is reproducible: same seed, same frame. The autopilot flies
// by the same input snapshot a human produces — it steers, aims and fires,
// it never teleports the ship or edits the world directly.
//
//   ?shot=start  title screen
//   ?shot=play   mid-wave-2 action, autopilot flying and scoring
//   ?shot=swarm  wave 3, autopilot deep in a big swarm
//   ?shot=end    game over after an idle (no-input) run

import { ARENA } from './config.js';
import { createWorld, startGame, stepWorld, summary } from './world.js';
import { blankInput } from './input.js';

const DT = 1 / 60;

// Steer toward the nearest enemy, keep a little distance, aim at it and
// hold fire. Also sidestep an enemy bullet that is about to arrive.
export function autopilotInput(world) {
  const p = world.player;
  const input = blankInput();
  if (world.enemies.length === 0 && world.ebullets.length === 0) {
    input.aimX = p.x;
    input.aimY = p.y - 100;
    return input;
  }
  let target = null;
  let best = Infinity;
  for (const e of world.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < best) {
      best = d;
      target = e;
    }
  }
  // Aim slightly ahead of the target.
  const lead = 0.12;
  const aimX = target ? target.x + target.vx * lead : p.x;
  const aimY = target ? target.y + target.vy * lead : p.y - 100;
  input.aimX = aimX;
  input.aimY = aimY;
  input.fire = true;

  // Desired movement: close in when far, back off when too close, and
  // dodge the nearest incoming enemy bullet.
  let mx = 0;
  let my = 0;
  if (target) {
    const d = Math.max(1, best);
    const away = d < 130 ? -1 : 1;
    mx += ((target.x - p.x) / d) * away;
    my += ((target.y - p.y) / d) * away;
  }
  for (const b of world.ebullets) {
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < 110) {
      // Step perpendicular to the bullet's travel.
      const bl = Math.hypot(b.vx, b.vy) || 1;
      mx += (-b.vy / bl) * 1.4;
      my += (b.vx / bl) * 1.4;
    }
  }
  // Stay inside the arena with a margin.
  if (p.x < 90) mx += 1;
  if (p.x > ARENA.width - 90) mx -= 1;
  if (p.y < 90) my += 1;
  if (p.y > ARENA.height - 90) my -= 1;
  const len = Math.hypot(mx, my);
  if (len > 0.01) {
    mx /= len;
    my /= len;
    input.left = mx < -0.3;
    input.right = mx > 0.3;
    input.up = my < -0.3;
    input.down = my > 0.3;
  }
  return input;
}

function run(world, seconds, drive) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    stepWorld(world, DT, drive(world));
    if (world.screen === 'gameover') break;
  }
  return world;
}

export const SCENES = ['start', 'play', 'swarm', 'end'];

// Build one named scene from a seed. Returns the world, ready to render.
export function buildScene(name, seed = 1) {
  const world = createWorld(seed);
  if (name === 'start') {
    // Title screen over a few drifters, so the void is alive behind it.
    startGame(world);
    world.screen = 'title';
    // Park three mites mid-field for the backdrop.
    world.enemies = [
      { type: 'mite', x: 300, y: 480, vx: 0, vy: 0, hp: 1, radius: 13, angle: 0, phase: 0.5, shootTimer: 0 },
      { type: 'dart', x: 980, y: 180, vx: 0, vy: 0, hp: 1, radius: 11, angle: 0.6, phase: 1.2, shootTimer: 0 },
      { type: 'splitter', x: 880, y: 540, vx: 0, vy: 0, hp: 2, radius: 20, angle: 0, phase: 2.0, shootTimer: 0 },
    ];
    world.spawnQueue = [];
    return world;
  }
  if (name === 'play') {
    startGame(world);
    run(world, 14, autopilotInput);
    return world;
  }
  if (name === 'swarm') {
    startGame(world);
    // Play until wave 3, then keep fighting inside it.
    let guard = 0;
    while (world.wave < 3 && world.screen === 'playing' && guard < 60 * 180) {
      stepWorld(world, DT, autopilotInput(world));
      guard++;
    }
    // Hold fire for a few seconds so the wave piles up into a real swarm,
    // then open fire again for the frame.
    const holdFire = (w) => ({ ...autopilotInput(w), fire: false });
    run(world, 5, holdFire);
    run(world, 2, autopilotInput);
    return world;
  }
  if (name === 'end') {
    startGame(world);
    // Idle: no input at all. The swarm closes in and the run ends.
    run(world, 180, () => blankInput());
    return world;
  }
  throw new Error(`unknown shot scene: ${name}`);
}

export { summary };
