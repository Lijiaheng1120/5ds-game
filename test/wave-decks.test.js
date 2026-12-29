'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, DECKS, CLASSIC_DECKS } = require('../src/cards');
const { Duel, RULES } = require('../src/engine');
const { validDeck } = require('../src/archive');
const { synchroRoutes } = require('../src/decklab');
const AI = require('../src/ai');
const { verifyZones } = require('./zones');
const { player, classicPlayer, upgradePlayer } = require('../src/wave-decks');

test('玩家共鸣控制同调的旧版可升级，保留所有自定义调整和原档', () => {
  assert.ok(validDeck(player, true));
  assert.ok(synchroRoutes(player).every((r) => r.reachable));
  const old = structuredClone(classicPlayer);
  const result = upgradePlayer(old);
  assert.deepEqual(result, player);
  assert.deepEqual(old, classicPlayer);
  result.main.reverse();
  assert.notDeepEqual(result.main, player.main);
  for (const variation of [{ name: '我的卡组' }, { main: old.main.slice().reverse() }, { extra: old.extra.slice(1) },
    { skill: 'gather_stars' }, { builtin: false }, { id: 'custom' }]) {
    const edited = { ...old, ...variation };
    assert.equal(upgradePlayer(edited), edited);
  }
});

test('十套强化预设保留人物、技能、王牌、基础 LP 和系列构成，不改写经典版', () => {
  assert.equal(Object.keys(DECKS).length, 10);
  for (const [k, d] of Object.entries(DECKS)) {
    const old = CLASSIC_DECKS[k], ids = d.main.concat(d.extra);
    assert.ok(validDeck(d, true), k);
    for (const key of ['name', 'ace', 'skill', 'lp', 'elite']) assert.equal(d[key], old[key], k + '.' + key);
    assert.ok(d.plan.length > 15 && ids.includes(d.ace), k);
    assert.notDeepEqual(d.main, old.main);
    assert.notDeepEqual(d.extra, old.extra);
    assert.ok(d.main.filter((id) => old.main.includes(id)).length >= 7, k);
    assert.ok(d.main.filter((id) => CARDS[id].batch === '2.1').length >= 2, k);
    assert.ok(d.extra.some((id) => CARDS[id].synRule), k);
    assert.ok(d.main.length >= 20 && d.main.length <= 30 && d.extra.length === 6, k);
  }
});

test('十套角色的 60 个额外卡位都有实战可用的同调素材，逐条验证实验室路线', () => {
  let count = 0;
  for (const deck of Object.values(DECKS)) {
    const duel = new Duel({ decks: [deck, DECKS.jack], seed: 1 });
    const pl = duel.P(0);
    duel.turn = 1; duel.phase = 'main';
    for (const { target, routes } of synchroRoutes(deck)) {
      const sc = pl.extra.find((c) => c.id === target.id);
      assert.ok(routes.length, deck.name + target.name);
      count++;
      for (const route of routes) {
        const ids = [route.tuner, ...route.nonTuners].map((material) => {
          const c = pl.deck.find((x) => x.id === material.id);
          assert.ok(c && duel.removeFrom(pl.deck, c) && duel.place(0, c, 'atk', 'normal'));
          return c.uid;
        });
        assert.ok(duel.validMaterials(0, sc, ids), deck.name + ' / ' + target.name + ' / ' + route.tuner.name);
        pl.deck.push(...duel.allMonsters(0));
        pl.monsters.fill(null);
      }
    }
  }
  assert.equal(count, 60);
});

test('实验室排除比那卡与非黑羽同调、凡娜迪丝与非极星素材的组合', () => {
  const reachable = (t, other, target) => synchroRoutes({ main: [t, other], extra: [target] })[0].reachable;
  assert.ok(reachable('p55610595', 'max_warrior', 'p16051717'));
  assert.ok(!reachable('p55610595', 'max_warrior', 'p87259077'));
  assert.ok(!reachable('p61777313', 'max_warrior', 'stardust'));
});

test('五张起手直接出怪率按不放回抽样精确计算，先攻不依赖对方已有场面', (t) => {
  const choose = (n, k) => !k ? 1 : n < k ? 0 : n * choose(n - 1, k - 1) / k;
  const rows = [];
  for (const [k, deck] of Object.entries(DECKS)) {
    // 下限只统计 4 星以下通常召唤、空场可特召的太阳风帆船，以及起手能支付代价的诡术师。
    const starters = deck.main.map((id) => CARDS[id]).filter((c) => c.kind === 'monster' &&
      (c.level <= 4 || c.id === 'p33911264' || c.id === 'p14778250')).length;
    const n = deck.main.length;
    const success = 1 - choose(n - starters, RULES.HAND) / choose(n, RULES.HAND);
    rows.push(k + ' ' + (100 * success).toFixed(1) + '%');
    assert.ok(success >= 0.89, k + ' ' + success);
    assert.ok(deck.main.filter((id) => CARDS[id].tuner).length >= 4, k);
  }
  t.diagnostic(rows.join('，'));
});

test('强化版与经典版同角色交换先后攻，比较胜场和实际同调次数', async (t) => {
  let games = 0, wins = 0, current = 0, classic = 0;
  for (const [k, deck] of Object.entries(DECKS)) {
    for (let seed = 1; seed <= 8; seed++) for (const first of [0, 1]) {
      const d = new Duel({ decks: [deck, CLASSIC_DECKS[k]], first, seed, controllers: [AI, AI] });
      const total = verifyZones(d, k);
      await d.start();
      while (!d.over() && d.turn <= 80) await AI.takeTurn(d, d.current, 'greedy');
      assert.ok(d.over(), k + '/' + seed);
      assert.equal(verifyZones(d, k), total);
      current += d.stats[0].synchros.length;
      classic += d.stats[1].synchros.length;
      if (d.winner === 0) wins++;
      games++;
    }
  }
  t.diagnostic('双方均使用普通 AI、相同起始 LP，强化版胜 ' + wins + '/' + games + '，同调次数 ' + current + ' 对 ' + classic);
  assert.ok(wins > games / 2);
  assert.ok(current > classic);
});
