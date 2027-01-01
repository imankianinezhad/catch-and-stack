// Every sound is made here with the Web Audio API, so there are no audio files and no licences to track.
(function () {
  let ctx, master, sfx, music, noiseBuf, timer = null, nextT = 0, beat = 0, tense = null, duck = 1, scene = 'menu';
  const S = { sfxOn: true, musicOn: true, master: 0.8, sfx: 0.9, music: 0.5 };
  const rnd = (a, b) => a + Math.random() * (b - a), hz = m => 440 * Math.pow(2, (m - 69) / 12);

  function apply() {
    if (!ctx) return; const t = ctx.currentTime;
    master.gain.setTargetAtTime(S.master, t, 0.02);
    sfx.gain.setTargetAtTime(S.sfxOn ? S.sfx : 0, t, 0.02);
    music.gain.setTargetAtTime(S.musicOn ? S.music * 0.42 * duck : 0, t, 0.08);
  }
  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC({ latencyHint: 'interactive' });
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 6; lim.connect(ctx.destination);
      master = ctx.createGain(); sfx = ctx.createGain(); music = ctx.createGain(); music.gain.value = 0;
      sfx.connect(master); music.connect(master); master.connect(lim);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      apply();
    }
    if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
    if (!timer) { nextT = 0; timer = setInterval(schedule, 60); }
  }
  // one tone: frequency slides f0 -> f1, short attack, exponential decay
  function tone(o) {
    const t = ctx.currentTime + (o.at || 0), osc = ctx.createOscillator(), g = ctx.createGain(), d = o.d || 0.15;
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.slide || d));
    if (o.vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.vib; lg.gain.value = o.vibAmt || 20; l.connect(lg).connect(osc.frequency); l.start(t); l.stop(t + d); }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v || 0.25, t + (o.a || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g).connect(o.bus || sfx); osc.start(t); osc.stop(t + d + 0.03);
  }
  function noise(o) {
    const t = ctx.currentTime + (o.at || 0), n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), d = o.d || 0.1;
    n.buffer = noiseBuf; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d); f.Q.value = o.q || 1;
    g.gain.setValueAtTime(o.v || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    n.connect(f).connect(g).connect(o.bus || sfx); n.start(t, Math.random() * 0.5); n.stop(t + d + 0.02);
  }
  const run = (notes, gap, o) => notes.forEach((m, i) => tone(Object.assign({ f: hz(m), at: (o.at || 0) + i * gap }, o, { at: (o.at || 0) + i * gap })));

  const FX = {
    // the catch pop climbs slowly as the stack grows, with a small random change each time
    catch(n) {
      const p = rnd(0.95, 1.06) * (1 + Math.min(n || 0, 36) * 0.012), k = Math.floor(rnd(0, 3));
      tone({ f: [330, 380, 300][k] * p, to: [760, 700, 820][k] * p, slide: 0.06, d: 0.13, v: 0.3 });
      tone({ f: 190 * p, to: 120 * p, type: 'triangle', at: 0.05, d: 0.09, v: 0.32 });
      noise({ f: rnd(1300, 2100), q: 3, at: 0.05, d: 0.035, v: 0.2 });
    },
    perfect() { tone({ f: hz(88) * rnd(0.99, 1.01), at: 0.07, d: 0.22, v: 0.09 }); tone({ f: hz(95), at: 0.12, d: 0.25, v: 0.07 }); },
    first() { run([72, 76, 79], 0.07, { type: 'triangle', d: 0.22, v: 0.24 }); },
    wobble() { tone({ f: 420, to: 260, d: 0.55, v: 0.2, vib: 11, vibAmt: 70 }); tone({ f: 210, to: 160, type: 'triangle', d: 0.5, v: 0.14, vib: 11, vibAmt: 30 }); },
    star() { [84, 88, 91, 96, 100].forEach((m, i) => tone({ f: hz(m), at: i * 0.055, d: 0.3, v: 0.13 })); noise({ type: 'highpass', f: 7000, d: 0.3, v: 0.04 }); },
    wrong() { tone({ f: 140, to: 420, slide: 0.09, d: 0.5, v: 0.32, type: 'triangle', vib: 17, vibAmt: 60 }); tone({ f: 233, at: 0.12, d: 0.16, v: 0.1, type: 'square' }); tone({ f: 175, at: 0.27, d: 0.25, v: 0.1, type: 'square' }); },
    crash(n) {
      const c = Math.min(16, 6 + (n || 0) / 2); noise({ f: 900, to: 250, type: 'lowpass', d: 0.35, v: 0.35 });
      for (let i = 0; i < c; i++) { const at = 0.05 + Math.pow(Math.random(), 1.5) * 0.8; tone({ f: rnd(900, 3400), at, d: rnd(0.05, 0.16), v: rnd(0.04, 0.12), type: i % 2 ? 'triangle' : 'sine' }); if (i % 3 === 0) noise({ f: rnd(2500, 6000), q: 4, at, d: 0.06, v: 0.1 }); }
      tone({ f: 520, to: 180, at: 0.75, d: 0.35, v: 0.12, vib: 14, vibAmt: 50 });
    },
    life() { [76, 72, 67].forEach((m, i) => tone({ f: hz(m), at: 0.55 + i * 0.12, d: 0.2, v: 0.2, type: 'triangle' })); },
    complete() {
      run([72, 76, 79, 84], 0.09, { type: 'triangle', d: 0.3, v: 0.24 });
      [72, 76, 79, 84].forEach(m => { tone({ f: hz(m), at: 0.4, d: 0.9, v: 0.12, type: 'triangle' }); tone({ f: hz(m + 12), at: 0.4, d: 0.7, v: 0.05 }); });
      tone({ f: 130, to: 65, at: 0.4, d: 0.3, v: 0.35 });
      for (let i = 0; i < 9; i++) tone({ f: hz(84 + [0, 4, 7, 12, 16][i % 5]), at: 0.55 + i * 0.07, d: 0.25, v: 0.06 });
      noise({ type: 'highpass', f: 5000, at: 0.4, d: 0.6, v: 0.09 });
    },
    bonus(i) { tone({ f: hz(86 + 2 * (i || 0)), d: 0.2, v: 0.14 }); tone({ f: hz(93 + 2 * (i || 0)), at: 0.06, d: 0.3, v: 0.12 }); },
    whoosh() { noise({ f: 400, to: 3200, q: 1.2, d: 0.55, v: 0.2 }); tone({ f: 300, to: 1300, d: 0.5, v: 0.08 }); },
    over() { [[67, 0], [66, 0.22], [65, 0.44], [60, 0.7]].forEach(([m, at], i) => { tone({ f: hz(m), at, d: i === 3 ? 0.9 : 0.24, v: 0.22, type: 'triangle', vib: i === 3 ? 6 : 0, vibAmt: 9 }); tone({ f: hz(m - 12), at, d: i === 3 ? 0.9 : 0.24, v: 0.12, type: 'square' }); }); tone({ f: hz(79), at: 1.6, d: 0.3, v: 0.12 }); },
    start() { run([67, 72, 76, 79, 84], 0.06, { type: 'triangle', d: 0.2, v: 0.22 }); noise({ f: 700, to: 4000, d: 0.3, v: 0.1 }); },
    slow() { tone({ f: 880, to: 220, d: 0.7, v: 0.2, type: 'triangle' }); [0, 0.22, 0.5].forEach(at => noise({ f: 2400, q: 6, at, d: 0.03, v: 0.18 })); },
    speed() { tone({ f: 260, to: 1200, slide: 0.28, d: 0.34, v: 0.18, type: 'sawtooth' }); run([76, 83, 88], 0.05, { at: 0.16, type: 'square', d: 0.1, v: 0.08 }); },
    glue() { [0, 0.11, 0.24].forEach((at, i) => tone({ f: 180 - i * 25, to: 420 - i * 60, at, slide: 0.09, d: 0.14, v: 0.26 })); noise({ type: 'lowpass', f: 500, d: 0.3, v: 0.16 }); },
    bandage() { noise({ f: 1800, to: 5200, q: 1.5, d: 0.22, v: 0.26 }); run([67, 74, 79], 0.09, { at: 0.2, type: 'triangle', d: 0.24, v: 0.18 }); },
    compactor() { tone({ f: 90, to: 60, d: 0.7, v: 0.35, type: 'sawtooth' }); [0.1, 0.28, 0.46, 0.64].forEach(at => noise({ type: 'lowpass', f: 700, at, d: 0.09, v: 0.3 })); noise({ type: 'highpass', f: 3500, at: 0.7, d: 0.5, v: 0.14 }); },
    gold() { tone({ f: 70, d: 0.3, v: 0.4 }); run([76, 83, 88, 95, 100], 0.07, { at: 0.06, d: 0.45, v: 0.15 }); },
    superItem() { run([72, 79, 84, 91], 0.055, { type: 'triangle', d: 0.3, v: 0.2 }); noise({ type: 'highpass', f: 6000, d: 0.35, v: 0.06 }); },
    expire() { tone({ f: 620, to: 340, d: 0.2, v: 0.12 }); },
    mult(m) { run([79, 84, 88].map(n => n + (m || 2)), 0.05, { type: 'square', d: 0.1, v: 0.07 }); },
    level() { run([67, 72, 76, 79, 84, 88], 0.08, { type: 'triangle', d: 0.3, v: 0.22 }); [84, 88, 91].forEach(m => tone({ f: hz(m), at: 0.5, d: 0.8, v: 0.1 })); },
    // one object hitting the floor: glass rings high, cups knock, spoons clatter, blocks thud
    hit(o) {
      const v = Math.min(1, (o && o.power || 300) / 700), t = o && o.type;
      if (t === 'gold') { tone({ f: 95, to: 55, d: 0.25, v: 0.4 * v }); noise({ type: 'lowpass', f: 500, d: 0.15, v: 0.3 * v }); return; }
      const f = { glass: rnd(2200, 3600), spoon: rnd(1500, 2100), plate: rnd(1100, 1700), saucer: rnd(1400, 2000), cup: rnd(700, 1000) }[t] || 1200;
      tone({ f, d: t === 'spoon' ? 0.28 : 0.12, v: 0.13 * v }); tone({ f: f * 1.51, d: 0.09, v: 0.07 * v, type: 'triangle' });
      if (o && o.broke) noise({ f: t === 'glass' ? 5200 : 2800, q: 2, d: 0.14, v: 0.2 * v });
    },
    click() { tone({ f: rnd(620, 680), to: 900, slide: 0.03, d: 0.07, v: 0.16 }); noise({ f: 3000, q: 2, d: 0.015, v: 0.08 }); },
    award() { run([79, 79, 84, 88], 0.1, { type: 'triangle', d: 0.25, v: 0.2, at: 0.1 }); [84, 91].forEach(m => tone({ f: hz(m), at: 0.55, d: 0.7, v: 0.1 })); }
  };

  // tension: a pulse that gets faster and higher while the stack is about to fall
  let tensionT = 0;
  function tension(level) {
    if (!ctx || level <= 0) { tensionT = 0; return; }
    const now = ctx.currentTime; if (now < tensionT) return;
    tensionT = now + 0.26 - 0.17 * level; tone({ f: 330 + 420 * level, d: 0.07, v: 0.1 + 0.08 * level, type: 'triangle' });
  }

  // music: 16 bars of light marimba, bass and shaker, written for this game, played as an endless loop
  const CH = [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74], [60, 64, 67], [64, 67, 71], [65, 69, 72], [67, 71, 74], [65, 69, 72], [67, 71, 74], [64, 67, 71], [57, 60, 64], [62, 65, 69], [67, 71, 74], [60, 64, 67], [67, 71, 74]];
  const MEL = ['5.35.3.1', '3.13.5..', '6.56.8.6', '5...2.3.', '5.35.8.5', '7.57.5.3', '6.86.5.6', '5.4.3.2.', '8.68.6.5', '7.57.5.2', '7.55.3.5', '6...5.3.', '4.24.6.4', '5.67.5..', '8.53.5.1', '.2.4.5..'];
  const SC = [0, 60, 62, 64, 65, 67, 69, 71, 72], STEP = 60 / 124 / 2;
  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime; if (nextT < now) nextT = now + 0.06;
    while (nextT < now + 0.2) {
      const bar = Math.floor(beat / 8) % 16, i = beat % 8, ch = CH[bar], at = nextT - now;
      const m = MEL[bar][i];
      if (S.musicOn) {
        if (m !== '.' && (scene === 'menu' || Math.floor(beat / 128) % 2 === 0 || bar % 4 > 1)) { const f = hz(SC[+m] + 12); tone({ f, at, d: 0.32, v: 0.2, bus: music }); tone({ f: f * 4, at, d: 0.05, v: 0.05, bus: music }); }
        if (i % 4 === 0) tone({ f: hz(ch[0] - (i ? 17 : 24) + (i ? 0 : 0)), at, d: 0.36, v: 0.3, type: 'triangle', bus: music });
        if (i % 4 === 2) ch.forEach(n => tone({ f: hz(n), at, d: 0.14, v: 0.07, type: 'triangle', bus: music }));
        noise({ type: 'highpass', f: 7000, at, d: i % 2 ? 0.05 : 0.025, v: i % 2 ? 0.05 : 0.025, bus: music });
      }
      nextT += beat % 2 ? STEP * 0.92 : STEP * 1.08; beat++;
    }
  }

  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); });
  CS.audio = {
    settings: S, unlock, apply, tension, played: [],
    set(o) { Object.assign(S, o); apply(); },
    duck(v) { duck = v; apply(); }, scene(s) { scene = s; },
    play(name, arg) { this.played.push(name); if (this.played.length > 200) this.played.shift(); if (ctx && S.sfxOn && ctx.state !== 'closed') FX[name](arg); },
    get context() { return ctx; }, names: Object.keys(FX)
  };
})();
