{
'use strict';
const E = Engine, $ = s => document.querySelector(s), N = E.N;
E.load(ORDGRAF);
const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const FOES = {
  latt: { name: 'Kvist', lvl: 'Lätt', img: 'img/kvist.png', c: '#1fa64a', txt: 'Väpnaren som gillar korta ord.', gold: 15, hej: 'Hej! Ska vi leka med ord?' },
  medel: { name: 'Fru Fjäder', lvl: 'Medel', img: 'img/fjader.png', c: '#ff8a00', txt: 'Bibliotekarien som läst det mesta.', gold: 30, hej: 'Välkommen. Tyst i salen, tack.' },
  svar: { name: 'Bläck', lvl: 'Svår', img: 'img/black.png', c: '#e6263c', txt: 'Draken som kan hela ordboken.', gold: 60, hej: 'Jag har svalt hela ordboken.' }
};
const SKINS = [['guld', 'Guld', 0], ['rubin', 'Rubin', 60], ['smaragd', 'Smaragd', 120], ['kristall', 'Kristall', 200]];
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('borgen.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('borgen.' + k, JSON.stringify(v)); } catch { } }
};
const me = Object.assign({ gold: 20, skin: 'guld', own: ['guld'], stars: {}, mute: false }, store.get('profil', {}));
const saveMe = () => store.set('profil', me);

let g = null, put = [], sel = -1, cur = null, busy = false, run = 0, tips = [], judged = false;
/* ---------- ljud ---------- */
let ac;
function note(f, t = 0, len = .12, type = 'square', vol = .07) {
  if (me.mute) return;
  try {
    ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), v = ac.createGain(), s = ac.currentTime + t;
    o.type = type; o.frequency.value = f; v.gain.setValueAtTime(vol, s); v.gain.exponentialRampToValueAtTime(.0001, s + len);
    o.connect(v).connect(ac.destination); o.start(s); o.stop(s + len);
  } catch { }
}
const SCALE = [0, 2, 4, 7, 9], pitch = n => 262 * 2 ** ((SCALE[n % 5] + 12 * (n / 5 | 0)) / 12);
const sfx = {
  tap: () => note(420, 0, .05), drop: () => { note(200, 0, .07, 'triangle', .2); note(620, .02, .05); },
  no: () => { note(170, 0, .14, 'sawtooth'); note(120, .1, .2, 'sawtooth'); },
  win: () => [0, 2, 4, 5, 7, 9, 10].forEach((n, i) => note(pitch(n), i * .09, .25)),
  lose: () => [4, 3, 1, 0].forEach((n, i) => note(pitch(n) / 2, i * .2, .3, 'triangle', .15)),
  chest: () => [5, 7, 9, 12].forEach((n, i) => note(pitch(n), i * .06, .2))
};
/* ---------- effekter ---------- */
const fx = $('#fx'), cx = fx.getContext('2d'); let bits = [], raf = 0;
function burst(x, y, n, cols = ['#ffcf2e', '#fff', '#e6263c', '#2bd4ff'], pow = 5) {
  if (CALM) return;
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = pow * (.3 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, l: 1, s: 4 + (Math.random() * 3 | 0) * 2, c: cols[i % cols.length] }); }
  if (!raf) { fx.width = innerWidth; fx.height = innerHeight; raf = requestAnimationFrame(frame); }
}
function frame() {
  cx.clearRect(0, 0, fx.width, fx.height);
  bits = bits.filter(b => (b.l -= .022) > 0);
  for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy += .22; b.vx *= .98; cx.fillStyle = b.c; const s = b.s * Math.min(1, b.l * 2); cx.fillRect(b.x | 0, b.y | 0, s, s); }
  raf = bits.length ? requestAnimationFrame(frame) : 0;
}
const mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const wait = ms => new Promise(r => setTimeout(r, CALM ? ms / 4 : ms));
function shake(p) {
  if (CALM) return;
  $('#board').animate([0, 1, -1, .7, -.5, .2, 0].map((k, i) => ({ transform: `translate(${k * p}px,${(i % 2 ? -k : k) * p * .6}px)` })), { duration: 320 });
}
function banner(t) { const b = document.createElement('div'); b.className = 'ban'; b.textContent = t; document.body.append(b); setTimeout(() => b.remove(), 1200); }
/* ---------- rutor och brickor ---------- */
const tile = (l, j, cls = '') => `<span class="tile ${j ? 'j' : ''} ${cls}">${l === '?' ? '★' : l}<small>${l === '?' ? '' : E.VAL[E.IX[l]]}</small></span>`;
const board = $('#board');
board.innerHTML = E.BONUS.map((b, i) => `<div class="c ${b && 'b' + b} ${i === E.MID ? 'mid' : ''}" data-i="${i}"></div>`).join('');
const LABEL = { '2B': 'B2', '3B': 'B3', '2O': 'O2', '3O': 'O3' }; // bokstaven först, annars läses 3O som 30
const cells = [...board.children];
// Ramen runt senaste ordet. Den ligger kvar som ett element så att pulsen bara spelas när ordet är nytt.
const frameEl = document.createElement('div'); frameEl.id = 'lastword'; frameEl.hidden = true; board.append(frameEl);
function markLast() {
  const w = g.word || g.last || [], key = w.join();
  if (frameEl.dataset.key === key) return;
  frameEl.dataset.key = key; frameEl.hidden = !w.length;
  if (!w.length) return;
  const r = w.map(i => i / N | 0), c = w.map(i => i % N);
  frameEl.style.gridArea = `${Math.min(...r) + 1} / ${Math.min(...c) + 1} / ${Math.max(...r) + 2} / ${Math.max(...c) + 2}`;
  frameEl.style.animation = 'none'; void frameEl.offsetWidth; frameEl.style.animation = '';
}
$('#rack').innerHTML = '<div class="slot"></div>'.repeat(7);
const slots = [...$('#rack').children];
const say = t => { $('#say').textContent = t; };
const foe = () => FOES[g.lvl];

