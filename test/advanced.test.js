'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { decks } = require('../src/advanced');
const { Duel } = require('../src/engine');
const AI = require('../src/ai');
const { CARDS, isExtra } = require('../src/cards');
const { cleanDeck } = require('../src/archive');
const { verifyZones } = require('./zones');
const { roomHub } = require('../tools/rooms');

const barrier = 'p83326048';
const testDeck = {
  name: '召唤检验', skill: 'security',
  main: ['tide_circle', 'tide_archon', 'tide_archon', 'tide_crown', 'tide_oracle', 'tide_pearl', 'tide_pearl',
    'star_frame', 'star_path', 'star_relay', 'star_relay', 'max_warrior', 'max_warrior',
    'monster_reborn', 'mst', barrier, 'mirror_force', 'junk_synchron', 'speed_warrior', 'p77414722'],
  extra: ['star_eclipse', 'star_compass', 'star_eclipse', 'junk_warrior'],
};
function scene() {
  const fx = [];
  const d = new Duel({ decks: [testDeck, testDeck], seed: 31, onFx: e => fx.push(e) });
  d.turn = 3; d.phase = 'main';
  const total = verifyZones(d);
  function take(id, zone = 'hand', p = 0, controller = p) {
    const pl = d.P(p);
    const c = pl.deck.find(x => x.id === id);
    assert.ok(c && d.removeFrom(pl.deck, c), '取出 ' + id);
    if (['atk', 'def', 'set'].includes(zone)) assert.ok(d.place(controller, c, zone, 'normal'));
    else if (zone === 'st') { c.setTurn = 1; pl.st[d.freeZone(p, 'st')] = c; }
    else pl[zone].push(c);
    return c;
  }
  function check() { assert.equal(verifyZones(d), total); }
  return { d, take, check, fx, me: d.P(0), opp: d.P(1) };
}
test('两套原创构筑可用于组卡、房间和卡组导出，仪式在主卡组，超量在额外', () => {
  assert.equal(Object.values(CARDS).filter(c => c.batch === '2.8').length, 10);
  for (const deck of Object.values(decks)) {
    const clean = cleanDeck(deck, true);
    assert.deepEqual(clean.main, deck.main);
    assert.deepEqual(clean.extra, deck.extra);
    assert.equal(clean.ace, deck.ace);
    for (const id of [...deck.main, ...deck.extra]) assert.equal(isExtra(CARDS[id]), deck.extra.includes(id));
  }
});

test('教学卡使用可区分的原创纹章，背面不泄漏卡片', () => {
  const { YGOView } = require('../src/view');
  const marks = Object.values(CARDS).filter(c => c.batch === '2.8').map(def => {
    assert.doesNotMatch(YGOView.cardHTML({ def }, { hidden: true }), /orig-crest/);
    return YGOView.defHTML(def).match(/<path d="([^"]+)"/)[1];
  });
  assert.equal(new Set(marks).size, 10);
});

test('潮汐领主仅挡一次效果破坏，无法免于战斗破坏、解放或无效', async () => {
  const { d, take, check, me } = scene();
  const lord = take('tide_archon', 'atk');
  await d.kill(lord, '被效果破坏');
  assert.ok(me.monsters.includes(lord));
  d.turn++;
  await d.kill(lord, '被效果破坏');
  assert.ok(me.gy.includes(lord) && !lord.effectShieldUsed);
  for (const why of ['被战斗破坏', '被解放', '无效期间被破坏']) {
    assert.ok(d.removeFrom(me.gy, lord));
    assert.ok(d.place(0, lord, 'atk', 'ritual'));
    if (why.startsWith('无效')) lord.negTurn = d.turn;
    await d.kill(lord, why);
    assert.ok(me.gy.includes(lord));
  }
  check();
});

test('潮汐之仪使用另一只怪兽，手牌和我方场地均可解放，等级之和必须正好为 8', async () => {
  const { d, take, check, fx, me } = scene();
  const lord = take('tide_archon'), spell = take('tide_circle');
  assert.deepEqual(d.handActions(0, lord), []);
  assert.equal(d.canActivateSpell(0, spell), false);
  const pearl = take('tide_pearl'), oracle = take('tide_oracle', 'atk');
  oracle.lvSet = 5;
  assert.deepEqual(d.ritualOptions(0), []);
  oracle.lvSet = 4;
  assert.deepEqual(d.ritualOptions(0)[0].combos, [[pearl, oracle]]);
  const top = me.deck[0];
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.deepEqual(me.hand, [top]);
  assert.deepEqual(me.gy, [pearl, oracle, spell]);
  assert.equal(d.faceUpMonsters(0)[0], lord);
  assert.equal(me.lp, 9000);
  assert.equal(me.summonsLeft, 1);
  assert.deepEqual(d.stats[0].rituals, [lord.id]);
  assert.deepEqual(fx.find(e => e.how === 'ritual').materials, [pearl, oracle]);
  d.toGY(lord);
  assert.ok(!d.gTargets(0, { a: 'revive' }, spell).includes(lord));
  check();
});

