// Nine rooms. Each takes its stage element and returns a cleanup function.
// They are responses to the works, not copies of them.

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const rand = n => Math.floor(Math.random() * n);
const pick = a => a[rand(a.length)];

function canvasIn(stage, onSize) {
  const c = el('canvas'); stage.append(c);
  const ctx = c.getContext('2d');
  const size = () => {
    const d = Math.min(2, devicePixelRatio || 1), w = stage.clientWidth, h = stage.clientHeight;
    c.width = w * d; c.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); onSize(w, h, ctx);
  };
  const ro = new ResizeObserver(size); ro.observe(stage);
  return { c, ctx, stop: () => ro.disconnect() };
}

/* 1. All New Gen: a mainframe that heals, and slime that spreads */
function allNewGen(stage, { SFX }) {
  const CW = 15, CH = 22, WORD = 'BIG DADDY MAINFRAME ', GEN = 'ALLNEWGEN';
  let cols, rows, s, ctx, count = 0, down = 0, cur = [0, 0], touched = 0, tick = 0;
  const meter = el('p', { className: 'meter' });
  const paint = i => {
    const x = i % cols, y = Math.floor(i / cols);
    ctx.fillStyle = s[i] ? '#d6ff00' : '#2b0057'; ctx.fillRect(x * CW, y * CH, CW + .5, CH + .5);
    ctx.fillStyle = s[i] ? '#2b0057' : '#9c6bff';
    ctx.fillText(s[i] ? GEN[(x + y) % 9] : WORD[(x + y * 7) % WORD.length], x * CW + CW / 2, y * CH + CH / 2 + 1);
  };
  const set = (x, y, v) => {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return;
    const i = y * cols + x; if (s[i] === v) return;
    s[i] = v; count += v ? 1 : -1; paint(i);
  };
  const splat = (x, y, r = 2) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b * 2 <= r * r + 1) set(x + a, y + b, 1); };
  const cv = canvasIn(stage, (w, h, c) => {
    ctx = c; cols = Math.ceil(w / CW); rows = Math.ceil(h / CH); s = new Uint8Array(cols * rows); count = 0;
    ctx.font = 'bold 17px "Courier New", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < s.length; i++) paint(i);
    cur = [cols >> 1, rows >> 1]; splat(...cur, 3);
  });
  const move = e => {
    const r = cv.c.getBoundingClientRect(), n = [Math.floor((e.clientX - r.left) / CW), Math.floor((e.clientY - r.top) / CH)];
    if (n[0] !== cur[0] || n[1] !== cur[1]) { if (rand(4) === 0) SFX.blip({ freq: 90 + rand(80), to: 50, dur: .09, vol: .06, wave: 'sine' }); }
    cur = n; touched = tick; if (!down) splat(...cur, 3);
  };
  stage.addEventListener('pointermove', move); stage.addEventListener('pointerdown', move);
  const key = e => {
    const d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
    e.preventDefault(); cur = [Math.min(cols - 1, Math.max(0, cur[0] + d[0])), Math.min(rows - 1, Math.max(0, cur[1] + d[1]))]; touched = tick; splat(...cur, 3);
  };
  addEventListener('keydown', key);
  stage.append(meter);
  const timer = setInterval(() => {
    tick++;
    if (down) {
      if (--down === 0) { for (let i = 0; i < s.length; i++) if (s[i]) { s[i] = 0; paint(i); } count = 0; }
      return;
    }
    if (tick - touched > 40) { cur = [(cur[0] + rand(3) - 1 + cols) % cols, (cur[1] + rand(3) - 1 + rows) % rows]; splat(...cur, 1); }
    for (let n = s.length * .05; n > 0; n--) {
      const i = rand(s.length), x = i % cols, y = Math.floor(i / cols);
      const near = s[i - 1] + s[i + 1] + s[i - cols] + s[i + cols] || 0;
      if (!s[i] && near >= 2 && Math.random() < .5) set(x, y, 1);
      else if (s[i] && near <= 3 && Math.random() < .32) set(x, y, 0);
    }
    const pct = Math.round(count / s.length * 100);
    meter.textContent = `Mainframe ${100 - pct}% intact`;
    if (pct >= 90) {
      for (let i = 0; i < s.length; i++) if (!s[i]) { s[i] = 1; paint(i); }
      down = 75; meter.textContent = 'Mainframe down. Rebooting.';
      [660, 440, 330, 220, 110, 55].forEach((f, n) => SFX.blip({ freq: f, to: f / 2, t: n * .12, dur: .3, vol: .09, wave: 'square', cutoff: 1800 }));
    }
  }, 60);
  return () => { clearInterval(timer); cv.stop(); removeEventListener('keydown', key); };
}