function draw() {
  const on = new Map(put.map(p => [p.i, p])), last = new Set(g.last);
  markLast();
  cells.forEach((c, i) => {
    const t = on.get(i) || g.board[i];
    c.innerHTML = t ? tile(t.l, t.j, on.has(i) ? 'new' : last.has(i) ? 'last' : '') : i === E.MID ? '★' : LABEL[E.BONUS[i]] || '';
    c.classList.toggle('tip', tips.includes(i) && !t);
    c.classList.remove('cur', 'r', 'd', 'over');
    if (cur && cur.i === i && !t) c.classList.add('cur', cur.d === 1 ? 'r' : 'd');
  });
  const used = new Set(put.map(p => p.s));
  slots.forEach((s, k) => { const l = g.racks[0][k]; s.innerHTML = l && !used.has(k) ? tile(l, false, k === sel ? 'sel' : '') : ''; });
  const mine = g.turn === 0 && !busy && !g.over;
  $('#p0').classList.toggle('on', g.turn === 0 && !g.over); $('#p1').classList.toggle('on', g.turn === 1 && !g.over);
  let ok = false;
  if (!put.length && judged && mine) say('Din tur!');
  judged = put.length > 0;
  if (put.length) {
    const r = E.judge(g.board, put);
    if (r.error) say(r.error);
    else {
      ok = !r.bad.length;
      say(ok ? `${r.words.map(w => w.w.toUpperCase()).join(' + ')} ger ${r.score} poäng` : `${r.bad.map(w => w.toUpperCase()).join(', ')} finns inte i ordlistan`);
      const b = document.createElement('span'); b.className = 'bub' + (ok ? '' : ' no'); b.textContent = ok ? r.score : '✕';
      cells[r.words[0].cells.at(-1)].append(b);
    }
  }
  $('#play').disabled = !mine || !ok;
  $('#shuf').textContent = put.length ? 'Hämta' : 'Blanda'; $('#shuf').disabled = g.over;
  $('#swap').disabled = !mine || !g.bag.length; $('#pass').disabled = !mine; $('#hint').disabled = !mine || me.gold < 15;
  $('#info').textContent = `${g.bag.length} brickor kvar i påsen · ${me.gold} guld${g.streak > 1 ? ` · svit ×${g.streak}` : ''}`;
  $('#log').innerHTML = g.log.map(x => `<li class="${x[0] ? '' : 'me'}"><span>${x[0] ? foe().name : 'Du'}: ${x[1]}</span><b>${x[2]}</b></li>`).reverse().join('') || '<li>Inga ord ännu. Börja på stjärnan.</li>';
}
const points = () => [0, 1].forEach(k => $(`#p${k} .pts`).textContent = g.score[k]);
const save = () => store.set('parti', g.over ? null : g);

