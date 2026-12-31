import { WORKS, THREADS } from './works.js';
import { STATEMENT } from './statement.js';
import { SFX } from './sound.js';
import { ROOMS } from './rooms.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const byId = Object.fromEntries(WORKS.map((w, i) => [w.id, { ...w, i }]));
const wait = ms => new Promise(r => setTimeout(r, ms));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('cfn2-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('cfn2-' + k, JSON.stringify(v)); } catch { /* private window */ } },
};

/* ---------- Labour: counted from arrival, read out in the subRosa room ---------- */
const labour = { px: 0, clicks: 0, keys: 0, start: performance.now(), trail: [] };
let last = null;
addEventListener('pointermove', e => {
  if (last) labour.px += Math.hypot(e.clientX - last[0], e.clientY - last[1]);
  last = [e.clientX, e.clientY];
  labour.trail.push([e.clientX / innerWidth, e.clientY / innerHeight]);
  if (labour.trail.length > 6000) labour.trail.splice(0, 1000);
}, { passive: true });
addEventListener('pointerdown', () => labour.clicks++);
addEventListener('keydown', () => labour.keys++);

/* ---------- Sound ---------- */
let wanted = store.get('sound', true);
const paintSound = () => $$('.sound').forEach(b => {
  b.textContent = wanted ? 'Sound is on' : 'Sound is off';
  b.setAttribute('aria-pressed', wanted);
});
const setSound = v => { wanted = v; store.set('sound', v); SFX.set(v); paintSound(); };
document.addEventListener('click', e => { if (e.target.closest('.sound')) setSound(!SFX.on); });
// Arriving by a direct link skips the gate, so the first gesture starts sound instead
document.addEventListener('pointerdown', e => {
  if (wanted && !SFX.on && !e.target.closest('.sound, #gate')) SFX.set(true);
}, true);
paintSound();

/* ---------- Home: the sentence is the map ---------- */
const map = $('#map'), wires = $('#wires'), status = $('#status');
const links = Object.fromEntries($$('#map a').map(a => [a.hash.slice(1), a]));
let active = null;

const visited = new Set(store.get('visited', []));
const paintVisited = () => $$('#map a, #index a').forEach(a => a.classList.toggle('seen', visited.has(a.hash.slice(1))));

$('#index tbody').innerHTML = WORKS.map(w =>
  `<tr><td>${w.year}</td><td>${w.artist}</td><td><a href="#${w.id}">${w.title}</a></td><td>${w.index}</td></tr>`).join('');
$('#to-index').addEventListener('click', e => {
  e.preventDefault(); $('#index').scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
});

function draw(thread) {
  active = thread;
  wires.replaceChildren();
  $$('[data-thread]').forEach(b => b.setAttribute('aria-pressed', b.dataset.thread === thread));
  map.classList.toggle('following', !!thread);
  const box = map.getBoundingClientRect();
  WORKS.forEach(w => links[w.id].classList.toggle('lit', !!thread && w.threads.includes(thread)));
  if (!thread || $('#home').hidden) return; // nothing to measure while a room is open
  const from = $(`[data-thread="${thread}"]`).getClientRects()[0];
  const x0 = from.left + from.width / 2 - box.left, y0 = from.bottom - box.top;
  WORKS.filter(w => w.threads.includes(thread)).forEach((w, n) => {
    const r = links[w.id].getClientRects()[0];
    const x1 = r.left + Math.min(r.width / 2, 120) - box.left, y1 = r.top - box.top + 4;
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const bend = Math.max(40, (y1 - y0) * .55);
    p.setAttribute('d', `M${x0},${y0} C${x0},${y0 + bend} ${x1},${y1 - bend} ${x1},${y1}`);
    p.setAttribute('pathLength', 1);
    p.style.animationDelay = n * 70 + 'ms';
    wires.append(p);
  });
}
const follow = t => {
  draw(t);
  if (t) SFX.playThread(t, WORKS.map((w, i) => w.threads.includes(t) ? i : -1).filter(i => i >= 0));
};
let pinned = null;
$$('[data-thread]').forEach(b => {
  const t = b.dataset.thread;
  b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { demo = false; follow(t); } });
  b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') draw(pinned); });
  b.addEventListener('click', () => { demo = false; pinned = pinned === t ? null : t; pinned ? follow(t) : draw(null); });
});
addEventListener('resize', () => active && draw(active));
document.fonts?.ready.then(() => active && draw(active));

// Previews arrive the way pictures used to: coarse blocks first, then detail
const preview = $('#preview'), pctx = $('canvas', preview).getContext('2d');
const pics = {};
let resolving = 0;
const pic = w => pics[w.id] ??= new Promise(res => { const im = new Image(); im.onload = () => res(im); im.src = 'images/' + w.img; });
async function show(w) {
  const run = ++resolving, im = await pic(w);
  for (const n of still ? [1] : [32, 16, 8, 4, 1]) {
    if (run !== resolving) return;
    const W = 320 / n, H = 200 / n, k = Math.max(320 / im.width, 200 / im.height);
    pctx.imageSmoothingEnabled = n === 1;
    pctx.drawImage(im, (320 - im.width * k) / 2 / n, 0, im.width * k / n, im.height * k / n);
    if (n > 1) pctx.drawImage(pctx.canvas, 0, 0, W, H, 0, 0, 320, 200);
    preview.classList.add('on');
    await wait(90);
  }
}
const place = e => {
  const x = e.clientX + 340 > innerWidth ? e.clientX - 344 : e.clientX + 20;
  const y = Math.min(e.clientY + 24, innerHeight - 240);
  preview.style.transform = `translate(${x}px, ${y}px)`;
};
$$('#map a, #index a').forEach(a => {
  const w = byId[a.hash.slice(1)];
  a.addEventListener('pointerenter', e => {
    if (e.pointerType !== 'mouse') return;
    demo = false; place(e); show(w); SFX.hoverWork(w.i);
    status.textContent = `${w.year}, ${w.artist}: ${w.index.toLowerCase()}`;
  });
  a.addEventListener('pointermove', place);
  a.addEventListener('pointerleave', () => { resolving++; preview.classList.remove('on'); status.textContent = 'Document: Done'; });
  a.addEventListener('focus', () => SFX.hoverWork(w.i));
});

