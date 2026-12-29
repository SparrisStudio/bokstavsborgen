// Jämför draggeneratorn med en naiv sökning över alla ord och platser.
const a = require('assert'), { E, rng, play } = require('./setup.js');
const G = [], seed = +process.argv[2] || 1;
(function all() { const { ALPHA } = E; const b64 = globalThis.ORDGRAF, g = new Uint32Array(new Uint8Array(Buffer.from(b64, 'base64')).buffer);
  (function r(e, w) { for (; ; e++) { const v = g[e], x = w + ALPHA[v & 31]; if (v & 32) G.push(x); if (x.length < 6 && v >>> 7) r(v >>> 7, x); if (v & 64) return; } })(1, ''); })();
let turn = 0, n = 0;
play(['svar', 'medel'], rng(seed), (board, rack) => {
  if (turn++ % 6 !== seed % 6) return;
  const key = p => p.map(x => x.i + x.l + (x.j ? '?' : '')).sort().join();
  const got = new Set(E.moves(board, rack, 6).map(m => key(m.put))), want = new Set();
  const cnt = {}; rack.forEach(c => cnt[c] = (cnt[c] || 0) + 1);
  for (const w of G) for (const d of [1, 13]) for (let i = 0; i < 169; i++) {
    if (d === 1 ? i % 13 + w.length > 13 : (i / 13 | 0) + w.length > 13) continue;
    const c = { ...cnt }, put = []; let ok = true;
    for (let k = 0; k < w.length; k++) { const q = i + k * d, t = board[q];
      if (t) { if (t.l !== w[k]) { ok = false; break; } }
      else if (c[w[k]] > 0) { c[w[k]]--; put.push({ i: q, l: w[k], j: false }); }
      else if (c['?'] > 0) { c['?']--; put.push({ i: q, l: w[k], j: true }); }
      else { ok = false; break; } }
    if (!ok || !put.length) continue;
    const j = E.judge(board, put);
    if (!j.error && !j.bad.length && j.words.every(x => x.w.length <= 6)) want.add(key(put));
  }
  for (const k of want) a(got.has(k), 'saknar ' + k); n += want.size;
});
console.log('komplett ok, frö', seed, n, 'drag hittade av båda');
