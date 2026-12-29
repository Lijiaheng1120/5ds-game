'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Duel, RULES } = require('../src/engine.js');
const { DECKS, CARDS } = require('../src/cards.js');
const { POOL } = require('../src/cardpool.js');

const byEn = (name) => Object.values(CARDS).find((c) => c.en === name).id;
const chooseFirst = { choose: (d, p, req) => req.options.slice(0, req.min || 1).map((o) => o.value) };
async function game(cards, opp = [], extra = DECKS.yusei.extra) {
  const deck = (prefix) => ({ ...DECKS.yusei, main: prefix.concat(DECKS.yusei.main.filter((id) => !prefix.includes(id))).slice(0, 20) });
  const d = new Duel({ decks: [{ ...deck(cards), extra }, deck(opp)], shuffle: false, seed: 14, controllers: [chooseFirst, chooseFirst] });
  await d.start();
  return d;
}
function put(d, p, pos = 'atk') {
  const c = d.P(p).hand.shift();
  assert.ok(d.place(p, c, pos, 'special'));
  return c;
}
function assertUniqueCards(d) {
  const uids = d.players.flatMap((s) => [s.hand, s.deck, s.gy, s.monsters, s.st, s.extra, s.banished].flat().filter(Boolean).map((c) => c.uid));
  assert.equal(new Set(uids).size, uids.length);
  assert.equal(uids.length, 2 * (20 + DECKS.yusei.extra.length));
}

test('生成卡池的区域特召与自身复活不重复编码', () => {
  const sources = { deckSS: 'deck', handSS: 'hand', revive: 'gy' };
  for (const c of POOL) for (const f of c.fx) {
    const acts = f.acts || [];
    for (const a of acts) {
      if (a.a === 'ssFrom') assert.ok(!acts.some((b) => a.locs.includes(sources[b.a])), c.en);
      if (a.a === 'selfSS') assert.ok(!acts.some((b) => b.a === 'selfRevive'), c.en);
    }
  }
});

test('杀手番茄被战斗破坏时，卡组中有两个合法目标也只特召一只', async () => {
  const d = await game(['mad_archfiend'], [byEn('Mystic Tomato'), 'mst', 'tuning', 'fissure', 'double_summon', 'dark_resonator', 'dark_resonator']);
  const a = put(d, 0), t = put(d, 1);
  d.turn = 3;
  await d.enterBattle();
  await d.attack(0, a.uid, t.uid);
  assert.deepEqual(d.allMonsters(1).map((c) => c.id), ['dark_resonator']);
  assertUniqueCards(d);
});

test('一对一从手牌或卡组二选一，指定代价只支付一次', async () => {
  const d = await game([byEn('One for One'), 'mad_archfiend', 'tuningware', 'mst', 'tuning', 'sonic_chick']);
  const [spell, cost, target] = d.P(0).hand;
  d.controllers[0] = { choose: (duel, p, req) => {
    if (req.kind === 'discard') return [cost.uid];
    assert.equal(req.kind, 'revive');
    assert.ok(req.options.some((o) => o.card.id === 'sonic_chick'));
    assert.ok(req.options.some((o) => o.card === target));
    return [target.uid];
  } };
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.deepEqual(d.P(0).gy, [cost, spell]);
  assert.deepEqual(d.allMonsters(0), [target]);
  assertUniqueCards(d);
});

test('只有魔法手牌时，不能免费发动一对一或电子龙·次型', async () => {
  for (const name of ['One for One', 'Cyber Dragon Nachster']) {
    const d = await game([byEn(name), 'mst', 'tuning', 'fissure', 'double_summon', 'tuningware']);
    const c = d.P(0).hand[0];
    assert.ok(!d.canActivateSpell(0, c));
    assert.ok(!d.ignitions(0).some((ig) => ig.card === c));
    const result = c.def.kind === 'spell' ? await d.activateSpell(0, c.uid) : await d.ignite(0, c.uid, 'g:ign:0');
    assert.equal(result.ok, false);
    assert.equal(d.P(0).hand.length, RULES.HAND);
    assert.equal(d.P(0).gy.length, 0);
  }
});

test('魔法被反击陷阱无效，双方仍须支付代价', async () => {
  const d = await game([byEn('One for One'), 'mad_archfiend', 'mst', 'tuning', 'fissure', 'tuningware'], [byEn('Magic Jammer')]);
  const [spell, cost] = d.P(0).hand, trap = d.P(1).hand.shift();
  d.P(1).st[0] = trap;
  trap.setTurn = 0;
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.ok(d.P(0).gy.includes(cost));
  assert.equal(d.P(1).hand.length, RULES.HAND - 2);
  assert.equal(d.allMonsters(0).length, 0);
  assertUniqueCards(d);
});

