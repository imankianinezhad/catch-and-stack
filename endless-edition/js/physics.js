// The stack as a physical body: mass, shape, centre of gravity, grip, slipping, tilting and wobble.
(function () {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const curve = (pts, x) => {
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
    return pts[pts.length - 1][1];
  };

  class StackBody {
    constructor(cfg) { this.cfg = cfg; this.clear(); }
    clear() {
      this.items = []; this.H = 0; this.squash = 1; this.tilt = 0; this.tiltV = 0; this.danger = 0; this.warning = false;
      this.acc = 0; this.slipping = 0; this.flex = 0; this.flexV = 0; this.superStability = 0; this.measure();
    }
    // how well a shape sits on the one below it: narrow contact and round shapes make a weak joint
    fit(below, it) {
      const c = this.cfg.fit; if (!below) return { contact: it.base, weak: clamp(it.rock * c.rockAbove, 0, 1) };
      const contact = Math.min(below.top, it.base), same = below.type === it.type && below.kind === it.kind;
      const weak = clamp((1 - Math.min(1, contact / c.ref)) * c.width + below.rock * c.rockBelow + it.rock * c.rockAbove, 0, 1) * (same ? c.nested : 1);
      return { contact: same ? Math.max(contact, it.w * 0.6) : contact, weak };
    }
    push(it, dx) {
      const f = this.fit(this.items[this.items.length - 1], it); it.contact = f.contact; it.weak = f.weak; it.set = clamp((dx || 0) / 30, -1, 1) * f.weak * this.cfg.fit.tilt;
      it.y0 = this.H; this.items.push(it); this.H += it.step; if (it.stability) this.superStability = Math.min(it.stabilityMax, this.superStability + it.stability); this.measure(); }
    // centre of gravity, overhang and top-heaviness, recalculated from the real objects
    measure() {
      let m = 0, mx = 0, my = 0, over = 0, w = 0, joint = 0, weak = 0;
      for (let i = this.items.length - 1; i >= 0; i--) {
        const s = this.items[i];
        if (m > 0) over = Math.max(over, Math.abs(mx / m - s.off) / (joint / 2));   // everything above, against the object that carries it
        m += s.mass; mx += s.mass * (s.off + s.w * s.heavySide); my += s.mass * (s.y0 + s.step / 2); w += s.w; joint = s.contact; weak += s.weak;
      }
      const n = this.items.length || 1;
      this.mass = m; this.cog = m ? mx / m : 0; this.overhang = clamp(over, 0, 1);
      this.topHeavy = m && this.H ? clamp(my / m / (this.H / 2), 0.5, 1.3) : 1;
      this.weak = weak / n;                                                        // average weakness of all joints
      this.width = w / n || this.cfg.widthRef;
    }
    share(playH) { return this.H / playH; }
    // how strongly movement disturbs this stack right now
    sensitivity(playH, heat) {
      const c = this.cfg;
      return curve(c.sensitivity, this.share(playH)) * clamp(Math.pow(c.widthRef / this.width, c.widthPower), 0.9, 1.25)
        * this.topHeavy * (1 + c.crooked * this.overhang) * (1 + c.fit.sway * this.weak) * (1 - this.superStability) * (1 + c.perHeat * heat);
    }
    omega(playH) { const c = this.cfg; return c.omegaShort + (c.omegaTall - c.omegaShort) * clamp((this.share(playH) - 0.3) / 1.7, 0, 1); }
    get sway() { return Math.hypot(this.tilt, this.tiltV / (this._w || 5)); }
    // sideways shift at height h above the tray
    lean(h) { return this.sweep(h) + this.bend(h); }
    supple(H) { const f = this.cfg.flex; return Math.min(1, H / f.fullAt) * Math.min(f.tallMax, 1 + Math.max(0, H - f.fullAt) / 640 * f.tall) * (1 + this.cfg.fit.flex * this.weak); }   // taller and shakier stacks bend more
    bend(h) {
      if (!this.H) return 0; const H = this.H * this.squash, f = this.cfg.flex, s = clamp(h / H, 0, 1);
      return this.supple(H) * (this.flex * s * s - this.flexV / f.omega * f.wave * Math.sin(Math.PI * s));
    }
    sweep(h) { if (!this.H) return 0; const H = this.H * this.squash, L = this.cfg.leanRef, r = Math.min(L, H); return this.tilt * 0.55 * r * Math.min(1, Math.sqrt(H / L)) * Math.pow(clamp(h / H, 0, 1), 1.5); }
    angle(h) { const H = this.H * this.squash || 1; return clamp((this.bend(Math.min(H, h + 8)) - this.bend(h - 8)) / 16, -0.3, 0.3) * 0.8 + this.tilt * 0.6 * Math.sqrt(clamp(h / H, 0, 1)) * Math.min(1, this.cfg.leanRef * 1.4 / H); }

    // mods: grip, straighten, damping (Glue); impulse, danger (Bandage); inertia (Turbo). Returns 'wobble', 'steady', 'collapse' or null.
    step(dt, heroA, playH, heat, mods) {
      if (!this.items.length) return null;
      const c = this.cfg, w = this._w = this.omega(playH), g = this.sensitivity(playH, heat), share = this.share(playH);
      const rest = clamp(this.cog * c.leanPerOffset * g, -c.warnAt * c.restMax, c.warnAt * c.restMax);
      this.tiltV += (-w * w * (this.tilt - rest) - 2 * c.damping * mods.damping * w * this.tiltV) * dt - g * c.push * mods.impulse * mods.inertia * heroA * dt * w;
      this.tilt = clamp(this.tilt + this.tiltV * dt, -c.maxTilt, c.maxTilt);
      this.slide(dt, heroA * mods.inertia * mods.impulse, g, share, mods);

      const f = c.flex; this.flexV += (-f.omega * f.omega * this.flex - 2 * f.damping * f.omega * this.flexV - f.push * f.omega * heroA * mods.inertia * mods.flex / 4.2) * dt; this.flex = clamp(this.flex + this.flexV * dt, -f.max, f.max);

      const s = this.sway;
      if (s > c.warnAt && share >= c.safeBelow) {
        let out = null; if (!this.warning) { this.warning = true; out = 'wobble'; }
        this.danger += dt / c.recoverTime * clamp(0.55 + (s - c.warnAt) / 0.25, 0.55, 1) * mods.danger;
        return this.danger >= 1 ? 'collapse' : out;
      }
      this.danger = Math.max(0, this.danger - dt * 0.9);
      if (this.warning && this.danger < 0.05) { this.warning = false; return 'steady'; }
      return null;
    }
    // objects slide over each other when the sideways load beats their grip
    slide(dt, a, g, share, mods) {
      const c = this.cfg, it = this.items, n = it.length; this.acc += (a - this.acc) * Math.min(1, dt / 0.06); this.slipping = Math.max(0, this.slipping - dt);
      let moved = false;
      if (share >= c.safeBelow && n > 1) {
        const push = -this.acc / c.slipAccel + this.tilt / c.warnAt * 0.5;
        for (let i = 1; i < n; i++) {
          const s = it[i], load = Math.abs(push) * g * (0.35 + 0.65 * s.y0 / this.H) - s.grip * (1 - c.fit.slip * s.weak) * mods.grip * 0.55;
          if (load <= 0) continue;
          const p = it[i - 1], lim = s.w * c.slipStep, max = s.w * c.slipMax;
          const off = clamp(clamp(s.off + Math.sign(push) * load * c.slipSpeed * dt * (i / n), p.off - lim, p.off + lim), -max, max);
          if (off !== s.off) { s.off = off; moved = true; }
        }
      }
      if (moved) this.slipping = 0.25;
      if (mods.straighten) { const k = Math.exp(-mods.straighten * dt); for (const s of it) s.off *= k; moved = true; }
      if (moved) this.measure();
    }
    straighten(k) { for (const s of this.items) s.off *= k; this.measure(); }
    calm() { this.tilt *= 0.5; this.tiltV *= 0.3; this.danger = 0; }
  }
  CS.StackBody = StackBody; CS.clamp = clamp;
})();
