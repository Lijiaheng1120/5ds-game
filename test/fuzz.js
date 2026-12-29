// 随机卡组压力测试：node test/fuzz.js [局数] [难度]
const assert = require('node:assert/strict');
const { CARDS } = require('../src/cards.js');
const { Duel, rng } = require('../src/engine.js');
const AI = require('../src/ai.js');
const { verifyZones } = require('./zones.js');
const N = +process.argv[2] || 200, LV = process.argv[3] || 'greedy';
const all = Object.values(CARDS).filter((c) => c.pid);
const mains = all.filter((c) => c.mtype !== 'synchro'), syns = all.filter((c) => c.mtype === 'synchro');
function deck(r) {
  const main = [];
  while (main.length < 28) { const c = mains[Math.floor(r() * mains.length)]; if (main.filter((x) => x === c.id).length < 3) main.push(c.id); }
  const extra = []; while (extra.length < 6) { const c = syns[Math.floor(r() * syns.length)]; if (!extra.includes(c.id)) extra.push(c.id); }
  return { name: 'R', main, extra, skill: 'gather_stars' };
}
(async () => {
  const errs = {}; let done = 0, unfinished = 0, turns = 0; const t0 = Date.now();
  for (let s = 1; s <= N; s++) {
    const r = rng(s * 7777);
    const d = new Duel({ decks: [deck(r), deck(r)], seed: s, first: s % 2, controllers: [AI, AI] });
    try {
      const label = 'seed=' + s, total = verifyZones(d, label);
      await d.start(); let g = 0;
      while (!d.over() && g++ < 80) {
        await AI.takeTurn(d, d.current, LV);
        assert.equal(verifyZones(d, label), total, label + ' 实体卡数量变化，第 ' + d.turn + ' 回合');
      }
      if (d.over()) done++; else unfinished++;
      turns += d.turn;
    } catch (e) { const k = String(e.stack).split('\n').slice(0, 3).join(' | '); errs[k] = (errs[k] || 0) + 1; }
  }
  console.log({ N, done, unfinished, avgTurn: (turns / N).toFixed(1), ms: ((Date.now() - t0) / N).toFixed(0) });
  for (const [k, v] of Object.entries(errs)) console.log(v, k);
  if (done !== N) process.exitCode = 1;
})();
