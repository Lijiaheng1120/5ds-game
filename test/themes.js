'use strict';
const assert = require('node:assert/strict');
const { THEME_DECKS, PLAY_DECKS, PLAYER_DECKS } = require('../src/cards');
const { recommended } = require('../src/wave-decks');
const { Duel, RULES } = require('../src/engine');
const AI = require('../src/ai');
const { verifyZones } = require('./zones');

async function match(mine, opp, first, seed) {
  const label = mine.name + ' vs ' + opp.name + ' / ' + seed + ' / ' + first;
  const d = new Duel({ decks: [mine, opp], first, seed, controllers: [AI, AI], lp: [RULES.LP, opp.lp || RULES.LP] });
  const n = verifyZones(d, label);
  await d.start();
  while (!d.over() && d.turn <= 80) {
    await AI.takeTurn(d, d.current, 'hard');
    assert.equal(verifyZones(d, label), n, label);
  }
  assert.ok(d.over(), label);
  return d;
}

async function themes() {
  const list = Object.values(THEME_DECKS);
  let games = 0, exodia = 0;
  // 每组对阵交换先后攻，双方使用相同难度。也包含同主题镜像。
  for (const [i, mine] of list.entries()) {
    let wins = 0, turns = 0;
    for (const [j, opp] of list.entries()) {
      const d = await match(mine, opp, 0, 300 + i * list.length + j);
      if (d.endReason.includes('艾克佐迪亚')) ++exodia;
      wins += +(d.winner === 0);
      turns += d.turn;
      games++;
    }
    console.log(`${mine.name} 先攻胜 ${wins}/${list.length}，平均 ${(turns / list.length).toFixed(1)} 回合`);
  }
  console.log(`经典主题交叉对战完成 ${games} 局，集齐艾克佐迪亚 ${exodia} 局`);
}

// 复现自由对战的对手血量。每个种子交换一次先后攻，固定牌序便于比较不同配方。
async function benchmark(key = recommended.id) {
  assert.ok(Object.hasOwn(PLAYER_DECKS, key), '未知卡组 ' + key);
  const mine = PLAYER_DECKS[key], opponents = Object.values(PLAY_DECKS);
  const rounds = 10, games = rounds * opponents.length, wins = [0, 0];
  for (const [i, opp] of opponents.entries()) {
    const row = [0, 0];
    for (let s = 0; s < rounds; s++) {
      const seed = 9271327 + s * 7919 + i * 131;
      for (const first of [0, 1]) {
        const d = await match(mine, opp, first, seed);
        if (d.winner === 0) { row[first]++; wins[first]++; }
      }
    }
    console.log(`对阵${opp.name}（${opp.lp || RULES.LP} LP）先攻胜 ${row[0]}/${rounds}，后攻胜 ${row[1]}/${rounds}`);
  }
  const total = wins[0] + wins[1];
  console.log(`${mine.name} 先攻胜 ${wins[0]}/${games}，后攻胜 ${wins[1]}/${games}，合计 ${total}/${games * 2}（${(50 * total / games).toFixed(1)}%）`);
}
const run = process.argv[2] === '--benchmark' ? benchmark(process.argv[3]) : themes();
run.catch((e) => { console.error(e); process.exitCode = 1; });