/* 2. Mouchette: a page that asks, and keeps what it is told */
function mouchette(stage, { SFX, store, still }) {
  let said = store.get('told', null), dead = false;
  const box = el('div', { className: 'ask' }), fly = el('i', { className: 'fly' });
  stage.append(box, fly);
  const answers = said || {};
  const voice = up => [0, 1, 2].forEach(i => SFX.blip({ freq: 520 + rand(200) + (up ? i * 60 : -i * 60), t: i * .08, dur: .1, vol: .04, wave: 'triangle' }));
  const say = (text, ...controls) => { box.replaceChildren(el('p', { textContent: text }), ...controls); voice(!!controls.length); box.querySelector('input')?.focus({ preventScroll: true }); };
  const ask = (text, key, then, type = 'text') => {
    const input = el('input', { type, maxLength: 24, autocomplete: 'off' }); input.setAttribute('aria-label', text);
    const f = el('form', {}, input, el('button', { textContent: 'tell her' }));
    f.onsubmit = e => { e.preventDefault(); if (!input.value.trim()) return; answers[key] = input.value.trim(); store.set('told', answers); then(answers[key]); };
    say(text, f);
  };
  const choose = (text, opts) => say(text, el('div', { className: 'opts' }, ...opts.map(([t, f]) => el('button', { type: 'button', textContent: t, onclick: f }))));
  const forget = ['forget me', () => { store.set('told', null); for (const k in answers) delete answers[k]; start(); }];
  const end = () => choose(`I will remember that, ${answers.name}.`, [['what do you remember?', recall], forget]);
  const recall = () => choose([`You said your name is ${answers.name}${answers.real === 'no' ? ', and that it is not' : ''}.`, answers.age && `You guessed I was ${answers.age}.`, answers.back && `I asked if you would come back. You said ${answers.back}.`].filter(Boolean).join(' '), [forget]);
  const start = () => ask('What is your name?', 'name', n =>
    choose(`${n}. Is that your real name?`, [
      ['yes', () => { answers.real = 'yes'; age('You tell that to anyone who asks?'); }],
      ['no', () => { answers.real = 'no'; age('Good. Mine is not real either.'); }]]));
  const age = lead => ask(`${lead} How old do you think I am?`, 'age', () =>
    choose('I am nearly thirteen. I have been nearly thirteen since 1996. If I asked you to come back, would you?', [
      ['yes', () => { answers.back = 'yes'; store.set('told', answers); end(); }],
      ['no', () => { answers.back = 'no'; store.set('told', answers); end(); }]]));
  if (answers.name) choose(`${answers.name}. You came back.`, [['what do you remember?', recall], forget]); else start();

  // The name means "little fly"
  let x = .2, y = .3, a = 1, rest = 0, id;
  const mouse = [-1, -1];
  const watch = e => { const r = stage.getBoundingClientRect(); mouse[0] = (e.clientX - r.left) / r.width; mouse[1] = (e.clientY - r.top) / r.height; };
  stage.addEventListener('pointermove', watch);
  const step = () => {
    if (dead) return;
    const near = Math.hypot(x - mouse[0], y - mouse[1]) < .09;
    if (near) { a = Math.atan2(y - mouse[1], x - mouse[0]) + Math.random() - .5; rest = 0; x += Math.cos(a) * .03; y += Math.sin(a) * .03; }
    else if (rest > 0) rest--;
    else { a += (Math.random() - .5) * .9; x += Math.cos(a) * .0022; y += Math.sin(a) * .0035; if (rand(70) === 0) rest = 40 + rand(80); }
    if (x < .02 || x > .97) { a = Math.PI - a; x = Math.min(.97, Math.max(.02, x)); }
    if (y < .03 || y > .95) { a = -a; y = Math.min(.95, Math.max(.03, y)); }
    fly.style.transform = `translate(${x * stage.clientWidth}px, ${y * stage.clientHeight}px) rotate(${a + Math.PI / 2}rad)`;
    if (!still) id = requestAnimationFrame(step);
  };
  step();
  return () => { dead = true; cancelAnimationFrame(id); };
}

