'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Cards = require('../src/cards');
const { CLASSIC_DECKS, PLAYER_DECKS } = Cards;
const { validDeck } = require('../src/archive');
const { synchroRoutes, fusionRoutes } = require('../src/decklab');
const { Duel } = require('../src/engine');
const { get, keys, labels } = require('../src/deck-variants');
const { verifyZones } = require('./zones');

test('40 套预设各有三套不同的主卡，默认强化版保留原卡位、顺序和属性', () => {
  assert.deepEqual(keys, ['classic', 'standard', 'competitive']);
  assert.deepEqual(labels, { classic: '经典', standard: '强化', competitive: '竞技' });
  assert.equal(Object.keys(PLAYER_DECKS).length, 40);
  assert.equal(get('@blue-jet').id, '@blue-jet');
  for (const [k, base] of Object.entries(PLAYER_DECKS)) {
    assert.deepEqual(get(k), { ...base, variant: 'standard' });
    assert.deepEqual(get(k, 'unknown'), get(k));
    const lists = new Set();
    for (const variant of keys) {
      const d = get(k, variant), label = k + '/' + variant;
      assert.equal(d.variant, variant);
      assert.ok(validDeck(d, true), label);
      assert.equal(d.name, base.name, label);
      assert.equal(d.ace, base.ace, label);
      assert.equal(d.lp, base.lp, label);
      assert.equal(d.elite, base.elite, label);
      assert.ok(d.main.concat(d.extra).includes(d.ace), label);
      assert.ok(d.plan?.length > 15, label);
      lists.add(d.main.slice().sort().join(' '));
    }
    assert.equal(lists.size, 3, k);
    if (Object.hasOwn(CLASSIC_DECKS, k)) {
      const original = CLASSIC_DECKS[k];
      for (const prop of ['main', 'extra', 'skill']) assert.deepEqual(get(k, 'classic')[prop], original[prop], k);
    }
  }
});

test('返回的构筑可独立编辑，不会改到其他玩家、下次读取或原始预设', () => {
  const original = structuredClone({ CLASSIC_DECKS, PLAYER_DECKS });
  for (const k of Object.keys(PLAYER_DECKS)) for (const variant of keys) {
    const d = get(k, variant), copy = structuredClone(d);
    d.name = '改名'; d.main.splice(0); d.extra.push('stardust');
    assert.deepEqual(get(k, variant), copy);
  }
  assert.deepEqual({ CLASSIC_DECKS, PLAYER_DECKS }, original);
  for (const key of ['@custom', 'player', '__proto__', 'toString', 'constructor', '']) assert.equal(get(key), null);
});

test('各版技能均有可用对象，所有额外卡位都有合法同调或融合路线', () => {
  for (const k of Object.keys(PLAYER_DECKS)) for (const variant of keys) {
    const d = get(k, variant), label = k + '/' + variant;
    const duel = new Duel({ decks: [d, d], first: 0, seed: 212 });
    const pl = duel.P(0);
    duel.turn = 1; duel.phase = 'main';
    if (['kings_presence', 'infernity_soul'].includes(d.skill)) {
      const target = pl.deck.find(c => c.def.kind === 'monster' &&
        (d.skill === 'kings_presence' ? c.def.level >= 5 && !c.def.cannotNormal : duel.isInf(c)));
      assert.ok(target && duel.removeFrom(pl.deck, target), label);
      pl.hand.push(target);
    }
    assert.ok(duel.canUseSkill(0), label + ' ' + d.skill);
    const routes = [...synchroRoutes(d), ...fusionRoutes(d)];
    assert.equal(routes.length, d.extra.length, label);
    for (const r of routes) assert.ok(r.reachable, label + ' ' + r.target.name);
  }
});

test('浏览器与 Node 的 120 份配方完全一致', () => {
  const context = { YGOCards: Cards };
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/deck-variants'), 'utf8'), context);
  for (const k of Object.keys(PLAYER_DECKS)) for (const variant of keys) {
    assert.deepEqual(structuredClone(context.DeckVariants.get(k, variant)), get(k, variant));
  }
});

test('经典、强化、竞技可跨版本先后手实战，结束后双方卡片区域守恒', async () => {
  const AI = require('../src/ai');
  const before = { level: AI.level, delay: AI.delay };
  try {
    AI.level = 'hard'; AI.delay = 0;
    const matchups = [
      [get('cyberBlader', 'competitive'), get('gravekeepers', 'classic')],
      [get('yusei', 'classic'), get('@blue-jet', 'competitive')],
      [get('ojama', 'competitive'), get('redEyesFusion')],
    ];
    for (const decks of matchups) for (const first of [0, 1]) {
      const duel = new Duel({ decks, controllers: [AI, AI], first, seed: 23401 + first });
      const n = verifyZones(duel);
      await duel.start();
      for (let t = 0; t < 80 && !duel.over(); t++) await AI.takeTurn(duel, duel.current, 'hard');
      const label = decks.map(d => d.name + ' ' + d.variant).join(' / ');
      assert.ok(duel.over(), label);
      assert.equal(verifyZones(duel, label), n);
    }
  } finally {
    Object.assign(AI, before);
  }
});