/* ---------- placera ---------- */
async function place(k, i) {
  if (g.board[i] || put.some(p => p.i === i) || put.some(p => p.s === k) || !g.racks[0][k]) return false;
  let l = g.racks[0][k], j = false;
  if (l === '?') { const id = run; l = await pickLetter(); if (!l || id !== run || g.board[i] || put.some(p => p.i === i || p.s === k)) { draw(); return false; } j = true; }
  put.push({ i, l, j, s: k }); sel = -1; tips = tips.filter(t => t !== i); sfx.drop(); draw();
  burst(...mid(cells[i]), 6, ['#fff', '#ffcf2e'], 2.5);
  return true;
}
function modal(html, init) {
  const d = $('#dlg'); d.innerHTML = html;
  return new Promise(res => {
    let out = null;
    d.onclose = () => res(out);
    const done = v => { out = v; d.close(); };
    d.querySelectorAll('[data-v]').forEach(b => b.onclick = () => done(b.dataset.v));
    init && init(d, done);
    if (d.open) d.close();
    d.showModal();
  });
}
const pickLetter = () => modal(`<h2>Välj bokstav</h2><p>Jokern kan bli vad som helst men ger 0 poäng.</p><div class="keys">${[...E.ALPHA].map(l => `<button class="tile" data-v="${l}">${l}</button>`).join('')}</div>`);

let drag = null;
addEventListener('pointerdown', e => {
  if (!g || drag || $('#game').hidden || $('#dlg').open || g.over || e.button) return;
  const s = e.target.closest('.slot'), c = e.target.closest('.c');
  if (s && s.firstChild) { const k = slots.indexOf(s); drag = { k, l: g.racks[0][k] }; }
  else if (c) { const i = +c.dataset.i, p = put.find(p => p.i === i); drag = p ? { k: p.s, l: p.l, j: p.j, p } : { cell: i }; }
  else return;
  Object.assign(drag, { x: e.clientX, y: e.clientY, id: e.pointerId });
});
// Brickan ritas ovanför fingret, så träffpunkten flyttas upp lika mycket vid pekskärm.
const under = e => document.elementFromPoint(e.clientX, e.clientY - (e.pointerType === 'touch' ? 26 : 0));
// Platsen i handen under pekaren, eller -1. Hela raden räknas, även mellanrummen.
function slotAt(e) {
  const r = $('#rack').getBoundingClientRect();
  if (e.clientY < r.top - 6 || e.clientY > r.bottom + 24 || e.clientX < r.left - 20 || e.clientX > r.right + 20) return -1;
  return Math.max(0, Math.min(g.racks[0].length - 1, Math.floor((e.clientX - r.left) / r.width * 7)));
}
// Flyttar en bricka i handen; de emellan glider ett steg. Lagda brickor behåller sin koppling till handen.
function moveInRack(from, to) {
  const r = g.racks[0], dir = Math.sign(to - from), was = k => k === from ? to : (k - from) * dir > 0 && (to - k) * dir >= 0 ? k - dir : k;
  r.splice(to, 0, r.splice(from, 1)[0]);
  put.forEach(p => { p.s = was(p.s); });
  sel = -1; sfx.tap(); save(); draw();
  if (!CALM) for (let k = from; k !== to; k += dir) slots[k].firstChild?.animate([{ transform: `translateX(${dir * 100}%)` }, {}], 110);
}
const dim = () => { const t = slots[drag.k].firstChild; if (t) t.style.opacity = .25; };
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id || drag.cell !== undefined) return;
  if (!drag.g) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
    if (drag.p) { put = put.filter(p => p !== drag.p); draw(); }
    const t = document.createElement('div'); t.innerHTML = tile(drag.l, drag.j); drag.g = t.firstChild; drag.g.classList.add('ghost'); document.body.append(drag.g);
    dim();
  }
  drag.g.style.left = e.clientX + 'px'; drag.g.style.top = e.clientY + 'px';
  const c = under(e)?.closest('.c'); const k = c ? -1 : slotAt(e);
  if (k >= 0 && k !== drag.k) { moveInRack(drag.k, k); drag.k = k; dim(); }
  cells.forEach(x => x.classList.toggle('over', x === c));
});
function endDrag(e, cancel) {
  if (!drag || e.pointerId !== drag.id) return;
  const q = drag; drag = null; q.g?.remove();
  if (cancel) return draw();
  if (q.cell !== undefined) {
    if (g.board[q.cell]) return;
    if (sel >= 0) return void place(sel, q.cell);
    cur = cur && cur.i === q.cell ? (cur.d === 1 ? { i: q.cell, d: N } : null) : { i: q.cell, d: 1 };
    return draw();
  }
  if (!q.g) {
    if (q.p) put = put.filter(p => p !== q.p); else sel = sel === q.k ? -1 : q.k;
    sfx.tap(); return draw();
  }
  const c = under(e)?.closest('.c');
  if (c) {
    const i = +c.dataset.i;
    if (q.j && !g.board[i] && !put.some(p => p.i === i)) { put.push({ i, l: q.l, j: true, s: q.k }); sfx.drop(); }
    else { draw(); place(q.k, i); return; }
  }
  draw();
}
addEventListener('pointerup', e => endDrag(e, false));
addEventListener('pointercancel', e => endDrag(e, true));

