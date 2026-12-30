'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS } = require('../src/cards');
const { Duel } = require('../src/engine');
const { verifyZones } = require('./zones');

const ash = 'p14558127', pot = 'p55144522', ref = 'p6172122', poly = 'p24094653';
const red = 'p74677422', master = 'p46986414', dragoon = 'p37818794', stone = 'p66574418';
const sage = 'p26902560', burial = 'p81439173', arrival = 'p8949584', stratos = 'p40044918';
const insight = 'p92353449', jar = 'p83968380', bribe = 'p77538567';
function game() {
  const links = [];
  const ctl = { choose(d, p, req) {
    if (req.kind === 'chainResp') {
      const link = req.ctx.link;
      if (!link) return [];
      const choice = req.options.find(o => link.p !== p && (o.meta.ash || (o.meta.dragoon && link.card.id === ash)));
      if (!choice) return [];
      links.push(link);
      return [choice.value];
    }
    if (req.kind === 'yesno') return [true];
    return req.optional ? [] : req.options.slice(0, req.min).map(o => o.value);
  } };
  const deck = { name: '灰流丽', main: ['mst', 'mst', 'mirror_force', 'mirror_force', ash, ash, pot, pot, ref, ref,
    red, red, master, poly, stone, sage, burial, arrival, stratos, insight, jar, bribe, 'monster_reborn',
    'tuning', 'junk_synchron', 'p23020408', 'p33017655', 'p27657173', poly, 'p79979666'], extra: [dragoon] };
  const d = new Duel({ decks: [deck, deck], controllers: [ctl, ctl], seed: 27, shuffle: false });
  d.turn = 2; d.phase = 'main';
  const hand = (p, id, zone = 'hand') => {
    const pl = d.P(p), card = pl.deck.find(c => c.id === id);
    assert.ok(card && d.removeFrom(pl.deck, card), id);
    pl[zone].push(card);
    return card;
  };
  const cast = async (id) => {
    const c = hand(0, id), count = verifyZones(d);
    assert.ok((await d.activateSpell(0, c.uid)).ok, c.def.name);
    assert.equal(verifyZones(d), count);
    return c;
  };
  return { d, me: d.P(0), op: d.P(1), hand, cast, links };
}

test('灰流丽只无效真红眼结合的效果，素材不离卡组，召唤限制保留至回合结束', async () => {
  const { d, me, op, hand, cast, links } = game();
  const blocker = hand(1, ash), normal = hand(0, stone), again = hand(0, ref);
  assert.ok(d.canNormalSummon(0, normal));
  const spell = await cast(ref);
  assert.equal(links[0].card, spell);
  assert.equal(links[0].negated, false);
  assert.equal(links[0].ashNegated, true);
  assert.equal(links[0].resolvedSpellTrap, true);
  assert.deepEqual(op.gy, [blocker]);
  assert.deepEqual(me.gy, [spell]);
  assert.equal(me.extra[0].id, dragoon);
  assert.equal(d.allMonsters(0).length, 0);
  assert.equal(me.redFusionTurn, d.turn);
  assert.equal(d.canNormalSummon(0, normal), false);
  assert.equal(d.canSetMonster(0, normal), true);
  assert.equal(d.canActivateSpell(0, again), false);
  assert.equal(d.freeZone(0), -1);
  await d.endTurn(); await d.endTurn();
  assert.ok(d.canNormalSummon(0, normal));
  assert.ok((await d.activateSpell(0, again.uid)).ok);
  assert.equal(me.monsters[0].id, dragoon);
});

for (const id of [pot, sage, burial, arrival, 'tuning']) {
  test('灰流丽阻止' + CARDS[id].name + '的整段效果，保留已付代价', async () => {
    const { d, me, op, hand, cast } = game();
    const blocker = hand(1, ash), lp = me.lp;
    const spell = await cast(id);
    assert.deepEqual(me.gy, [spell]);
    assert.deepEqual(me.hand, []);
    assert.deepEqual(op.gy, [blocker]);
    assert.equal(d.allMonsters(0).length, 0);
    assert.equal(me.lp, id === arrival ? lp / 2 : lp);
  });
}