/* 3. My Boyfriend: every click is a split, until the frames are too small to speak */
function myBoyfriend(stage, { SFX }) {
  const LINES = ['A couple, after a war.', 'They are in the same room.', 'He was away.', 'She was not told everything.', 'Start again.', 'Where were we?', 'I was reading.', 'You were somewhere else.', 'Every click splits the window.', 'You did that.', 'No, go back.', 'There is no back.', 'It is only a frame.', 'It is what we have.', 'Closer.', 'Smaller.', 'Say it.', 'I did.', 'Louder.', 'Not here.', 'When?', 'Later.', 'Look at me.', 'I am.'];
  let n;
  const leaf = quiet => {
    const f = el('div', { className: 'frame' });
    if (!quiet) f.append(el('button', { type: 'button', textContent: LINES[n++ % LINES.length], onclick: () => split(f) }));
    return f;
  };
  const split = f => {
    const w = f.clientWidth, h = f.clientHeight, wide = w > h * 1.25;
    SFX.blip({ freq: Math.max(70, 500 - n * 9), dur: .5, vol: .07, wave: 'sine', echo: .8 }); SFX.noise({ dur: .02, vol: .04, hp: 3000 });
    if ((wide ? w / 2 : w) < 96 || (wide ? h : h / 2) < 58) f.replaceChildren();
    else {
      const pair = el('div', { className: 'frameset ' + (wide ? 'cols' : 'rows') }), cut = .35 + Math.random() * .3;
      const a = leaf(n > 9 && Math.random() < .28), b = leaf(false);
      a.style.flex = cut; b.style.flex = 1 - cut;
      pair.style.flex = f.style.flex || 1; pair.append(a, b); f.replaceWith(pair); b.querySelector('button')?.focus({ preventScroll: true });
    }
    if (!stage.querySelector('.frame button')) stage.querySelector('.frame').append(el('button', { type: 'button', className: 'again', textContent: 'Again', onclick: begin }));
  };
  const begin = () => { n = 0; stage.replaceChildren(leaf(false)); stage.firstChild.style.flex = 1; };
  begin();
  return () => {};
}

