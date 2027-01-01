// The rules of the Endless Edition, with no drawing and no sound. It reports what happened through this.events.
(function () {
  const clamp = CS.clamp;
  class Sim {
    constructor(theme, cfg, progress, rng) {
      this.theme = theme; this.cfg = cfg; this.progress = progress; this.rng = rng || Math.random;
      this.body = new CS.StackBody(cfg.physics); this.score = new CS.Scoring(cfg.combo); this.power = new CS.PowerUps(CS.POWERS, this.rng);
      this.resize(390, 800, 110, 764); this.reset();
    }
    resize(W, H, hudY, floorY) {
      const k = this.W ? W / this.W : 1;
      this.W = W; this.H = H; this.hudY = hudY; this.floorY = floorY; this.baseY = floorY - this.cfg.hero.feetToTray; this.playH = floorY - hudY;
      this.viewH = Math.min(this.playH * this.cfg.camera.viewShare, this.baseY - hudY - 150);
      if (this.hero) { this.hero.x *= k; this.hero.tx = this.hero.x; for (const f of this.falling) f.x *= k; }
    }
    reset() {
      this.state = 'play'; this.t = 0; this.stateT = 0; this.lives = this.cfg.lives; this.cam = 0;
      this.hero = { x: this.W / 2, tx: this.W / 2, v: 0, a: 0, dir: 0 };
      this.falling = []; this.events = []; this.spawnT = 0.5; this.misses = 0; this.lastSpawn = null; this.id = 0;
      this.caughtN = 0; this.supers = 0; this.golds = 0; this.collapses = 0; this.maxH = 0; this.superN = 0;
      this.score.reset(); this.power.reset(); this.newStack();
    }
    newStack() { this.type = null; this.body.clear(); this.bankAt = this.cfg.bankEvery; this.superDue = false; }
    emit(t, d) { this.events.push(Object.assign({ t }, d)); }

    get stack() { return this.body.items; }
    get def() { return this.type && this.theme.objects[this.type]; }
    get height() { return this.body.H * this.body.squash; }
    get metres() { return this.body.H / this.cfg.unitsPerMetre; }
    get superLeft() { return this.superDue || this.falling.some(f => f.kind === 'super') ? 0 : Math.max(0, this.cfg.super.every - this.superN); }
    get mix() { return this.cfg.mixTypes; }
    get count() { return this.stack.reduce((a, s) => a + s.count, 0); }
    get share() { return this.body.share(this.playH); }
    get heat() { const h = this.cfg.heat; return Math.min(h.timeMax, this.t * h.perSecond) + Math.min(h.levelMax, (this.progress.level - 1) * h.perLevel) + Math.min(h.heightMax, this.share * h.perShare); }
    get topX() { const s = this.stack[this.stack.length - 1]; return s ? this.hero.x + s.off + this.body.lean(this.height) : this.hero.x; }
    get topY() { return this.baseY - this.height + this.cam; }
    get topW() { const s = this.stack[this.stack.length - 1]; return s ? s.w : this.cfg.hero.trayW; }
    itemPos(s) { const q = this.body.squash, h = (s.y0 + s.step / 2) * q; return { h, x: this.hero.x + s.off + this.body.lean(h), y: this.baseY - h + this.cam }; }

    dragTo(x) { this.hero.tx = clamp(x, 40, this.W - 40); this.hero.dir = 0; }
    dragBy(dx) { this.dragTo((this.hero.tx == null ? this.hero.x : this.hero.tx) + dx); }
    keys(dir) { if (this.hero.dir && !dir) this.hero.tx = null; this.hero.dir = dir; }
    setState(s) { this.state = s; this.stateT = 0; }

    step(dt) {
      this.stateT += dt; if (this.state === 'over') return;
      const mods = this.power.mods; this.moveHero(dt, mods); this.moveCamera(dt);
      if (this.state === 'play') {
        this.t += dt;
        for (const id of this.power.step(dt)) this.emit('powerEnd', { id });
        this.score.star = this.power.on('star');
        if (this.score.step(dt)) this.emit('multDown', { why: 'slow' });
        const r = this.body.step(dt, this.hero.a, this.playH, this.heat, mods);
        if (r === 'wobble') { this.emit('wobble'); if (this.score.wobble()) this.emit('multDown', { why: 'wobble' }); }
        else if (r === 'steady') this.emit('steady');
        else if (r === 'collapse') { this.fail('balance'); return; }
        this.spawn(dt * (mods.game < 1 ? Math.sqrt(mods.game) : mods.game)); this.fall(dt * mods.game);
      } else if (this.state === 'compact') {
        const t = this.stateT / this.cfg.time.compact, p = clamp((t - 0.15) / 0.55, 0, 1); this.body.squash = 1 + (this.goldPlan.h / this.body.H - 1) * p * p;
        if (t >= 1) this.finishCompact();
      } else if (this.state === 'fail' && this.stateT >= this.cfg.time.fail) {
        if (this.lives <= 0) { this.setState('over'); this.emit('over'); } else { this.newStack(); this.setState('play'); this.spawnT = 0.35; this.emit('ready'); }
      }
    }
    moveCamera(dt) {
      const want = this.state === 'fail' ? 0 : Math.max(0, this.height - this.viewH), k = this.state === 'play' ? this.cfg.camera.follow : 7;
      this.cam += (want - this.cam) * (1 - Math.exp(-dt * k)); if (this.cam < 0.05) this.cam = 0;
    }
    moveHero(dt, mods) {
      const h = this.hero, c = this.cfg.hero, v0 = h.v, k = mods.move; let want, acc;
      if (h.dir) { want = h.dir * c.keySpeed * k; acc = c.keyAccel * k; }
      else if (h.tx == null) { want = 0; acc = c.keyAccel; if (Math.abs(h.v) < 5) h.tx = h.x; }
      else { want = clamp((h.tx - h.x) * c.dragGain * k, -c.maxSpeed * k, c.maxSpeed * k); acc = c.dragAccel * k; }
      h.v += clamp(want - h.v, -acc * dt, acc * dt); h.x += h.v * dt;
      const lo = 40, hi = this.W - 40;
      if (h.x < lo) { h.x = lo; h.v = Math.max(0, h.v); } if (h.x > hi) { h.x = hi; h.v = Math.min(0, h.v); }
      h.a = (h.v - v0) / dt;
    }

    // ---- what falls ----
    get speed() { const s = this.cfg.spawn; return (s.speed + s.speedPerHeat * this.heat) * this.H / 800; }
    pick() {
      const o = this.theme.objects, r = this.rng, s = this.cfg.spawn;
      if (this.mix) {                                      // every object can be used: just keep the order varied
        const last = this.lastSpawn && this.lastSpawn.type, w = n => o[n].weight * (n === last ? 0.5 : 1), all = Object.keys(o); let x = r() * all.reduce((a, n) => a + w(n), 0);
        for (const n of all) if ((x -= w(n)) <= 0) return n;
        return all[0];
      }
      if (this.type && (this.misses >= s.maxMissesInRow || r() < s.matchShare)) { this.misses = 0; return this.type; }
      const names = Object.keys(o).filter(n => n !== this.type); let x = r() * names.reduce((a, n) => a + o[n].weight, 0);
      if (this.type) this.misses++;
      for (const n of names) if ((x -= o[n].weight) <= 0) return n;
      return names[0];
    }
    add(kind, type, x) {
      const d = this.theme.objects[type], S = this.cfg.super, f = { id: ++this.id, kind, type, x, y: -40, vy: this.speed, passed: false, spin: this.rng() * 6 };
      if (kind === 'power') { f.w = f.h = 54; f.vy *= 0.85; } else { f.w = d.w * (kind === 'super' ? S.w : 1); f.h = d.h * (kind === 'super' ? S.h : 1); if (kind === 'super') f.vy *= 0.85; }
      this.falling.push(f); this.lastSpawn = f; return f;
    }
    spawn(dt) {
      this.power.timer -= dt; this.spawnT -= dt; if (this.spawnT > 0) return;
      const s = this.cfg.spawn, r = this.rng, heat = this.heat, lo = 58, hi = this.W - 58, last = this.lastSpawn;
      this.spawnT += Math.max(s.minInterval, s.interval - s.intervalPerHeat * heat);
      let x = lo + r() * (hi - lo);
      // neighbours that differ never fall in the same lane, so a catch never forces a mistake
      const apart = (x, gap) => last && Math.abs(x - last.x) < gap ? (last.x + gap <= hi && (last.x - gap < lo || r() < 0.5) ? Math.min(hi, last.x + gap + r() * 40) : Math.max(lo, last.x - gap - r() * 40)) : x;
      if (this.power.timer <= 0 && this.type) {
        const id = this.power.pick({ level: this.progress.level, share: this.share, n: this.count, warning: this.body.warning });
        this.power.timer = s.powerEvery[0] + r() * (s.powerEvery[1] - s.powerEvery[0]);
        if (id) { this.power.dropped.add(id); this.add('power', id, apart(x, 110)); return; }
      }
      if (this.superDue && this.type) { this.superDue = false; this.add('super', this.mix ? this.pick() : this.type, apart(x, 120)); return; }
      const type = this.pick(); if (last && (last.type !== type || last.kind !== 'item')) x = apart(x, 110);
      this.add('item', type, x);
      if (this.type && heat >= s.pairFromHeat && r() < s.pairChance && hi - lo > 170) {
        const others = Object.keys(this.theme.objects).filter(n => n !== type), other = this.mix || type === this.type ? others[Math.floor(r() * others.length)] : this.type;
        this.add('item', other, x - 160 >= lo ? x - 160 : Math.min(hi, x + 160));
      }
    }
    fall(dt) {
      for (const f of this.falling) {
        const b0 = f.y + f.h / 2; f.y += f.vy * dt; const b1 = f.y + f.h / 2;
        if (f.gone) continue;
        const top = this.topY;
        if (f.kind === 'power') {                          // helpers can be touched anywhere on the stack or the character
          const near = b1 >= top && (Math.abs(f.x - this.topX) < this.topW / 2 + 24 && b0 <= top + 30 || Math.abs(f.x - this.hero.x) < 58);
          if (near) { f.gone = true; this.takePower(f); if (this.state !== 'play') return; }
          continue;
        }
        if (f.passed || b1 < top) continue;
        const own = this.mix || !this.type || f.type === this.type, dx = f.x - this.topX, span = (this.topW + f.w) / 2;
        const reach = own ? Math.max(48, span * 0.72) : Math.max(28, span * 0.5);
        if (b0 <= top + 14 && Math.abs(dx) <= reach) { f.gone = true; this.caught(f, dx); if (this.state !== 'play') return; }
        else if (b0 > top + 14) f.passed = true;
      }
      for (const f of this.falling) if (!f.gone && f.y > this.floorY - f.h / 2) { f.gone = true; if (f.kind === 'super') this.superN = this.cfg.super.every - this.cfg.super.retryAfter; this.emit('miss', { f }); }
      this.falling = this.falling.filter(f => !f.gone);
    }

    // ---- catching ----
    caught(f, dx) {
      if (!this.mix && this.type && f.type !== this.type) { this.emit('wrong', { x: f.x, y: f.y, type: f.type }); this.fail('wrong', f); return; }
      const first = !this.type; if (first) this.misses = 0; this.type = f.type;      // in a mixed stack, type is the last object caught
      const d = this.def, S = this.cfg.super, sup = f.kind === 'super', n = this.stack.length, prev = n ? this.stack[n - 1].off : 0;
      const perfect = Math.abs(dx) < d.w * 0.14 + 8, k = this.power.on('glue') ? 0.12 : 0.22;
      const off = clamp(prev * 0.8 + clamp(dx * k, -10, 10), -d.w * 0.2, d.w * 0.2);
      const it = { kind: f.kind, type: f.type, w: f.w, h: f.h, step: d.step * (sup ? S.h : 1), mass: d.mass * (sup ? S.mass : 1), grip: d.grip * (sup ? 1.5 : 1), base: d.base * (sup ? S.w : 1), top: d.top * (sup ? S.w : 1), rock: d.rock * (sup ? 0.4 : 1), heavySide: sup ? 0 : d.heavySide, off, count: 1, from: { dx: f.x - this.hero.x }, at: this.t };
      if (sup) { it.stability = S.stability; it.stabilityMax = S.stabilityMax; }
      const m0 = this.score.multiplier; this.body.push(it, dx);
      if (!first) this.body.tiltV += clamp(dx / 60, -1, 1) * (1 + it.weak * this.cfg.physics.fit.nudge) * this.cfg.physics.landing * it.mass * this.body.sensitivity(this.playH, this.heat) * (k / 0.22);
      const extra = this.power.mods.catchBonus, pts = this.score.catch(d.points * (sup ? S.points : 1), extra), m1 = this.score.multiplier;
      this.caughtN++; this.maxH = Math.max(this.maxH, this.metres);
      this.emit(first ? 'first' : sup ? 'super' : 'catch', { x: f.x, y: this.topY, type: f.type, perfect, wobbly: n > 0 && it.weak >= this.cfg.physics.fit.wobblyAt, n: n + 1, pts, mult: m1 });
      if (m1 > m0) this.emit('multUp', { mult: m1 });
      if (sup) { this.supers++; this.superN = 0; this.body.straighten(S.straighten); this.milestone('super', this.supers); }
      else if ((this.superN = Math.min(S.every, this.superN + 1)) >= S.every && this.progress.level >= S.unlock && this.stack.length >= S.minStack) { this.superN = 0; this.superDue = true; }
      while (this.body.H >= this.bankAt) { this.bankAt += this.cfg.bankEvery; this.score.bank(); if (!this.mix) this.emit('bank'); }
      this.milestone('height', this.metres); this.milestone('items', this.caughtN); this.milestone('mult', m1);
      this.gain(pts);
    }
    milestone(kind, v) {
      for (const m of CS.MILESTONES) if (m.kind === kind && v >= m.at) { const p = this.score.once(m.id, m.name, m.bonus); if (p) { this.emit('milestone', { name: m.name, pts: p, id: m.id }); this.gain(p); } }
    }
    gain(pts) { for (const level of this.progress.add(pts)) { const p = this.score.bonus(CS.LEVELS.reward(level)); this.emit('level', { level, pts: p }); } }

    takePower(f) {
      const id = f.type, m0 = this.score.multiplier;
      if (id === 'compactor') {
        if (this.count < 2) return;                        // the stack was lost while the press was falling
        this.power.start(id); this.emit('power', { id, x: f.x, y: f.y }); this.startCompact(); return;
      }
      this.power.start(id); if (id === 'bandage') this.body.calm(); this.score.star = this.power.on('star');
      this.emit('power', { id, x: f.x, y: f.y });
      if (this.score.multiplier > m0) { this.emit('multUp', { mult: this.score.multiplier }); this.milestone('mult', this.score.multiplier); }
    }

    // ---- compactor: the whole stack becomes one Golden Block ----
    startCompact() {
      const g = this.cfg.gold, H = this.body.H;
      this.goldPlan = { kind: 'gold', type: this.type, w: Math.max(g.minW, this.body.width * g.w), h: Math.min(H, clamp(g.h[0] - 12 + H * g.hPerUnit, g.h[0], g.h[1])), mass: this.body.mass * g.mass, count: this.count, stab: this.body.superStability, from: H };
      this.goldPlan.step = this.goldPlan.h; this.body.tilt = this.body.tiltV = 0; this.body.danger = 0; this.body.warning = false;
      this.dropAll(); this.setState('compact'); this.emit('compact', { count: this.goldPlan.count });
    }
    finishCompact() {
      const p = this.goldPlan; this.body.clear();
      this.body.push({ kind: 'gold', type: p.type, w: p.w, h: p.h, step: p.step, mass: p.mass, grip: 2, base: p.w * 0.95, top: p.w * 0.95, rock: 0, heavySide: 0, off: 0, count: p.count, from: { dx: 0 }, at: this.t });
      this.body.superStability = p.stab; this.bankAt = this.body.H + this.cfg.bankEvery; this.score.bank();
      const pts = this.score.bonus(p.count * this.cfg.gold.pointsPerItem); this.golds++; this.setState('play'); this.spawnT = 0.5;
      this.emit('gold', { count: p.count, pts, metres: p.from / this.cfg.unitsPerMetre }); this.milestone('gold', this.golds); this.gain(pts);
    }

    dropAll() { const items = this.falling.filter(f => !f.gone); this.falling = []; this.emit('clear', { items }); }
    fail(reason, wrong) {
      this.lives--; this.collapses++;
      const items = this.stack.map(s => Object.assign({ it: s, r: this.body.angle(s.y0) }, this.itemPos(s))).filter(p => p.h > this.cam - 30);
      const lost = reason === 'wrong' && this.cfg.wrongLosesUnbanked ? this.score.forfeit() : (this.score.bank(), 0);
      this.score.breakCombo(); const ended = this.power.clear(); this.score.star = false;
      const dir = Math.sign(this.body.tilt) || (this.rng() < 0.5 ? -1 : 1), metres = this.metres, height = this.body.H;
      this.dropAll(); this.newStack(); this.setState('fail');
      this.emit('fail', { reason, items, lives: this.lives, dir, wrong: wrong && wrong.type, lost, metres, height, ended });
    }
  }
  CS.Sim = Sim;
})();
