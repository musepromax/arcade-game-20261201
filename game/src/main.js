// NEON VOID — browser entry: the game loop, screens and the debug hook.
// With ?shot=start|play|swarm|end (and ?seed=N) it renders one deterministic
// scene instead and raises window.__shotReady for screenshots.

import { ARENA } from './config.js';
import { createWorld, startGame, stepWorld, summary } from './world.js';
import { draw } from './render.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { buildScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = ARENA.width;
canvas.height = ARENA.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? '1') || 1;
const shot = params.get('shot');

const input = new Input();
input.attach(canvas);
const sfx = new Sfx();

const world = createWorld(seed);

// Debug hook for playtests and screenshots: live state, no cheating.
window.__void = { world, summary: () => summary(world), startGame, stepWorld };
window.__shotReady = false;

const SOUNDS = {
  shoot: () => sfx.shoot(),
  enemyDie: () => sfx.enemyDie(),
  shard: () => sfx.shard(),
  hit: () => sfx.hit(),
  shieldBreak: () => sfx.shieldBreak(),
  pickup: () => sfx.pickup(),
  nova: () => sfx.nova(),
  waveClear: () => sfx.waveClear(),
  gameOver: () => sfx.gameOver(),
};

function playEvents(events) {
  for (const name of events) {
    const fn = SOUNDS[name];
    if (fn) fn();
  }
}

if (shot) {
  // Deterministic scene: build it, paint one frame, signal readiness.
  const scene = buildScene(shot, seed);
  Object.assign(world, scene);
  draw(ctx, world);
  window.__void.world = world;
  window.__shotReady = true;
} else {
  // Live game. Menu keys are event-driven so a quick tap is never missed
  // between animation frames.
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && world.screen === 'title') {
      sfx.ensure();
      sfx.start();
      startGame(world);
    } else if ((event.key === 'r' || event.key === 'R') && world.screen === 'gameover') {
      sfx.ensure();
      sfx.start();
      startGame(world);
    }
  });
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (world.screen === 'playing') {
      stepWorld(world, dt, input.snapshot());
      playEvents(world.events);
    } else {
      // Let the title / game-over screens animate (blinking prompts).
      world.time += dt;
    }
    draw(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