/* 4. Female Extension: the museum's own totals, filled in by a machine */
function femaleExtension(stage, { SFX, still }) {
  const FIRST = 'Ada Mira Lena Ines Tanja Petra Vesna Joke Marit Anneke Katja Nina Dora Ilse Greta Mojca Alenka Ruth Carla Wilma Sanne Birgit Heike Nora Tess'.split(' ');
  const LAST = 'Vogel Jansen Kranjc Weber de Wit|Novak Baker Huber Visser Horvat Lang Mulder Klein Moss Zupan Bauer Smit Frey Hale Brandt'.split(/[ |]/).filter(x => x !== 'de' && x !== 'Wit');
  const COUNTRIES = [['Germany', 96], ['Netherlands', 81], ['United States', 28], ['Slovenia', 27], ['Austria', 26], ['Great Britain', 22]];
  const from = COUNTRIES.flatMap(([c, k]) => Array(k).fill(c)).sort(() => Math.random() - .5);
  let n = 0, batch = 1, busy = false, timers = [];
  const later = (f, t) => timers.push(setTimeout(f, t));
  stage.innerHTML = `<div class="fe"><div class="fe-head"><b>EXTENSION</b> Net Art Competition, 1997</div>
    <div class="fe-body"><div class="fe-side"><p class="fe-news" aria-live="polite">No applications yet.</p><button type="button" class="fe-go">Register an artist</button>
    <table>${COUNTRIES.map(([c]) => `<tr><td>${c}</td><td data-c="${c}">0</td></tr>`).join('')}</table><div class="fe-log"></div></div>
    <div class="fe-grid">${'<i></i>'.repeat(280)}</div></div></div>`;
  const q = s => stage.querySelector(s), cells = [...stage.querySelectorAll('.fe-grid i')], go = q('.fe-go'), news = q('.fe-news'), log = q('.fe-log');
  const add = () => {
    const c = from[n], woman = (n * 7) % 3 !== 0, name = `${pick(FIRST)} ${pick(LAST)}`;
    cells[n].className = woman ? 'f' : 'o'; cells[n].title = woman ? `${name}, ${c}` : c;
    const td = stage.querySelector(`[data-c="${c}"]`); td.textContent = +td.textContent + 1;
    if (woman) { log.prepend(el('p', { textContent: `${name.toLowerCase().replace(' ', '.')}, ${1 + rand(900)}K uploaded` })); if (log.children.length > 9) log.lastChild.remove(); }
    n++;
  };
  go.onclick = () => {
    if (busy) return;
    if (n >= 280) return prizes();
    busy = true; const k = Math.min(batch, 280 - n); batch = batch * 2 + 1;
    const gap = still ? 0 : Math.min(60, 700 / k);
    for (let i = 0; i < k; i++) later(() => {
      add(); if (i % Math.ceil(k / 12) === 0) SFX.blip({ freq: 700 + rand(500), dur: .04, vol: .035, wave: 'square', cutoff: 3000, echo: .1 });
      if (i === k - 1) {
        busy = false;
        news.textContent = n >= 280 ? '280 applications. Two thirds are women. The museum is delighted.' : `${n} application${n > 1 ? 's' : ''}.`;
        go.textContent = n >= 280 ? 'Announce the prizes' : `Register ${Math.min(batch, 280 - n)} more`;
      }
    }, i * gap);
  };
  const prizes = () => {
    busy = true; go.disabled = true; news.textContent = 'The jury has decided.';
    const men = cells.filter(c => c.className === 'o').sort(() => Math.random() - .5).slice(0, 3);
    stage.querySelector('.fe-grid').classList.add('judged');
    men.forEach((c, i) => later(() => {
      c.className = 'won'; c.textContent = i + 1; SFX.blip({ freq: 262, dur: .6, vol: .1, wave: 'triangle' }); SFX.blip({ freq: 392, dur: .6, vol: .07, wave: 'triangle' });
      if (i === 2) later(() => { news.textContent = 'Three cash prizes. Three men.'; go.disabled = false; go.textContent = 'Run it again'; go.onclick = () => { timers.forEach(clearTimeout); stage.replaceChildren(); femaleExtension(stage, { SFX, still }); }; }, 900);
    }, 700 + i * 800));
  };
  return () => timers.forEach(clearTimeout);
}

