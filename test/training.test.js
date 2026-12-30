'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, PLAYER_DECKS: decks } = require('../src/cards');
const { Duel, RULES } = require('../src/engine');
const { decks: advanced } = require('../src/advanced');
const { get, keys } = require('../src/deck-variants');
const { odds, arrange, opening, diagnose, summonLine, findOpening } = require('../src/training');
const { verifyZones } = require('./zones');
const ids = zone => zone.map(c => c.id);

test('单卡、双卡和同名两张训练概率与逐一枚举实体卡的起手相符', () => {
  const main = decks.redEyesFusion.main;
  const a = 'p6172122', b = 'p24094653';
  const pairs = [[a], [a,b], [a,a], [b,b], [a,'absent'], ['absent','absent'], ['mirror_force','mirror_force']];
  const hits = pairs.map(() => 0);
  let total = 0;
  function visit(start, hand) {
    if (hand.length === RULES.HAND) {
      total++;
      pairs.forEach(([x,y], i) => {
        const j = hand.indexOf(x);
        if (j !== -1 && (!y || hand.some((id,index) => id === y && index !== j))) hits[i]++;
      });
      return;
    }
    for (let i = start; i < main.length; i++) visit(i + 1, hand.concat(main[i]));
  }
  visit(0, []);
  pairs.forEach(([x,y],i) => assert.deepEqual(odds(main,x,y), { total, hits:hits[i], rate:hits[i] / total }));
});

test('两个座位均保持原始牌序，锁牌不改变对手与后续随机序列，训练布局可在真实对局复现', async () => {
  const deck = decks.redEyesFusion, opp = decks.jack;
  for (const seed of [0,42,4294967295]) for (const first of [0,1]) {
    const base = new Duel({ decks:[deck,opp], first, seed });
    await base.start();
    const natural = opening(deck, seed);
    assert.deepEqual(ids(natural.P(0).hand), ids(base.P(0).hand));
    assert.deepEqual(ids(natural.P(0).deck), ids(base.P(0).deck));
    const held = [null, 'p6172122', null, 'p6172122', 'p6172122'];
    const forced = opening(deck, seed, held).P(0);
    const actual = new Duel({ decks:[deck,opp], first, seed, setup: d => arrange(d.P(0), ids(forced.hand)) });
    await actual.start();
    assert.deepEqual(ids(actual.P(0).hand), ids(forced.hand));
    assert.deepEqual(ids(actual.P(0).deck), ids(forced.deck));
    assert.deepEqual(ids(actual.P(1).hand), ids(base.P(1).hand));
    assert.deepEqual(ids(actual.P(1).deck), ids(base.P(1).deck));
    assert.equal(verifyZones(actual), verifyZones(base));
    assert.equal(actual.rand(), base.rand());
  }
});

test('缺少同名副本或指定未知卡时不修改现有牌序或实体', () => {
  const d = opening(decks.yusei, 27);
  const pl = d.P(0), before = [...pl.hand, ...pl.deck];
  assert.throws(() => arrange(pl, ['absent']), /起手/);
  assert.throws(() => arrange(pl, [null, null, null, 'absent', null]), /指定牌/);
  assert.throws(() => arrange(pl, Array(5).fill('junk_synchron')), /指定牌/);
  assert.deepEqual([...pl.hand, ...pl.deck], before);
  verifyZones(d);
});

test('融合建议实际检查素材区域、特训可检索的牌与结合的召唤限制', () => {
  const d = opening(decks.redEyesFusion, 3, ['p6172122','p92353449','p92353449','p12580477','mirror_force']);
  assert.match(diagnose(d, decks.redEyesFusion.ace)[0].text,/黑魔导（卡组）.*真红眼黑龙（卡组）.*龙骑兵.*不能再通常召唤/);
  const noMats = opening(decks.redEyesFusion, 3, ['p24094653','p92353449','p92353449','p12580477','mirror_force']);
  assert.match(diagnose(noMats)[0].text,/还需要「黑魔导」/);
  const skill = opening(decks.flameWingman, 7, ['p21844576','p55144522','p55144522','p55063751','p83326048']);
  assert.match(diagnose(skill)[0].text,/火焰翼人.*特训.*爆炎女郎.*融合/);
  const win = opening(decks.exodia, 1, decks.exodia.main.filter(id => CARDS[id].seal));
  assert.equal(diagnose(win)[0].title,'起手胜利');
});

test('两步推演可给出同调、超量和仪式路线，保留真实手牌、卡组和随机状态', async () => {
  const initial = opening(decks.yusei, 6);
  const before = JSON.stringify(initial.players);
  assert.match((await summonLine(initial)).text,/特殊召唤.*通常召唤.*同调召唤/);
  assert.equal(JSON.stringify(initial.players), before);
  assert.equal(initial.rand(), opening(decks.yusei, 6).rand());
  const xyz = opening(advanced.starXyz, 8, ['star_frame',null,null,null,null]);
  assert.match((await summonLine(xyz)).text,/超量召唤/);
  const ritual = ['tide_archon','tide_crown','tide_circle','defense_draw','mst'];
  assert.match(diagnose(opening(advanced.tideRitual, 1, ritual))[0].text,/潮汐之仪.*深潮王冠鲸.*潮汐领主/);
  ritual[2] = 'mirror_force';
  assert.match(diagnose(opening(advanced.tideRitual, 1, ritual))[0].text,/还需要「潮汐之仪」/);
});

test('所有预设及三种构筑均可训练，建议检查过程不会改变局面', async () => {
  for (const key of Object.keys(decks)) for (const v of keys) {
    const deck = get(key,v);
    const d = opening(deck, 219), before = JSON.stringify(d.players);
    assert.ok(diagnose(d,deck.ace).length);
    await summonLine(d);
    assert.equal(before === JSON.stringify(d.players), true, key);
    verifyZones(d);
  }
});

test('搜索起手保留锁定牌、跨过最大牌序、可重放，找不到路线时不修改手牌', async () => {
  const pins = ['p6172122',null,null,null,null];
  const solution = await findOpening(decks.redEyesFusion,4294967295,pins);
  assert.deepEqual(solution,{seed:0,type:'可直接融合'});
  const game = opening(decks.redEyesFusion,solution.seed,pins);
  assert.equal(game.P(0).hand[0].id,pins[0]);
  assert.ok(game.canActivateSpell(0,game.P(0).hand[0]));
  const synchro = await findOpening(decks.yusei,0);
  assert.match((await summonLine(opening(decks.yusei,synchro.seed))).title,/同调示例/);
  const fixed = ['p92353449','p12580477','p55144522','mirror_force','p44397496'];
  assert.equal(await findOpening(decks.redEyesFusion,24,fixed), undefined);
  assert.deepEqual(ids(opening(decks.redEyesFusion,24,fixed).P(0).hand),fixed);
});