test('支付多张代价时，手牌数量与类型都必须满足，重复 UID 不能抵两张', async () => {
  const d = await game(['mad_archfiend', 'sonic_chick', 'mst', 'tuning', 'fissure']);
  const cost = { discard: 2, f: { kind: 'monster' } }, pl = d.P(0);
  const [m] = pl.hand;
  d.controllers[0] = { choose: () => [m.uid, m.uid] };
  assert.equal(await d.gPayCost(0, cost, null), false);
  assert.equal(pl.hand.length, RULES.HAND);
  d.controllers[0] = chooseFirst;
  assert.equal(await d.gPayCost(0, cost, null), true);
  assert.equal(pl.gy.length, 2);
  assert.ok(!d.gCostOk(0, cost, null));
  assertUniqueCards(d);
});

test('检索墓地卡时，同名的卡组卡仍可单独选择，实体卡只在一个区域', async () => {
  const target = byEn('Chronomaly Mayan Machine');
  const d = await game([byEn('Chronomaly Crystal Bones'), byEn('Chronomaly Crystal Skull'), target, 'mst', 'tuning', target]);
  put(d, 0);
  const pl = d.P(0), skull = pl.hand[0], gyCard = pl.hand.splice(1, 1)[0], deckCard = pl.deck[0];
  pl.gy.push(gyCard);
  d.controllers[0] = { choose: (duel, p, req) => {
    assert.equal(req.kind, 'search');
    assert.deepEqual(req.options.map((o) => o.value).sort(), [gyCard.uid, deckCard.uid].sort());
    return [gyCard.uid];
  } };
  assert.ok((await d.ignite(0, skull.uid, 'g:ign:0')).ok);
  assert.ok(pl.hand.includes(gyCard) && !pl.gy.includes(gyCard));
  assert.ok(pl.deck.includes(deckCard));
  assertUniqueCards(d);
});

test('永火发射器和同名手牌特召的使用记录在新回合重置', async () => {
  const d = await game(['infernity_launcher', 'infernity_archfiend', 'infernity_archfiend']);
  const launcher = d.P(0).hand[0];
  await d.activateSpell(0, launcher.uid);
  assert.ok((await d.ignite(0, launcher.uid, 'dump')).ok);
  assert.equal((await d.ignite(0, launcher.uid, 'dump')).ok, false);
  await d.endTurn();
  await d.endTurn();
  assert.ok((await d.ignite(0, launcher.uid, 'dump')).ok);

  const bora = byEn('Blackwing - Bora the Spear');
  const b = await game([byEn('Blackwing - Shura the Blue Flame'), bora, bora]);
  put(b, 0);
  const [first, second] = b.P(0).hand;
  assert.ok((await b.ignite(0, first.uid, 'g:handSS')).ok);
  await b.endTurn();
  await b.endTurn();
  assert.ok((await b.ignite(0, second.uid, 'g:handSS')).ok);
});

test('战斗破坏后仍以计算时的效果判定免伤，覆盖攻方、守方和贯通', async () => {
  const safe = byEn('Amazoness Fighter');
  for (const [aid, tid, pos] of [['mad_archfiend', safe, 'atk'], [safe, 'mad_archfiend', 'atk'], ['mad_archfiend', safe, 'def']]) {
    const d = await game([aid], [tid]);
    const a = put(d, 0), t = put(d, 1, pos);
    d.turn = 3;
    await d.enterBattle();
    assert.ok((await d.attack(0, a.uid, t.uid)).ok);
    const side = d.P(aid === safe ? 0 : 1);
    assert.ok(side.gy.some((c) => c.id === safe));
    assert.equal(side.lp, RULES.LP);
    assertUniqueCards(d);
  }
});

test('和睦使者生效后，后续直接攻击未造成伤害也不能触发抽卡', async () => {
  const d = await game(['mad_archfiend', byEn('Airknight Parshath')], [byEn('Waboku')]);
  const a = put(d, 0), b = put(d, 0), trap = d.P(1).hand.shift();
  d.P(1).st[0] = trap;
  trap.setTurn = 1;
  d.turn = 3;
  await d.enterBattle();
  const hand = d.P(0).hand.length;
  assert.ok((await d.attack(0, a.uid, 'direct')).ok);
  assert.ok((await d.attack(0, b.uid, 'direct')).ok);
  assert.equal(d.P(1).lp, RULES.LP);
  assert.equal(d.P(0).hand.length, hand);
});