/* 5. Old Boys Network: a definition made only of refusals */
function oldBoys(stage, { SFX, store }) {
  const MINE = ['a brand', 'finished', 'a phase', 'on schedule', 'waiting for permission', 'a dress code', 'one person', 'polite about it', 'in the terms and conditions', 'a filter', 'nostalgia', 'your homework', 'for sale', 'an upgrade', 'in agreement', 'the opposite of a body', 'alone', 'a theory of gadgets', 'pink by default', 'going to define itself', 'easy to search for', 'a password', 'looking for a leader', 'over'];
  let list = store.get('not', []);
  const ol = el('ol'), input = el('input', { maxLength: 40, autocomplete: 'off', placeholder: 'your word' }), count = el('p', { className: 'count' });
  input.setAttribute('aria-label', 'Cyberfeminism is not');
  const paint = fresh => {
    ol.replaceChildren(...list.map(t => el('li', { textContent: `Cyberfeminism is not ${t}.` })));
    if (fresh) { ol.lastChild.classList.add('fresh'); ol.scrollTop = ol.scrollHeight; }
    count.textContent = list.length >= 100 ? 'One hundred. It is still not defined.' : `${list.length} of 100`;
  };
  const add = t => {
    if (!t || list.length >= 100) return;
    list.push(t.replace(/[.\s]+$/, '')); store.set('not', list); paint(true);
    SFX.blip({ freq: 180, dur: .12, vol: .1, wave: 'square', cutoff: 900 }); SFX.noise({ dur: .04, vol: .07, hp: 1500 });
  };
  const f = el('form', {}, el('label', {}, 'Cyberfeminism is not ', input), el('div', { className: 'opts' },
    el('button', { textContent: 'Add it' }),
    el('button', { type: 'button', textContent: 'Lend me one', onclick: () => add(pick(MINE.filter(m => !list.includes(m)).concat(list.length > 23 ? ['that either'] : []))) }),
    el('button', { type: 'button', textContent: 'Clear', onclick: () => { list = []; store.set('not', list); paint(); } })), count);
  f.onsubmit = e => { e.preventDefault(); add(input.value.trim()); input.value = ''; };
  stage.append(f, ol);
  if (!list.length) list = ['a definition']; paint();
  return () => {};
}

/* 6. Brandon: five parts, four options, 1,024 people. The door sign offers two. */
function brandon(stage, { SFX, still }) {
  const BANDS = [
    [0, 92, ['<circle cx="100" cy="48" r="36"/>', '<path d="M58 92V50a42 42 0 0 1 84 0v42z"/>', '<circle cx="100" cy="52" r="32"/><path d="M48 34h104v10H48zM68 6h64v30H68z"/>', '<path d="M64 14h72v72H64z"/>']],
    [96, 176, ['<path d="M40 176v-50a30 30 0 0 1 30-30h60a30 30 0 0 1 30 30v50z"/>', '<path d="M66 96h68l26 80H40z"/>', '<path d="M20 96h160v36h-26v44H46v-44H20z"/>', '<path d="M100 96l46 80H54z"/>']],
    [180, 264, ['<path d="M40 180h22v84H40zM70 180h60v84H70zM138 180h22v84h-22z"/>', '<path d="M76 180h48l22 84H54z"/>', '<path d="M54 180h92l-22 42 22 42H54l22-42z"/>', '<path d="M50 180h100v84H50z"/>']],
    [268, 350, ['<path d="M70 268h60v82h-26v-50h-8v50H70z"/>', '<path d="M56 268h88l34 82H22z"/>', '<path d="M62 268h76l10 82H52z"/>', '<path d="M46 268h108v82h-46v-60H92v60H46z"/>']],
    [354, 470, ['<path d="M70 354h26v116H70zM104 354h26v116h-26z"/>', '<path d="M76 354h16v116H76zM108 354h16v116h-16z"/>', '<path d="M46 354h46l-6 116H36zM108 354h46l10 116h-50z"/>', '<path d="M52 354h96v116H52z"/>']],
  ];
  const crowd = el('div', { className: 'crowd' }), timers = [];
  const make = combo => {
    const fig = el('div', { className: 'figure' });
    BANDS.forEach(([y0, y1, opts], b) => {
      let v = combo[b];
      const btn = el('button', { type: 'button' }); btn.setAttribute('aria-label', ['Change head', 'Change shoulders', 'Change torso', 'Change hips', 'Change legs'][b]);
      btn.style.flex = y1 - y0;
      const paint = () => btn.innerHTML = `<svg viewBox="10 ${y0} 180 ${y1 - y0}" preserveAspectRatio="none" aria-hidden="true">${opts[v]}</svg>`;
      btn.turn = loud => { v = (v + 1 + rand(3)) % 4; paint(); if (loud) SFX.blip({ freq: [784, 587, 440, 330, 220][b], dur: .35, vol: .06, wave: 'sine', echo: .7 }); };
      btn.addEventListener('pointerenter', e => e.pointerType === 'mouse' && btn.turn(true));
      btn.addEventListener('click', () => btn.turn(true));
      paint(); fig.append(btn);
    });
    return fig;
  };
  crowd.append(make([0, 0, 0, 0, 0]), make([0, 1, 1, 1, 1]), ...Array.from({ length: 4 }, () => make(BANDS.map(() => rand(4)))));
  stage.append(crowd, el('p', { className: 'caption', textContent: 'Five parts, four shapes each: 1,024 people. The sign on the door offers two.' }));
  if (!still) timers.push(setInterval(() => pick([...crowd.querySelectorAll('.figure:nth-child(n+3) button')]).turn(false), 900));
  return () => timers.forEach(clearInterval);
}

