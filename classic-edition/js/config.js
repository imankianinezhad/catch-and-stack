// All tunable numbers live here. Sizes are in game units: the game screen is about 800 units tall.
var CS = (typeof window !== 'undefined') ? (window.CS = window.CS || {}) : (globalThis.CS = globalThis.CS || {});

CS.THEMES = {
  kitchen: {
    name: 'Kitchen',
    background: { tall: '../shared-assets/img/kitchen-phone.webp', wide: '../shared-assets/img/kitchen-desktop.webp' },
    // points: score per object, weight: how often it falls, w/h: size, step: height each one adds to a stack
    objects: {
      plate:  { name: 'Plate',  points: 10, weight: 34, w: 106, h: 16.4, step: 15.4, img: 'plate',  shards: ['shard-plate-0', 'shard-plate-1', 'shard-plate-2'], color: '#ff86b8' },
      glass:  { name: 'Glass',  points: 25, weight: 22, w: 46,  h: 48.4, step: 46,   img: 'glass',  shards: ['shard-glass-0', 'shard-glass-1', 'shard-glass-2'], color: '#8fd0f5' },
      saucer: { name: 'Saucer', points: 15, weight: 18, w: 82,  h: 14.7, step: 13.6, img: 'saucer', shards: ['shard-saucer-0', 'shard-saucer-1', 'shard-saucer-2'], color: '#ffc93f' },
      cup:    { name: 'Cup',    points: 30, weight: 14, w: 64,  h: 36,   step: 34,   img: 'cup',    shards: ['shard-cup-0', 'shard-cup-1', 'shard-cup-2'], color: '#ff8a2b' },
      spoon:  { name: 'Spoon',  points: 5,  weight: 12, w: 100, h: 15.1, step: 12.4, img: 'spoon',  shards: ['spoon'], color: '#a56bd6' }
    },
    special: { star: { w: 46, h: 44.4, img: 'bonus-star', chance: 0.035, bonus: 50 } }
  }
};
CS.FUTURE_THEMES = ['Library', 'Toy Room', 'Grocery Store', 'Workshop', 'Garden', 'Space', 'Aquarium'];

CS.CFG = {
  lives: 3,
  targetShare: 0.675,         // a pack is complete at this share of the playable height
  hero: { feetToTray: 118, trayW: 124, trayH: 10.7, maxSpeed: 900, dragAccel: 7000, keySpeed: 440, keyAccel: 3600, dragGain: 14 },
  spawn: { interval: 0.78, minInterval: 0.55, matchShare: 0.55, maxMissesInRow: 3, speed: 190, speedPerLevel: 13, maxLevel: 10, pairFromLevel: 3, pairChance: 0.22 },
  balance: {
    // how strongly movement tilts the stack, by stack height as a share of the playable height
    sensitivity: [[0, 0], [0.3, 0.16], [0.5, 0.45], [0.65, 0.95], [0.7, 1]],
    safeBelow: 0.25,          // shorter stacks can sway but never fall
    push: 0.00056, omega: 5.5, damping: 0.25,
    warnAt: 0.17,             // sway where the warning starts
    recoverTime: 1.05,        // seconds of warning before a collapse
    perLevel: 0.025
  },
  bonus: { steady: 0.2, smooth: 0.1, smoothShare: 0.6, milestoneEvery: 3, milestone: 100 },
  time: { fail: 1.7, complete: 3.6 }
};
