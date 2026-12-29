// Nivåerna ska vara tydligt olika starka.
const a = require('assert'), s = require('./setup.js');
const [hi, lo] = process.argv.slice(2), n = 30; let win = 0, A = 0, B = 0, T = 0;
for (let g = 0; g < n; g++) { const f = g % 2, r = s.play(f ? [lo, hi] : [hi, lo], s.rng(g + 100)); const x = r.score[f], y = r.score[f ^ 1]; A += x; B += y; T += r.turns; if (x > y) win++; }
console.log(`${hi} slog ${lo} ${win}/${n}, snitt ${(A / n).toFixed(0)}-${(B / n).toFixed(0)}, ${(T / n).toFixed(0)} drag, segaste drag ${s.slow.toFixed(0)} ms`);
a(win / n > .7);