test('大气人登场检索被无效后，本体仍表侧留在场上', async () => {
  const { d, me, op, hand, links } = game();
  const blocker = hand(1, ash), hero = hand(0, stratos);
  assert.ok((await d.normalSummon(0, hero.uid)).ok);
  assert.equal(links[0].card, hero);
  assert.equal(links[0].negated, false);
  assert.deepEqual(op.gy, [blocker]);
  assert.equal(me.hand.length, 0);
  assert.deepEqual(d.faceUpMonsters(0), [hero]);
  assert.ok(me.deck.some(c => c.id === 'p79979666'));
});

test('怪兽的卡组特召被拦截，传说的黑石仍以解放代价送墓', async () => {
  const { d, me, op, hand } = game();
  const blocker = hand(1, ash), source = hand(0, stone);
  assert.ok((await d.normalSummon(0, source.uid)).ok);
  const action = d.ignitions(0).find(o => o.card === source);
  assert.ok((await d.ignite(0, source.uid, action.key)).ok);
  assert.deepEqual(op.gy, [blocker]);
  assert.deepEqual(me.gy, [source]);
  assert.equal(d.allMonsters(0).length, 0);
});

test('真红眼洞悉支付的送墓代价保留，后续检索被无效', async () => {
  const { me, op, hand, cast } = game();
  const blocker = hand(1, ash);
  const spell = await cast(insight);
  assert.deepEqual(op.gy, [blocker]);
  assert.equal(me.gy.length, 2);
  assert.equal(me.gy[0].id, red);
  assert.equal(me.gy[1], spell);
  assert.equal(me.hand.length, 0);
});

test('同名每回合只用一次，下一回合可对抽卡陷阱再次响应', async () => {
  const { d, me, op, hand, cast } = game();
  const first = hand(1, ash), second = hand(1, ash);
  const trap = hand(0, jar);
  assert.ok((await d.setSpellTrap(0, trap.uid)).ok);
  await cast(pot); await cast(pot);
  assert.deepEqual(op.gy, [first]);
  assert.ok(op.hand.includes(second));
  assert.equal(me.hand.length, 2);
  await d.endTurn();
  assert.deepEqual(op.gy, [first]);
  await d.endTurn();
  const action = d.ignitions(0).find(o => o.card === trap);
  assert.ok((await d.ignite(0, trap.uid, action.key)).ok);
  assert.deepEqual(op.gy, [first, second]);
  assert.equal(me.hand.length, 3);
  assert.ok(me.gy.includes(trap));
});

test('普通融合不被灰流丽干涉，龙骑兵连锁灰流丽时不能破坏已丢弃的卡来加攻', async () => {
  const { d, me, op, hand, cast, links } = game();
  const blocker = hand(1, ash), spare = hand(1, ash);
  hand(0, master); hand(0, red);
  await cast(poly);
  assert.equal(links.length, 0);
  const boss = me.monsters[0], cost = hand(0, red);
  assert.equal(boss.id, dragoon);
  await cast(pot);
  assert.equal(links[1].card, blocker);
  assert.equal(links[1].fromGY, false);
  assert.equal(links[1].negated, true);
  assert.deepEqual(op.gy, [blocker]);
  assert.ok(me.gy.includes(cost));
  assert.equal(me.hand.length, 2);
  assert.equal(boss.used.dragoonCounter, true);
  assert.equal(d.atk(boss), 3000);
  await cast(sage);
  assert.ok(op.hand.includes(spare));
  assert.equal(op.ashUsedTurn, d.turn);
});

test('只连锁当下涉及主卡组的效果，跳过反击陷阱、单纯回收、送墓代价和放回卡顶', () => {
  const { d, hand } = game();
  hand(1, ash);
  const check = (card, acts) => d.gResponses(1, { event: 'chain', link: {
    p: 0, kind: card.def.kind, card, acts, name: card.def.name,
  } }).some(o => o.ash);
  const field = hand(0, 'p33017655'), top = hand(0, 'p23020408'), meteor = hand(0, 'p27657173');
  assert.equal(check(field, field.def.fx[0].acts), false);
  assert.equal(check(field, field.def.fx[1].acts), true);
  assert.equal(check(top, top.def.fx[0].acts), false);
  assert.equal(check(top, top.def.fx[1].acts), true);
  assert.equal(check(meteor, meteor.def.fx[0].acts), false);
  assert.equal(check(hand(0, bribe), [{ a: 'draw', n: 1 }]), false);
  assert.equal(check(hand(0, 'monster_reborn'), [{ a: 'ssFrom', locs: ['hand', 'gy'] }]), false);
  assert.equal(check(hand(0, stratos), [{ a: 'ssFrom', locs: ['hand', 'deck'] }]), true);
});
