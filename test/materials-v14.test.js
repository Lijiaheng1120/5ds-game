'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Duel, RULES } = require('../src/engine');
const { CARDS, DECKS } = require('../src/cards');
const Lab = require('../src/decklab');
const { STORY } = require('../src/progress');

async function game(ids, targets = [], extra = DECKS.yusei.extra) {
  const deck = (start) => ({ ...DECKS.yusei, main: start.concat(DECKS.yusei.main.filter((id) => !start.includes(id))).slice(0, 20) });
  const d = new Duel({ decks: [{ ...deck(ids), extra }, deck(targets)], shuffle: false, seed: 14 });
  await d.start();
  d.turn = 3;
  for (const [p, cards] of [ids, targets].entries()) {
    for (const id of cards) {
      const c = d.P(p).hand.shift();
      assert.equal(c.id, id);
      assert.ok(d.place(p, c, 'atk', 'normal'));
    }
  }
  return d;
}

test('一击火箭主动攻击时免于破坏，仍承受战斗伤害并反击一半攻击力', async () => {
  const d = await game(['p6142213'], ['mad_archfiend']);
  const [a] = d.allMonsters(0), [t] = d.allMonsters(1);
  await d.enterBattle();
  await d.attack(0, a.uid, t.uid);
  assert.deepEqual(d.allMonsters(0), [a]);
  assert.equal(d.P(0).lp, RULES.LP - 1800);
  assert.equal(d.P(1).lp, RULES.LP - 900);
  await d.endTurn();
  assert.equal(d.battleIndestructible(a, t), false);
});

test('王道同步士按同调目标换算等级，攻击后临时加星，下回合恢复', async () => {
  const d = await game(['p71971554', 'speed_warrior', 'speed_warrior'], [], ['p2322421', 'goyo']);
  const [a] = d.allMonsters(0), [road, other] = d.P(0).extra;
  assert.equal(d.materialLevel(a, road), 4);
  assert.equal(d.materialLevel(a, other), 2);
  const ids = d.allMonsters(0).map((m) => m.uid);
  assert.ok(d.validMaterials(0, road, ids));
  assert.ok(d.validMaterials(0, other, ids));
  await d.enterBattle();
  await d.attack(0, a.uid, 'direct');
  assert.equal(d.level(a), 5);
  assert.equal(d.materialLevel(a, other), 3);
  await d.endTurn();
  assert.equal(d.level(a), 4);
});

test('电力鹬鸵只保护主动攻击的同系列，腕龙需另一只表侧朱罗纪', async () => {
  const d = await game(['p24996659', 'p12296376', 'p8594079', 'p45711266'], ['mad_archfiend']);
  const [kiwi, watt, brachis, jurrac] = d.allMonsters(0);
  const [enemy] = d.allMonsters(1);
  assert.ok(d.battleIndestructible(watt, enemy));
  assert.equal(d.battleIndestructible(jurrac, enemy), false);
  assert.ok(d.battleIndestructible(brachis, enemy));
  kiwi.faceUp = jurrac.faceUp = false;
  assert.equal(d.battleIndestructible(watt, enemy), false);
  assert.equal(d.battleIndestructible(brachis, enemy), false);
  kiwi.faceUp = true;
  await d.endTurn();
  assert.equal(d.battleIndestructible(watt, enemy), false);
});

test('第二章单独使用剧情卡组，所有额外卡均有可用素材，自由对战保留原配置', () => {
  const chapter = STORY.find((c) => c.id === 'ch2');
  const deck = chapter.deck;
  assert.notEqual(deck, DECKS.crow);
  assert.equal(DECKS.crow.extra.length, 6);
  assert.equal(DECKS.crow.skill, 'black_wind');
  assert.equal(deck.main.length, 28);
  assert.equal(deck.extra.length, 3);
  assert.ok(deck.extra.includes(deck.ace));
  assert.ok(Lab.synchroRoutes(deck).every((r) => r.reachable));
  const ids = deck.main.concat(deck.extra);
  for (const id of ids) {
    assert.ok(Lab.implemented(CARDS[id]), id);
    assert.ok(ids.filter((key) => key === id).length <= 3, id);
  }
});
