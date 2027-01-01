// All tunable numbers live here. Sizes are in game units: the game screen is about 800 units tall.
var CS = (typeof window !== 'undefined') ? (window.CS = window.CS || {}) : (globalThis.CS = globalThis.CS || {});

CS.THEMES = {
  kitchen: {
    name: 'Kitchen',
    background: { tall: '../shared-assets/img/kitchen-phone.webp', wide: '../shared-assets/img/kitchen-desktop.webp' },
    // points: score per object, weight: how often it falls, w/h: size, step: height each one adds to a stack
    // base: width it stands on for balance, wind: how easily the wind pushes it for its weight
    objects: {
      plate:  { name: 'Plate',  points: 10, weight: 34, base: 92, wind: 0.9, w: 106, h: 16.4, step: 15.4, img: 'plate',  shards: ['shard-plate-0', 'shard-plate-1', 'shard-plate-2'], color: '#ff86b8' },
      glass:  { name: 'Glass',  points: 25, weight: 22, base: 70, wind: 1.05, w: 46,  h: 48.4, step: 46,   img: 'glass',  shards: ['shard-glass-0', 'shard-glass-1', 'shard-glass-2'], color: '#8fd0f5' },
      saucer: { name: 'Saucer', points: 15, weight: 18, base: 80, wind: 0.95, w: 82,  h: 14.7, step: 13.6, img: 'saucer', shards: ['shard-saucer-0', 'shard-saucer-1', 'shard-saucer-2'], color: '#ffc93f' },
      cup:    { name: 'Cup',    points: 30, weight: 14, base: 72, wind: 1.1, w: 64,  h: 36,   step: 34,   img: 'cup',    shards: ['shard-cup-0', 'shard-cup-1', 'shard-cup-2'], color: '#ff8a2b' },
      spoon:  { name: 'Spoon',  points: 5,  weight: 12, base: 86, wind: 0.85, w: 100, h: 15.1, step: 12.4, img: 'spoon',  shards: ['spoon'], color: '#a56bd6' }
    },
    special: {
      star: { w: 46, h: 44.4, img: 'bonus-star', chance: 0.035, bonus: 50 },
      // helpers: chance is the share of falling items, 0.01 = 1%. How long they last is in CS.LEVELS.helperTime
      glue: { name: 'Glue', w: 46, h: 46, img: 'glue', file: 'assets/glue.svg', chance: 0.01, color: '#f0b429' },
      slow: { name: 'Slowdown', w: 46, h: 46, img: 'slow', file: 'assets/slow.svg', chance: 0.05, color: '#4fa8f0', rate: 0.5 }   // rate: falling speed while it runs
    }
  }
};
CS.FUTURE_THEMES = ['Library', 'Toy Room', 'Grocery Store', 'Workshop', 'Garden', 'Space', 'Aquarium'];

CS.CFG = {
  lives: 3,
  targetShare: 0.675,         // a pack is complete at this share of the playable height
  hero: { feetToTray: 118, trayW: 124, trayH: 10.7, maxSpeed: 900, dragAccel: 7000, keySpeed: 440, keyAccel: 3600, dragGain: 14 },
  spawn: { minInterval: 0.5, maxLevel: 10, pairFromLevel: 3, pairChance: 0.22 },
  physics: { gravity: 1500, perLevel: 0.02 },     // perLevel: movement is felt a little more with every pack
  // speeds: none, low, high. drag: push = drag x speed x speed. hold: seconds before the wind changes again
  wind: { speeds: [0, 62, 110], drag: 0.0155, buildUp: 1.1, gust: 0.22, calmStart: 7, hold: [7, 12] },
  bonus: { steady: 0.2, smooth: 0.1, smoothShare: 0.6, milestoneEvery: 3, milestone: 100 },
  time: { fail: 1.7, complete: 3.6 }
};

// The difficulty slider goes from 0 to 100. Each row is [Easy at 0, Medium at 50, Hard at 100]; in between, values blend.
CS.LEVEL_NAMES = ['Immature', 'Cute', 'Mature'];
CS.LEVELS = {
  inertia:      [0.03, 0.23, 0.33],   // share of the player's movement that reaches the stack
  armTime:      [0.20, 0.12, 0.08],   // seconds over which the arms soften a jerk
  brace:        [1.20, 0.15, 0.00],   // extra support from the creature's careful paws
  stiffness:    [5.0, 5.0, 4.8],      // how stiff a full stack is; lower bends more
  damping:      [0.50, 0.30, 0.19],   // how quickly swaying dies down
  friction:     [0.90, 0.55, 0.40],   // grip between objects
  rescue:       [1.60, 1.50, 1.30],   // how far past the tipping point the stack can still be saved
  impact:       [0.3, 1.0, 1.6],      // how much an off-centre landing shakes the stack
  landOff:      [0.10, 0.22, 0.34],   // how much of an off-centre landing stays in the stack
  windEffect:   [0.40, 0.70, 0.85],   // how strongly the wind pushes the stack
  windDrift:    [10, 18, 28],         // sideways drift of falling objects in high wind, units per second
  fallSpeed:    [145, 195, 255],      // how fast objects fall
  fallPerLevel: [7, 13, 17],          // extra speed with every completed pack
  interval:     [0.90, 0.78, 0.70],   // seconds between objects
  match:        [0.74, 0.58, 0.40],   // chance that the next object matches the stack
  maxMisses:    [1, 3, 4],            // most non-matching objects in a row
  helperTime:   [30, 20, 10],         // seconds that Glue and Slowdown last
  calm:         [0.45, 0.30, 0.15],   // chance of each wind strength
  lowWind:      [0.40, 0.40, 0.40],
  highWind:     [0.15, 0.30, 0.45]
};
CS.levelAt = v => {
  const t = Math.max(0, Math.min(100, v)) / 50, i = t < 1 ? 0 : 1, f = t - i, out = {};
  for (const k in CS.LEVELS) { const r = CS.LEVELS[k]; out[k] = r[i] + (r[i + 1] - r[i]) * f; }
  out.maxMisses = Math.round(out.maxMisses); return out;
};
CS.levelIndex = v => v < 25 ? 0 : v <= 75 ? 1 : 2;