addEventListener('keydown', async e => {
  if (!g || $('#game').hidden || $('#dlg').open || g.over || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') return $('#play').click();
  if (e.key === 'Escape') { put = []; cur = null; sel = -1; return draw(); }
  if (e.key === 'Backspace' && put.length) { const p = put.pop(); if (cur) cur.i = p.i; return draw(); }
  if (!cur) return;
  const arrows = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: N, ArrowUp: -N }, a = arrows[e.key];
  if (a) { e.preventDefault(); const i = cur.i + a; if (i >= 0 && i < N * N && (Math.abs(a) === N || (i / N | 0) === (cur.i / N | 0))) cur = { i, d: Math.abs(a) }; return draw(); }
  const l = e.key.toLowerCase(); if (l.length !== 1 || !(l in E.IX)) return;
  const r = g.racks[0], free = k => !put.some(p => p.s === k);
  let k = r.findIndex((x, k) => x === l && free(k)), j = false;
  if (k < 0) { k = r.findIndex((x, k) => x === '?' && free(k)); j = true; }
  if (k < 0 || g.board[cur.i] || put.some(p => p.i === cur.i)) return sfx.no();
  put.push({ i: cur.i, l, j, s: k }); sfx.drop();
  let i = cur.i; const step = cur.d;
  do { if (step === 1 ? i % N === N - 1 : i + N >= N * N) { i = -1; break; } i += step; } while (g.board[i] || put.some(p => p.i === i));
  cur = i < 0 ? null : { i, d: step }; draw();
});

