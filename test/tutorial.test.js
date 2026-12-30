'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Duel } = require('../src/engine.js');
const { TUTORIALS } = require('../src/tutorial.js');

const firstChoice = { choose: async (_d, _p, req) => req.optional ? [req.options[0]?.value].filter((x) => x != null) : [req.options[0].value] };
const pass = { choose: async (_d, _p, req) => req.optional ? [] : [req.options[0].value] };

async function open(i, controllers) {
  const t = TUTORIALS[i];
  const d = new Duel({ decks: [t.mine, t.opp], first: t.first, shuffle: false, setup: t.setup,
    controllers: controllers || [firstChoice, pass], seed: 100 + i });
  await d.start();
  return { d, t };
}
const hand = (d, p, id) => d.P(p).hand.find((c) => c.id === id);
const mon = (d, p, id) => d.P(p).monsters.find((c) => c && c.id === id);
const extra = (d, p, id) => d.P(p).extra.find((c) => c.id === id);

test('12关教程：固定牌序、固定先后攻与固定局面可以重复构造', async () => {
  assert.equal(TUTORIALS.length, 12);
  for (let i = 0; i < TUTORIALS.length; i++) {
    const { d, t } = await open(i);
    assert.equal(d.current, t.first, `${t.id} 先后攻`);
    assert.equal(d.phase, 'main', `${t.id} 进入主要阶段`);
    assert.ok(d.P(0).deck.length + d.P(0).hand.length + d.P(0).gy.length + d.P(0).monsters.filter(Boolean).length + d.P(0).st.filter(Boolean).length >= 20,
      `${t.id} 主卡总数不丢失`);
  }
});

test('教程1～3：通常召唤、上级召唤、魔法与陷阱目标可达成', async () => {
  let x = await open(0); let d = x.d;
  assert.ok((await d.normalSummon(0, hand(d, 0, 'speed_warrior').uid)).ok);
  assert.ok(x.t.check(d));

  x = await open(1); d = x.d;
  const tribute = mon(d, 0, 'speed_warrior');
  assert.ok((await d.normalSummon(0, hand(d, 0, 'vice_dragon').uid, { tributes: [tribute.uid] })).ok);
  assert.ok(x.t.check(d));

  x = await open(2); d = x.d;
  assert.ok((await d.activateSpell(0, hand(d, 0, 'monster_reborn').uid)).ok);
  assert.ok((await d.setSpellTrap(0, hand(d, 0, 'sakuretsu').uid)).ok);
  assert.ok(x.t.check(d));
});

test('教程4～6：战斗、基础同调与废品同调士展开目标可达成', async () => {
  let x = await open(3); let d = x.d;
  await d.enterBattle();
  await d.attack(0, mon(d, 0, 'stardust').uid, mon(d, 1, 'speed_warrior').uid);
  assert.ok(x.t.check(d));

  x = await open(4); d = x.d;
  await d.synchroSummon(0, extra(d, 0, 'junk_warrior').uid, [mon(d, 0, 'junk_synchron').uid, mon(d, 0, 'speed_warrior').uid]);
  assert.ok(x.t.check(d));

  x = await open(5); d = x.d;
  await d.normalSummon(0, hand(d, 0, 'junk_synchron').uid);
  await d.synchroSummon(0, extra(d, 0, 'junk_warrior').uid, [mon(d, 0, 'junk_synchron').uid, mon(d, 0, 'speed_warrior').uid]);
  assert.ok(x.t.check(d));
});

test('教程7～8：魔法干扰连锁与星尘龙无效破坏目标可达成', async () => {
  const respond = { choose: async (_d, _p, req) => {
    if (req.kind === 'chainResp') return [req.options[0].value];
    if (req.kind === 'yesno') return [true];
    return req.optional ? [] : [req.options[0].value];
  } };
  let x = await open(6, [respond, pass]); let d = x.d;
  await d.activateSpell(1, hand(d, 1, 'p55144522').uid);
  assert.ok(x.t.check(d));

  await d.endTurn();
  assert.equal(x.t.expired(d), false);

  x = await open(7, [respond, pass]); d = x.d;
  await d.activateSpell(1, hand(d, 1, 'p12580477').uid);
  assert.ok(x.t.check(d));
  assert.equal(mon(d, 0, 'stardust'), undefined, '星尘龙先解放自身');
  await d.endTurn();
  assert.equal(x.t.expired(d), false);
});