test('仪式允许解放我方盖放怪兽，满场时不可只用手牌，真红眼结合限制本回合召唤', async () => {
  const { d, take, check, me } = scene();
  take('tide_archon');
  const crown = take('tide_crown'), spell = take('tide_circle');
  const set = take('star_path', 'set');
  for (const id of ['star_frame', 'star_relay', 'junk_synchron', 'speed_warrior']) take(id, 'atk');
  const groups = d.ritualOptions(0)[0].combos;
  assert.ok(groups.every(g => !g.includes(crown)));
  assert.ok(groups.some(g => g.includes(set)));
  me.redFusionTurn = d.turn;
  assert.equal(d.canActivateSpell(0, spell), false);
  me.redFusionTurn = null;
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.ok(me.hand.includes(crown) && me.gy.includes(set));
  check();
});

test('次元障壁连锁宣言仪式只消耗魔法，不扣素材，不计仪式次数', async () => {
  const { d, take, check, me, opp } = scene();
  const spell = take('tide_circle'), lord = take('tide_archon'), crown = take('tide_crown');
  const trap = take(barrier, 'st', 1);
  d.controllers[1] = AI;
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.ok(d.barrierActive('ritual'));
  assert.deepEqual(me.hand, [lord, crown]);
  assert.deepEqual(me.gy, [spell]);
  assert.ok(opp.gy.includes(trap));
  assert.deepEqual(d.stats[0].rituals, []);
  check();
});

test('超量使用相同实际等级的表侧怪兽，取消、错误选择和重复选材不改变场面', async () => {
  const { d, take, check, me } = scene();
  const a = take('star_frame', 'atk'), b = take('star_relay', 'set'), c = take('max_warrior', 'def');
  const sc = me.extra[2];
  c.lvSet = 3;
  assert.deepEqual(d.xyzOptions(0), []);
  c.lvSet = 4;
  assert.equal(d.xyzOptions(0).length, 2);
  for (const ids of [[a.uid, a.uid], [a.uid, b.uid], [a.uid], [a.uid, c.uid, b.uid]])
    assert.equal((await d.xyzSummon(0, sc.uid, ids)).ok, false);
  d.controllers[0] = { choose: () => [] };
  assert.equal((await d.xyzSummon(0)).ok, false);
  assert.equal((await d.xyzSummon(0, sc.uid)).ok, false);
  assert.equal(me.extra.length, 4);
  assert.equal(me.gy.length, 0);
  assert.deepEqual(d.allMonsters(0), [a,b,c]);
  assert.ok((await d.xyzSummon(0, sc.uid, [a.uid, c.uid])).ok);
  assert.equal(me.monsters[0], sc);
  assert.deepEqual(sc.overlay, [a, c]);
  assert.deepEqual(d.stats[0].xyzs, [sc.id]);
  check();
});

test('超量素材与推演隔离，取除支付费用后每回合限一次，怪兽弹回额外时其余素材送原持有者墓地', async () => {
  const { d, take, check, me, opp, fx } = scene();
  const a = take('star_path', 'atk'), b = take('max_warrior', 'def', 1, 0);
  const sc = me.extra[1];
  assert.ok((await d.xyzSummon(0, sc.uid)).ok);
  assert.deepEqual(fx.find(e => e.how === 'xyz').materials, [a,b]);
  assert.deepEqual(me.gy, []);
  const clone = d.clone();
  assert.ok((await clone.ignite(0, sc.uid, 'g:ign:0')).ok);
  assert.equal(clone.P(0).monsters[0].overlay.length, 1);
  assert.equal(clone.P(0).hand.length, 1);
  assert.equal(sc.overlay.length, 2);
  assert.equal(me.gy.length, 0);
  assert.ok((await d.ignite(0, sc.uid, 'g:ign:0')).ok);
  assert.equal((await d.ignite(0, sc.uid, 'g:ign:0')).ok, false);
  assert.equal(me.hand.length, 1);
  assert.deepEqual(me.gy, [a]);
  assert.deepEqual(sc.overlay, [b]);
  await d.gBounce(sc);
  assert.ok(me.extra.includes(sc));
  assert.deepEqual(opp.gy, [b]);
  assert.equal(sc.overlay, undefined);
  check();
});