/* 7. subRosa: the visitor's own unpaid work, itemised */
function subrosa(stage, { SFX, labour }) {
  let ctx, W, H, id, off = 0, lastBeat = 0;
  const cv = canvasIn(stage, (w, h, c) => { W = w; H = h; ctx = c; });
  const slip = el('div', { className: 'slip' }); stage.append(slip);
  const rows = {};
  slip.append(el('h2', { textContent: 'Timesheet' }), el('p', { textContent: 'Employee: you' }));
  [['Distance moved by hand', 'd'], ['Clicks', 'c'], ['Keys pressed', 'k'], ['Attention', 't'], ['Movements recorded', 'm'], ['Paid', 'p']].forEach(([t, k]) => { rows[k] = el('b'); slip.append(el('div', { className: 'row' + (k === 'p' ? ' total' : '') }, el('span', { textContent: t }), rows[k])); });
  const msg = el('p', { className: 'small', textContent: 'Counted on this device since you arrived. Nothing is sent.' });
  slip.append(el('button', { type: 'button', textContent: 'Clock out', onclick: () => { off = performance.now() + 2500; msg.textContent = 'Clocked out.'; SFX.close(); setTimeout(() => { msg.textContent = 'You moved. Clocked back in.'; SFX.open(); }, 2500); } }), msg);
  const frame = now => {
    id = requestAnimationFrame(frame);
    if (now < off || !ctx) return;
    const s = Math.floor((now - labour.start) / 1000);
    rows.d.textContent = `${(labour.px * .0254 / 96).toFixed(2)} m`; rows.c.textContent = labour.clicks; rows.k.textContent = labour.keys;
    rows.t.textContent = `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`; rows.m.textContent = labour.trail.length; rows.p.textContent = '0.00';
    ctx.clearRect(0, 0, W, H); ctx.strokeStyle = '#b3123f'; ctx.lineWidth = 1.2; ctx.lineJoin = 'round'; ctx.beginPath();
    labour.trail.forEach(([x, y], i) => i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)); ctx.stroke();
    const e = labour.trail.at(-1); if (e) { ctx.fillStyle = '#b3123f'; ctx.beginPath(); ctx.arc(e[0] * W, e[1] * H, 5 + 2 * Math.sin(now / 160), 0, 7); ctx.fill(); }
    if (now - lastBeat > 1100) { lastBeat = now; SFX.blip({ freq: 62, to: 45, dur: .14, vol: .12, echo: 0 }); SFX.blip({ freq: 55, to: 40, t: .2, dur: .12, vol: .08, echo: 0 }); }
  };
  id = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(id); cv.stop(); };
}

