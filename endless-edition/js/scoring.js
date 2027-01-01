// Points, combo multiplier and one-time bonuses. Final points = base points x multiplier + bonuses.
(function () {
  class Scoring {
    constructor(cfg) { this.cfg = cfg; this.reset(); }
    reset() { this.total = 0; this.unbanked = 0; this.combo = 0; this.keep = 0; this.paid = new Set(); this.done = []; this.best = 1; this.cool = 0; this.star = false; }
    get tier() { const s = this.cfg.steps; let t = 0; while (t + 1 < s.length && this.combo >= s[t + 1]) t++; return t; }
    get multiplier() { const m = this.cfg.multipliers; return m[Math.min(m.length - 1, this.tier + (this.star ? 1 : 0))]; }
    get toNext() { const s = this.cfg.steps, t = this.tier; return t + 1 < s.length ? (this.combo - s[t]) / (s[t + 1] - s[t]) : 1; }
    catch(base, extra) {
      this.combo = Math.min(this.combo + 1, this.cfg.steps[this.cfg.steps.length - 1] + 5); this.keep = this.cfg.keepFor;
      const pts = base * this.multiplier + (extra || 0); this.best = Math.max(this.best, this.multiplier); this.total += pts; this.unbanked += pts; return pts;
    }
    bonus(pts) { this.total += pts; return pts; }                                         // bonuses are safe at once
    once(id, name, pts) { if (this.paid.has(id)) return 0; this.paid.add(id); this.done.push({ id, name, pts }); return this.bonus(pts); }
    stepDown() { const t = this.tier; if (!t && !this.combo) return false; this.combo = t ? this.cfg.steps[t - 1] : 0; this.keep = this.combo ? this.cfg.keepFor : 0; return t > 0; }
    wobble() { if (this.cool > 0) return false; this.cool = this.cfg.wobbleCooldown; return this.stepDown(); }
    bank() { const b = this.unbanked; this.unbanked = 0; return b; }
    forfeit() { const b = this.unbanked; this.total -= b; this.unbanked = 0; return b; }
    breakCombo() { this.combo = 0; this.keep = 0; }
    step(dt) { this.cool = Math.max(0, this.cool - dt); if (this.combo > 0 && (this.keep -= dt) <= 0) return this.stepDown(); return false; }
  }
  // Player level. It is kept between games.
  class Progress {
    constructor(data) { this.level = Math.max(1, data && data.level | 0 || 1); this.xp = Math.max(0, data && +data.xp || 0); }
    get need() { return CS.LEVELS.need(this.level); }
    get share() { return Math.min(1, this.xp / this.need); }
    add(pts) { this.xp += pts; const ups = []; while (this.xp >= this.need) { this.xp -= this.need; this.level++; ups.push(this.level); } return ups; }
    get data() { return { level: this.level, xp: Math.round(this.xp) }; }
  }
  CS.Scoring = Scoring; CS.Progress = Progress;
})();
