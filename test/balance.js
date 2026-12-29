'use strict';
// 用相同种子、相反先后攻对照。胜率用来观察版本差异，并非玩家通过率。
const assert = require('node:assert/strict');
const { Duel, RULES } = require('../src/engine');
const { DECKS } = require('../src/cards');
const { STORY } = require('../src/progress');
const AI = require('../src/ai');
const Report = require('../src/report');
const { verifyZones } = require('./zones');

async function match(mine, opp, seed, first, lp, chapter) {
  const label = [mine, opp, chapter?.id || 'free', seed, first].join('/');
  const decks = [DECKS[mine], chapter?.deck || DECKS[opp]];
  const events = [];
  const d = new Duel({ decks, seed, first, controllers: [AI, AI], lp: [RULES.LP, lp],
    onLog: (m) => events.push(Report.capture(d, 0, m)) });
  const total = verifyZones(d, label);
  await d.start();
  for (let n = 0; !d.over() && n < 80; n++) {
    await AI.takeTurn(d, d.current, 'hard');
    assert.equal(verifyZones(d, label), total, label + ' 实体卡数量变化，第 ' + d.turn + ' 回合');
  }
  assert.ok(d.over(), label + ' 未结束');
  const report = Report.finalize(events, { win: d.winner === 0, me: 0, deck: decks[0], oppDeck: decks[1] });
  assert.ok(report.insights.length && report.events.length <= 160);
  return d.winner === 0 ? 1 : 0;
}

async function main() {
  if (!process.argv.includes('--story-only')) {
    let games = 0;
    const wins = {};
    for (const a of Object.keys(DECKS)) {
      wins[a] = 0;
      for (const [b, opponent] of Object.entries(DECKS)) {
        if (a === b) continue;
        for (let seed = 1; seed <= 10; seed++) {
          wins[a] += await match(a, b, seed, seed % 2, opponent.lp || RULES.LP);
          games++;
        }
      }
    }
    console.log('自由对战完成', games, '局。各卡组作为玩家的胜场', wins);
  }
  for (const ch of STORY) {
    const wins = [0, 0];
    for (let seed = 1; seed <= 100; seed++) {
      for (const first of [0, 1]) wins[first] += await match('yusei', ch.opp, seed, first, ch.oppLP, ch);
    }
    console.log(ch.title, '完成 200 局，游星先攻', wins[0], '胜，后攻', wins[1], '胜');
  }
}
main().catch((err) => { console.error(err); process.exitCode = 1; });