/* 8. Glitch Feminism: the form cannot take the answer, so the form changes */
function glitch(stage, { SFX, still }) {
  const EXTRA = ['both', 'neither', '0.5', 'not today', 'all of it', 'ask again', 'error', '01', 'none of yours'];
  let n = 0;
  const wrap = el('div', { className: 'form' }), h = el('h2', { textContent: 'Choose one.' }), opts = el('div', { className: 'choices' }), msg = el('p', { className: 'msg' });
  msg.setAttribute('role', 'status'); wrap.append(h, opts, msg); stage.append(wrap);
  const tear = () => {
    SFX.noise({ dur: .12, vol: .1, bp: 700 + rand(2000) }); [0, 1, 2, 3].forEach(i => SFX.blip({ freq: 80 + rand(1400), t: i * .035, dur: .04, vol: .07, wave: 'square', cutoff: 5000, echo: .2 }));
    if (still) return;
    for (let i = 0; i < 9; i++) {
      const s = wrap.cloneNode(true), top = i * 11.2; s.inert = true; s.classList.add('slice'); s.setAttribute('aria-hidden', 'true'); s.querySelector('[role]')?.removeAttribute('role');
      s.style.clipPath = `inset(${top}% -100% ${88.8 - top}% -100%)`; s.style.setProperty('--x', (rand(260) - 130) + 'px'); s.style.setProperty('--y', (rand(100) - 50) + 'px');
      stage.append(s); setTimeout(() => s.remove(), 420);
    }
    wrap.classList.add('torn'); setTimeout(() => wrap.classList.remove('torn'), 420);
  };
  const option = (label, ok) => {
    const input = el('input', { type: 'radio', name: 'one' });
    const l = el('label', {}, input, el('span', { textContent: label }));
    input.addEventListener('change', () => {
      if (ok) { msg.textContent = `“${label}” accepted. You can change it whenever you like.`; h.textContent = 'Choose any.'; SFX.playThread('identity', [n % 9, (n + 2) % 9, (n + 4) % 9]); return; }
      input.checked = false; tear();
      msg.textContent = ['Error. You do not fit in this field.', 'Error. Neither does that.', 'The form is making room.', 'The error is not you.'][Math.min(n, 3)];
      if (n < EXTRA.length) { const o = option(EXTRA[n], true); if (!still) { o.style.rotate = rand(9) - 4 + 'deg'; } opts.insertBefore(o, opts.children[rand(opts.children.length + 1)]); }
      n++; h.textContent = n > 2 ? 'Choose some.' : 'Choose one.';
    });
    return l;
  };
  opts.append(option('0', false), option('1', false));
  return () => {};
}

