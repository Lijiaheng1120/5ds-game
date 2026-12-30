'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Duel } = require('../src/engine');
const { DECKS } = require('../src/cards');

function match(first = 1) {
  const deck = { ...DECKS.yusei, main: ['mirror_force', 'red_sprinter', 'red_resonator', 'starlight_road', 'p41420027', ...DECKS.yusei.main.slice(0, 15)] };
  const ctl = { choose(d, p, req) {
    if (req.kind === 'yesno') return [true];
    if (['attackTrap', 'chainResp'].includes(req.kind)) return [req.options[0].value];
    return [];
  } };
  const d = new Duel({ decks: [deck, deck], controllers: [ctl, ctl], first, seed: 3 });
  d.turn = 2; d.phase = 'main';
  assert.equal(d.P(0).name, d.P(1).name);
  function place(p, id) {
    const side = d.P(p), c = side.deck.find(x => x.id === id);
    d.removeFrom(side.deck, c);
    if (c.def.kind === 'trap') { side.st[0] = c; c.setTurn = 1; }
    else d.place(p, c, 'atk', 'special');
    return c;
  }
  return { d, place, counts: () => d.stats.map(s => [s.traps, s.kills]) };
}

for (const p of [0, 1]) test('同名双方 · 反射镜力的发动和两次破坏均属于防守方 ' + (1 - p), async () => {
  const { d, place, counts } = match(p);
  place(1 - p, 'mirror_force');
  const attacker = place(p, 'red_sprinter');
  place(p, 'red_resonator');
  await d.enterBattle();
  await d.attack(p, attacker.uid, 'direct');
  assert.equal(d.allMonsters(p).length, 0);
  assert.deepEqual(counts()[p], [0, 0]);
  assert.deepEqual(counts()[1 - p], [1, 2]);
});

test('星光大道在对方效果中发动并破坏来源，归属响应方', async () => {
  const { d, place, counts } = match();
  place(0, 'starlight_road');
  const src = place(1, 'red_sprinter');
  await d.chainRun({ kind: 'monster', p: 1, card: src, name: src.def.name,
    resolve: () => d.destroyNegated(1, src.def.name, src, 2) });
  assert.ok(d.P(1).gy.includes(src));
  assert.deepEqual(counts(), [[1, 1], [0, 0]]);
});

test('神之宣告反击镜力，双方发动各记一次，无效的效果没有击破', async () => {
  const { d, place, counts } = match();
  place(0, 'mirror_force');
  place(1, 'p41420027');
  const attacker = place(1, 'red_sprinter');
  await d.enterBattle();
  await d.attack(1, attacker.uid, 'direct');
  assert.ok(d.zoneOf(attacker));
  assert.deepEqual(counts(), [[1, 0], [1, 0]]);
});

test('同归于尽分别记一次，日志、解放、自毁不增加统计', async () => {
  const { d, place, counts } = match();
  const t = place(0, 'red_sprinter'), a = place(1, 'red_sprinter');
  await d.enterBattle();
  await d.attack(1, a.uid, t.uid);
  assert.deepEqual(counts(), [[0, 1], [0, 1]]);
  d.log('📕 ' + d.P(0).name + ' 发动陷阱「回看日志」');
  await d.kill(place(0, 'red_resonator'), '解放自身');
  await d.kill(place(1, 'red_resonator'), '自身破坏');
  assert.deepEqual(counts(), [[0, 1], [0, 1]]);
});
