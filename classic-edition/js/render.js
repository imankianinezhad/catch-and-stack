// Draws the game on the canvas: character, stack, falling objects and effects.
(function () {
  const HERO = { w: 1060, h: 1260, paw: 88, feet: 1205, cx: 503 };     // measures of the character pictures
  const POSE = { 'hero-run1': { cx: 517, paw: 88, feet: 1160 }, 'hero-wobble': { cx: 503 }, 'hero-win': { cx: 575, feet: 1180 }, 'hero-sad': { cx: 530, feet: 1175 } };
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  class View {
    constructor(canvas, images) { this.c = canvas; this.g = canvas.getContext('2d'); this.img = images; this.parts = []; this.texts = []; this.shake = 0; this.face = 1; this.time = 0; this.blink = 0; this.lift = null; this.runT = 0; this.mood = 0; this.air = []; }
    resize(sim, hudPx) {
      const r = this.c.getBoundingClientRect(), dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const w = Math.max(1, r.width), h = Math.max(1, r.height);
      this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr);
      this.s = Math.min(h / 800, w / 350); const H = h / this.s, full = w / this.s, W = Math.min(full, 620);
      this.ox = (full - W) / 2; this.full = full; this.k = this.s * dpr; this.pxW = w;
      sim.resize(W, H, Math.min(hudPx / this.s + 6, H * 0.22), H - Math.max(26, H * 0.05));
    }
    toWorld(px) { return px / this.s; }
    pic(n, x, y, w, h, rot, a) {
      const im = this.img[n]; if (!im) return; const g = this.g;
      g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (a != null) g.globalAlpha *= a; g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
    }
    add(p) { if (this.parts.length < 260) this.parts.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, r: 0, vr: 0, life: 1, age: 0, w: 20, h: 20 }, p)); }
    say(text, x, y, color, big) { this.texts.push({ text, x, y, color: color || '#ff8a2b', age: 0, life: big ? 1.3 : 0.9, size: big ? 34 : 22 }); }
    fx(n, x, y, size, life) { this.add({ img: n, x, y, w: size, h: size, life: life || 0.45, pop: 1 }); }
    confetti(x, y, n) { const c = ['#ff86b8', '#ffc93f', '#ff8a2b', '#8fd0f5', '#a56bd6', '#ff5470']; if (reduce()) n = 8; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 260 + Math.random() * 420; this.add({ color: c[i % 6], x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 620, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, w: 6 + Math.random() * 6, h: 9 + Math.random() * 6, life: 1.8 + Math.random(), drag: 1.6 }); } }
    burstStack(items, type, dir, theme) {
      const d = theme.objects[type]; if (!d) return;
      items.forEach((it, i) => this.add({ img: d.img, x: it.x, y: it.y, r: it.r, w: d.w, h: d.h, vx: it.vx + dir * (20 + i * 7) + (Math.random() - 0.5) * 90, vy: -60 - Math.random() * 130, g: 1150, vr: it.vr + (Math.random() - 0.5) * 7 + dir * 1.5, life: 4, breaks: d, every: items.length > 18 && i % 2 }));
    }
    shatter(p, floor) {
      const d = p.breaks;
      if (d.shards[0] !== d.img) for (let i = 0; i < (p.every ? 1 : 2); i++) { const im = this.img[d.shards[Math.floor(Math.random() * d.shards.length)]], w = 22 + Math.random() * 10; this.add({ img: d.shards[Math.floor(Math.random() * d.shards.length)], x: p.x, y: floor - 8, w, h: im ? w * im.height / im.width : w, vx: p.vx * 0.4 + (Math.random() - 0.5) * 240, vy: -140 - Math.random() * 220, g: 900, vr: (Math.random() - 0.5) * 12, life: 0.9 + Math.random() * 0.4, floor }); }
      else this.add({ img: d.img, x: p.x, y: floor - 8, w: p.w, h: p.h, vx: p.vx * 0.6, vy: -190, g: 900, r: p.r, vr: p.vr, life: 0.9, floor });
    }
    clearFx() { this.parts = []; this.texts = []; this.lift = null; this.shake = 0; }

    // moving air: pale streaks and small leaves that follow the real wind speed
    wind(sim, dt) {
      const g = this.g, v = sim.wind.v, k = Math.min(1, Math.abs(v) / sim.cfg.wind.speeds[2]), still = reduce(); if (k < 0.08) { this.air = []; return; }
      const W = sim.W, x0 = -this.ox, full = this.full, want = Math.round((still ? 4 : 7) + k * (still ? 4 : 13)), d = Math.sign(v);
      while (this.air.length < want) this.air.push({ x: x0 + Math.random() * full, y: sim.hudY + 50 + Math.random() * (sim.floorY - sim.hudY - 120), s: 0.7 + Math.random() * 0.7, p: Math.random() * 7, leaf: this.air.length % 4 === 3 });
      if (this.air.length > want) this.air.length = want;
      g.lineCap = 'round';
      for (const a of this.air) {
        if (!still) a.x += v * 3.4 * a.s * dt; a.p += dt * (1 + 2 * k);
        if (a.x > x0 + full + 60) a.x = x0 - 60; if (a.x < x0 - 60) a.x = x0 + full + 60;
        const y = a.y + Math.sin(a.p) * 8, len = (26 + 60 * k) * a.s;
        if (a.leaf) { g.save(); g.translate(a.x, y); g.rotate(a.p * 1.6 * d); g.globalAlpha = Math.min(1, k * 2); g.fillStyle = '#ff8a2b'; g.strokeStyle = '#43203f'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-8, 0); g.quadraticCurveTo(0, -7, 8, 0); g.quadraticCurveTo(0, 7, -8, 0); g.fill(); g.stroke(); g.restore(); }
        else { g.globalAlpha = 0.35 + 0.4 * k; g.strokeStyle = '#fff'; g.lineWidth = 2 + 1.6 * k; g.beginPath(); g.moveTo(a.x - d * len, y); g.quadraticCurveTo(a.x - d * len * 0.4, y - 7, a.x, y); g.stroke(); g.globalAlpha = 1; }
      }
    }

    draw(sim, dt, menu) {
      const g = this.g, th = sim.theme; this.time += dt;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height);
      if (menu) return;
      let sx = 0, sy = 0; if (this.shake > 0 && !reduce()) { sx = (Math.random() - 0.5) * this.shake * 14; sy = (Math.random() - 0.5) * this.shake * 14; } this.shake = Math.max(0, this.shake - dt * 2.4);
      g.setTransform(this.k, 0, 0, this.k, (this.ox + sx) * this.k, sy * this.k);
      const st = sim.state, H = sim.hero, playing = st === 'play';

      if (playing && sim.slowK < 0.98) { g.fillStyle = 'rgba(79,168,240,' + (0.3 * (1 - sim.slowK)).toFixed(3) + ')'; g.fillRect(-this.ox, 0, this.full, sim.H); }
      if (playing) this.wind(sim, dt);

      // goal line
      if (sim.type && playing) {
        const y = sim.baseY - sim.needed * sim.def.step, half = 78, near = sim.progress > 0.75;
        g.strokeStyle = near ? '#e2497f' : 'rgba(91,58,146,.55)'; g.lineWidth = 3; g.lineCap = 'round'; g.setLineDash([2, 9]);
        g.beginPath(); g.moveTo(H.x - half, y); g.lineTo(H.x + half, y); g.stroke(); g.setLineDash([]);
        g.fillStyle = near ? '#e2497f' : '#5b3a92'; g.font = '800 14px "Baloo 2",Nunito,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
        const right = H.x + half + 44 < sim.W; g.textAlign = right ? 'left' : 'right'; g.fillText('Goal', H.x + (right ? half + 7 : -half - 7), y + 1);
      }
      const sorted = sim.falling, objs = f => {
        const d = th.special[f.type] || th.objects[f.type];
        if (th.special[f.type]) this.pic('fx-sparkle', f.x, f.y, 86, 86, this.time, 0.45);
        this.pic(d.img, f.x, f.y, f.w, f.h, Math.sin(this.time * 2.4 + f.spin) * (f.type === 'star' ? 0.3 : 0.07));
        if (d.name && th.special[f.type]) { g.font = '800 14px "Baloo 2",Nunito,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#fff8e6'; g.strokeText(d.name, f.x, f.y + 32); g.fillStyle = '#43203f'; g.fillText(d.name, f.x, f.y + 32); }
      };
      for (const f of sorted) if (f.passed) objs(f);

      // character
      let pose = 'hero-stand', bob = 0, sq = 1; const sp = Math.abs(H.v);
      if (sp > 40 && playing) this.face = H.v > 0 ? 1 : -1;
      if (st === 'fail' || st === 'over') pose = 'hero-sad';
      else if (st === 'complete') { pose = 'hero-win'; bob = Math.abs(Math.sin(this.time * 7)) * 20; }
      else if (sp > 60) { this.runT += dt * (5 + sp / 90); pose = Math.sin(this.runT) > 0 ? 'hero-run1' : 'hero-stand'; bob = Math.abs(Math.cos(this.runT)) * 3; }
      else sq = 1 + Math.sin(this.time * 3) * 0.008;
      if (playing && sim.warning) pose = 'hero-wobble';
      const m = Object.assign({}, HERO, POSE[pose]), u = sim.cfg.hero.feetToTray / (HERO.feet - HERO.paw);
      g.fillStyle = 'rgba(80,40,20,.22)'; g.beginPath(); g.ellipse(H.x, sim.floorY + 1, 46 - bob * 0.6, 8 - bob * 0.1, 0, 0, 7); g.fill();
      const flip = this.face < 0 ? -1 : 1, im = this.img[pose];
      if (im) { g.save(); g.translate(H.x, sim.floorY - bob); g.scale(flip * u, u * sq); g.drawImage(im, -m.cx, -m.feet, HERO.w, HERO.h); g.restore(); }

      // tray and stack
      if (playing) {
        const c = sim.cfg.hero, bb = bob * 0.5;
        this.pic('tray', H.x, sim.baseY + c.trayH / 2 - 1.5 - bb, c.trayW, c.trayH);
        if (sim.type) {
          const d = sim.def, n = sim.stack.length, poses = sim.poses();
          for (let i = 0; i < n; i++) {
            const it = sim.stack[i], q0 = poses[i]; let x = H.x + q0.x, y = sim.baseY - q0.y - bb;
            const age = sim.t - it.at, q = Math.min(1, age / 0.1);
            if (q < 1) { x += (H.x + it.from.dx - x) * (1 - q) * 0.6; y -= (1 - q) * 6; }
            const top = n - i, wave = sim.t - sim.stack[n - 1].at, hop = top < 6 && wave < 0.22 ? Math.sin(wave / 0.22 * Math.PI) * -1.6 : 0;
            const jig = sim.warning ? Math.sin(this.time * 38 + i) * 0.012 : 0;
            this.pic(d.img, x, y - hop, d.w, d.h, q0.r + jig);
            if (sim.helpers.glue > 0) {                        // drops of glue along the lower edge
              g.save(); g.translate(x, y); g.rotate(q0.r); g.fillStyle = '#f0b429'; g.strokeStyle = '#a86a00'; g.lineWidth = 1.5;
              for (let e = -1; e < 2; e++) { g.beginPath(); g.ellipse(e * d.base * 0.27 + (i % 3 - 1) * 3, d.step / 2, 5, 3.6, 0, 0, 7); g.fill(); g.stroke(); } g.restore();
            }
          }
          if (sim.warning) this.pic('fx-drops', sim.topX + 58 * (sim.topX > sim.W - 100 ? -1 : 1), sim.topY + 8 + Math.sin(this.time * 9) * 4, 44, 44);
        }
      } else if (st === 'complete' && sim.type) {
        const d = sim.def, t = sim.stateT, up = Math.max(0, t - 2.55), rise = up * up * 1500, c = sim.cfg.hero, glow = t * 26;
        this.pic('tray', H.x, sim.baseY - 14 - rise + c.trayH / 2, c.trayW, c.trayH);
        for (let i = 0; i < sim.stack.length; i++) { const p = Math.max(0, 1 - Math.abs(glow - i) / 5); this.pic(d.img, H.x + sim.stack[i].off * (1 - Math.min(1, t * 3)), sim.baseY - 14 - (i + 0.5) * d.step - rise, d.w * (1 + p * 0.12), d.h * (1 + p * 0.12)); }
        if (up > 0 && !reduce()) this.add({ color: '#ffc93f', x: H.x + (Math.random() - 0.5) * 80, y: sim.baseY - rise, vy: 90, w: 7, h: 7, life: 0.5, r: 1 });
      }
      if (st === 'fail') this.pic('fx-spiral', H.x, sim.floorY - 134, 40, 40, this.time * 5);
      for (const f of sorted) if (!f.passed) objs(f);

      // effects
      for (const p of this.parts) {
        p.age += dt; if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt * 0.5; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        if (p.breaks && p.y > sim.floorY - 6) { this.shatter(p, sim.floorY); p.age = p.life; continue; }
        if (p.floor && p.y > p.floor - 5 && p.vy > 0) { p.y = p.floor - 5; p.vy *= -0.35; p.vx *= 0.6; p.vr *= 0.5; }
        const f = p.age / p.life, a = Math.max(0, Math.min(1, (1 - f) * 3)), k = p.pop ? 0.5 + 0.7 * Math.min(1, f * 3) : 1;
        if (p.img) this.pic(p.img, p.x, p.y, p.w * k, p.h * k, p.r, a);
        else { g.save(); g.globalAlpha = a; g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, p.vr ? Math.cos(p.age * 9) : 1); g.fillStyle = p.color; g.beginPath(); g.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 2); g.fill(); g.restore(); }
      }
      this.parts = this.parts.filter(p => p.age < p.life);
      for (const t of this.texts) {
        t.age += dt; const f = t.age / t.life, k = Math.min(1, f * 6);
        g.save(); g.globalAlpha = Math.max(0, Math.min(1, (1 - f) * 3)); g.translate(Math.max(92, Math.min(sim.W - 92, t.x)), t.y - 34 * f); g.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k);
        g.font = '800 ' + t.size + 'px "Baloo 2",Nunito,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = '#43203f'; g.strokeText(t.text, 0, 0); g.fillStyle = t.color; g.fillText(t.text, 0, 0); g.restore();
      }
      this.texts = this.texts.filter(t => t.age < t.life);
    }
  }
  CS.View = View;
})();