test('残局9～10：攻击顺序斩杀与指定素材召唤星尘龙目标可达成', async () => {
  let x = await open(8); let d = x.d;
  await d.enterBattle();
  await d.attack(0, mon(d, 0, 'junk_warrior').uid, mon(d, 1, 'speed_warrior').uid);
  await d.attack(0, mon(d, 0, 'stardust').uid, 'direct');
  assert.ok(x.t.check(d));

  x = await open(9); d = x.d;
  const ids = ['debris_dragon', 'shield_warrior', 'sonic_chick'].map((id) => mon(d, 0, id).uid);
  await d.synchroSummon(0, extra(d, 0, 'stardust').uid, ids);
  assert.ok(x.t.check(d));
});

test('残局9～10：超过指定回合即失败，晚到的胜利或同调不能补算，重试恢复目标', async () => {
  for (const i of [8, 9]) {
    const { d, t } = await open(i);
    assert.equal(t.expired(d), false);
    await d.endTurn();
    assert.equal(t.expired(d), true);
    d.winner = 0;
    d.P(0).monsters[0] = { id: 'stardust', summonKind: 'synchro' };
    assert.equal(t.check(d), false);
    const retry = await open(i);
    assert.equal(t.expired(retry.d), false);
    assert.equal(t.check(retry.d), false);
    assert.equal(retry.d.current, 0);
  }
});

test('教程7～8放弃唯一响应窗口后能及时重试', async () => {
  const decline = { choose: (_d, _p, req) => req.kind === 'yesno' ? [false] : [] };
  for (const [i, id] of [[6, 'p55144522'], [7, 'p12580477']]) {
    const { d, t } = await open(i, [decline, pass]);
    assert.equal(t.expired(d), false);
    await d.activateSpell(1, hand(d, 1, id).uid);
    await d.endTurn();
    assert.equal(t.check(d), false);
    assert.equal(t.expired(d), true);
  }
});

test('融合基础课可直接进入，用技能取卡后成功融合才能解锁下一关', async () => {
  const P = require('../src/progress');
  P.reset();
  assert.equal(P.tutorialUnlocked(9, TUTORIALS), false);
  assert.ok(P.tutorialUnlocked(10, TUTORIALS));
  assert.equal(P.tutorialUnlocked(11, TUTORIALS), false);
  const { d, t } = await open(10);
  assert.equal(t.id, 'fusion-basic');
  assert.deepEqual(d.trainingOptions(0).map(o => [o.material.id, o.spell.id]), [['p58932615', 'p24094653']]);
  assert.ok((await d.useSkill(0)).ok);
  assert.ok(!t.check(d));
  assert.ok((await d.activateSpell(0, hand(d, 0, 'p24094653').uid)).ok);
  assert.ok(t.check(d));
  assert.deepEqual(d.stats[0].fusions, ['p35809262']);
  assert.equal(P.clearTutorial(t.id, t.reward).gems, t.reward);
  assert.equal(P.clearTutorial(t.id, t.reward).gems, 0);
  assert.ok(P.tutorialUnlocked(11, TUTORIALS));
  assert.equal(P.stat('fusions'), 0);
});

test('融合进阶残局须在本回合依次完成两次融合，过期可重试', async () => {
  const { d, t } = await open(11);
  assert.equal(t.id, 'puzzle-fusion');
  const cast = async duel => assert.ok((await duel.activateSpell(0, hand(duel, 0, 'p24094653').uid)).ok);
  await cast(d);
  assert.ok(!t.check(d));
  await d.endTurn();
  assert.ok(t.expired(d));
  assert.ok(!t.check(d));
  const { d: retry } = await open(11);
  assert.ok(!t.expired(retry));
  await cast(retry);
  await cast(retry);
  assert.deepEqual(retry.stats[0].fusions, ['p35809262', 'p25366484']);
  assert.ok(mon(retry, 0, 'p25366484'));
  assert.ok(t.check(retry));
});
