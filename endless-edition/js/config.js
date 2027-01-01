// Endless Edition: every tunable number lives here.
// Sizes are in game units. The screen is 800 units tall, and 100 units are shown to the player as 1 metre.
var CS = (typeof window !== 'undefined') ? (window.CS = window.CS || {}) : (globalThis.CS = globalThis.CS || {});
CS.IMG = '../shared-assets/img/';

// points: score per object, weight: how often it falls, w/h: size, step: height added to a stack
// base/top: width it stands on and width it offers the next object, rock: how round it is (0 flat), heavySide: where its weight sits
// mass: how heavy it is, grip: how well it resists slipping, bounce/breakAt: how it behaves when the stack collapses
CS.THEME = {
  objects: {
    plate:  { name: 'Plate',  points: 10, weight: 34, w: 106, h: 16.4, step: 15.4, base: 62, top: 100, rock: 0, heavySide: 0, mass: 1.0, grip: 1.0,  bounce: 0.25, breakAt: 300, pieces: 3, img: 'plate',  shards: ['shard-plate-0', 'shard-plate-1', 'shard-plate-2'], color: '#ff86b8' },
    glass:  { name: 'Glass',  points: 25, weight: 20, w: 46,  h: 48.4, step: 46, base: 36, top: 44, rock: 0, heavySide: 0, mass: 0.7, grip: 0.9,  bounce: 0.15, breakAt: 120, pieces: 4, img: 'glass',  shards: ['shard-glass-0', 'shard-glass-1', 'shard-glass-2'], color: '#8fd0f5' },
    saucer: { name: 'Saucer', points: 15, weight: 18, w: 82,  h: 14.7, step: 13.6, base: 46, top: 78, rock: 0, heavySide: 0, mass: 0.6, grip: 1.0,  bounce: 0.35, breakAt: 420, pieces: 2, img: 'saucer', shards: ['shard-saucer-0', 'shard-saucer-1', 'shard-saucer-2'], color: '#ffc93f' },
    cup:    { name: 'Cup',    points: 30, weight: 14, w: 64,  h: 36,   step: 34, base: 36, top: 50, rock: 0, heavySide: 0.06, mass: 0.8, grip: 1.05, bounce: 0.3,  breakAt: 380, pieces: 3, img: 'cup',    shards: ['shard-cup-0', 'shard-cup-1', 'shard-cup-2'], color: '#ff8a2b' },
    spoon:  { name: 'Spoon',  points: 5,  weight: 12, w: 100, h: 15.1, step: 12.4, base: 60, top: 46, rock: 0.5, heavySide: -0.12, mass: 0.4, grip: 0.95, bounce: 0.55, breakAt: 1e9, pieces: 0, img: 'spoon',  shards: [], color: '#a56bd6' },
    knife:  { name: 'Knife',  points: 10, weight: 11, w: 112, h: 14.1, step: 10.6, base: 90, top: 64, rock: 0.25, heavySide: -0.1, mass: 0.5, grip: 0.85, bounce: 0.5, breakAt: 1e9, pieces: 0, img: 'knife', file: 'assets/knife.svg', shards: [], color: '#35b5a2' }
  }
};

// Falling helpers. All of them can appear from level 1: raise unlock to hold one back until that player level.
// weight: how often it falls, minStack/minShare: only useful on a real stack (share of the play height)
CS.POWERS = {
  slow:      { name: 'Slow Motion', tip: 'The game slows down.',                     unlock: 1, weight: 22, time: 7,  color: '#4fa8f0', game: 0.55 },
  speed:     { name: 'Turbo',       tip: 'The game speeds up. +10 points per catch.', unlock: 1, weight: 20, time: 7,  color: '#ff6a3d', game: 1.35, move: 1.35, inertia: 0.5, catchBonus: 10 },
  star:      { name: 'Star Cookie', tip: 'Raises your multiplier one step.',         unlock: 1, weight: 14, time: 10, color: '#ffc93f' },
  glue:      { name: 'Glue',        tip: 'Objects stick and settle faster.',         unlock: 1, weight: 20, time: 10, color: '#f0b429', minShare: 0.12, grip: 3.2, straighten: 0.55, damping: 2, flex: 0.35 },
  bandage:   { name: 'Bandage',     tip: 'Calms wobbles and sudden moves.',          unlock: 1, weight: 18, time: 9,  color: '#ff7fa8', minShare: 0.18, impulse: 0.4, danger: 0.45, flex: 0.6 },
  compactor: { name: 'Compactor',   tip: 'Press the stack into a Golden Block.',     unlock: 1, weight: 14, time: 0,  color: '#8f6be0', minShare: 0.32, minStack: 6, cooldown: 30 }
};
CS.NEW_HELPER_BOOST = 2.5;      // a helper that has not fallen yet in this game is this much more likely