/* ---------- drag ---------- */
async function commit(who, mv, best) {
  const id = run, r = E.judge(g.board, mv), rack = g.racks[who], from = g.score[who];
  busy = true; tips = []; cur = null; sel = -1; put = [];
  for (const p of mv) { g.board[p.i] = { l: p.l, j: p.j }; rack.splice(rack.indexOf(p.j ? '?' : p.l), 1); }
  const found = mv.filter(p => g.chests[p.i]).map(p => ({ i: p.i, v: g.chests[p.i] })), extra = found.reduce((s, f) => s + f.v, 0);
  found.forEach(f => delete g.chests[f.i]);
  const total = r.score + extra; g.score[who] += total; g.zero = 0; g.last = mv.map(p => p.i); g.word = r.words[0].cells;
  g.log.push([who, r.words.map(w => w.w.toUpperCase()).join(', ') + (extra ? ' + kista' : ''), total]);
  let praise = '';
  if (!who) {
    const q = r.score / Math.max(1, best.score);
    g.streak = q >= .5 ? Math.min(5, g.streak + 1) : 0;
    const coin = (q >= .95 ? 5 : q >= .7 ? 3 : 1) * Math.max(1, g.streak); me.gold += coin; g.gold += coin; saveMe();
    const w = E.judge(g.board.map((t, i) => mv.some(p => p.i === i) ? null : t), best.put).words[0].w.toUpperCase();
    praise = q >= .95 ? `Mästerdrag! +${coin} guld` : q >= .7 ? `Starkt! +${coin} guld. ${w} gav ${best.score}` : `+${coin} guld. Bästa draget var ${w} för ${best.score}`;
  }
  rack.push(...g.bag.splice(0, 7 - rack.length));
  const out = !rack.length; if (!out) g.turn = who ^ 1; else g.over = true;
  if (out) settle(who);
  save(); draw();
  if (who) say(`${foe().name} lägger ${r.words[0].w.toUpperCase()} för ${r.score} poäng`);
  // Räkna upp bokstav för bokstav med stigande ton
  let n = 0; const all = r.words.flatMap(w => w.cells);
  for (const i of all) {
    const t = cells[i].querySelector('.tile'); if (t) { t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop'); }
    note(pitch(n)); burst(...mid(cells[i]), 5 + n, undefined, 3 + n * .3);
    $(`#p${who} .pts`).textContent = from + Math.round(r.score * ++n / all.length);
    await wait(all.length > 9 ? 65 : 100); if (id !== run) return;
  }
  shake(Math.min(14, 2 + r.score / 4));
  if (r.full) { banner('Full hand +40'); sfx.win(); burst(innerWidth / 2, innerHeight * .36, 120, undefined, 11); await wait(900); }
  else if (r.score >= 30) { banner(r.score >= 50 ? 'Mäktigt!' : 'Snyggt!'); burst(innerWidth / 2, innerHeight * .36, 60, undefined, 8); await wait(600); }
  if (id !== run) return;
  for (const f of found) { banner(`Skattkista +${f.v}`); sfx.chest(); burst(...mid(cells[f.i]), 70, ['#ffcf2e', '#fff', '#ff8a00'], 8); shake(8); await wait(900); if (id !== run) return; }
  points();
  if (praise) { say(praise); await wait(900); if (id !== run) return; }
  busy = false; draw(); if (praise) say(praise);
  if (g.over) return finish();
  if (g.turn === 1) foeTurn();
}
function settle(winner) {
  [0, 1].forEach(k => { const v = g.racks[k].reduce((s, c) => s + E.TILES[c][1], 0); g.score[k] -= v; if (winner !== undefined && k !== winner) g.score[winner] += v; });
}
async function noMove(who, txt) {
  g.log.push([who, txt, 0]); g.zero++; g.turn = who ^ 1; g.last = []; g.word = []; put = []; tips = []; sel = -1; cur = null;
  if (!who) g.streak = 0;
  if (g.zero >= 4) { g.over = true; settle(); }
  save(); points(); draw();
  if (g.over) return finish();
  if (g.turn === 1) foeTurn(); else say(`${foe().name} ${txt}. Din tur!`);
}
async function foeTurn() {
  const id = run; busy = true; draw();
  if (!put.length) await wait(500);
  if (id !== run) return;
  say(`${foe().name} funderar …`); await wait(700); if (id !== run) return;
  const m = E.choose(g.lvl, g.board, g.racks[1], g.bag.length, new Set(Object.keys(g.chests).map(Number)));
  if (m) return commit(1, m.put);
  busy = false;
  if (g.bag.length >= 7) { const old = g.racks[1]; g.racks[1] = g.bag.splice(0, old.length); g.bag.push(...old); E.shuffle(g.bag); return noMove(1, 'byter brickor'); }
  noMove(1, 'passar');
}
$('#play').onclick = () => {
  if (busy || g.turn || g.over) return;
  const r = E.judge(g.board, put); if (r.error || r.bad.length) { sfx.no(); return shake(5); }
  const best = E.moves(g.board, g.racks[0]).reduce((a, m) => m.score > a.score ? m : a, { score: r.score, put });
  commit(0, put, best);
};
$('#shuf').onclick = () => { sel = -1; if (put.length) put = []; else E.shuffle(g.racks[0]); sfx.tap(); draw(); };
$('#pass').onclick = async () => { const id = run; if (await modal('<h2>Passa?</h2><p>Turen går över utan poäng. Fyra poänglösa turer i rad avslutar partiet.</p><div class="row"><button class="btn go" data-v="1">Passa</button><button class="btn" data-v="">Nej, spela vidare</button></div>') && id === run) noMove(0, 'passar'); };
$('#swap').onclick = async () => {
  put = []; draw(); const id = run, max = g.bag.length, r = g.racks[0];
  const v = await modal(`<h2>Byt brickor</h2><p>Välj vilka du vill byta${max < 7 ? ` (högst ${max})` : ''}. Du förlorar turen.</p><div class="keys">${r.map((l, k) => tile(l).replace('<span', `<button aria-pressed="false" data-k="${k}"`).replace(/span>$/, 'button>')).join('')}</div><div class="row"><button class="btn go" id="doswap" disabled>Byt</button><button class="btn" data-v="">Avbryt</button></div>`, (d, done) => {
    const on = () => [...d.querySelectorAll('[aria-pressed=true]')].map(b => b.dataset.k), b = d.querySelector('#doswap');
    d.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { x.setAttribute('aria-pressed', x.getAttribute('aria-pressed') !== 'true'); sfx.tap(); b.disabled = !on().length || on().length > max; });
    b.onclick = () => done(on().join());
  });
  if (!v || id !== run) return;
  const ks = v.split(',').map(Number), old = ks.map(k => r[k]);
  g.racks[0] = r.filter((_, k) => !ks.includes(k)).concat(g.bag.splice(0, ks.length)); g.bag.push(...old); E.shuffle(g.bag);
  noMove(0, `byter ${ks.length} brick${ks.length > 1 ? 'or' : 'a'}`);
};
$('#hint').onclick = () => {
  const ms = E.moves(g.board, g.racks[0]); put = [];
  if (!ms.length) { draw(); return say('Det finns inget drag. Byt brickor! (Gratis tips)'); }
  const b = ms.reduce((a, m) => m.score > a.score ? m : a); me.gold -= 15; saveMe();
  tips = b.put.map(p => p.i); sfx.chest(); draw(); say(`Rutorna som blinkar kan ge ${b.score} poäng. −15 guld`);
};

