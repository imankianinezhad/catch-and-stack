// Endless Edition: menus, profile, controls, game flow and the main loop.
{
  const $ = id => document.getElementById(id), app = $('app'), A = CS.audio, O = CS.THEME.objects, IMG = CS.IMG;
  const AV = [['cat', 'Cat'], ['bunny', 'Bunny'], ['bear', 'Bear'], ['frog', 'Frog'], ['panda', 'Panda'], ['penguin', 'Penguin'], ['fox', 'Fox'], ['unicorn', 'Unicorn']];
  const avImg = a => IMG + 'av-' + a + '.webp', num = n => Math.round(n).toLocaleString('en-US'), metres = m => m.toFixed(1) + ' m', powerImg = id => id === 'star' ? IMG + 'bonus-star.webp' : 'assets/' + id + '.svg';

  // ---- saved data ----
  const save = CS.storage.load(), P = save.profile, S = save.stats;
  if (!AV.some(a => a[0] === P.avatar)) P.avatar = 'cat';
  const progress = new CS.Progress(save.progress);
  const store = part => { save.progress = progress.data; CS.storage.save(save, part); };
  A.set(save.settings.audio);

  // ---- screens ----
  const sim = new CS.Sim(CS.THEME, CS.CFG, progress);
  let view, mode = 'loading', back = 'menu', overlay = null, paused = false, counted = true, startBest = 0;
  const SCREENS = ['loading', 'menu', 'profile', 'help', 'powerList', 'sound', 'stats', 'pause', 'over'];
  function show(name) {
    overlay = name; for (const s of SCREENS) $(s).hidden = s !== name; app.dataset.screen = name || 'game';
    if (name) { const f = $(name).querySelector('.big'); if (f && matchMedia('(hover:hover)').matches) f.focus({ preventScroll: true }); $(name).scrollTop = 0; }
  }
  function toMenu() { closeRun(); clearToasts(); mode = 'menu'; $('hud').hidden = true; $('danger').hidden = true; clearNote(); view.clearFx(); timers = []; A.scene('menu'); A.duck(1); A.tension(0); fillPlayer(); show('menu'); view.draw(sim, 0, true); }
  function open(name) { back = mode === 'menu' ? 'menu' : 'pause'; if (name === 'profile') openProfile(); if (name === 'stats') fillStats(); if (name === 'sound') fillSound(); if (name === 'powerList') fillPowers(); show(name); }
  function fillPlayer() {
    for (const id of ['hudAvatar', 'menuAvatar', 'overAvatar']) $(id).src = avImg(P.avatar); for (const id of ['menuName', 'overName']) $(id).textContent = P.nick;
    $('menuBest').textContent = num(S.best); $('menuLevel').textContent = progress.level; $('menuBar').style.width = progress.share * 100 + '%'; $('menuH').textContent = S.bestHeight ? 'Tallest ' + metres(S.bestHeight) : '';
  }

  let picked = P.avatar;
  function openProfile() { picked = P.avatar; $('nick').value = P.nick || CS.storage.draft(); $('profileTitle').textContent = P.nick ? 'Edit player' : "Who's playing?"; $('btnSaveProfile').textContent = P.nick ? 'Save' : "Let's go!"; drawAvatars(); }
  $('nick').addEventListener('input', () => CS.storage.draft($('nick').value));
  function drawAvatars() { for (const b of $('avatars').children) b.setAttribute('aria-checked', b.dataset.av === picked); }
  $('avatars').innerHTML = AV.map(([k, n]) => `<button type="button" role="radio" data-av="${k}" aria-label="${n}"><img src="${avImg(k)}" alt=""></button>`).join('');
  $('avatars').addEventListener('click', e => { const b = e.target.closest('[data-av]'); if (b) { picked = b.dataset.av; drawAvatars(); } });
  const saveProfile = () => { P.nick = $('nick').value.trim().slice(0, 14) || P.nick || 'Player'; P.avatar = picked; store('profile'); fillPlayer(); $('nick').blur(); show('menu'); mode = 'menu'; };
  $('btnSaveProfile').onclick = saveProfile; $('nick').addEventListener('keydown', e => { if (e.key === 'Enter') saveProfile(); });

  const rows = r => r.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  function fillStats() {
    $('statList').innerHTML = rows([['Best score', num(S.best)], ['Tallest stack', metres(S.bestHeight)], ['Level', progress.level], ['Best multiplier', '×' + S.bestMult], ['Total score', num(S.total)], ['Objects stacked', num(S.items)], ['Super Items', num(S.supers)], ['Golden Blocks', num(S.golds)], ['Stacks lost', num(S.collapses)], ['Games played', num(S.games)]]);
    $('awards').innerHTML = CS.MILESTONES.map(m => { const on = S.milestones[m.id]; return `<li class="${on ? '' : 'no'}"><img src="${IMG}${on ? 'i-trophy' : 'i-lock'}.webp" alt="${on ? 'Done' : 'Not done yet'}"><span><b>${m.name}</b>+${num(m.bonus)} points each game</span></li>`; }).join('');
  }
  function fillPowers() {
    const row = (img, n, tip, unlock, time) => { const on = progress.level >= unlock; return `<li class="${on ? '' : 'no'}"><img src="${img}" alt=""><span><b>${n}</b>${tip}<small>${on ? (time ? 'Lasts ' + time + ' seconds' : 'Works at once') : 'Unlocks at level ' + unlock}</small></span></li>`; }, c = CS.CFG.super;
    $('powerRows').innerHTML = Object.entries(CS.POWERS).map(([id, d]) => row(powerImg(id), d.name, d.tip, d.unlock, d.time)).join('') + row(IMG + 'fx-star.webp', 'Super Item', `After ${c.every} catches, a golden object falls. It is worth ${c.points} times the points and steadies the stack.`, c.unlock, 0);
  }

  // ---- settings ----
  const VOL = { volMaster: 'master', volSfx: 'sfx', volMusic: 'music' }, SW = ['sfxOn', 'musicOn'];
  function fillSound() { for (const k of SW) $(k).checked = A.settings[k]; for (const k in VOL) $(k).value = Math.round(A.settings[VOL[k]] * 100); $('shakeOn').checked = save.settings.shake; muteIcon(); }
  function saveAudio() { save.settings.audio = Object.assign({}, A.settings); store('settings'); muteIcon(); }
  function muteIcon() { const on = A.settings.sfxOn || A.settings.musicOn; $('btnMute').classList.toggle('off', !on); $('btnMute').setAttribute('aria-pressed', on); }
  for (const k of SW) $(k).addEventListener('change', () => { A.set({ [k]: $(k).checked }); saveAudio(); });
  for (const k in VOL) { $(k).addEventListener('input', () => { A.set({ [VOL[k]]: $(k).value / 100 }); saveAudio(); }); $(k).addEventListener('change', () => { if (k !== 'volMusic') A.play('catch', 3); }); }
  $('shakeOn').addEventListener('change', () => { save.settings.shake = view.shakeOn = $('shakeOn').checked; store('settings'); });
  let lastMute = null;
  $('btnMute').onclick = () => { const s = A.settings; if (s.sfxOn || s.musicOn) { lastMute = { sfxOn: s.sfxOn, musicOn: s.musicOn }; A.set({ sfxOn: false, musicOn: false }); } else A.set(lastMute || { sfxOn: true, musicOn: true }); saveAudio(); $('btnMute').blur(); };

  // ---- game flow ----
  function start() {
    if (!P.helpSeen) { back = 'play'; show('help'); return; }
    closeRun(); S.games++; counted = false; startBest = S.best; startHeight = S.bestHeight; store(); view.clearFx(); timers = []; clearToasts(); sim.reset(); mode = 'play'; paused = false; keysDown.clear();
    $('hud').hidden = false; $('danger').hidden = true; show(null); hearts(3); measure(); sim.hero.x = sim.hero.tx = sim.W / 2; hud(true); powers(); A.scene('game'); A.duck(1); A.play('start'); note('Stack to the Sky!');
  }
  let startHeight = 0;
  // adds the finished or abandoned game to the statistics, once
  function closeRun() {
    if (counted) return; counted = true;
    S.best = Math.max(S.best, sim.score.total); S.total += sim.score.total; S.items += sim.caughtN; S.supers += sim.supers; S.golds += sim.golds; S.collapses += sim.collapses; records(); store();
  }
  function records() { S.bestHeight = Math.max(S.bestHeight, sim.maxH); S.bestMult = Math.max(S.bestMult, sim.score.best); for (const m of sim.score.done) S.milestones[m.id] = true; }
  // the page may close at any time: keep what is already certain
  function checkpoint() { if (!counted) { S.best = Math.max(S.best, sim.score.total - sim.score.unbanked); records(); store(); } }
  function pause() { if (mode !== 'play' || paused || sim.state === 'over') return; paused = true; keysDown.clear(); sim.keys(0); drag = null; A.duck(0.35); checkpoint(); show('pause'); }
  function resume() { paused = false; last = 0; A.duck(1); show(null); }
  function finish() {
    mode = 'over'; clearToasts(); closeRun(); const t = sim.score.total;
    $('overScore').textContent = num(t); $('newBest').hidden = !(t > 0 && t > startBest);
    $('overStats').innerHTML = rows([['Best score', num(S.best)], ['Highest stack', metres(sim.maxH) + (sim.maxH > startHeight && startHeight ? ' (new record)' : '')], ['Highest level', progress.level], ['Best multiplier', '×' + sim.score.best]]);
    const d = sim.score.done; $('overDone').innerHTML = `<h3>Completed milestones: ${d.length}</h3>` + (d.length ? d.map(m => `<span>${m.name}</span>`).join('') : '<p>Reach 3 m to earn your first one.</p>');
    $('danger').hidden = true; A.duck(0.5); show('over');
  }

  function hearts(n, hit) { $('hearts').innerHTML = [0, 1, 2].map(i => `<img src="${IMG}heart-${i < n ? 'full' : 'empty'}.webp" alt=""${hit && i === n ? ' class="hit"' : ''}>`).join(''); $('hearts').setAttribute('aria-label', n + (n === 1 ? ' life' : ' lives')); }
  const was = {}, set = (k, v, f) => { if (was[k] !== v) { was[k] = v; f(v); } };      // touch the page only when a value changes
  function hud(force) {
    if (force) for (const k in was) delete was[k];
    const sc = sim.score, d = sim.def;
    set('score', sc.total, v => { $('hudScore').textContent = num(v); }); set('best', Math.max(S.best, sc.total), v => { $('hudBest').textContent = num(v); });
    set('type', sim.type, () => { $('packIcon').hidden = $('packH').hidden = !d; if (d) $('packIcon').src = d.file || IMG + d.img + '.webp'; });
    set('n', d ? (sim.mix ? 'Stack' : d.name) + ' ×' + sim.count : 'Catch anything to start', v => { $('packName').textContent = v; });
    set('h', d ? metres(sim.metres) : '', v => { $('packH').textContent = v; });
    set('lv', progress.level, v => { $('hudLevel').textContent = 'Lv ' + v; }); set('xp', Math.round(progress.share * 100), v => { $('lvBar').style.width = v + '%'; $('lvWrap').setAttribute('aria-valuenow', v); });
    set('m', sc.multiplier, v => { const e = $('mult'); e.firstChild.nodeValue = '×' + v; e.dataset.m = v; }); set('mb', Math.round(sc.toNext * 50), v => { $('multBar').style.width = v * 2 + '%'; });
  }
  function powers() {
    const box = $('powers'), act = sim.power.active, left = sim.superLeft, every = CS.CFG.super.every;
    set('sup', left, v => { const c = $('superChip'); c.style.setProperty('--p', ((every - v) / every).toFixed(3)); c.lastElementChild.textContent = v || '!'; c.classList.toggle('ready', !v); c.setAttribute('aria-label', v ? 'Super Item in ' + v + ' catches' : 'Super Item is coming'); });
    for (const c of [...box.children]) if (c.dataset.id && !(c.dataset.id in act)) c.remove();
    for (const id in act) {
      const d = CS.POWERS[id]; let c = box.querySelector('[data-id=' + id + ']');
      if (!c) { c = document.createElement('div'); c.className = 'chip'; c.dataset.id = id; c.title = d.name; c.style.setProperty('--c', d.color); c.innerHTML = `<img src="${powerImg(id)}" alt="${d.name}"><b></b>`; box.append(c); }
      c.style.setProperty('--p', (act[id] / d.time).toFixed(3)); const s = Math.ceil(act[id]) + ''; if (c.lastChild.textContent !== s) c.lastChild.textContent = s; c.classList.toggle('end', act[id] < 2);
    }
  }
  function note(t, bad, sub, low) { const e = $('note'); e.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = '\n' + sub; e.append(s); } e.className = ''; void e.offsetWidth; e.className = 'on' + (bad ? ' bad' : '') + (low ? ' low' : ''); }
  function clearNote() { $('note').className = ''; $('note').textContent = ''; }
  let timers = []; const later = (ms, f) => timers.push({ ms: ms / 1000, f });      // runs on game time, so pausing also pauses it
  let toasts = [], toastT = 0;
  function toast(text, img) { toasts.push([text, img]); if (toasts.length > 4) toasts.shift(); }
  function stepToast(dt) { if (toastT > 0) { if ((toastT -= dt) <= 0) $('toast').hidden = true; return; } const t = toasts.shift(); if (!t) return; $('toast').querySelector('span').textContent = t[0]; $('toast').querySelector('img').src = t[1] || IMG + 'i-trophy.webp'; $('toast').hidden = false; toastT = 2; }
  function clearToasts() { toasts = []; toastT = 0; $('toast').hidden = true; }
  function firstTime(id, name, tip, img) { if (P.seen[id]) return; P.seen[id] = 1; store('profile'); toast(name + ': ' + tip, img); }

  const cheer = ['Great Catch!', 'Nice One!', 'Lovely!'], onEvent = {
    first(e) { A.play('first'); A.play('catch', 0); view.fx('fx-star', e.x, e.y, 60); view.say(sim.mix ? 'Good Start!' : O[e.type].name + ' Stack!', e.x, e.y - 30, '#ffc93f', 32, 1.2); },
    catch(e) {
      A.play('catch', e.n); const c = O[e.type].color, gold = progress.level >= CS.LEVELS.sparkFrom;
      for (let i = 0; i < 6; i++) view.add({ color: i % 2 ? c : gold ? '#ffc93f' : '#fff', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 260, vy: -60 - Math.random() * 120, g: 500, w: 6, h: 6, life: 0.45, r: 1 });
      view.say('+' + e.pts, e.x + 34, e.y - 10, e.mult > 1 ? '#ffc93f' : '#fff8e6', e.mult > 2 ? 24 : 20, 0.7);
      if (e.wobbly) view.say('Wobbly fit!', e.x - 20, e.y - 34, '#ff9fbd', 20, 0.8);
      if (e.perfect) { A.play('perfect'); view.fx('fx-sparkle', e.x, e.y, 54, 0.35); if (e.n % 5 === 0 && !e.wobbly) view.say(cheer[Math.floor(Math.random() * 3)], e.x, e.y - 40); }
    },
    super(e) { A.play('superItem'); view.fx('fx-star', e.x, e.y, 130, 0.6); view.confetti(e.x, e.y, 24, true); view.say('Super ' + O[e.type].name + '! +' + e.pts, e.x, e.y - 34, '#ffc93f', 32, 1.4); firstTime('super', 'Super Item', '4 times the points and a steadier stack.', IMG + 'fx-star.webp'); },
    miss(e) { const f = e.f; if (f.kind === 'power') { view.fx('fx-dust', f.x, sim.floorY - 14, 40, 0.3); return; } const d = O[f.type]; view.add({ img: d.img, x: f.x, y: sim.floorY - 8, w: 40, h: 40 * d.h / d.w, vy: -90, g: 500, vr: 3, life: 0.4 }); },
    wobble() { A.play('wobble'); note("Careful!\nIt's Wobbling!", true, '', true); },
    steady() { view.say('Phew!', sim.topX, sim.topY - 24, '#8fd0f5'); },
    multUp(e) { A.play('mult', e.mult); view.say('×' + e.mult + ' Points!', sim.topX, sim.topY - 60, '#ffab5c', 36, 1.3); const m = $('mult'); m.classList.remove('up'); void m.offsetWidth; m.classList.add('up'); },
    multDown() { A.play('expire'); view.say('Multiplier down', sim.topX, sim.topY - 50, '#e9defc', 20); },
    bank() { view.say('Points safe!', sim.hero.x, sim.baseY - 40, '#8fd0f5', 20, 1); },
    milestone(e) { A.play('award'); toast(e.name + '  +' + e.pts); if (e.id[0] === 'h') view.confetti(sim.topX, sim.topY, 40); },
    level(e) {
      A.play('level'); note('Level ' + e.level + '!', false, '+' + e.pts + ' points'); view.confetti(sim.hero.x, sim.topY, 50); store('progress');
      for (const [id, d] of Object.entries(CS.POWERS)) if (d.unlock === e.level) toast('New helper: ' + d.name, powerImg(id)); if (CS.CFG.super.unlock === e.level) toast('Super Items unlocked', IMG + 'fx-star.webp');
      if (e.level === CS.LEVELS.trailFrom) toast('New look: rainbow trail'); if (e.level === CS.LEVELS.sparkFrom) toast('New look: golden sparks'); if (e.level === CS.LEVELS.goldFrom) toast('New look: golden trail');
    },
    power(e) { const d = CS.POWERS[e.id]; A.play(e.id); view.fx('fx-sparkle', e.x, e.y, 120, 0.5); view.ring(e.x, e.y, d.color); view.say(d.name + '!', e.x, e.y - 34, d.color, 30, 1.2); firstTime(e.id, d.name, d.tip, powerImg(e.id)); powers(); },
    powerEnd(e) { A.play('expire'); view.say(CS.POWERS[e.id].name + ' ended', sim.hero.x, sim.baseY - 20, '#e9defc', 18, 0.9); },
    compact() { $('danger').hidden = true; clearNote(); },
    gold(e) { A.play('gold'); view.shake = 0.4; view.fx('fx-star', sim.hero.x, sim.topY - 30, 110, 0.35); view.confetti(sim.hero.x, sim.topY, 46, true); note('Golden Block!', false, e.count + ' objects pressed into one\n+' + num(e.pts) + ' points'); },
    wrong(e) { A.play('wrong'); view.fx('fx-burst', e.x, e.y, 110); },
    clear(e) { for (const f of e.items) view.add({ img: f.kind === 'power' ? (f.type === 'star' ? 'bonus-star' : 'pw-' + f.type) : O[f.type].img, x: f.x, y: f.y, w: f.w, h: f.h, vy: 60, life: 0.35 }); },
    fail(e) {
      view.debris.topple(e.items, e.dir, e.height, CS.THEME, e.reason === 'wrong'); view.shake = 0.5; A.play('crash', Math.min(8, e.items.length)); A.play('life'); A.tension(0); hearts(e.lives, true); hud(true); powers(); $('danger').hidden = true;
      const left = e.lives === 1 ? 'One Life Left!' : e.lives === 0 ? '' : e.lives + ' lives left'; note(e.reason === 'wrong' ? 'Oops! Wrong Item!' : 'Balance Lost!', true, [e.lost ? '−' + num(e.lost) + ' points' : e.reason === 'wrong' ? '' : 'Your score is safe', left].filter(Boolean).join('\n'));
      checkpoint(); if (navigator.vibrate) try { navigator.vibrate(80); } catch {}
    },
    ready() { view.debris.clear(); hud(true); note('New Stack!'); },
    over() { A.play('over'); finish(); }
  };

  // ---- controls ----
  const stage = $('stage'), keysDown = new Set(); let drag = null;
  stage.addEventListener('pointerdown', e => { if (drag && drag.id !== e.pointerId) return; drag = { id: e.pointerId, x: e.clientX }; try { stage.setPointerCapture(e.pointerId); } catch {} });
  stage.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId || mode !== 'play' || paused) return; const dx = e.clientX - drag.x; drag.x = e.clientX; sim.dragBy(view.toWorld(dx) * 1.25 * (sim.power.on('speed') ? 1.2 : 1)); });
  for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => { if (drag && drag.id === e.pointerId) drag = null; });
  const DIR = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }, pushKeys = () => { let d = 0; for (const k of keysDown) d = DIR[k]; sim.keys(d); };
  addEventListener('keydown', e => {
    if (e.code === 'Escape' || (e.code === 'KeyP' && mode === 'play' && e.target.tagName !== 'INPUT')) { if (mode === 'play') { if (!paused) pause(); else if (overlay === 'pause') resume(); else show('pause'); } else if (mode === 'menu' && overlay !== 'menu' && P.nick) show('menu'); return; }
    if (mode !== 'play' || paused || !DIR[e.code]) return; e.preventDefault(); if (!e.repeat) { keysDown.delete(e.code); keysDown.add(e.code); pushKeys(); }
  });
  addEventListener('keyup', e => { if (keysDown.delete(e.code)) pushKeys(); });
  addEventListener('blur', () => { if (keysDown.size) { keysDown.clear(); sim.keys(0); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); checkpoint(); } }); addEventListener('pagehide', checkpoint);
  for (const n of ['pointerdown', 'pointerup', 'keydown']) addEventListener(n, () => A.unlock(), true);
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; A.play('click'); if (b.dataset.open) open(b.dataset.open); if ('back' in b.dataset) show(back); });
  $('btnPlay').onclick = $('btnAgain').onclick = $('btnRestart').onclick = start; $('btnPause').onclick = pause; $('btnResume').onclick = resume; $('btnQuit').onclick = $('btnMenu').onclick = toMenu; $('btnModes').onclick = CS.goHome;
  $('btnHelpOk').onclick = () => { const first = !P.helpSeen; P.helpSeen = true; store('profile'); if (back === 'play' && first) start(); else show(back === 'pause' ? 'pause' : 'menu'); };

  // ---- loop ----
  function measure() { const h = $('hud'); view.resize(sim, h.hidden ? 100 : h.getBoundingClientRect().bottom - app.getBoundingClientRect().top); }
  let last = 0, acc = 0; const DT = 1 / 120, info = { next: null, best: 0 };
  function tick(dt) {
    acc = Math.min(acc + dt, 0.1);
    while (acc >= DT) {
      acc -= DT; if (mode !== 'over') sim.step(DT);
      for (const t of timers) t.ms -= DT; const due = timers.filter(t => t.ms <= 0); if (due.length) { timers = timers.filter(t => t.ms > 0); due.forEach(t => t.f()); }
      if (sim.events.length) { const ev = sim.events; sim.events = []; for (const e of ev) if (onEvent[e.t]) onEvent[e.t](e); }
    }
    if (mode !== 'play') return;
    hud(); powers(); const w = sim.body.warning && sim.state === 'play', d = sim.body.danger; $('danger').hidden = !w; if (w) { $('danger').style.opacity = 0.2 + 0.7 * d; A.tension(Math.min(1, d + 0.05)); } else A.tension(0);
    info.next = CS.MILESTONES.find(m => m.kind === 'height' && !sim.score.paid.has(m.id)); info.best = startHeight;
  }
  function frame(ts) {
    requestAnimationFrame(frame); const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
    if (mode === 'play' && !paused) { tick(dt); stepToast(dt); view.draw(sim, dt, false, info); } else if (mode === 'over') { view.draw(sim, dt, false, info); }
  }

  // ---- load pictures ----
  const files = {}; for (const n of ['hero-stand', 'hero-run1', 'hero-wobble', 'hero-win', 'hero-sad', 'tray', 'bonus-star', 'fx-star', 'fx-sparkle', 'fx-dust', 'fx-burst', 'fx-drops', 'fx-spiral']) files[n] = IMG + n + '.webp';
  for (const o of Object.values(O)) { files[o.img] = o.file || IMG + o.img + '.webp'; for (const n of o.shards) files[n] = IMG + n + '.webp'; }
  for (const id in CS.POWERS) if (id !== 'star') files['pw-' + id] = 'assets/' + id + '.svg';
  const images = {}, list = Object.keys(files); let done = 0;
  Promise.all(list.map(n => new Promise(r => { const im = new Image(); im.onload = () => { images[n] = im; r(); }; im.onerror = r; im.src = files[n]; }).then(() => { $('loadText').textContent = 'Setting the table… ' + Math.round(++done / list.length * 100) + '%'; }))).then(() => {
    view = new CS.View(stage, $('sky'), $('room'), images); view.shakeOn = save.settings.shake; view.onSound = o => A.play('hit', o);
    measure(); new ResizeObserver(() => { measure(); if (mode === 'play' && paused) view.draw(sim, 0, false, info); }).observe(app);
    fillPlayer(); fillSound(); if (P.nick) { toMenu(); if (location.hash === '#play') start(); } else { mode = 'menu'; openProfile(); show('profile'); } requestAnimationFrame(frame);
  });
  CS.debug = { sim, get view() { return view; }, get mode() { return mode; }, get paused() { return paused; }, tick, save, progress };
}
