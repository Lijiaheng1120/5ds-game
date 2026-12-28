// 卡组爬山搜索：node tools/deck_search.js [起始卡组] [迭代次数] [每个对手局数] [种子]
// 从起始卡组出发，每次随机替换 1~2 张主卡组或 1 张额外卡组，和 6 套角色卡组对打，胜率提高就保留。
const { CARDS, DECKS } = require('../src/cards.js');
const { Duel, rng } = require('../src/engine.js');
const AI = require('../src/ai.js');

const start = process.argv[2] || 'crow', ITER = +process.argv[3] || 150, N = +process.argv[4] || 30, SEED = +process.argv[5] || 1;
const r = rng(SEED * 99991);
const pick = (arr) => arr[Math.floor(r() * arr.length)];

// 候选：手工实现的卡 + 效果已完整实现的扩展卡（去掉太弱的白板怪兽）
const good = (c) => !c.pool || c.impl === 'full';
const mains = Object.values(CARDS).filter((c) => c.mtype !== 'synchro' && good(c) && !c.id.startsWith('unknown')
  && (c.kind !== 'monster' || c.tuner || c.atk >= 1600 || (c.fx && c.fx.length) || !c.pool)
  && (c.kind !== 'monster' || c.level <= 4 || c.atk >= 2400 || !c.pool));
const syns = Object.values(CARDS).filter((c) => c.mtype === 'synchro' && good(c));
const legal = (dk) => { const n = {}; for (const id of dk.main.concat(dk.extra)) if ((n[id] = (n[id] || 0) + 1) > 3) return false; return new Set(dk.extra).size === dk.extra.length; };

async function score(dk, n, lv) {
  let w = 0, g = 0;
  for (const o of Object.keys(DECKS)) {
    for (let s = 1; s <= n; s++) {
      const d = new Duel({ decks: [dk, DECKS[o]], seed: s * 7919 + o.length * 31, first: s % 2, controllers: [AI, AI] });
      try { await d.start(); let t = 0; while (!d.over() && t++ < 100) await AI.takeTurn(d, d.current, lv); } catch (e) { continue; }
      if (d.winner === 0) w++; g++;
    }
  }
  return w / g;
}

(async () => {
  let best = { name: '搜索卡组', skill: DECKS[start].skill, main: DECKS[start].main.slice(), extra: DECKS[start].extra.slice() };
  let bs = await score(best, N, 'greedy');
  console.log('起点', start, (bs * 100).toFixed(1) + '%');
  for (let i = 1; i <= ITER; i++) {
    const c = { name: best.name, skill: best.skill, main: best.main.slice(), extra: best.extra.slice() };
    const k = r();
    if (k < 0.15) c.extra[Math.floor(r() * c.extra.length)] = pick(syns).id;
    else { const times = k < 0.6 ? 1 : 2; for (let t = 0; t < times; t++) c.main[Math.floor(r() * c.main.length)] = pick(mains).id; }
    if (k > 0.95) c.skill = pick(Object.keys(require('../src/cards.js').SKILLS));
    if (!legal(c)) continue;
    const s = await score(c, N, 'greedy');
    if (s > bs) { best = c; bs = s; console.log(`#${i} ${(bs * 100).toFixed(1)}%`); }
  }
  console.log('最终（普通 AI）', (bs * 100).toFixed(1) + '%');
  require('fs').writeFileSync(`/tmp/deck_${start}_${SEED}.json`, JSON.stringify(best));
})();
