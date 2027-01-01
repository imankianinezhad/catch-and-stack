// The rules of the game, with no drawing and no sound. It reports what happened through this.events.
(function () {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  class Sim {
    constructor(theme, cfg, rng) {
      this.theme = theme; this.cfg = cfg; this.rng = rng || Math.random;
      this.phys = new CS.StackPhysics(); this.wind = new CS.Wind(cfg.wind, () => this.rng());
      this.resize(390, 800, 90, 764);
      this.reset(50);
    }
    // W, H: game area. hudY: bottom of the top bar. floorY: where the feet stand.
    resize(W, H, hudY, floorY) {
      const k = this.W ? W / this.W : 1;
      this.W = W; this.H = H; this.hudY = hudY; this.floorY = floorY;
      this.baseY = floorY - this.cfg.hero.feetToTray;
      this.playH = floorY - hudY;
      this.targetH = Math.min(this.playH * this.cfg.targetShare, this.baseY - hudY - 40);
      if (this.hero) { this.hero.x *= k; this.hero.tx = this.hero.x; for (const f of this.falling) f.x *= k; }
    }
    // difficulty: 0 (Easy) to 100 (Hard)
    reset(difficulty) {
      if (difficulty != null) { this.difficulty = difficulty; this.p = CS.levelAt(difficulty); }
      this.wind.reset(); this.helpers = { glue: 0, slow: 0 }; this.slowK = 1;
      this.state = 'play'; this.t = 0; this.stateT = 0;
      this.score = 0; this.lives = this.cfg.lives; this.packs = 0;
      this.hero = { x: this.W / 2, tx: this.W / 2, v: 0, a: 0, dir: 0 };
      this.falling = []; this.events = []; this.spawnT = 0.5; this.misses = 0; this.lastSpawn = null; this.id = 0;
      this.result = null; this.clearPack();
    }
    clearPack() {
      this.type = null; this.stack = []; this.phys.reset(); this.danger = 0; this.calmT = 0;
      this.warning = false; this.everWarned = false; this.perfects = 0; this.stars = 0;
    }
    emit(t, d) { this.events.push(Object.assign({ t }, d)); }
    get level() { return Math.min(this.cfg.spawn.maxLevel, this.packs + this.t / 120); }
    get def() { return this.type && this.theme.objects[this.type]; }
    get stackH() { return this.type ? this.stack.length * this.def.step : 0; }
    get needed() { return this.type ? this.neededFor(this.type) : 0; }
    neededFor(type) { return Math.max(2, Math.round(this.targetH / this.theme.objects[type].step)); }
    get share() { return this.stackH / this.playH; }
    get progress() { return this.type ? clamp(this.stack.length / this.needed, 0, 1) : 0; }
    // the facts the physics needs about the current stack
    get body() {
      const p = Object.assign({}, this.p); p.inertia *= 1 + this.cfg.physics.perLevel * this.level;
      return { items: this.stack, step: this.def.step, base: this.def.base, full: this.targetH, g: this.cfg.physics.gravity, glued: this.helpers.glue > 0, p };
    }
    poses() { const b = this.body; return this.stack.map((_, i) => this.phys.pose(i, b)); }
    get top() { const n = this.stack.length; return n ? this.phys.pose(n - 1, this.body, n * this.def.step) : { x: 0, y: 0, r: 0 }; }
    get topX() { return this.hero.x + this.top.x; }
    get topY() { return this.baseY - this.stackH; }

    dragTo(x) { this.hero.tx = clamp(x, 40, this.W - 40); this.hero.dir = 0; }
    dragBy(dx) { this.dragTo(this.hero.tx + dx); }
    keys(dir) { if (this.hero.dir && !dir) this.hero.tx = null; this.hero.dir = dir; }

    step(dt) {
      this.stateT += dt;
      if (this.state === 'over') return;
      this.moveHero(dt);
      if (this.state === 'play') { this.t += dt; this.runHelpers(dt); this.blow(dt); this.balance(dt); if (this.state === 'play') { this.spawn(dt); this.fall(dt); } }
      else if (this.state === 'fail' && this.stateT >= this.cfg.time.fail) {
        if (this.lives <= 0) { this.setState('over'); this.emit('over'); } else { this.setState('play'); this.spawnT = 0.35; this.emit('ready'); }
      } else if (this.state === 'complete' && this.stateT >= this.cfg.time.complete) {
        this.clearPack(); this.setState('play'); this.spawnT = 0.35; this.emit('ready');
      }
    }
    setState(s) { this.state = s; this.stateT = 0; }

    moveHero(dt) {
      const h = this.hero, c = this.cfg.hero, v0 = h.v;
      let want, acc;
      if (h.dir) { want = h.dir * c.keySpeed; acc = c.keyAccel; }
      else if (h.tx == null) { want = 0; acc = c.keyAccel; if (Math.abs(h.v) < 5) h.tx = h.x; }
      else { want = clamp((h.tx - h.x) * c.dragGain, -c.maxSpeed, c.maxSpeed); acc = c.dragAccel; }
      h.v += clamp(want - h.v, -acc * dt, acc * dt);
      h.x += h.v * dt;
      const lo = 40, hi = this.W - 40;
      if (h.x < lo) { h.x = lo; h.v = Math.max(0, h.v); } if (h.x > hi) { h.x = hi; h.v = Math.min(0, h.v); }
      h.a = (h.v - v0) / dt;
    }

    // timers only run while the game is being played
    runHelpers(dt) {
      for (const k in this.helpers) if (this.helpers[k] > 0 && (this.helpers[k] -= dt) <= 0) { this.helpers[k] = 0; this.emit('helperEnd', { type: k }); }
      this.slowK += ((this.helpers.slow > 0 ? this.theme.special.slow.rate : 1) - this.slowK) * Math.min(1, dt * 5);
    }
    blow(dt) {
      const w = this.wind, p = this.p; w.step(dt, [p.calm, p.lowWind, p.highWind]);
      if (w.changed) { w.changed = false; this.emit('wind', { power: w.power, dir: w.dir }); }
    }
    balance(dt) {
      if (!this.type) return;
      const f = this.phys, push = this.wind.push * this.p.windEffect * this.def.wind;
      f.step(dt, this.body, this.hero.a, push);
      this.danger = clamp(f.rock / f.limit, 0, 1) * (f.pivot >= 0 ? 1 : 0);
      if (f.fallen) { this.failPack('balance'); return; }
      if (this.danger > 0.14) { this.calmT = 0; if (!this.warning) { this.warning = true; this.everWarned = true; this.emit('wobble'); } }
      else if (this.warning && (this.calmT += dt) > 0.5) { this.warning = false; this.emit('steady'); }
    }

    pick() {
      const o = this.theme.objects, r = this.rng;
      if (this.type && (this.misses >= this.p.maxMisses || r() < this.p.match)) { this.misses = 0; return this.type; }
      const names = Object.keys(o).filter(n => n !== this.type);
      let x = r() * names.reduce((a, n) => a + o[n].weight, 0);
      if (this.type) this.misses++;
      for (const n of names) if ((x -= o[n].weight) <= 0) return n;
      return names[0];
    }
    add(type, x) {
      const d = this.theme.special[type] || this.theme.objects[type];
      const f = { id: ++this.id, type, x, y: -30, w: d.w, h: d.h, vy: this.speed, passed: false, spin: this.rng() * 6 };
      this.falling.push(f); this.lastSpawn = f; return f;
    }
    get speed() { return (this.p.fallSpeed + this.p.fallPerLevel * this.level) * this.H / 800; }
    spawn(dt) {
      this.spawnT -= dt * this.slowK; if (this.spawnT > 0) return;
      const s = this.cfg.spawn, r = this.rng, L = this.level, lo = 58, hi = this.W - 58;
      this.spawnT += Math.max(s.minInterval, this.p.interval - 0.025 * L);
      const sp = this.theme.special, roll = r(), helper = roll < sp.glue.chance ? 'glue' : roll < sp.glue.chance + sp.slow.chance ? 'slow' : null;
      if (helper) { this.add(helper, lo + r() * (hi - lo)); return; }
      if (r() < sp.star.chance && this.type && this.lastSpawn && this.lastSpawn.type !== 'star') { this.add('star', lo + r() * (hi - lo)); return; }
      const type = this.pick(), last = this.lastSpawn;
      let x = lo + r() * (hi - lo);
      // a different object never falls in the same lane as the one just before it
      if (last && last.type !== type && Math.abs(x - last.x) < 110) x = last.x + 110 <= hi && (last.x - 110 < lo || r() < 0.5) ? Math.min(hi, last.x + 110 + r() * 40) : Math.max(lo, last.x - 110 - r() * 40);
      this.add(type, x);
      if (this.type && L >= s.pairFromLevel && r() < s.pairChance && hi - lo > 170) {
        const others = Object.keys(this.theme.objects).filter(n => n !== type);
        const other = type === this.type ? others[Math.floor(r() * others.length)] : this.type;
        this.add(other, x - 160 >= lo ? x - 160 : Math.min(hi, x + 160));
      }
    }

    fall(dt) {
      const drift = this.p.windDrift * this.wind.v / this.cfg.wind.speeds[2];      // the wind carries falling objects along
      for (const f of this.falling) {
        f.x = clamp(f.x + drift * dt, 40, this.W - 40);
        const b0 = f.y + f.h / 2; f.y += f.vy * this.slowK * dt; const b1 = f.y + f.h / 2;
        if (f.passed || f.gone) continue;
        const top = this.topY;
        if (b1 >= top) {
          const dx = f.x - this.topX, own = f.type === this.type || !this.type || !!this.theme.special[f.type];
          const base = this.type ? this.def.w / 2 : this.cfg.hero.trayW / 2;
          const reach = own ? Math.max(48, (base + f.w / 2) * 0.72) : Math.max(28, (base + f.w / 2) * 0.5);
          if (b0 <= top + 12 && Math.abs(dx) <= reach) { f.gone = true; this.caught(f, dx); if (this.state !== 'play') return; }
          else if (b0 > top + 12) f.passed = true;
        }
      }
      for (const f of this.falling) if (!f.gone && f.y > this.floorY - f.h / 2) { f.gone = true; this.emit('miss', { x: f.x, y: this.floorY, type: f.type }); }
      this.falling = this.falling.filter(f => !f.gone);
    }

    caught(f, dx) {
      if (f.type === 'star') { this.stars++; this.emit('star', { x: f.x, y: f.y }); return; }
      if (f.type in this.helpers) { this.helpers[f.type] = this.p.helperTime; this.emit('helper', { x: f.x, y: f.y, type: f.type }); return; }
      if (this.type && f.type !== this.type) { this.emit('wrong', { x: f.x, y: f.y, type: f.type }); this.failPack('wrong', f); return; }
      const first = !this.type;
      if (first) { this.type = f.type; this.misses = 0; }
      const d = this.def, prev = this.stack.length ? this.stack[this.stack.length - 1].off : 0;
      const perfect = Math.abs(dx) < d.w * 0.14 + 8;
      const off = clamp(prev * 0.85 + clamp(dx * this.p.landOff * (this.helpers.glue > 0 ? 0.4 : 1), -d.base * 0.2, d.base * 0.2), prev - d.base * 0.3, prev + d.base * 0.3);
      this.stack.push({ off, from: { dx: f.x - this.hero.x, y: f.y }, at: this.t });
      this.phys.land(this.body, dx, f.vy);
      if (perfect) this.perfects++;
      this.emit(first ? 'first' : 'catch', { x: f.x, y: this.topY, type: f.type, perfect, n: this.stack.length });
      if (this.stack.length >= this.needed) this.completePack();
    }

    failPack(reason, wrong) {
      this.lives--;
      const f = this.phys, spin = f.pivot >= 0 ? f.dir * f.rockV : 0;
      // every object keeps the speed it had when the stack let go
      const items = this.poses().map((q, i) => { const up = f.pivot >= 0 && i >= f.pivot; return { x: this.hero.x + q.x, y: this.baseY - q.y, r: q.r, vx: this.hero.v * 0.35 + (up ? spin * (q.y - f.pivot * this.def.step) * 1.4 : 0), vr: up ? spin : 0, i }; });
      this.emit('fail', { reason, type: this.type, items, lives: this.lives, dir: f.dir, wrong: wrong && wrong.type });
      const drop = this.falling.filter(f => !f.gone); this.falling = []; this.emit('clear', { items: drop });
      this.clearPack(); this.setState('fail');
    }
    completePack() {
      const b = this.cfg.bonus, n = this.stack.length, value = this.def.points, base = n * value, r5 = v => Math.round(v / 5) * 5;
      const bonuses = [];
      this.packs++;
      if (!this.everWarned) bonuses.push(['Steady stack', r5(base * b.steady)]);
      if (this.perfects / n >= b.smoothShare) bonuses.push(['Smooth catching', r5(base * b.smooth)]);
      if (this.stars) bonuses.push([this.stars > 1 ? this.stars + ' star cookies' : 'Star cookie', this.stars * this.theme.special.star.bonus]);
      if (this.packs % b.milestoneEvery === 0) bonuses.push([this.packs + ' packs milestone', b.milestone]);
      const total = base + bonuses.reduce((a, x) => a + x[1], 0);
      this.score += total;
      this.result = { type: this.type, n, value, base, bonuses, total, steady: !this.everWarned, stars: this.stars };
      const drop = this.falling.filter(f => !f.gone); this.falling = []; this.emit('clear', { items: drop });
      this.warning = false; this.danger = 0; this.phys.reset();
      this.setState('complete'); this.emit('complete', this.result);
    }
  }
  CS.Sim = Sim; CS.clamp = clamp;
})();
