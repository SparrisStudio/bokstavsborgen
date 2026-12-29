const path = require('path');
require(path.join(__dirname, '../dict.js'));
const E = require('../engine.js');
E.load(globalThis.ORDGRAF);
// Slump med frö, så att ett fel går att upprepa.
exports.rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
exports.E = E;
// Spelar ett helt parti mellan två nivåer.
exports.play = (levels, rnd, onTurn) => {
  const bag = E.newBag(rnd), board = E.emptyBoard(), chests = E.newChests(rnd), racks = [bag.splice(0, 7), bag.splice(0, 7)], score = [0, 0];
  let zero = 0, me = 0, turns = 0;
  while (zero < 4 && turns++ < 200) {
    onTurn && onTurn(board, racks[me]);
    const t = performance.now();
    const m = E.choose(levels[me], board, racks[me], bag.length, new Set(Object.keys(chests).map(Number)), rnd);
    exports.slow = Math.max(exports.slow || 0, performance.now() - t);
    if (m) {
      zero = 0; score[me] += m.score;
      racks[me] = E.restOf(racks[me], m.put);
      for (const p of m.put) { board[p.i] = { l: p.l, j: p.j }; if (chests[p.i]) { score[me] += chests[p.i]; delete chests[p.i]; } }
      racks[me].push(...bag.splice(0, 7 - racks[me].length));
      if (!racks[me].length) break;
    } else {
      zero++;
      if (bag.length >= 7) { const old = racks[me]; racks[me] = bag.splice(0, old.length); bag.push(...old); E.shuffle(bag, rnd); }
    }
    me ^= 1;
  }
  return { score, turns, board };
};
