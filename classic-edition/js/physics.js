// Stack physics. Units: 1 game unit is about 2.5 mm, time in seconds, mass is relative.
// While Glue runs, the objects are bonded to each other and to the tray: they can bend, but not slide or tip.
// Every step works out the real forces on the stack and then asks three questions:
//   1. Bending:  how far does the column flex?      (damped spring, softer when the stack is taller)
//   2. Sliding:  do objects slip on each other?     (Coulomb friction: slip when sideways force > grip x weight)
//   3. Tipping:  does a part of the stack tip over? (torque of gravity, movement and wind about the edge it rests on)
// The laws are the same on every difficulty. Only the numbers in CS.LEVELS change.
(function () {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  class StackPhysics {
    constructor() { this.reset(); }
    reset() {
      this.bend = 0; this.bendV = 0;            // flex of the whole column, radians at the top
      this.rock = 0; this.rockV = 0;            // tipping angle (always >= 0) and its speed
      this.pivot = -1; this.dir = 1;            // lowest object that is tipping, and to which side
      this.slipV = 0; this.felt = 0;            // sliding speed; tray acceleration after the arms soften it
      this.load = 0; this.limit = 1; this.fallen = false; this.half = 0;
    }
    // sideways flex at height h in a stack of height L (a column fixed at the tray bends more towards the top)
    flex(h, L) { return L ? this.bend * h * Math.sqrt(h / L) : 0; }

    // Balance of everything above contact k: centre of mass, and how close the total force is to the edge of support.
    contact(k, s, acc) {
      const n = s.items.length, L = n * s.step; let mx = 0, mh = 0;
      for (let j = k; j < n; j++) { const h = (j + 0.5) * s.step; mx += s.items[j].off + this.flex(h, L); mh += h; }
      return this.measure(k, s, acc, mx / (n - k), mh / (n - k), L);
    }
    measure(k, s, acc, x, h, L) {
      const at = i => s.items[i].off + this.flex((i + 0.5) * s.step, L), a = at(k), b = k ? at(k - 1) : a;
      const mid = (a + b) / 2, half = Math.max(2, s.base / 2 - Math.abs(a - b) / 2) * (1 + s.p.brace);
      const H = h - k * s.step, arm = x - mid;
      const reach = arm + H * acc / s.g;        // where the combined pull of gravity, movement and wind meets the support
      return { k, H, arm, half, reach, load: Math.abs(reach) / half };
    }

    // s: items (with .off), step, base (width it stands on), full (goal height), g, p (numbers of this difficulty)
    // trayAcc: acceleration of the tray. windAcc: push of the wind divided by mass.
    step(dt, s, trayAcc, windAcc) {
      const n = s.items.length; if (!n || this.fallen) return;
      const p = s.p, L = n * s.step;
      // the arms work like a suspension: they smooth the tray's jerks and pass on only a part of them
      this.felt += (clamp(trayAcc, -60000, 60000) - this.felt) * Math.min(1, dt / p.armTime);
      const acc = -p.inertia * clamp(this.felt, -4500, 4500) + windAcc;      // in the tray's frame, things are thrown backwards

      // 1. bending
      const w = clamp(p.stiffness * s.full / L, p.stiffness, 24) * (s.glued ? 1.6 : 1);
      this.bendV += (-w * w * this.bend - 2 * p.damping * w * this.bendV + 1.5 * acc / Math.max(L, 60)) * dt;
      this.bend += this.bendV * dt;
      if (Math.abs(this.bend) > 0.24) { this.bend = clamp(this.bend, -0.24, 0.24); this.bendV = 0; }

      if (s.glued) {                              // the bond closes an open gap and holds
        this.slipV = this.rockV = this.load = 0; this.rock *= Math.exp(-7 * dt); if (this.rock < 0.004) { this.rock = 0; this.pivot = -1; }
        return;
      }

      // 2. sliding
      const grip = p.friction * s.g, pull = Math.abs(acc) - grip;
      if (this.slipV || pull > 0) {
        const d = this.slipV ? Math.sign(this.slipV) : Math.sign(acc), before = this.slipV;
        this.slipV += (acc - d * grip * 0.8) * dt;
        if (before && Math.sign(this.slipV) !== Math.sign(before)) this.slipV = 0;
        for (let j = 1; j < n; j++) s.items[j].off += this.slipV * dt * j / n * 0.5;
      }

      // 3. tipping
      if (this.pivot < 0 || this.pivot >= n) {
        let mx = 0, mh = 0, worst = null;
        for (let k = n - 1; k >= 0; k--) {
          const h = (k + 0.5) * s.step; mx += s.items[k].off + this.flex(h, L); mh += h;
          const c = this.measure(k, s, acc, mx / (n - k), mh / (n - k), L); if (!worst || c.load > worst.load) worst = c;
        }
        this.load = worst.load;
        if (worst.load > 1) { this.pivot = worst.k; this.dir = Math.sign(worst.reach); this.rock = this.rockV = 0; }
      }
      if (this.pivot >= 0) {
        const c = this.contact(this.pivot, s, acc), H = c.H, e = c.half - this.dir * c.arm, sin = Math.sin(this.rock), cos = Math.cos(this.rock);
        const inertia = 4 / 3 * (H * H + c.half * c.half);                   // a solid block turning about its lower edge
        this.load = c.load; this.half = s.base / 2;
        this.rockV += (this.dir * acc * (H * cos + e * sin) + s.g * (H * sin - e * cos)) / inertia * dt;
        this.rock += this.rockV * dt;
        // at this angle the centre of mass is above the edge; a little later it cannot be saved
        this.limit = Math.max(0.04, Math.atan2(Math.max(e, 0), H)) * p.rescue;
        if (this.rock <= 0) { this.rock = 0; this.rockV = 0; this.pivot = -1; }   // it lands flat again and the bump uses up the energy
        else if (this.rock >= this.limit) this.fallen = true;
      }
    }

    // an object that lands off centre turns the stack a little: lever x momentum / moment of inertia
    land(s, dx, speed) {
      const n = s.items.length, L = Math.max(60, n * s.step);
      this.bendV += clamp(s.p.impact * 3 * speed * dx / (n * L * L), -0.5, 0.5);
    }

    // position and angle of object i, relative to the tray's middle
    pose(i, s, h) {
      const L = s.items.length * s.step; if (h == null) h = (i + 0.5) * s.step;
      let x = s.items[i].off + this.flex(h, L), y = h, r = L ? this.bend * 1.5 * Math.sqrt(h / L) : 0;
      if (this.pivot >= 0 && i >= this.pivot && this.rock) {
        const k = this.pivot, px = s.items[k].off + this.flex((k + 0.5) * s.step, L) + this.dir * this.half, py = k * s.step, a = this.dir * this.rock, dx = x - px, dy = y - py;
        x = px + dx * Math.cos(a) + dy * Math.sin(a); y = py - dx * Math.sin(a) + dy * Math.cos(a); r += a;
      }
      return { x, y, r };
    }
  }

  // Wind: three strengths and two directions. It builds up and dies down slowly, and has small gusts.
  class Wind {
    constructor(cfg, rng) { this.cfg = cfg; this.rng = rng; this.reset(); }
    reset() { this.power = 0; this.dir = 1; this.v = 0; this.t = 0; this.left = this.cfg.calmStart; }
    set(power, dir) { this.power = power; if (dir) this.dir = dir; this.changed = true; }
    step(dt, chance) {
      this.t += dt; this.left -= dt;
      if (this.left <= 0) {
        const c = chance.map((v, i) => i === this.power ? 0 : v); let x = this.rng() * (c[0] + c[1] + c[2]), i = 0;
        while (i < 2 && (x -= c[i]) > 0) i++;
        const turn = this.power === 0 || this.rng() < 0.35;
        this.set(i, turn ? (this.rng() < 0.5 ? -1 : 1) : this.dir);
        this.left = this.cfg.hold[0] + this.rng() * (this.cfg.hold[1] - this.cfg.hold[0]);
      }
      const gust = 1 + this.cfg.gust * (0.6 * Math.sin(this.t * 1.7) + 0.4 * Math.sin(this.t * 4.1 + 1));
      this.v += (this.dir * this.cfg.speeds[this.power] * gust - this.v) * Math.min(1, dt / this.cfg.buildUp);
    }
    // air drag grows with the square of the wind speed
    get push() { return this.cfg.drag * this.v * Math.abs(this.v); }
  }
  CS.StackPhysics = StackPhysics; CS.Wind = Wind;
})();