/* 9. She Who Sees the Unknown: a scan that will not be kept */
function sheWhoSees(stage, { SFX, still }) {
  const N = 11000; let ctx, W = 0, H = 0, id, ry = .5, rx = -.08, drag = null, burst = 0, taken = 0;
  let P = figure(0), Q = null; const V = new Float32Array(N * 3);
  function figure(k) {
    const p = new Float32Array(N * 3), wings = [1, .72, 1.25][k % 3], horns = 2 + (k % 3) * 2, G = Math.PI * 2;
    const prof = y => y < -.62 ? .42 - (y + 1) * .35 : y < -.1 ? .27 - (y + .62) * .2 : y < .28 ? .165 + Math.sin((y + .1) / .38 * Math.PI) * .09 : y < .42 ? .08 : .15 * Math.sqrt(Math.max(0, 1 - ((y - .57) / .16) ** 2));
    for (let i = 0; i < N; i++) {
      let x, y, z; const r = Math.random();
      if (r < .5) { y = -1 + Math.random() * 1.73; const a = Math.random() * G, q = prof(y) * (1 + (y < -.1 ? .07 * Math.sin(a * 9) : 0)); x = Math.cos(a) * q; z = Math.sin(a) * q * .85; }
      else if (r < .64) { const h = Math.floor(Math.random() * horns), s = h % 2 ? 1 : -1, t = Math.random(), lift = Math.floor(h / 2), a = Math.random() * G, q = .045 * (1 - t * .85); x = s * (.09 + Math.sin(t * 2.1) * (.24 + lift * .13)) + Math.cos(a) * q; y = .68 + t * (.42 - lift * .1) + Math.sin(a) * q; z = -t * t * .16 * (1 + lift) + Math.sin(a) * q; }
      else if (r < .92) { const s = Math.random() < .5 ? -1 : 1, u = Math.sqrt(Math.random()), v = Math.random(), feather = .06 * Math.abs(Math.sin(u * 16)); x = s * (.13 + u * .82 * wings); y = .22 + Math.sin(u * 2.3) * .34 - v * (.62 - u * .34) - feather * v; z = -.08 - u * .3 + Math.sin(v * 3) * .05; }
      else { const s = Math.random() < .5 ? -1 : 1, t = Math.random(), a = Math.random() * G, q = .04; x = s * (.2 + Math.sin(t * 2.4) * .13) + Math.cos(a) * q; y = .2 - t * .5 + Math.sin(a) * q; z = t * .3 + Math.sin(a) * q; }
      p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
    }
    return p;
  }
  const cv = canvasIn(stage, (w, h, c) => { W = w; H = h; ctx = c; if (still) draw(); });
  const msg = el('p', { className: 'msg', textContent: '' }); msg.setAttribute('role', 'status');
  const SAY = ['That copy was not yours to keep. She has changed.', 'Scanned, renamed, redistributed. Not this one.', 'You keep the file size. She keeps herself.'];
  const btn = el('button', { type: 'button', textContent: 'Save a copy', onclick: () => {
    if (burst) return; taken++; Q = figure(taken); burst = performance.now(); btn.disabled = true; msg.textContent = 'Saving.';
    for (let i = 0; i < N * 3; i++) V[i] = (Math.random() - .5) * 2.6;
    SFX.blip({ freq: 70, to: 420, dur: 1.2, vol: .1, wave: 'sawtooth', cutoff: 700, echo: .8 }); SFX.noise({ dur: 1.1, vol: .05, bp: 500 });
    setTimeout(() => { P = Q; burst = 0; btn.disabled = false; btn.textContent = 'Try again'; msg.textContent = SAY[(taken - 1) % 3]; SFX.blip({ freq: 55, dur: 1.6, vol: .14, wave: 'triangle', echo: .9 }); if (still) draw(); }, still ? 50 : 2200);
  } });
  stage.append(el('div', { className: 'take' }, btn, msg));
  cv.c.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; cv.c.setPointerCapture(e.pointerId); });
  cv.c.addEventListener('pointermove', e => { if (!drag) return; ry += (e.clientX - drag[0]) * .008; rx = Math.max(-1, Math.min(1, rx + (e.clientY - drag[1]) * .005)); drag = [e.clientX, e.clientY]; if (still) draw(); });
  const up = () => drag = null; cv.c.addEventListener('pointerup', up); cv.c.addEventListener('pointercancel', up);
  function draw(now = performance.now()) {
    if (!ctx) return;
    const t = burst ? Math.min(1, (now - burst) / 2200) : 0, out = Math.sin(t * Math.PI), mix = t < .5 ? 0 : (t - .5) * 2;
    const S = Math.min(W * .4, H * .38), cx = W / 2, cy = H * .5, cy_ = Math.cos(ry), sy = Math.sin(ry), cx_ = Math.cos(rx), sx = Math.sin(rx);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < N * 3; i += 3) {
      let x = P[i], y = P[i + 1], z = P[i + 2];
      if (burst) { x += (Q[i] - x) * mix + V[i] * out; y += (Q[i + 1] - y) * mix + V[i + 1] * out; z += (Q[i + 2] - z) * mix + V[i + 2] * out; }
      const X = x * cy_ + z * sy, Z0 = z * cy_ - x * sy, Y = y * cx_ - Z0 * sx, Z = Z0 * cx_ + y * sx, k = 1 / (1 - Z * .28), l = Math.max(.12, Math.min(1, .5 + Z * .85));
      ctx.fillStyle = X > .1 && Z > -.1 && i % 5 === 0 ? `rgba(255,60,160,${l})` : `rgba(226,222,208,${l})`;
      const d = l > .75 ? 1.9 : 1.3; ctx.fillRect(cx + X * S * k, cy - Y * S * k, d, d);
    }
  }
  const loop = now => { id = requestAnimationFrame(loop); if (!drag) ry += .0035; draw(now); };
  if (!still) id = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(id); cv.stop(); };
}

export const ROOMS = {
  'all-new-gen': allNewGen, mouchette, 'my-boyfriend': myBoyfriend, 'female-extension': femaleExtension,
  'old-boys-network': oldBoys, brandon, subrosa, 'glitch-feminism': glitch, 'she-who-sees': sheWhoSees,
};