test('取除素材在连锁之前，次元障壁可无效超量起动，回合结束后可继续取除', async () => {
  const { d, take, check, me, opp } = scene();
  take('star_path', 'atk'); take('star_relay', 'atk');
  const sc = me.extra[1];
  assert.ok((await d.xyzSummon(0, sc.uid)).ok);
  const trap = take(barrier, 'st', 1);
  d.controllers[1] = AI;
  assert.ok((await d.ignite(0, sc.uid, 'g:ign:0')).ok);
  assert.ok(d.barrierActive('xyz'));
  assert.equal(me.hand.length, 0);
  assert.equal(sc.overlay.length, 1);
  assert.ok(opp.gy.includes(trap));
  take('star_frame', 'atk'); take('max_warrior', 'atk');
  assert.deepEqual(d.xyzOptions(0), []);
  await d.endTurn();
  await d.endTurn();
  assert.ok(d.xyzOptions(0).length);
  assert.ok((await d.ignite(0, sc.uid, 'g:ign:0')).ok);
  assert.equal(sc.overlay.length, 0);
  assert.equal(me.hand.length, 2);
  await d.endTurn(); await d.endTurn();
  assert.ok(!d.ignitions(0).some(ig => ig.card === sc));
  check();
});

test('阶级不能当等级，不能当同调的零星素材，离场后再复活不带素材', async () => {
  const { d, take, check, me } = scene();
  take('star_frame', 'atk'); take('star_relay', 'atk');
  const sc = me.extra[0];
  assert.ok((await d.xyzSummon(0, sc.uid)).ok);
  sc.lvSet = 4; sc.used.waveDelta = 1;
  assert.equal(d.level(sc), 0);
  assert.equal(d.gMatch(sc, { lvMax: 4 }), false);
  take('junk_synchron', 'atk'); take('speed_warrior', 'atk');
  assert.ok(d.synchroOptions(0)[0].combos.every(group => !group.includes(sc)));
  await d.kill(sc, '测试破坏');
  assert.equal(me.gy.length, 3);
  const reborn = take('monster_reborn');
  d.controllers[0] = AI;
  assert.ok((await d.activateSpell(0, reborn.uid)).ok);
  assert.ok(me.monsters.includes(sc) && !sc.overlay);
  assert.ok(!d.ignitions(0).some(ig => ig.card === sc));
  check();
});

test('普通与困难 AI 都能从架桥机展开并取除素材，使用领航员找齐仪式魔法', async () => {
  for (const level of ['hard', 'greedy']) {
    for (const style of ['xyz', 'ritual']) {
      const { d, take, check, me } = scene();
      d.controllers[0] = AI; d.controllers[1] = AI;
      me.skillUsed = true;
      if (style === 'xyz') {
        take('star_frame');
        take('star_path', 'atk', 1);
      } else {
        take('tide_oracle'); take('tide_archon'); take('tide_pearl');
      }
      await AI.takeTurn(d, 0, level);
      assert.equal(d.stats[0][style + 's'].length, 1, style + '/' + level);
      if (style === 'xyz') assert.ok(me.gy.some(c => c.id === 'star_frame' || c.id === 'star_relay'));
      check();
    }
  }
});

test('双人房间超量可选，额外与手牌不泄露，素材只在叠放后公开', async () => {
  const hub = roomHub({ deal: () => ({ first: 0, seed: 1 }) });
  const a = await hub({ op: 'create', name: '甲', deck: decks.starXyz });
  const b = await hub({ op: 'join', name: '乙', code: a.code, deck: decks.tideRitual });
  const state = (p = 0, op = 'state', data) => hub({ code: a.code, token: p ? b.token : a.token, op, ...data });
  const act = async (key, id) => {
    const { actions, revision } = await state();
    const index = actions.findIndex(a => a.key === key && a.id === id);
    assert.ok(index >= 0, id);
    return state(0, 'move', { revision, index });
  };
  const question = await act('summon', 'star_frame');
  assert.ok(question.choice);
  const other = await state(1);
  assert.ok(!other.choice && !other.players[0].hand && !other.players[0].extra);
  await state(0, 'answer', { revision: question.revision, choices: [0] });
  await act('xyz', 'star_compass');
  const view = (await state(1)).players[0];
  assert.deepEqual(view.monsters[0].overlay, ['star_frame', 'star_relay']);
  assert.equal(view.monsters[0].uid, undefined);
  const pay = await act('effect', 'star_compass');
  assert.match(pay.choice.prompt, /取除/);
  await state(0, 'answer', { revision: pay.revision, choices: [1] });
  const paid = (await state(1)).players[0];
  assert.deepEqual(paid.monsters[0].overlay, ['star_frame']);
  assert.equal(paid.gy[0].id, 'star_relay');
});