/* ---------- slut, meny ---------- */
async function finish() {
  const id = run, [a, b] = g.score, won = a > b, f = foe(), st = won ? (a - b >= 120 ? 3 : a - b >= 50 ? 2 : 1) : 0;
  points(); draw(); await wait(500); if (id !== run) return;
  if (won) { sfx.win(); for (let i = 0; i < 5; i++) setTimeout(() => burst(Math.random() * innerWidth, innerHeight * .4, 60, undefined, 9), i * 220); } else sfx.lose();
  me.stars[g.lvl] = Math.max(me.stars[g.lvl] || 0, st);
  const x = Math.random(), prize = won ? Math.round(f.gold * (x < .6 ? 1 : x < .9 ? 1.6 : 3)) : 5; me.gold += prize; saveMe();
  const v = await modal(`<h2>${won ? 'Du vann!' : a === b ? 'Oavgjort!' : b - a <= 25 ? 'Så nära!' : f.name + ' vann'}</h2>
   <div class="stars">${[1, 2, 3].map(k => k <= st ? `<b style="animation-delay:${k * .25}s">★</b>` : '★').join('')}</div>
   <p><b style="font-size:34px">${a} – ${b}</b><br>${g.gold} guld tjänat under partiet</p>
   ${won ? '<button class="chest" id="open" aria-label="Öppna kistan"><img src="img/kista.png" alt=""></button><p id="got">Tryck på kistan!</p>' : `<p>+${prize} guld som tröst</p>`}
   <div class="row"><button class="btn go" data-v="1">Spela igen</button><button class="btn" data-v="">Till menyn</button></div>`, d => {
    const o = d.querySelector('#open'); if (o) o.onclick = () => { o.disabled = true; o.style.animation = 'pop .4s'; sfx.chest(); d.querySelector('#got').textContent = `+${prize} guld!${prize > f.gold * 2 ? ' Storvinst!' : ''}`; burst(...mid(o), 90, ['#ffcf2e', '#fff', '#ff8a00'], 9); };
  });
  v ? start(g.lvl) : menu();
}
function start(lvl) {
  run++; const bag = E.newBag();
  g = { lvl, racks: [bag.splice(0, 7), bag.splice(0, 7)], bag, board: E.emptyBoard(), chests: E.newChests(), score: [0, 0], turn: 0, zero: 0, log: [], last: [], word: [], gold: 0, streak: 0, over: false };
  save(); show(); say(`${foe().name}: ”${foe().hej}”`);
}
function show() {
  put = []; sel = -1; cur = null; tips = []; busy = false; drag = null;
  $('#menu').hidden = true; $('#game').hidden = false; scrollTo(0, 0);
  $('#p1 img').src = foe().img; $('#p1 b').textContent = foe().name; points(); draw();
  if (g.turn === 1) foeTurn(); else say('Din tur!');
}
function menu() {
  run++; busy = false; $('#game').hidden = true; $('#menu').hidden = false; document.documentElement.dataset.skin = me.skin;
  g = store.get('parti', null); $('#resume').hidden = !g;
  if (g) $('#resume').textContent = `Fortsätt mot ${foe().name}, ${g.score[0]}–${g.score[1]}`;
  $('#foes').innerHTML = Object.entries(FOES).map(([k, f]) => `<button class="foe" data-l="${k}" style="--c:${f.c}"><img src="${f.img}" alt=""><b>${f.name}</b><i>${f.lvl}</i><span>${f.txt}</span><span aria-label="${me.stars[k] || 0} av 3 stjärnor">${'★'.repeat(me.stars[k] || 0)}${'☆'.repeat(3 - (me.stars[k] || 0))}</span></button>`).join('');
  document.querySelectorAll('.foe').forEach(b => b.onclick = async () => {
    if (g && !await modal('<h2>Nytt parti?</h2><p>Ditt pågående parti försvinner.</p><div class="row"><button class="btn go" data-v="1">Börja nytt</button><button class="btn" data-v="">Avbryt</button></div>')) return;
    sfx.win(); start(b.dataset.l);
  });
  $('#gold').textContent = me.gold + ' guld';
  $('#skins').innerHTML = SKINS.map(([k, n, p]) => `<button data-s="${k}" aria-pressed="${me.skin === k}"><span data-skin="${k}">${tile('å')}</span>${n}<span>${me.own.includes(k) ? (me.skin === k ? 'Vald' : 'Välj') : p + ' guld'}</span></button>`).join('');
  document.querySelectorAll('#skins button').forEach((b, i) => b.onclick = () => {
    const [k, , p] = SKINS[i];
    if (!me.own.includes(k)) { if (me.gold < p) { sfx.no(); return b.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, {}], 150); } me.gold -= p; me.own.push(k); sfx.chest(); burst(...mid(b), 60); }
    me.skin = k; saveMe(); menu();
  });
  $('#mute').textContent = me.mute ? 'Ljud av' : 'Ljud på';
}
$('#resume').onclick = () => { run++; show(); };
$('#home').onclick = menu;
$('#mute').onclick = () => { me.mute = !me.mute; saveMe(); $('#mute').textContent = me.mute ? 'Ljud av' : 'Ljud på'; sfx.tap(); };
$('#rules').onclick = () => modal(`<h2>Så spelar du</h2><ul>
<li>Dra brickor till brädet, eller tryck på en bricka och sedan på en ruta. Dra i sidled för att ändra ordningen i handen. Med tangentbord: klicka på en ruta och skriv.</li>
<li>Första ordet går över stjärnan. Alla ord måste sedan sitta ihop.</li>
<li>B2 och B3 ger bokstaven dubbel eller trippel poäng. O2 och O3 ger hela ordet dubbel eller trippel poäng.</li>
<li>Fyra skattkistor ligger dolda på brädet. Den som lägger en bricka på en kista får 5 till 25 poäng.</li>
<li>Alla sju brickor i ett drag ger 40 extra poäng.</li>
<li>Bra drag ger guld, och en svit av bra drag ger mer. Guld räcker till tips och nya brickor.</li>
<li>När påsen är tom och någon lagt sin sista bricka är partiet slut. Kvarvarande brickor ger minuspoäng.</li>
</ul><p>Ordlista: SALDO, Språkbanken (CC BY 4.0).</p><div class="row"><button class="btn go" data-v="">Jag är redo</button></div>`);
menu();
}
