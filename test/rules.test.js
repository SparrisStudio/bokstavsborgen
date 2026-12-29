const a = require('assert'), { E, rng, play } = require('./setup.js');
for (const w of ['häst', 'hästarna', 'springer', 'ö', 'åska', 'blåbär', 'och', 'ide']) if (w.length > 1) a(E.isWord(w), w);
for (const w of ['hästt', 'xyz', 'stockholm', 'qq', 'spring3']) a(!E.isWord(w), w);
const put = (w, i, d = 1) => [...w].map((l, k) => ({ i: i + k * d, l, j: false }));
const b = E.emptyBoard();
a(E.judge(b, put('sol', 0)).error); a(E.judge(b, []).error);
a(E.judge(b, [{ i: 84, l: 's' }, { i: 86, l: 'l' }]).error, 'lucka');
a(E.judge(b, [{ i: 84, l: 's' }, { i: 98, l: 'l' }]).error, 'diagonal');
let r = E.judge(b, put('sol', 84)); a.equal(r.score, 5); a.deepEqual(r.bad, []);
r = E.judge(b, put('sol', 82)); a.equal(r.score, 5);
r = E.judge(b, put('mönster', 80)); a.equal(r.score, 3 * 2 + 5 + 1 + 1 + 1 + 1 + 1 + 40, 'full hand + 2B');
r = E.judge(b, [{ i: 84, l: 's', j: true }, { i: 85, l: 'o' }]); a.equal(r.words[0].pts, 2, 'joker ger 0');
put('sol', 84).forEach(p => b[p.i] = p);
a(E.judge(b, put('sol', 0)).error, 'sitter inte ihop');
a.deepEqual(E.judge(b, put('x', 87)).bad, ['solx']);
r = E.judge(b, put('ar', 87)); a.equal(r.words[0].w, 'solar');
for (let s = 0; s < 500; s++) { const c = E.newChests(rng(s)); a.equal(Object.keys(c).length, 4); for (const i in c) a(!E.BONUS[i] && +i !== E.MID); }
// Varje genererat drag ska godkännas av domaren med samma poäng.
let n = 0;
for (let s = 1; s <= 4; s++) play(['svar', 'medel'], rng(s), (board, rack) => {
  const ms = E.moves(board, rack), st = Math.ceil(ms.length / 400);
  for (let i = 0; i < ms.length; i += st) { const j = E.judge(board, ms[i].put); a(!j.error && !j.bad.length, JSON.stringify([ms[i], j])); a.equal(j.score, ms[i].score); n++; }
});
console.log('regler ok,', n, 'genererade drag kontrollerade');
