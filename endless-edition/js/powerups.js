// Which power-up falls, when, and which ones are running.
(function () {
  class PowerUps {
    constructor(defs, rng) { this.defs = defs; this.rng = rng; this.reset(); }
    reset() { this.active = {}; this.timer = CS.CFG.spawn.firstPower; this.sinceCompact = 0; this.dropped = new Set(); }
    on(id) { return this.active[id] > 0; }
    // Slow Motion and Turbo replace each other: the last one caught wins
    start(id) { if (id === 'slow') delete this.active.speed; if (id === 'speed') delete this.active.slow; const t = this.defs[id].time; if (t) this.active[id] = t; if (id === 'compactor') this.sinceCompact = 0; }
    clear() { const a = Object.keys(this.active); this.active = {}; return a; }
    step(dt) { this.sinceCompact += dt; const over = []; for (const k in this.active) if ((this.active[k] -= dt) <= 0) { delete this.active[k]; over.push(k); } return over; }
    get mods() {
      const d = this.defs, m = { grip: 1, straighten: 0, impulse: 1, danger: 1, damping: 1, inertia: 1, move: 1, game: 1, flex: 1, catchBonus: 0 };
      if (this.on('glue')) { m.grip = d.glue.grip; m.straighten = d.glue.straighten; m.damping = d.glue.damping; m.flex *= d.glue.flex; }
      if (this.on('bandage')) { m.impulse = d.bandage.impulse; m.danger = d.bandage.danger; m.flex *= d.bandage.flex; }
      if (this.on('speed')) { m.move = d.speed.move; m.inertia = d.speed.inertia; m.game = d.speed.game; m.catchBonus = d.speed.catchBonus; }
      if (this.on('slow')) m.game = d.slow.game;
      return m;
    }
    // ctx: level, share, n (objects in the stack), warning
    pick(ctx) {
      const list = Object.entries(this.defs).filter(([id, d]) => ctx.level >= d.unlock && ctx.share >= (d.minShare || 0) && ctx.n >= (d.minStack || 0) && !this.on(id) && (!d.cooldown || this.sinceCompact >= d.cooldown) && !(ctx.warning && id === 'speed'));
      const w = ([id, d]) => d.weight * (ctx.warning && id === 'bandage' ? 3 : 1) * (this.dropped.has(id) ? 1 : CS.NEW_HELPER_BOOST);
      let x = this.rng() * list.reduce((a, e) => a + w(e), 0);
      for (const e of list) if ((x -= w(e)) <= 0) return e[0];
      return list.length ? list[0][0] : null;
    }
  }
  CS.PowerUps = PowerUps;
})();
