/* Bokstavsborgen: regler, draggenerator och datorspelare. Ingen DOM här, så filen går att testa i Node. */
(function (root) {
  'use strict';
  const N = 13, MID = 84, RACK = 7, FULL_HAND = 40;
  const ALPHA = 'abcdefghijklmnopqrstuvwxyzåäö';
  const IX = Object.fromEntries([...ALPHA].map((c, i) => [c, i]));
  // bokstav: [antal, poäng]
  const TILES = {
    a: [8, 1], b: [2, 4], c: [1, 7], d: [3, 2], e: [6, 1], f: [2, 4], g: [3, 3], h: [2, 5], i: [4, 2],
    j: [1, 6], k: [3, 2], l: [4, 2], m: [3, 3], n: [5, 1], o: [4, 2], p: [2, 4], r: [6, 1], s: [7, 1],
    t: [6, 1], u: [2, 4], v: [2, 4], x: [1, 9], y: [1, 6], z: [1, 10], å: [2, 5], ä: [2, 4], ö: [2, 5], '?': [2, 0]
  };
  const VAL = [...ALPHA].map(c => (TILES[c] || [0, 10])[1]);

  // Bonusrutor, speglade åt alla håll runt mitten: "avstånd,avstånd" -> typ
  const PATTERN = { '6,6': '3B', '6,2': '3O', '5,3': '2O', '4,0': '2B', '3,3': '3B', '2,1': '2B', '6,4': '2B' };
  const BONUS = Array.from({ length: N * N }, (_, i) => {
    const a = Math.abs((i / N | 0) - 6), b = Math.abs(i % N - 6);
    return PATTERN[Math.max(a, b) + ',' + Math.min(a, b)] || '';
  });

  let G = null;
  function load(b64) {
    const s = atob(b64), u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    G = new Uint32Array(u.buffer);
  }
  // Letar bokstaven l bland syskonen från kant e. Ger kantens värde eller 0.
  function step(e, l) {
    if (!e) return 0;
    for (; ; e++) { const v = G[e]; if ((v & 31) === l) return v; if (v & 64) return 0; }
  }
  function isWord(w) {
    let e = 1, v = 0;
    for (const c of w) { v = step(e, IX[c]); if (!v) return false; e = v >>> 7; }
    return !!(v & 32);
  }

  // Brädet: 169 rutor, null eller { l: 'a', j: true om joker }.
  const emptyBoard = () => Array(N * N).fill(null);
  function newBag(rnd = Math.random) {
    const b = [];
    for (const c in TILES) for (let i = 0; i < TILES[c][0]; i++) b.push(c);
    return shuffle(b, rnd);
  }
  function shuffle(a, rnd = Math.random) {
    for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // En dold kista per kvadrant, aldrig på en bonusruta eller nära starten.
  function newChests(rnd = Math.random) {
    const out = {};
    for (const [r0, c0] of [[0, 0], [0, 7], [7, 0], [7, 7]]) {
      let i;
      do i = (r0 + (rnd() * 6 | 0)) * N + c0 + (rnd() * 6 | 0);
      while (BONUS[i] || Math.abs((i / N | 0) - 6) + Math.abs(i % N - 6) < 4);
      const x = rnd();
      out[i] = x < .45 ? 5 : x < .8 ? 10 : x < .95 ? 15 : 25;
    }
    return out;
  }

  const back = (i, d) => d === 1 ? (i % N ? i - 1 : -1) : i - N;
  const fwd = (i, d) => d === 1 ? (i % N < N - 1 ? i + 1 : -1) : (i + N < N * N ? i + N : -1);

  function readWord(at, i, d) {
    let p;
    while ((p = back(i, d)) >= 0 && at(p)) i = p;
    const cells = [];
    while (i >= 0 && at(i)) { cells.push(i); i = fwd(i, d); }
    return cells;
  }
  /* Kontrollerar och poängsätter ett drag. put = [{ i, l, j }].
     Ger { error } vid fel placering, annars { words, bad, base, full, score }. */
  function judge(board, put) {
    if (!put.length) return { error: 'Lägg minst en bricka.' };
    const on = new Map(put.map(p => [p.i, p]));
    const at = i => on.get(i) || board[i];
    const rows = new Set(put.map(p => p.i / N | 0)), cols = new Set(put.map(p => p.i % N));
    if (rows.size > 1 && cols.size > 1) return { error: 'Brickorna måste ligga på en rad.' };
    let d = rows.size === 1 ? 1 : N;
    if (put.length === 1 && readWord(at, put[0].i, 1).length < 2) d = N;
    const main = readWord(at, put[0].i, d);
    if (put.some(p => !main.includes(p.i))) return { error: 'Det är en lucka mellan brickorna.' };
    if (!board.some(Boolean)) {
      if (!on.has(MID)) return { error: 'Första ordet måste gå över stjärnan.' };
    } else if (!put.some(p => [back(p.i, 1), fwd(p.i, 1), back(p.i, N), fwd(p.i, N)].some(q => q >= 0 && board[q])))
      return { error: 'Ordet måste sitta ihop med ett annat ord.' };
    if (main.length < 2) return { error: 'Ordet måste ha minst två bokstäver.' };
    const lists = [main];
    for (const p of put) { const w = readWord(at, p.i, d === 1 ? N : 1); if (w.length > 1) lists.push(w); }
    const words = lists.map(cells => {
      let sum = 0, mul = 1, w = '';
      for (const i of cells) {
        const t = at(i); w += t.l;
        let v = t.j ? 0 : VAL[IX[t.l]];
        if (on.has(i)) {
          const b = BONUS[i];
          if (b === '2B') v *= 2; else if (b === '3B') v *= 3; else if (b === '2O') mul *= 2; else if (b === '3O') mul *= 3;
        }
        sum += v;
      }
      return { w, cells, pts: sum * mul, ok: isWord(w) };
    });
    const base = words.reduce((s, w) => s + w.pts, 0), full = put.length === RACK ? FULL_HAND : 0;
    return { words, bad: words.filter(w => !w.ok).map(w => w.w), base, full, score: base + full };
  }

  /* Alla giltiga drag för en hand. Varje drag: { put, score, len }.
     För varje startruta går vi längs ordgrafen och lägger bara bokstäver som även passar korsande ord. */
  function moves(board, rack, maxLen = N) {
    const cnt = new Int8Array(29); let jok = 0;
    for (const c of rack) c === '?' ? jok++ : cnt[IX[c]]++;
    const R = rack.length, first = !board.some(Boolean), ALL = (1 << 29) - 1, out = [];
    const L = new Int8Array(N), X = new Int32Array(N), XS = new Int32Array(N), V = new Int8Array(N);
    const LM = new Int8Array(N), WM = new Int8Array(N), far = new Int8Array(N + 1), hot = new Uint8Array(N);
    const pi = [], pl = [], pj = [];
    let d, line;
    const cell = k => d === 1 ? line * N + k : k * N + line;

    function cross(i) {
      const o = d === 1 ? N : 1;
      let a = i, p, sum = 0; const pre = [], suf = [];
      while ((p = back(a, o)) >= 0 && board[p]) { pre.unshift(board[p]); a = p; }
      a = i;
      while ((p = fwd(a, o)) >= 0 && board[p]) { suf.push(board[p]); a = p; }
      if (!pre.length && !suf.length) return null;
      for (const t of [...pre, ...suf]) sum += t.j ? 0 : VAL[IX[t.l]];
      let e = 1, mask = 0;
      for (const t of pre) { const v = step(e, IX[t.l]); e = v ? v >>> 7 : 0; if (!e) return [0, sum]; }
      for (; ; e++) {
        let v = G[e]; const l = v & 31, last = v & 64;
        for (const t of suf) { v = step(v >>> 7, IX[t.l]); if (!v) break; }
        if (v & 32) mask |= 1 << l;
        if (last) break;
      }
      return [mask, sum];
    }
    function rec(k, s, e, end, n, anch, sum, mul, side) {
      if (end && n && anch && k - s > 1 && (k === N || L[k] < 0)) {
        const put = []; for (let q = 0; q < n; q++) put.push({ i: pi[q], l: ALPHA[pl[q]], j: pj[q] });
        out.push({ put, score: sum * mul + side + (n === RACK ? FULL_HAND : 0), len: k - s });
      }
      if (k === N || !e || k - s >= maxLen) return;
      if (L[k] >= 0) {
        const v = step(e, L[k]);
        if (v) rec(k + 1, s, v >>> 7, v & 32, n, true, sum + V[k], mul, side);
        return;
      }
      if (n >= R || (!anch && n + far[k] > R)) return;
      const a = anch || hot[k] === 1, mask = X[k], c = cell(k), crossed = XS[k] >= 0;
      for (; ; e++) {
        const v = G[e], l = v & 31;
        if (mask >> l & 1) {
          pi[n] = c; pl[n] = l;
          if (cnt[l]) {
            cnt[l]--; pj[n] = false; const x = VAL[l] * LM[k];
            rec(k + 1, s, v >>> 7, v & 32, n + 1, a, sum + x, mul * WM[k], side + (crossed ? (XS[k] + x) * WM[k] : 0));
            cnt[l]++;
          }
          if (jok) {
            jok--; pi[n] = c; pl[n] = l; pj[n] = true;
            rec(k + 1, s, v >>> 7, v & 32, n + 1, a, sum, mul * WM[k], side + (crossed ? XS[k] * WM[k] : 0));
            jok++;
          }
        }
        if (v & 64) break;
      }
    }
    for (d of [1, N]) for (line = 0; line < N; line++) {
      for (let k = 0; k < N; k++) {
        const c = cell(k), t = board[c], b = BONUS[c];
        LM[k] = b === '2B' ? 2 : b === '3B' ? 3 : 1; WM[k] = b === '2O' ? 2 : b === '3O' ? 3 : 1;
        L[k] = t ? IX[t.l] : -1; V[k] = t && !t.j ? VAL[IX[t.l]] : 0;
        X[k] = ALL; XS[k] = -1; hot[k] = t ? 2 : 0;
        if (!t) { const x = cross(c); if (x) { X[k] = x[0]; XS[k] = x[1]; hot[k] = 1; } else if (first && c === MID) hot[k] = 1; }
      }
      // far[k] = hur många brickor som krävs från k för att nå fram till något som sitter fast
      far[N] = 99;
      for (let k = N - 1; k >= 0; k--) far[k] = hot[k] === 2 ? 0 : hot[k] === 1 ? 1 : Math.min(99, far[k + 1] + 1);
      for (let s = 0; s < N; s++) if ((!s || L[s - 1] < 0) && far[s] <= R) rec(s, s, 1, 0, 0, false, 0, 1, 0);
    }
    return out;
  }

  const LEVELS = {
    latt: { maxLen: 5 }, medel: { maxLen: 7 }, svar: { maxLen: N }
  };
  // Hur bra resten av handen är att ha kvar.
  function leave(rest) {
    let s = 0, vow = 0; const seen = {};
    for (const c of rest) {
      if (c === '?') { s += 18; continue; }
      if ('aeiouyåäö'.includes(c)) vow++;
      if ('aerstn'.includes(c)) s += 1.5;
      if ('cxz'.includes(c)) s -= 2;
      if (seen[c]) s -= 2.5;
      seen[c] = 1;
    }
    return s - Math.abs(vow - rest.length * .42) * 1.6;
  }
  function restOf(rack, put) {
    const r = [...rack];
    for (const p of put) r.splice(r.indexOf(p.j ? '?' : p.l), 1);
    return r;
  }
  /* Väljer datorns drag: ett drag ur moves(), eller null om inget går.
     chests = Set med kistrutor (innehållet är okänt även för datorn). */
  function choose(level, board, rack, bagLeft, chests, rnd = Math.random) {
    const all = moves(board, rack, LEVELS[level].maxLen);
    if (!all.length) return null;
    if (level !== 'svar') {
      // Sikta mot en måttlig poäng i stället för den bästa.
      const goal = level === 'latt' ? 6 + rnd() * 8 : 16 + rnd() * 18;
      let best = null, bd = 1e9;
      for (const m of all) {
        const jokers = m.put.filter(p => p.j).length;
        const x = Math.abs(m.score - goal) + jokers * 6 + rnd() * 2;
        if (x < bd) { bd = x; best = m; }
      }
      return best;
    }
    let best = null, bv = -1e9;
    for (const m of all) {
      const rest = restOf(rack, m.put);
      let v = m.score;
      for (const p of m.put) if (chests.has(p.i)) v += 9;
      if (bagLeft) v += leave(rest);
      else v += rest.length ? -2 * rest.reduce((s, c) => s + TILES[c][1], 0) : 12;
      if (v > bv) { bv = v; best = m; }
    }
    return best;
  }

  const api = { N, MID, RACK, FULL_HAND, ALPHA, TILES, VAL, IX, BONUS, load, isWord, emptyBoard, newBag, newChests, shuffle, judge, moves, choose, restOf };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(globalThis);