test('上级召唤不能提交两次相同的解放素材', async () => {
  const d = await game(['mad_archfiend', 'sonic_chick', 'ccapac_apu']);
  const a = put(d, 0), b = put(d, 0), boss = d.P(0).hand[0];
  assert.equal((await d.normalSummon(0, boss.uid, { tributes: [a.uid, a.uid] })).ok, false);
  assert.deepEqual(d.allMonsters(0), [a, b]);
  assert.ok((await d.normalSummon(0, boss.uid, { tributes: [a.uid, b.uid] })).ok);
  assertUniqueCards(d);
});

test('上级召唤先完成放置，解放素材仅触发送墓效果，不触发被破坏效果', async () => {
  for (const name of ['The Thing in the Crater', 'Sangan']) {
    const d = await game([byEn(name), byEn('Ancient Tool'), 'mad_archfiend']);
    const material = put(d, 0), boss = d.P(0).hand[0];
    d.controllers[0] = { choose: (duel, p, req) => {
      assert.equal(name, 'Sangan');
      assert.ok(duel.zoneOf(boss), '送墓效果应在上级召唤完成后才触发');
      return chooseFirst.choose(duel, p, req);
    } };
    assert.ok((await d.normalSummon(0, boss.uid, { tributes: [material.uid] })).ok);
    assert.deepEqual(d.allMonsters(0), [boss]);
    assert.equal(d.P(0).hand.length, name === 'Sangan' ? 4 : 3);
    assertUniqueCards(d);
  }
});

test('AI 复制局面时装备对象指向副本，模拟送墓不改变原场面', async () => {
  const d = await game([byEn('Vorse Raider'), byEn('Axe of Despair')]);
  const a = put(d, 0), axe = d.P(0).hand[0];
  assert.ok((await d.activateSpell(0, axe.uid)).ok);
  const sim = d.clone(), copy = sim.allMonsters(0)[0];
  sim.changed();
  assert.equal(sim.P(0).st[0].equipTo, copy);
  assert.notEqual(a, copy);
  assert.equal(sim.atk(copy), 2900);
  sim.toGY(copy); sim.changed();
  assert.ok(sim.P(0).gy.some((x) => x.uid === axe.uid));
  assert.equal(d.P(0).st[0].equipTo, a);
  assert.equal(d.atk(a), 2900);
});

test('孤燃花可解放自身腾出空位，另一张同名卡可再次发动，里侧植物不能解放', async () => {
  const lonefire = byEn('Lonefire Blossom'), plant = byEn('Botanical Girl');
  const d = await game([lonefire, plant, 'mad_archfiend', 'speed_warrior', 'max_warrior', lonefire, plant]);
  const first = put(d, 0), hidden = put(d, 0, 'set');
  put(d, 0); put(d, 0); put(d, 0);
  d.controllers[0] = { choose: (duel, p, req) => {
    if (req.kind === 'tribute') assert.deepEqual(req.options.map((o) => o.card.id), [lonefire]);
    return chooseFirst.choose(duel, p, req);
  } };
  const [next, target] = d.P(0).deck;
  for (const c of [first, next]) assert.ok((await d.ignite(0, c.uid, 'g:ign:0')).ok);
  assert.deepEqual(d.P(0).gy, [first, next]);
  assert.ok(d.zoneOf(hidden) && d.zoneOf(target));
  assertUniqueCards(d);
});

test('蔷薇恋人仅能在墓地起动，除外自身后从手牌特召植物', async () => {
  const rose = byEn('Rose Lover'), flower = byEn('Lonefire Blossom');
  const d = await game([rose, rose, flower]);
  const [c, other, target] = d.P(0).hand;
  assert.ok(!d.ignitions(0).some((ig) => ig.card === c));
  d.P(0).gy.push(...d.P(0).hand.splice(0, 2));
  assert.ok((await d.ignite(0, c.uid, 'g:ign:0')).ok);
  assert.deepEqual(d.P(0).banished, [c]);
  assert.deepEqual(d.allMonsters(0), [target]);
  assert.ok(d.P(0).gy.includes(other));
  assertUniqueCards(d);
});

test('三眼怪作为同调素材送墓只检索一次，同回合另一张三眼怪不再触发', async () => {
  const sangan = byEn('Sangan'), rat = byEn('Giant Rat');
  const d = await game([sangan, byEn('Jutte Fighter'), sangan, 'mst', 'tuning', rat, rat], [],
    [byEn('Goyo Chaser'), ...DECKS.yusei.extra.slice(1)]);
  const a = put(d, 0), b = put(d, 0), another = put(d, 0);
  assert.ok((await d.synchroSummon(0, d.P(0).extra[0].uid, [a.uid, b.uid])).ok);
  assert.deepEqual(d.P(0).hand.map((c) => c.id), ['mst', 'tuning', rat]);
  await d.kill(another, '被效果破坏');
  assert.equal(d.P(0).hand.length, 3);
  assertUniqueCards(d);
});
