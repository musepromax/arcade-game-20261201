// NEON VOID — tuning, palette and enemy definitions.
// All numbers live here so the game can be balanced without touching the rules.

export const ARENA = { width: 1280, height: 720 };

export const PALETTE = {
  background: '#05060f',
  star: '#8fa3c8',
  grid: '#101736',
  player: '#37f6ff',
  playerCore: '#eafcff',
  bullet: '#ffe45e',
  shard: '#39ff88',
  mite: '#ff5d8f',
  dart: '#ff9f1c',
  splitter: '#c77dff',
  spitter: '#ff3860',
  enemyBullet: '#ff6b81',
  shield: '#4dc3ff',
  rapid: '#ffe45e',
  nova: '#ffffff',
  hud: '#d7e6ff',
  hudDim: '#6b7fa8',
  danger: '#ff3860',
  title: '#37f6ff',
};

export const TUNING = {
  playerRadius: 14,
  playerAccel: 1500, // px/s^2
  playerMaxSpeed: 420, // px/s
  playerDrag: 2.6, // exponential damping per second
  fireInterval: 0.16, // seconds between shots
  rapidFireInterval: 0.08,
  rapidDuration: 8, // seconds
  bulletSpeed: 760,
  bulletRadius: 4,
  bulletLife: 1.1, // seconds
  enemyBulletSpeed: 280,
  enemyBulletRadius: 5,
  shardValue: 10, // base score per shard, multiplied by combo
  shardMagnetRadius: 170,
  shardCollectRadius: 22,
  shardLife: 9, // seconds before a shard fades
  pickupDropChance: 0.09, // chance a kill drops a pickup
  pickupRadius: 15,
  pickupLife: 10,
  comboKillsPerStep: 8, // kills without a hit to raise the combo one step
  comboMax: 5,
  waveClearBonus: 250, // multiplied by the wave just cleared
  lives: 3,
  invulnSeconds: 2.5,
  spawnInterval: 0.55, // seconds between spawns while the queue is non-empty
  spawnEdgeMargin: 40,
};

// Enemy definitions: hp, speed, radius, score, behaviour.
export const ENEMIES = {
  mite: {
    hp: 1, speed: 70, radius: 13, score: 50,
    color: PALETTE.mite, behaviour: 'drift',
  },
  dart: {
    hp: 1, speed: 190, radius: 11, score: 80,
    color: PALETTE.dart, behaviour: 'weave',
  },
  splitter: {
    hp: 2, speed: 55, radius: 20, score: 120,
    color: PALETTE.splitter, behaviour: 'drift', spawns: 'mite', spawnCount: 2,
  },
  spitter: {
    hp: 2, speed: 60, radius: 16, score: 150,
    color: PALETTE.spitter, behaviour: 'shoot', shootInterval: 2.4,
  },
};

// Wave composition: how many of each enemy a wave queues up.
// Later waves add darts, splitters and spitters on top of a growing mite base.
export function waveComposition(wave) {
  const mites = 8 + wave * 2;
  const darts = wave >= 2 ? 2 + wave : 0;
  const splitters = wave >= 2 ? Math.min(1 + Math.floor(wave / 2), 5) : 0;
  const spitters = wave >= 3 ? Math.min(wave - 1, 4) : 0;
  return { mite: mites, dart: darts, splitter: splitters, spitter: spitters };
}

export function waveTotal(wave) {
  const c = waveComposition(wave);
  return c.mite + c.dart + c.splitter + c.spitter;
}
