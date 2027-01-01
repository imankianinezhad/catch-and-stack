// Draws the Endless Edition: sky, character, stack, falling objects, power-up visuals, debris and effects.
(function () {
  const HERO = { w: 1060, h: 1260, paw: 88, feet: 1205, cx: 503 };     // measures of the character pictures
  const POSE = { 'hero-run1': { cx: 517, paw: 88, feet: 1160 }, 'hero-wobble': { cx: 503 }, 'hero-win': { cx: 575, feet: 1180 }, 'hero-sad': { cx: 530, feet: 1175 } };
  const INK = '#43203f', reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches, font = s => '800 ' + s + 'px "Baloo 2",Nunito,sans-serif';
  const SKY = [[0, [158, 222, 255], [226, 246, 255]], [1500, [104, 186, 245], [188, 232, 255]], [3000, [255, 158, 150], [255, 222, 168]], [4500, [116, 84, 190], [246, 150, 178]], [6500, [34, 24, 84], [92, 62, 160]], [1e9, [34, 24, 84], [92, 62, 160]]];
  const mix = (a, b, t) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)) + ')', hash = i => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s); };

  class View {
    constructor(canvas, sky, room, images) {
      this.c = canvas; this.g = canvas.getContext('2d'); this.sky = sky; this.sg = sky.getContext('2d'); this.room = room; this.img = images; this.shakeOn = true;
      this.parts = []; this.texts = []; this.shake = 0; this.face = 1; this.time = 0; this.runT = 0; this.skyAt = -1; this.tints = {};
      this.debris = new CS.Debris((b, power, broke) => this.impact(b, power, broke)); this.onSound = () => {};
    }
    resize(sim, hudPx) {
      const r = this.c.getBoundingClientRect(), dpr = Math.min(2.5, window.devicePixelRatio || 1), w = Math.max(1, r.width), h = Math.max(1, r.height);
      this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr); this.sky.width = Math.round(w); this.sky.height = Math.round(h);
      this.s = Math.min(h / 800, w / 350); const H = h / this.s, full = w / this.s, W = Math.min(full, 620);
      this.ox = (full - W) / 2; this.full = full; this.k = this.s * dpr; this.skyAt = -1;
      sim.resize(W, H, Math.min(hudPx / this.s + 6, H * 0.24), H - Math.max(26, H * 0.05)); this.floor = sim.floorY;
    }
    toWorld(px) { return px / this.s; }
    pic(n, x, y, w, h, rot, a) {
      const im = typeof n === 'string' ? this.img[n] : n; if (!im) return; const g = this.g;
      g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (a != null) g.globalAlpha *= a; g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
    }
    // golden version of an object picture, made once
    golden(n) {
      if (this.tints[n]) return this.tints[n]; const im = this.img[n]; if (!im) return null;
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d');
      g.drawImage(im, 0, 0); g.globalCompositeOperation = 'color'; const f = g.createLinearGradient(0, 0, 0, c.height); f.addColorStop(0, '#ffdf3a'); f.addColorStop(1, '#ff9d00'); g.fillStyle = f; g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0); return this.tints[n] = c;
    }
    // ---- effects ----
    add(p) { if (this.parts.length < 260) this.parts.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, r: 0, vr: 0, life: 1, age: 0, w: 20, h: 20 }, p)); }
    say(text, x, y, color, size, life) { if (this.texts.length > 7) this.texts.shift(); this.texts.push({ text, x, y, color: color || '#ff8a2b', age: 0, life: life || 0.9, size: size || 22 }); }
    fx(n, x, y, size, life) { this.add({ img: n, x, y, w: size, h: size, life: life || 0.45, pop: 1 }); }
    confetti(x, y, n, gold) { const c = gold ? ['#ffc93f', '#fff3bd', '#ff9d00'] : ['#ff86b8', '#ffc93f', '#ff8a2b', '#8fd0f5', '#a56bd6', '#ff5470']; if (reduce()) n = Math.min(n, 8); for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = 200 + Math.random() * 360; this.add({ color: c[i % c.length], x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 620, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, w: 6 + Math.random() * 6, h: 9 + Math.random() * 6, life: 1.2 + Math.random(), drag: 1.6 }); } }
    dust(x, y, n, size) { for (let i = 0; i < n; i++) this.add({ puff: 1, x: x + (Math.random() - 0.5) * size, y: y - Math.random() * 6, vx: (Math.random() - 0.5) * 150, vy: -20 - Math.random() * 60, w: size * (0.3 + Math.random() * 0.4), life: 0.5 + Math.random() * 0.4, drag: 2 }); }
    impact(b, power, broke) {
      const f = this.floor; if (this.debris.sounds <= 0) { this.onSound({ type: b.kind === 'gold' ? 'gold' : b.type, power, broke }); this.debris.sounds = 0.045; }
      this.dust(b.x, f, broke ? 3 : 2, b.kind === 'gold' ? 60 : 30); this.shake = Math.max(this.shake, Math.min(0.55, power / 2400 + (b.kind === 'gold' ? 0.3 : 0)));
      if (power > 420 && Math.random() < 0.35) this.ring(b.x, f - 4, b.d.color);
      if (broke) for (let i = 0; i < b.d.pieces; i++) { const n = b.d.shards[Math.floor(Math.random() * b.d.shards.length)], im = this.img[n], w = 18 + Math.random() * 14; if (im) this.add({ img: n, x: b.x + (Math.random() - 0.5) * b.w * 0.6, y: f - 8, w, h: w * im.height / im.width, vx: b.vx * 0.4 + (Math.random() - 0.5) * 300, vy: -power * (0.2 + Math.random() * 0.45), g: 1100, vr: (Math.random() - 0.5) * 15, life: 1 + Math.random() * 0.6, floor: f }); }
    }
    ring(x, y, color) { this.add({ ring: 1, x, y, color, w: 12, life: 0.3 }); }
    clearFx() { this.parts = []; this.texts = []; this.shake = 0; this.debris.clear(); }

    // ---- sky behind the kitchen, redrawn only while the camera moves ----
    drawSky(cam) {
      const alt = cam * 0.75; if (Math.abs(alt - this.skyAt) < 0.4) return; this.skyAt = alt;
      this.room.style.transform = 'translateY(' + (alt * this.s).toFixed(1) + 'px)'; this.room.style.visibility = alt > 900 ? 'hidden' : '';
      if (alt < 1) return;
      const g = this.sg, W = this.sky.width, H = this.sky.height, s = this.s; let i = 1; while (alt > SKY[i][0]) i++;
      const a = SKY[i - 1], b = SKY[i], t = Math.min(1, (alt - a[0]) / (b[0] - a[0])), gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, mix(a[1], b[1], t)); gr.addColorStop(1, mix(a[2], b[2], t)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const stars = Math.max(0, Math.min(1, (alt - 3300) / 2000));
      if (stars) { g.fillStyle = '#fff'; for (let k = 0; k < 70; k++) { const y = (hash(k) * 900 + alt * 0.25) % 900 * s; g.globalAlpha = stars * (0.4 + 0.6 * hash(k + 9)); g.beginPath(); g.arc(hash(k + 40) * W, y, (1 + 1.6 * hash(k + 80)) * s, 0, 7); g.fill(); } g.globalAlpha = 1; }
      const from = Math.floor((alt - 200) / 190), to = Math.ceil((alt + 900) / 190);       // clouds have fixed places in the sky
      for (let k = Math.max(4, from); k <= to; k++) { const y = (800 - (k * 190 - alt)) * s, x = hash(k) * W, z = (46 + 50 * hash(k + 3)) * s; g.globalAlpha = Math.max(0.12, 0.85 - alt / 9000); this.cloud(g, x, y, z, '#fff'); } g.globalAlpha = 1;
    }
    cloud(g, x, y, r, color) { g.fillStyle = color; g.beginPath(); for (const [dx, dy, k] of [[-1, 0.1, 0.55], [-0.4, -0.25, 0.7], [0.35, -0.3, 0.78], [1, 0.08, 0.55], [0, 0.2, 0.6]]) { g.moveTo(x + dx * r + k * r, y + dy * r); g.arc(x + dx * r, y + dy * r, k * r, 0, 7); } g.fill(); }

    // ---- objects ----
    item(s, x, y, w, h, r, a) {
      const g = this.g, d = CS.THEME.objects[s.type];
      if (s.kind === 'gold') {
        g.save(); g.translate(x, y); g.rotate(r || 0); if (a != null) g.globalAlpha *= a; const f = g.createLinearGradient(0, -h / 2, 0, h / 2); f.addColorStop(0, '#ffe680'); f.addColorStop(0.5, '#ffc22e'); f.addColorStop(1, '#f08a00');
        g.fillStyle = f; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.roundRect(-w / 2 + 1.5, -h / 2 + 1.5, w - 3, h - 3, Math.min(9, h / 4)); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.roundRect(-w / 2 + 8, -h / 2 + 6, w - 16, 4, 2); g.fill();
        const im = this.img[CS.CFG.mixTypes ? 'bonus-star' : d.img]; if (im) { const k = Math.min((w * 0.4) / im.width, (h * 0.55) / im.height); g.drawImage(im, -w * 0.25 - im.width * k / 2, 2 - im.height * k / 2, im.width * k, im.height * k); }
        g.font = font(Math.min(20, h * 0.5)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = INK; g.strokeText('×' + s.count, w * 0.22, 3); g.fillStyle = '#fff8e6'; g.fillText('×' + s.count, w * 0.22, 3); g.restore(); return;
      }
      if (s.kind === 'super') {
        g.save(); g.globalAlpha *= a == null ? 1 : a; g.shadowColor = '#ffb400'; g.shadowBlur = 14 * this.k; this.pic(this.golden(d.img), x, y, w, h, r); g.restore();
        this.pic('bonus-star', x, y, Math.min(24, h * 0.9), Math.min(24, h * 0.9), (r || 0) + Math.sin(this.time * 4) * 0.15, a); return;
      }
      this.pic(d.img, x, y, w, h, r, a);
    }
    drop(f) {
      if (f.kind === 'power') {
        const pulse = 1 + Math.sin(this.time * 6 + f.spin) * 0.06, star = f.type === 'star'; this.pic('fx-sparkle', f.x, f.y, 92, 92, this.time, 0.45);
        this.pic(star ? 'bonus-star' : 'pw-' + f.type, f.x, f.y, f.w * pulse, f.h * pulse, Math.sin(this.time * 2.4 + f.spin) * 0.14);
        this.tag(CS.POWERS[f.type].name, f.x, f.y + 40, '#fff8e6');
      } else { if (f.kind === 'super') this.pic('fx-sparkle', f.x, f.y, f.w * 1.5, f.w * 1.5, this.time, 0.5); this.item(f, f.x, f.y, f.w, f.h, Math.sin(this.time * 2.4 + f.spin) * 0.07); if (f.kind === 'super') this.tag('Super ' + CS.THEME.objects[f.type].name, f.x, f.y + f.h / 2 + 14, '#ffdf3a'); }
    }
    tag(text, x, y, color) { const g = this.g; g.font = font(15); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = INK; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y); }
    mark(sim, h, label, color) {                            // dashed height line
      const y = sim.baseY - h + sim.cam, g = this.g; if (y < sim.hudY + 24 || y > sim.baseY - 20 || h < 60) return;
      const x = Math.max(70, Math.min(sim.W - 116, sim.hero.x)); g.strokeStyle = color; g.lineWidth = 3; g.lineCap = 'round'; g.setLineDash([2, 9]); g.beginPath(); g.moveTo(x - 62, y); g.lineTo(x + 62, y); g.stroke(); g.setLineDash([]);
      g.font = font(14); g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#fff8e6'; g.strokeText(label, x + 69, y + 1); g.fillStyle = color; g.fillText(label, x + 69, y + 1);
    }

    draw(sim, dt, menu, info) {
      const g = this.g; this.time += dt; this.drawSky(menu ? 0 : sim.cam);
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height); if (menu) return;
      let sx = 0, sy = 0; if (this.shake > 0 && this.shakeOn && !reduce()) { sx = (Math.random() - 0.5) * this.shake * 14; sy = (Math.random() - 0.5) * this.shake * 14; } this.shake = Math.max(0, this.shake - dt * 2.4);
      g.setTransform(this.k, 0, 0, this.k, (this.ox + sx) * this.k, sy * this.k);
      const st = sim.state, H = sim.hero, playing = st === 'play', pressing = st === 'compact', P = sim.power, lv = sim.progress.level, B = sim.body, high = Math.min(1, sim.cam / 90);

      if (playing && info) { if (info.next) this.mark(sim, info.next.at * 100, info.next.at + ' m', '#5b3a92'); if (info.best > 1 && (!info.next || Math.abs(info.best - info.next.at) > 0.25)) this.mark(sim, info.best * 100, 'Best', '#c2306a'); }
      if (P.on('slow')) { g.fillStyle = 'rgba(79,168,240,.13)'; g.fillRect(-this.ox, 0, this.full, sim.H); }
      if (P.on('speed') && playing) {                     // the whole game rushes past
        g.fillStyle = 'rgba(255,106,61,.12)'; g.fillRect(-this.ox, 0, this.full, sim.H);
        if (!reduce()) { g.lineWidth = 4; g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const x = hash(i + 5) * this.full - this.ox, y = (hash(i) * 900 + this.time * 1500) % 1000 - 100; g.strokeStyle = i % 2 ? 'rgba(255,122,69,.4)' : 'rgba(255,225,77,.55)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 60); g.stroke(); } }
      }
      for (const f of sim.falling) if (f.passed) this.drop(f);

      // character, on the kitchen floor or riding a cloud
      let pose = 'hero-stand', bob = 0, sq = 1; const sp = Math.abs(H.v);
      if (sp > 40 && playing) this.face = H.v > 0 ? 1 : -1;
      if (st === 'fail' || st === 'over') pose = 'hero-sad';
      else if (pressing) { pose = 'hero-win'; bob = 0; }
      else if (sp > 60) { this.runT += dt * (5 + sp / 90); pose = Math.sin(this.runT) > 0 ? 'hero-run1' : 'hero-stand'; bob = Math.abs(Math.cos(this.runT)) * 3; }
      else sq = 1 + Math.sin(this.time * 3) * 0.008;
      if (playing && B.warning) pose = 'hero-wobble';
      const m = Object.assign({}, HERO, POSE[pose]), u = sim.cfg.hero.feetToTray / (HERO.feet - HERO.paw);
      if (high > 0) { g.globalAlpha = high; this.cloud(g, H.x + 2, sim.floorY + 15, 58, 'rgba(91,58,146,.35)'); this.cloud(g, H.x, sim.floorY + 11, 56, '#fff'); g.globalAlpha = 1; }
      g.fillStyle = 'rgba(80,40,20,.22)'; g.beginPath(); g.ellipse(H.x, sim.floorY + 1, 46 - bob * 0.6, 8 - bob * 0.1, 0, 0, 7); g.fill();
      if (P.on('speed') && playing) {
        if (sp > 120 && !reduce()) for (let i = 0; i < 4; i++) { const l = 30 + 40 * hash(i + Math.floor(this.time * 18)), y = sim.floorY - 14 - i * 26; g.strokeStyle = i % 2 ? '#ff7a45' : '#ffe14d'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(H.x - this.face * 52, y); g.lineTo(H.x - this.face * (52 + l), y); g.stroke(); }
        g.fillStyle = 'rgba(255,122,69,.5)'; g.beginPath(); g.ellipse(H.x, sim.floorY - 2, 50, 11, 0, 0, 7); g.fill();
      }
      const flip = this.face < 0 ? -1 : 1, im = this.img[pose];
      if (im) { g.save(); g.translate(H.x, sim.floorY - bob); g.scale(flip * u, u * sq); g.drawImage(im, -m.cx, -m.feet, HERO.w, HERO.h); g.restore(); }

      if (playing || pressing) this.drawStack(sim, bob * 0.5, high);
      if (st === 'fail' && sim.stateT > 0.5) this.pic('fx-spiral', H.x, sim.floorY - 134, 40, 40, this.time * 5);
      for (const f of sim.falling) if (!f.passed) this.drop(f);

      // player level rewards: a trail from the tray
      const L = CS.LEVELS; if (playing && lv >= L.trailFrom && sp > 160 && !reduce() && Math.random() < dt * 26) this.add({ color: lv >= L.goldFrom ? '#ffc93f' : ['#ff86b8', '#8fd0f5', '#ffc93f', '#a56bd6'][Math.floor(Math.random() * 4)], x: H.x - this.face * 56, y: sim.baseY + 6 + Math.random() * 10, vy: 40, w: 7, h: 7, r: 1, vr: 4, life: 0.5 });

      const rate = st === 'fail' && sim.stateT < sim.cfg.time.slowmo ? sim.cfg.time.slowmoRate : 1;
      this.debris.step(Math.min(dt, 0.04) * rate, sim);
      for (const b of this.debris.list) this.item(b, b.x, b.y, b.w, b.h, b.r, Math.min(1, (b.life - b.age) * 3));
      this.drawFx(sim, dt * rate);
    }

    drawStack(sim, bb, high) {
      const g = this.g, B = sim.body, H = sim.hero, c = sim.cfg.hero, P = sim.power, q = B.squash, n = B.items.length, playing = sim.state === 'play';
      if (n) {
        g.save(); if (sim.cam > 1) { g.beginPath(); g.rect(-this.ox, -50, this.full, sim.baseY + 52); g.clip(); }
        const last = B.items[n - 1], wave = sim.t - last.at, glue = P.on('glue'), tape = P.on('bandage'); let taped = 0;
        for (let i = 0; i < n; i++) {
          const s = B.items[i], p = sim.itemPos(s); if (p.y > sim.baseY + 40) continue;
          let x = p.x, y = p.y - bb; const age = sim.t - s.at, k = Math.min(1, age / 0.1);
          if (k < 1 && playing) { x += (H.x + s.from.dx - x) * (1 - k) * 0.6; y -= (1 - k) * 6; }
          const hop = n - i < 9 && wave < 0.26 && playing ? Math.sin(wave / 0.26 * Math.PI) * 3.4 * Math.sqrt(last.mass) * (1 - (n - i) / 9) : 0, jig = B.warning && playing ? Math.sin(this.time * 38 + i) * 0.012 : 0, a = B.angle(p.h) + (s.set || 0) + jig;
          const pop = s.kind === 'gold' && age < 0.35 ? 1 + Math.sin(age / 0.35 * Math.PI) * 0.18 : 1;
          this.item(s, x, y + hop, s.w * (1 + (1 - q) * 0.25) * pop, Math.max(2, s.h * q) * pop, a);
          const edge = y - s.step * q / 2 + hop;
          if (glue && i < n - 1) { g.fillStyle = '#f0b429'; g.strokeStyle = '#a86a00'; g.lineWidth = 1.5; for (const e of [-0.27, 0.05, 0.3]) { const r = 3.5 + 2 * hash(i + e * 10); g.beginPath(); g.ellipse(x + e * s.w, edge + 2, r + 1.5, r + 1 + Math.sin(this.time * 3 + i) * 0.8, a, 0, 7); g.fill(); g.stroke(); } }
          if (tape && p.h - taped > 62 && i > 0) { taped = p.h; g.save(); g.translate(x, y); g.rotate(a + (i % 2 ? 0.32 : -0.32)); const w = Math.max(64, s.w * 0.95); g.fillStyle = '#ffe2bd'; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.roundRect(-w / 2, -8, w, 16, 8); g.fill(); g.stroke(); g.fillStyle = '#fff8e6'; g.fillRect(-11, -7, 22, 14); g.fillStyle = '#c98d6a'; for (const d of [-5, 0, 5]) { g.beginPath(); g.arc(d, 0, 1.6, 0, 7); g.fill(); } g.restore(); }
        }
        g.restore();
        if (B.slipping > 0 && playing && !reduce()) { const s = (Math.sin(this.time * 30) > 0 ? 1 : -1), y = sim.topY + 26; g.strokeStyle = '#fff8e6'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(sim.topX + s * (last.w / 2 + 8), y + i * 12); g.lineTo(sim.topX + s * (last.w / 2 + 22), y + i * 12); g.stroke(); } }
      }
      this.pic('tray', H.x, sim.baseY + c.trayH / 2 - 1.5 - bb, c.trayW, c.trayH);
      if (high > 0 && n) { const x = H.x + B.lean(sim.cam) / 2; g.globalAlpha = high; this.cloud(g, x + 2, sim.baseY - 24, 46, 'rgba(91,58,146,.35)'); this.cloud(g, x, sim.baseY - 28, 44, '#fff'); g.globalAlpha = 1; }   // lower part of the stack is under the clouds
      if (!n) return;
      if (B.warning && playing) this.pic('fx-drops', sim.topX + 58 * (sim.topX > sim.W - 100 ? -1 : 1), sim.topY + 8 + Math.sin(this.time * 9) * 4, 44, 44);
      if (sim.state === 'compact') {                      // the press
        const w = Math.max(130, B.width * 1.4), t = sim.stateT / sim.cfg.time.compact, y = sim.topY - Math.max(0, 0.15 - t) * 900, x = H.x;
        g.strokeStyle = INK; g.lineWidth = 3; g.fillStyle = '#b9a0f0'; g.beginPath(); g.roundRect(x - 13, y - 420, 26, 400, 4); g.fill(); g.stroke();
        g.fillStyle = '#8f6be0'; g.beginPath(); g.roundRect(x - w / 2, y - 26, w, 25, 8); g.fill(); g.stroke(); g.fillStyle = '#ffe14d'; for (let i = -2; i <= 2; i++) { g.beginPath(); g.arc(x + i * w / 5.4, y - 13, 4, 0, 7); g.fill(); }
        if (Math.random() < 0.5) this.add({ puff: 1, x: x + (Math.random() < 0.5 ? -1 : 1) * w / 2, y: y + 10, vx: (Math.random() - 0.5) * 220, vy: -30, w: 26, life: 0.4 });
      }
    }

    drawFx(sim, dt) {
      const g = this.g;
      for (const p of this.parts) {
        p.age += dt; if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt * 0.5; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        if (p.floor && p.y > p.floor - 5 && p.vy > 0) { p.y = p.floor - 5; p.vy *= -0.35; p.vx *= 0.6; p.vr *= 0.5; }
        const f = p.age / p.life, a = Math.max(0, Math.min(1, (1 - f) * 3)), k = p.pop ? 0.5 + 0.7 * Math.min(1, f * 3) : 1;
        if (p.img) this.pic(p.img, p.x, p.y, p.w * k, p.h * k, p.r, a);
        else if (p.puff) { g.globalAlpha = a * 0.8; g.fillStyle = '#fff3dc'; g.strokeStyle = 'rgba(120,80,60,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, p.w / 2 * (0.6 + f * 0.7), 0, 7); g.fill(); g.stroke(); g.globalAlpha = 1; }
        else if (p.ring) { g.globalAlpha = a; g.strokeStyle = INK; g.lineWidth = 4; for (let i = 0; i < 7; i++) { const t = -Math.PI * (i + 0.5) / 7, r0 = 14 + f * 26, r1 = r0 + 13 * (1 - f); g.beginPath(); g.moveTo(p.x + Math.cos(t) * r0, p.y + Math.sin(t) * r0); g.lineTo(p.x + Math.cos(t) * r1, p.y + Math.sin(t) * r1); g.stroke(); } g.globalAlpha = 1; }
        else { g.save(); g.globalAlpha = a; g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, p.vr ? Math.cos(p.age * 9) : 1); g.fillStyle = p.color; g.beginPath(); g.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 2); g.fill(); g.restore(); }
      }
      this.parts = this.parts.filter(p => p.age < p.life);
      for (const t of this.texts) {
        t.age += dt; const f = t.age / t.life, k = Math.min(1, f * 6);
        g.save(); g.font = font(t.size); const half = g.measureText(t.text).width / 2 + 8; g.globalAlpha = Math.max(0, Math.min(1, (1 - f) * 3)); g.translate(Math.max(half, Math.min(sim.W - half, t.x)), Math.max(sim.hudY + 30, t.y) - 34 * f); g.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k);
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = INK; g.strokeText(t.text, 0, 0); g.fillStyle = t.color; g.fillText(t.text, 0, 0); g.restore();
      }
      this.texts = this.texts.filter(t => t.age < t.life);
    }
  }
  CS.View = View;
})();