/* ---------- Gate: the page loads at the speed of a modem ---------- */
let demo = true;
async function load(quiet) {
  document.body.classList.remove('gated');
  if (!quiet && !still) {
    // Wrap words, then let them arrive in uneven packets
    const words = [];
    const walk = document.createTreeWalker($('#map p'), NodeFilter.SHOW_TEXT);
    const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
    nodes.forEach(n => {
      const f = document.createDocumentFragment();
      n.data.split(/(\s+)/).forEach(t => {
        if (!t) return;
        const s = document.createElement('span'); s.textContent = t; s.className = 'w'; words.push(s); f.append(s);
      });
      n.replaceWith(f);
    });
    for (let i = 0; i < words.length;) {
      const packet = 2 + Math.floor(Math.random() * 9);
      words.slice(i, i += packet).forEach(s => s.classList.add('in'));
      status.textContent = `Receiving: ${Math.min(100, Math.round(i / words.length * 100))}% at 14.4K`;
      await wait(45 + Math.random() * 90);
    }
    words.forEach(s => s.replaceWith(s.textContent));
    $('#map p').normalize();
  }
  status.textContent = 'Document: Done';
  if (still) return;
  // Show once, without being asked, that the words are wired
  await wait(500);
  for (const t of Object.keys(THREADS)) {
    if (!demo || !$('#room').hidden) return;
    draw(t); await wait(1300);
  }
  if (demo) draw(null);
}
const enter = sound => {
  if (!document.body.classList.contains('gated')) return; // a second press while it loads
  try { sessionStorage.setItem('cfn2-in', 1); } catch { /* private window */ }
  setSound(sound); load(false);
};
$('#enter').addEventListener('click', () => enter(true));
$('#enter-quiet').addEventListener('click', () => enter(false));

/* ---------- Rooms ---------- */
const room = $('#room');
let leave = null, cameFrom = null;

function shell(w) {
  const next = WORKS[(w.i + 1) % WORKS.length];
  const used = new Set([w.id, next.id]);
  const wired = w.threads.map(t => {
    const others = WORKS.filter(o => !used.has(o.id) && o.threads.includes(t));
    const pick = others[(w.i + t.length) % others.length];
    used.add(pick.id);
    return `<span>Through ${THREADS[t]}: <a href="#${pick.id}">${pick.title}</a></span>`;
  }).join('');
  return `
    <section class="placard">
      <p class="who">${w.artist}, ${w.year}</p>
      <h1>${w.title}</h1>
      <p>${w.text}</p>
      ${w.note ? `<p class="note">${w.note}</p>` : ''}
      <a class="visit" href="${w.url}" target="_blank" rel="noopener"><img src="images/${w.img}" alt="Screenshot of ${w.title}"><span>Visit the real work</span></a>
      <p class="does"><b>In this room:</b> ${w.does}</p>
    </section>
    <section class="stage" aria-label="Interactive response to ${w.title}"></section>
    <nav class="exits"><a href="#">Back to all nine</a>${wired}<a class="next" href="#${next.id}">Next, ${next.year}: ${next.title}</a></nav>`;
}

function route() {
  const id = location.hash.slice(1), w = byId[id];
  leave?.(); leave = null;
  resolving++; preview.classList.remove('on');
  if (!w && id !== 'statement') {
    room.hidden = true; room.replaceChildren(); $('#home').hidden = false;
    document.title = 'Cyberfem Networks';
    paintVisited(); draw(pinned);
    if (cameFrom) { SFX.close(); links[cameFrom]?.focus({ preventScroll: true }); cameFrom = null; }
    return;
  }
  demo = false; document.body.classList.remove('gated');
  $('#home').hidden = true; room.hidden = false;
  room.className = 'r-' + id;
  if (!w) {
    room.innerHTML = `<div class="paper"><h1>Statement</h1>${STATEMENT}<p>Thanvi Nimmala</p><p><a href="#">Back to all nine</a></p></div>`;
    document.title = 'Statement, Cyberfem Networks';
  } else {
    room.innerHTML = shell(w);
    document.title = `${w.title}, Cyberfem Networks`;
    visited.add(id); store.set('visited', [...visited]);
    leave = ROOMS[id]($('.stage', room), { SFX, store, still, labour, work: w });
    cameFrom = id;
    SFX.open();
  }
  room.classList.remove('arrive'); void room.offsetWidth; room.classList.add('arrive');
  scrollTo(0, 0); room.focus({ preventScroll: true });
}
addEventListener('hashchange', route);
addEventListener('keydown', e => { if (e.key === 'Escape' && !room.hidden) location.hash = ''; });

let inside = false;
try { inside = !!sessionStorage.getItem('cfn2-in'); } catch { /* private window */ }
if (location.hash.length > 1) route();
else if (inside) { paintVisited(); demo = false; document.body.classList.remove('gated'); }
paintVisited();
