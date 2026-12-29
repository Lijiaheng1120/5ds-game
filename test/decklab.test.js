'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, DECKS } = require('../src/cards.js');
const Lab = require('../src/decklab.js');
const { Duel } = require('../src/engine.js');

function checkBuild(d) {
  assert.equal(d.main.length, 20);
  assert.ok(d.extra.length <= 6);
  assert.ok([...d.main, ...d.extra].every((id) => Lab.implemented(CARDS[id])));
  const duel = new Duel({ decks: [d, DECKS.jack], seed: 5 });
  for (const r of Lab.synchroRoutes(d)) {
    assert.ok(r.reachable, r.target.name);
    for (const route of r.routes) {
      const p = duel.P(0);
      const drawn = p.deck.slice();
      p.monsters.fill(null);
      for (const mat of [route.tuner, ...route.nonTuners]) {
        const i = drawn.findIndex((c) => c.id === mat.id);
        assert.ok(i >= 0);
        duel.place(0, drawn.splice(i, 1)[0], 'atk', 'normal');
      }
      const sc = p.extra.find((c) => c.id === r.target.id);
      assert.ok(duel.validMaterials(0, sc, duel.allMonsters(0).map((x) => x.uid)), sc.def.name);
    }
  }
}

test('所有可选同调王牌都能生成合规卡组，实验室中的路线通过引擎校验', () => {
  for (const sc of Object.values(CARDS).filter((c) => c.mtype === 'synchro' && Lab.implemented(c))) {
    const d = Lab.autoBuild(sc.id);
    assert.equal(d.extra[0], sc.id);
    checkBuild(d);
  }
});

test('补强时保留新王牌及其素材，额外卡组不超过六张，空草稿也可补齐', () => {
  for (const ace of ['red_dragon', 'p2322421', 'p17548456', 'p2772236', 'p13574687']) {
    const d = Lab.stabilize({ ...DECKS.yusei, ace });
    assert.equal(d.extra[0], ace);
    checkBuild(d);
  }
  checkBuild(Lab.stabilize({ main: [], extra: [] }));
});

test('卡组实验室：全部角色卡组评分在0～100且能输出明确风险', () => {
  for (const [key, deck] of Object.entries(DECKS)) {
    const a = Lab.analyze(deck);
    for (const n of Object.values(a.scores)) assert.ok(n >= 0 && n <= 100, `${key}: ${n}`);
    assert.equal(a.counts.main, deck.main.length);
    assert.equal(a.counts.extra, deck.extra.length);
    assert.ok(a.warnings.length > 0);
    if (deck.main.length >= 20 && deck.main.length <= 30) assert.ok(!a.diagnostics.some((d) => d.severity === 'error' && /主卡组/.test(d.text)));
  }
});

test('同调路线：废品战士只接受废品同调士，星尘龙有可用等级组合', () => {
  const a = Lab.analyze(DECKS.yusei);
  const junk = a.routes.find((r) => r.target.id === 'junk_warrior');
  const star = a.routes.find((r) => r.target.id === 'stardust');
  assert.ok(junk.reachable);
  assert.ok(junk.routes.every((r) => r.tuner.id === 'junk_synchron'));
  assert.ok(star.reachable);
  assert.ok(star.routes.every((r) => r.tuner.level + r.nonTuners.reduce((s, c) => s + c.level, 0) === 8));
});

test('自动组卡：围绕星尘龙生成合法20张卡组，只使用完整实现卡且存在召唤路线', () => {
  const d = Lab.autoBuild('stardust');
  assert.equal(d.main.length, 20);
  assert.ok(d.extra.length >= 1 && d.extra.length <= 6);
  assert.equal(d.extra[0], 'stardust');
  const cnt = d.main.concat(d.extra).reduce((m, id) => (m[id] = (m[id] || 0) + 1, m), {});
  assert.ok(Object.values(cnt).every((n) => n <= 3));
  assert.ok(d.main.concat(d.extra).every((id) => Lab.implemented(CARDS[id])));
  const star = Lab.synchroRoutes(d).find((r) => r.target.id === 'stardust');
  assert.ok(star && star.reachable);
  const a = Lab.analyze(d);
  assert.ok(a.counts.tuners / a.counts.monsters <= 0.45, '调整比例不应造成非调整素材不足');
  assert.ok(a.counts.high < 3, '不能特殊召唤的高星怪兽不应堆积');
  const yuseiTheme = new Set(DECKS.yusei.main);
  assert.ok(d.main.filter((id) => yuseiTheme.has(id)).length >= 6, '星尘龙构筑应优先使用游星主题组件');
});

test('稳定化：移除部分/未实现卡、压缩到20张并保留同调王牌', () => {
  const bad = Object.values(CARDS).find((c) => c.impl === 'none');
  assert.ok(bad);
  const src = JSON.parse(JSON.stringify(DECKS.yusei));
  src.name = '测试卡组'; src.main.push(bad.id, bad.id);
  const out = Lab.stabilize(src);
  assert.equal(out.main.length, 20);
  assert.ok(!out.main.includes(bad.id));
  assert.ok(out.extra.includes('stardust'));
  assert.ok(out.name.endsWith('（稳定版）'));
});

test('卡池模式：完整规则只显示手工/完整实现，实验模式加入部分实现，沙盒显示全部', () => {
  const custom = Object.values(CARDS).find((c) => !c.pool);
  const full = Object.values(CARDS).find((c) => c.impl === 'full');
  const partial = Object.values(CARDS).find((c) => c.impl === 'partial');
  const none = Object.values(CARDS).find((c) => c.impl === 'none');
  assert.ok(Lab.poolModeAllows(custom, 'ready'));
  assert.ok(Lab.poolModeAllows(full, 'ready'));
  assert.equal(Lab.poolModeAllows(partial, 'ready'), false);
  assert.equal(Lab.poolModeAllows(none, 'ready'), false);
  assert.ok(Lab.poolModeAllows(partial, 'experimental'));
  assert.equal(Lab.poolModeAllows(none, 'experimental'), false);
  assert.ok(Lab.poolModeAllows(none, 'sandbox'));
});
