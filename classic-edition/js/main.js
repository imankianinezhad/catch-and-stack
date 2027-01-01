// Menus, profile, saving, controls and the main loop.
{
  const $ = id => document.getElementById(id), app = $('app'), A = CS.audio, theme = CS.THEMES.kitchen;
  const AV = [['cat', 'Cat'], ['bunny', 'Bunny'], ['bear', 'Bear'], ['frog', 'Frog'], ['panda', 'Panda'], ['penguin', 'Penguin'], ['fox', 'Fox'], ['unicorn', 'Unicorn']];
  const avImg = a => '../shared-assets/img/av-' + a + '.webp', num = n => n.toLocaleString('en-US');

  // ---- saved data ----
  const save = { nick: '', avatar: 'cat', best: 0, total: 0, packs: 0, games: 0, items: 0, bestPack: 0, types: {}, awards: {}, helpSeen: false, audio: {}, difficulty: 50, levelBest: [0, 0, 0] };
  Object.assign(save, CS.storage.load());
  if (!AV.some(a => a[0] === save.avatar)) save.avatar = 'cat';
  save.difficulty = Number.isFinite(+save.difficulty) ? Math.max(0, Math.min(100, Math.round(+save.difficulty))) : 50;
  save.levelBest = [0, 1, 2].map(i => Math.max(0, +(save.levelBest || [])[i] || 0));
  const store = () => CS.storage.save(save);
  A.set(save.audio);

  const AWARDS = {
    first: ['First Pack', 'Complete your first pack'], steady: ['Steady Hands', 'Finish a pack without a wobble warning'],
    star: ['Sweet Tooth', 'Finish a pack with a star cookie'], three: ['On a Roll', 'Complete 3 packs in one game'],
    score: ['Kitchen Hero', 'Score 1,000 in one game'], all: ['Full Cupboard', 'Complete a pack of every type']
  };
  let toastQ = [], toastOn = false;
  function award(k) { if (save.awards[k]) return; save.awards[k] = true; store(); toastQ.push(AWARDS[k][0]); nextToast(); }
  function nextToast() { if (toastOn || !toastQ.length) return; toastOn = true; $('toast').querySelector('span').textContent = 'Achievement: ' + toastQ.shift(); $('toast').hidden = false; A.play('award'); setTimeout(() => { $('toast').hidden = true; toastOn = false; nextToast(); }, 2600); }

  // ---- screens ----
  let sim = new CS.Sim(theme, CS.CFG), view, mode = 'loading', back = 'menu', overlay = null;
  const SCREENS = ['loading', 'menu', 'profile', 'help', 'themes', 'sound', 'stats', 'pause', 'over'];
  function show(name) {
    overlay = name; for (const s of SCREENS) $(s).hidden = s !== name; app.dataset.screen = name || 'game';
    if (name) { const f = $(name).querySelector('.big'); if (f && matchMedia('(hover:hover)').matches) f.focus({ preventScroll: true }); $(name).scrollTop = 0; }
  }
  function toMenu() { mode = 'menu'; $('hud').hidden = true; $('success').hidden = true; $('danger').hidden = true; clearNote(); view.clearFx(); A.scene('menu'); A.duck(1); fillPlayer(); show('menu'); }
  function open(name) {
    back = mode === 'menu' ? 'menu' : 'pause';
    if (name === 'profile') openProfile(); if (name === 'stats') fillStats(); if (name === 'sound') fillSound(); show(name);
  }
  function fillPlayer() { for (const id of ['hudAvatar', 'menuAvatar', 'overAvatar']) $(id).src = avImg(save.avatar); for (const id of ['hudName', 'menuName', 'overName']) $(id).textContent = save.nick; $('menuBest').textContent = num(save.best); }

  // ---- difficulty slider ----
  const LV = [...$('levels').children], slider = $('difficulty');
  function setDifficulty(v, sound) {
    v = Math.round(v); if (Math.abs(v - 50) <= 4) v = 50;                      // the middle has a small magnet
    const i = CS.levelIndex(v), changed = i !== CS.levelIndex(save.difficulty); save.difficulty = v; slider.value = v;
    slider.style.setProperty('--v', v + '%'); slider.setAttribute('aria-valuetext', CS.LEVEL_NAMES[i] + ', ' + v + ' of 100');
    LV.forEach((b, j) => { const near = Math.max(0, 1 - Math.abs(v - j * 50) / 50); b.style.setProperty('--near', near.toFixed(3)); b.classList.toggle('on', j === i); b.setAttribute('aria-pressed', j === i); });
    [...$('levelNames').children].forEach((e, j) => e.classList.toggle('on', j === i));
    if (changed && sound) { A.play('catch', i * 4); LV[i].classList.remove('hop'); void LV[i].offsetWidth; LV[i].classList.add('hop'); }
  }
  slider.addEventListener('input', () => setDifficulty(+slider.value, true));
  slider.addEventListener('change', store);
  LV.forEach((b, i) => b.addEventListener('click', () => { setDifficulty(i * 50, true); store(); }));
  setDifficulty(save.difficulty);

  // ---- wind indicator ----
  const WIND = [['wind-none', 'No wind'], ['wind-low', 'Low wind'], ['wind-high', 'High wind']];
  function windSign() {
    const { power, dir } = sim.wind, [img, text] = WIND[power], e = $('wind');
    e.className = 'w' + power + (dir < 0 ? ' left' : ''); $('windImg').src = '../shared-assets/img/' + img + '.webp'; $('windText').textContent = text;
    e.setAttribute('aria-label', text + (power ? (dir < 0 ? ', blowing left' : ', blowing right') : ''));
  }

  // ---- helper timers (Glue and Slowdown) ----
  const CHIPS = { glue: $('chipGlue'), slow: $('chipSlow') };
  function chips() {
    for (const k in CHIPS) { const left = sim.helpers[k], e = CHIPS[k]; e.hidden = !(left > 0); if (e.hidden) continue;
      e.style.setProperty('--p', Math.min(1, left / sim.p.helperTime).toFixed(3)); e.classList.toggle('end', left < 3); const t = String(Math.ceil(left)), b = e.querySelector('b'); if (b.textContent !== t) b.textContent = t; }
  }

  let picked = save.avatar;
  function openProfile() {
    picked = save.avatar; $('nick').value = save.nick; $('profileTitle').textContent = save.nick ? 'Edit player' : "Who's playing?"; $('btnSaveProfile').textContent = save.nick ? 'Save' : "Let's go!";
    if (!save.nick) $('nick').value = CS.storage.draft();
    drawAvatars();
  }
  $('nick').addEventListener('input', () => CS.storage.draft($('nick').value));
  function drawAvatars() { for (const b of $('avatars').children) b.setAttribute('aria-checked', b.dataset.av === picked); }
  $('avatars').innerHTML = AV.map(([k, n]) => `<button type="button" role="radio" data-av="${k}" aria-label="${n}"><img src="${avImg(k)}" alt=""></button>`).join('');
  $('avatars').addEventListener('click', e => { const b = e.target.closest('[data-av]'); if (b) { picked = b.dataset.av; drawAvatars(); } });
  const saveProfile = () => { save.nick = $('nick').value.trim().slice(0, 14) || save.nick || 'Player'; save.avatar = picked; store(); fillPlayer(); $('nick').blur(); show('menu'); mode = 'menu'; };
  $('btnSaveProfile').onclick = saveProfile;
  $('nick').addEventListener('keydown', e => { if (e.key === 'Enter') saveProfile(); });

  const rows = r => r.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  // best score on each level, with its picture; 'now' marks the level just played
  const LEVEL_PIC = ['lv-egg', 'lv-chick', 'lv-eagle'], LEVEL_HARD = ['Easy', 'Medium', 'Hard'];
  const scoreList = now => CS.LEVEL_NAMES.map((n, i) => `<li class="${i === now ? 'now' : ''}"><img src="../shared-assets/img/${LEVEL_PIC[i]}.webp" alt=""><span><b>${n}</b>${LEVEL_HARD[i]}</span><strong>${save.levelBest[i] ? num(save.levelBest[i]) : '–'}</strong></li>`).join('');
  const keepBest = () => { const i = CS.levelIndex(sim.difficulty); save.best = Math.max(save.best, sim.score); save.levelBest[i] = Math.max(save.levelBest[i], sim.score); };
  function fillStats() {
    $('levelScores').innerHTML = scoreList(-1);
    $('statList').innerHTML = rows([['Best score overall', num(save.best)], ['Total score', num(save.total)], ['Completed packs', num(save.packs)], ['Best pack', num(save.bestPack)], ['Items stacked', num(save.items)], ['Games played', num(save.games)]]);
    $('awards').innerHTML = Object.entries(AWARDS).map(([k, [n, d]]) => `<li class="${save.awards[k] ? '' : 'no'}"><img src="../shared-assets/img/${save.awards[k] ? 'i-trophy' : 'i-lock'}.webp" alt="${save.awards[k] ? 'Unlocked' : 'Locked'}"><span><b>${n}</b>${d}</span></li>`).join('');
  }
  $('themeList').innerHTML = '<div class="theme on"><span>Kitchen<small>Playing now</small></span></div>' + CS.FUTURE_THEMES.map(t => `<div class="theme soon"><span>${t}<small>Coming soon</small></span><img src="../shared-assets/img/i-lock.webp" alt=""></div>`).join('');

  // ---- sound settings ----
  const VOL = { volMaster: 'master', volSfx: 'sfx', volMusic: 'music' }, SW = ['sfxOn', 'musicOn'];
  function fillSound() { for (const k of SW) $(k).checked = A.settings[k]; for (const k in VOL) $(k).value = Math.round(A.settings[VOL[k]] * 100); muteIcon(); }
  function saveAudio() { save.audio = Object.assign({}, A.settings); store(); muteIcon(); }
  function muteIcon() { const on = A.settings.sfxOn || A.settings.musicOn; $('btnMute').classList.toggle('off', !on); $('btnMute').setAttribute('aria-pressed', on); }
  for (const k of SW) $(k).addEventListener('change', () => { A.set({ [k]: $(k).checked }); saveAudio(); });
  for (const k in VOL) { $(k).addEventListener('input', () => { A.set({ [VOL[k]]: $(k).value / 100 }); saveAudio(); }); $(k).addEventListener('change', () => { if (k !== 'volMusic') A.play('catch', 3); }); }
  let lastMute = null;
  $('btnMute').onclick = () => { const s = A.settings; if (s.sfxOn || s.musicOn) { lastMute = { sfxOn: s.sfxOn, musicOn: s.musicOn }; A.set({ sfxOn: false, musicOn: false }); } else A.set(lastMute || { sfxOn: true, musicOn: true }); saveAudio(); $('btnMute').blur(); };

  // ---- game flow ----
  let counted = null;
  function start() {
    if (!save.helpSeen) { back = 'play'; show('help'); return; }
    save.games++; store(); view.clearFx(); sim.reset(save.difficulty); windSign(); chips(); mode = 'play'; paused = false; counted = { best: save.levelBest[CS.levelIndex(sim.difficulty)] }; keysDown.clear();
    $('success').hidden = true; $('hud').hidden = false; $('danger').hidden = true; show(null); hearts(3); measure(); sim.hero.x = sim.hero.tx = sim.W / 2; hud(true); A.scene('game'); A.duck(1); A.play('start'); note('Catch & Stack!');
  }
  let paused = false;
  function pause() { if (mode !== 'play' || paused || sim.state === 'over') return; paused = true; keysDown.clear(); sim.keys(0); drag = null; A.duck(0.35); show('pause'); }
  function resume() { paused = false; last = 0; A.duck(1); show(null); }
  function finish() {
    mode = 'over'; const lv = CS.levelIndex(sim.difficulty), isBest = sim.score > counted.best; keepBest(); store();
    $('overScore').textContent = num(sim.score); $('newBest').hidden = !isBest; $('newBest').textContent = 'New best on ' + CS.LEVEL_NAMES[lv] + '!'; $('overScores').innerHTML = scoreList(lv); $('overStats').innerHTML = rows([['Completed packs', sim.packs], ['Lives lost', CS.CFG.lives - sim.lives]]);
    $('danger').hidden = true; A.duck(0.5); show('over');
  }

  function hearts(n, hit) { $('hearts').innerHTML = [0, 1, 2].map(i => `<img src="../shared-assets/img/heart-${i < n ? 'full' : 'empty'}.webp" alt=""${hit && i === n ? ' class="hit"' : ''}>`).join(''); $('hearts').setAttribute('aria-label', n + (n === 1 ? ' life' : ' lives')); }
  let hudKey = '';
  function hud(force) {
    const n = sim.stack.length, k = sim.type + n + '|' + sim.score; if (k === hudKey && !force) return; hudKey = k;
    $('hudScore').textContent = num(sim.score); const d = sim.def, on = !!d;
    for (const id of ['packIcon', 'barWrap', 'packPct']) $(id).hidden = !on;
    if (on) { const p = Math.round(sim.progress * 100); $('packIcon').src = '../shared-assets/img/' + d.img + '.webp'; $('packName').textContent = d.name + ' Pack ' + n + '/' + sim.needed; $('bar').style.width = p + '%'; $('barWrap').classList.toggle('near', p > 75); $('packPct').textContent = p + '%'; }
    else $('packName').textContent = 'Catch anything to start a pack';
  }
  function note(t, bad, sub, low) { const e = $('note'); e.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = '\n' + sub; e.append(s); } e.className = ''; void e.offsetWidth; e.className = 'on' + (bad ? ' bad' : '') + (low ? ' low' : ''); }
  function clearNote() { $('note').className = ''; $('note').textContent = ''; }
  let timers = [];
  const later = (ms, f) => timers.push({ ms: ms / 1000, f });      // runs on game time, so pausing also pauses it

  const look = type => theme.special[type] || theme.objects[type];
  const cheer = ['Great Catch!', 'Nice One!', 'Lovely!'], onEvent = {
    first(e) { A.play('first'); A.play('catch', 0); view.fx('fx-star', e.x, e.y, 60); view.say(theme.objects[e.type].name + ' Pack!', e.x, e.y - 30, '#ffc93f', true); },
    catch(e) {
      A.play('catch', e.n); const c = theme.objects[e.type].color;
      for (let i = 0; i < 6; i++) view.add({ color: i % 2 ? c : '#fff', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 260, vy: -60 - Math.random() * 120, g: 500, w: 6, h: 6, life: 0.45, r: 1 });
      if (e.perfect) { A.play('perfect'); view.fx('fx-sparkle', e.x, e.y, 54, 0.35); if (e.n % 4 === 0) view.say(cheer[Math.floor(Math.random() * 3)], e.x, e.y - 26); }
      else if (e.n % 6 === 0) view.say('Keep Stacking!', e.x, e.y - 26);
    },
    star(e) { A.play('star'); view.fx('fx-star', e.x, e.y, 90, 0.6); view.say('Star Bonus!', e.x, e.y - 26, '#ffc93f', true); },
    miss(e) { view.add({ img: look(e.type).img, x: e.x, y: e.y - 8, w: 40, h: 40 * look(e.type).h / look(e.type).w, vy: -90, g: 500, vr: 3, life: 0.4 }); },
    wobble() { A.play('wobble'); note("Careful!\nIt's Wobbling!", true, '', true); },
    steady() { view.say('Phew!', sim.topX, sim.topY - 24, '#8fd0f5'); },
    helper(e) { const d = look(e.type); A.play(e.type); view.fx('fx-star', e.x, e.y, 80, 0.6); view.say(d.name + '!', e.x, e.y - 26, d.color, true); chips(); },
    helperEnd() { A.play('helperEnd'); chips(); },
    wind(e) { windSign(); if (e.power === 2) A.play('whoosh'); const el = $('wind'); el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); },
    wrong(e) { A.play('wrong'); view.fx('fx-burst', e.x, e.y, 110); },
    clear(e) { for (const f of e.items) { const d = look(f.type); view.add({ img: d.img, x: f.x, y: f.y, w: f.w, h: f.h, vy: 60, life: 0.35 }); } },
    fail(e) {
      view.burstStack(e.items, e.type, e.dir, theme); view.shake = 0.6; later(260, () => view.fx('fx-dust', sim.hero.x, sim.floorY - 24, 110, 0.6));
      A.play('crash', e.items.length); A.play('life'); hearts(e.lives, true); hud(true); $('danger').hidden = true;
      note(e.reason === 'wrong' ? 'Oops! Wrong Item!' : 'Balance Lost!', true, e.lives === 1 ? 'One Life Left!' : e.lives === 0 ? '' : e.lives + ' lives left');
      if (navigator.vibrate) try { navigator.vibrate(80); } catch {}
    },
    complete(r) {
      clearNote(); $('danger').hidden = true;
      save.packs++; save.total += r.total; save.items += r.n; save.bestPack = Math.max(save.bestPack, r.total); save.types[r.type] = (save.types[r.type] || 0) + 1; keepBest(); store();
      A.duck(0.45); A.play('complete'); view.confetti(sim.hero.x, sim.baseY - 60, 90); view.fx('fx-sparkle', sim.hero.x, sim.topY, 200, 0.7);
      const d = theme.objects[r.type]; $('sumLine').textContent = r.n + ' ' + (r.n === 1 ? d.name : r.type === 'glass' ? 'Glasses' : d.name + 's') + ' × ' + r.value + ' = ' + num(r.base); $('sumBonus').innerHTML = ''; $('sumTotal').textContent = num(r.base); $('success').querySelector('h2').textContent = r.steady ? 'Perfect Stack!' : 'Pack Complete!';
      later(350, () => { $('success').hidden = false; }); let sum = r.base;
      r.bonuses.forEach(([n, v], i) => later(1000 + i * 380, () => { const li = document.createElement('li'); li.textContent = n + ' +' + v; $('sumBonus').append(li); sum += v; $('sumTotal').textContent = num(sum); A.play('bonus', i); }));
      later(2550, () => { A.play('whoosh'); $('success').hidden = true; A.duck(1); });
      later(2900, () => { award('first'); if (r.steady) award('steady'); if (r.stars) award('star'); if (sim.packs >= 3) award('three'); if (sim.score >= 1000) award('score'); if (Object.keys(theme.objects).every(t => save.types[t])) award('all'); });
    },
    ready() { hud(true); if (sim.packs || sim.lives < 3) note('New Pack!'); },
    over() { A.play('over'); finish(); }
  };

  // ---- controls ----
  const stage = $('stage'), keysDown = new Set(); let drag = null;
  stage.addEventListener('pointerdown', e => { if (drag && drag.id !== e.pointerId) return; drag = { id: e.pointerId, x: e.clientX }; try { stage.setPointerCapture(e.pointerId); } catch {} if (sim.hero.tx == null) sim.hero.tx = sim.hero.x; });
  stage.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId || mode !== 'play' || paused) return; const dx = e.clientX - drag.x; drag.x = e.clientX; if (sim.hero.tx == null) sim.hero.tx = sim.hero.x; sim.dragBy(view.toWorld(dx) * 1.25); });
  for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => { if (drag && drag.id === e.pointerId) drag = null; });
  const DIR = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
  const pushKeys = () => { let d = 0; for (const k of keysDown) d = DIR[k]; sim.keys(d); };
  addEventListener('keydown', e => {
    if (e.code === 'Escape' || (e.code === 'KeyP' && mode === 'play' && e.target.tagName !== 'INPUT')) { if (mode === 'play') { if (!paused) pause(); else if (overlay === 'pause') resume(); else show('pause'); } else if (mode === 'menu' && overlay !== 'menu' && save.nick) show('menu'); return; }
    if (mode !== 'play' || paused || !DIR[e.code]) return; e.preventDefault(); if (!e.repeat) { keysDown.delete(e.code); keysDown.add(e.code); pushKeys(); }
  });
  addEventListener('keyup', e => { if (keysDown.delete(e.code)) pushKeys(); });
  addEventListener('blur', () => { if (keysDown.size) { keysDown.clear(); sim.keys(0); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('pointerdown', () => A.unlock(), true); addEventListener('pointerup', () => A.unlock(), true); addEventListener('keydown', () => A.unlock(), true);
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; A.play('click'); if (b.dataset.open) open(b.dataset.open); if ('back' in b.dataset) show(back); });
  $('btnPlay').onclick = start; $('btnAgain').onclick = start; $('btnRestart').onclick = start; $('btnPause').onclick = pause; $('btnResume').onclick = resume; $('btnQuit').onclick = toMenu; $('btnMenu').onclick = toMenu; $('btnModes').onclick = CS.goHome;
  $('btnHelpOk').onclick = () => { const first = !save.helpSeen; save.helpSeen = true; store(); if (back === 'play' && first) start(); else show(back === 'pause' ? 'pause' : 'menu'); };

  // ---- loop ----
  function measure() { const h = $('hud'); view.resize(sim, h.hidden ? 100 : h.getBoundingClientRect().bottom - app.getBoundingClientRect().top); }
  let last = 0, acc = 0; const DT = 1 / 120;
  function tick(dt) {
    acc = Math.min(acc + dt, 0.1);
    while (acc >= DT) {
      acc -= DT; if (mode !== 'over') sim.step(DT);
      for (const t of timers) t.ms -= DT; const due = timers.filter(t => t.ms <= 0); if (due.length) { timers = timers.filter(t => t.ms > 0); due.forEach(t => t.f()); }
      if (sim.events.length) { const ev = sim.events; sim.events = []; for (const e of ev) if (onEvent[e.t]) onEvent[e.t](e); }
    }
    if (mode === 'play') { hud(); chips(); const w = sim.warning && sim.state === 'play'; $('danger').hidden = !w; if (w) { $('danger').style.opacity = 0.2 + 0.7 * sim.danger; A.tension(Math.min(1, sim.danger + 0.05)); } else A.tension(0); }
  }
  function frame(ts) {
    requestAnimationFrame(frame); const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
    if (mode === 'play' && !paused) { tick(dt); view.draw(sim, dt); } else if (mode === 'over') { view.draw(sim, dt); } else if (mode === 'menu') view.draw(sim, dt, true);
  }

  // ---- load pictures ----
  const names = ['hero-stand', 'hero-run1', 'hero-wobble', 'hero-win', 'hero-sad', 'tray', 'bonus-star', 'wind-none', 'wind-low', 'wind-high', 'fx-star', 'fx-sparkle', 'fx-dust', 'fx-burst', 'fx-drops', 'fx-spiral'];
  for (const o of Object.values(theme.objects)) names.push(o.img, ...o.shards);
  for (const o of Object.values(theme.special)) names.push(o.img);
  const file = Object.fromEntries(Object.values(theme.special).filter(o => o.file).map(o => [o.img, o.file]));
  const images = {}, list = [...new Set(names)]; let done = 0;
  Promise.all(list.map(n => new Promise(r => { const im = new Image(); im.onload = () => { images[n] = im; r(); }; im.onerror = r; im.src = file[n] || '../shared-assets/img/' + n + '.webp'; }).then(() => { $('loadText').textContent = 'Setting the table… ' + Math.round(++done / list.length * 100) + '%'; }))).then(() => {
    view = new CS.View(stage, images); measure(); new ResizeObserver(() => { measure(); if (paused) view.draw(sim, 0); }).observe(app);
    fillPlayer(); fillSound(); if (save.nick) { toMenu(); } else { mode = 'menu'; openProfile(); show('profile'); } requestAnimationFrame(frame);
  });
  CS.debug = { get sim() { return sim; }, get view() { return view; }, get mode() { return mode; }, get paused() { return paused; }, tick, save };
}