CS.CFG = {
  lives: 3, unitsPerMetre: 100,
  mixTypes: true,                                       // true: any objects stack together. false: the first catch picks the type and a wrong one breaks the stack
  hero: { feetToTray: 118, trayW: 124, trayH: 10.7, maxSpeed: 900, dragAccel: 7000, keySpeed: 440, keyAccel: 3600, dragGain: 14 },
  camera: { viewShare: 0.46, follow: 3.2 },            // the top of the stack is kept at this share of the play height
  spawn: {
    interval: 0.8, minInterval: 0.58, intervalPerHeat: 0.022, matchShare: 0.56, maxMissesInRow: 3,
    speed: 185, speedPerHeat: 11, pairFromHeat: 2.5, pairChance: 0.2, powerEvery: [6, 10], firstPower: 6
  },
  // heat = difficulty, 0 to 10. It grows with play time, player level and stack height, each with its own ceiling.
  heat: { perSecond: 1 / 50, timeMax: 4, perLevel: 0.3, levelMax: 3, perShare: 1, heightMax: 3 },
  physics: {
    sensitivity: [[0, 0], [0.3, 0.15], [0.5, 0.4], [0.7, 0.72], [1, 0.92], [2, 1.15], [4, 1.35]],  // stack height / play height -> how much moves matter
    safeBelow: 0.25,                                    // shorter stacks sway but never fall
    push: 0.00056, omegaShort: 5.5, omegaTall: 3.9, damping: 0.25, perHeat: 0.012,
    warnAt: 0.17, recoverTime: 1.3,                    // sway that starts the warning, and seconds of warning before a collapse
    leanPerOffset: 0.0011, restMax: 0.6,                // a crooked stack leans to its heavy side, but never past this share of warnAt
    // joints between shapes: 0 is a perfect fit, 1 is hopeless
    fit: { ref: 74, width: 0.75, rockBelow: 0.6, rockAbove: 0.3, nested: 0.3, sway: 0.65, slip: 0.45, tilt: 0.16, nudge: 1.5, flex: 0.8, wobblyAt: 0.42 },
    widthRef: 90, widthPower: 0.35, crooked: 0.35,
    // bending: the upper part lags behind your moves and swings back. It is felt at every height, but never causes a collapse by itself
    flex: { omega: 9.5, damping: 0.17, push: 0.34, max: 34, fullAt: 170, wave: 0.45, tall: 0.45, tallMax: 1.9 },
    landing: 0.14,                                      // an off-centre catch gives the stack a small nudge
    slipAccel: 2600, slipSpeed: 26, slipStep: 0.17, slipMax: 0.34,
    maxTilt: 0.42, leanRef: 480
  },
  combo: { steps: [0, 6, 15, 30], multipliers: [1, 2, 3, 5], keepFor: 7, wobbleCooldown: 3 },
  super: { every: 12, minStack: 4, unlock: 1, retryAfter: 6, w: 1.18, h: 1.5, mass: 1.6, points: 4, stability: 0.1, stabilityMax: 0.3, straighten: 0.4 },
  gold: { w: 1.25, minW: 92, h: [34, 70], hPerUnit: 0.06, mass: 0.6, pointsPerItem: 10 },
  wrongLosesUnbanked: true,                             // a wrong object forfeits points earned since the last safe point
  bankEvery: 250,                                       // stack height (units) between safe points
  time: { fail: 2.1, slowmo: 0.5, slowmoRate: 0.35, compact: 1.3 }
};

CS.LEVELS = { need: l => Math.round((100 + 90 * Math.pow(l, 1.6)) / 10) * 10, reward: l => Math.min(1000, 50 * l), trailFrom: 6, sparkFrom: 8, goldFrom: 10 };

// Bonuses. Each one pays once per game. at = metres, objects or multiplier.
CS.MILESTONES = [
  [3, 30], [5, 60], [8, 120], [12, 200], [16, 300], [20, 400], [30, 700], [40, 1000], [60, 1500], [100, 3000]
].map(([m, b]) => ({ id: 'h' + m, kind: 'height', at: m, bonus: b, name: m + ' m tower' })).concat([
  { id: 'i25', kind: 'items', at: 25, bonus: 50, name: '25 objects stacked' },
  { id: 'i75', kind: 'items', at: 75, bonus: 150, name: '75 objects stacked' },
  { id: 'i200', kind: 'items', at: 200, bonus: 500, name: '200 objects stacked' },
  { id: 'x3', kind: 'mult', at: 3, bonus: 50, name: '×3 multiplier' },
  { id: 'x5', kind: 'mult', at: 5, bonus: 150, name: '×5 multiplier' },
  { id: 'super', kind: 'super', at: 1, bonus: 75, name: 'First Super Item' },
  { id: 'gold', kind: 'gold', at: 1, bonus: 100, name: 'First Golden Block' }
]);
