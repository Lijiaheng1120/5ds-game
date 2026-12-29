'use strict';
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, DECKS, THEME_DECKS } = require('../src/cards');
const { Duel } = require('../src/engine');
const { decks, add } = require('../src/theme-gx');
const { verifyZones } = require('./zones');
const AI = require('../src/ai');

const games = [];
afterEach(() => {
  for (const d of games.splice(0)) assert.equal(verifyZones(d, 'GX'), d.count);
});
function game() {
  const ctl = { choose(d, p, req) {
    if (req.kind === 'chainResp') return [];
    if (req.kind === 'yesno') return [true];
    return req.options.slice(0, req.max).map((x) => x.value);
  } };
  const d = new Duel({ decks: [DECKS.yusei, DECKS.jack], controllers: [ctl, ctl], seed: 77 });
  d.turn = 2; d.phase = 'main'; d.count = verifyZones(d, '开局'); games.push(d);
  const me = d.P(0), op = d.P(1);
  const give = (id, area = 'hand', p = 0, pos = 'atk') => {
    if (typeof id === 'number') id = 'p' + id;
    const pl = d.P(p), i = pl.deck.findLastIndex((m) => !m.test);
    const x = Object.assign(pl.deck.splice(i, 1)[0], { id, def: CARDS[id], test: true });
    assert.ok(x.def);
    if (area === 'deck') pl.deck.unshift(x);
    else if (area === 'mon') d.place(p, x, pos, 'special');
    else if (area === 'st') { pl.st[d.freeZone(p, 'st')] = x; x.setTurn = 0; }
    else pl[area].push(x);
    return x;
  };
  const cast = async (x) => assert.ok((await d.activateSpell(0, x.uid)).ok, x.def.name);
  const ignite = async (x) => {
    const action = d.ignitions(0).find((a) => a.card === x);
    assert.ok(action, x.def.name);
    assert.ok((await d.ignite(0, x.uid, action.key)).ok);
  };
  return { d, me, op, give, cast, ignite };
}

test('GX 三套 24 张主卡组均可直接开局，十张新增卡都有可玩定义和独立文案', () => {
  for (const [key, deck] of Object.entries(decks)) {
    assert.deepEqual(THEME_DECKS[key], deck);
    assert.equal(deck.main.length, 24);
    assert.ok(!deck.extra.length && deck.main.includes(deck.ace));
    for (const id of deck.main) assert.ok(['full', 'custom'].includes(CARDS[id].impl), id);
    new Duel({ decks: [deck, DECKS.yusei] });
  }
  for (const pid of add) {
    const x = CARDS['p' + pid];
    assert.ok(x.fx.length && x.text !== x.official && x.official && x.short);
    assert.equal(x.batch, '2.2');
  }
});

test('固态人带大气人登场并检索英雄，已有另一名英雄时也可以拆后场', async () => {
  for (const remove of [false, true]) {
    const { d, me, op, give } = game();
    const a = give(45195443), b = give(40044918), x = give(69884162, 'deck');
    const trap = remove && give('mst', 'st', 1);
    assert.ok((await d.normalSummon(0, a.uid, {})).ok);
    assert.ok(me.monsters.includes(b));
    if (remove) assert.ok(op.gy.includes(trap)); else assert.ok(me.hand.includes(x));
  }
});

test('次新宇侠可支付二重电光代价，在墓地作为通常怪兽由英雄炸裂回收', async () => {
  const { me, op, d, give, cast, ignite } = game();
  const spell = give(33846209), trap = give(37412656, 'st'), victim = give(83104731, 'mon', 1);
  give(40044918, 'mon');
  assert.equal(d.canActivateSpell(0, spell), false);
  const alias = give(69884162, 'mon');
  await cast(spell);
  assert.ok(me.gy.includes(alias) && op.gy.includes(victim));
  assert.equal(me.hand.length, 1);
  assert.ok(d.gMatch(alias, { normal: true }));
  const target = give('speed_warrior', 'mon', 1);
  await ignite(trap);
  assert.ok(me.hand.includes(alias) && op.gy.includes(target));
  assert.ok(!d.gMatch(alias, { normal: true }));
});

test('泡沫人最后一张手牌空场特召抽二，摩天楼仅攻击更强怪兽时加攻', async () => {
  const { d, give, me, cast, ignite } = game();
  const bubble = give(79979666);
  await ignite(bubble);
  assert.equal(me.hand.length, 2);
  await cast(give(63035430));
  const hero = give(69884162, 'mon'), foe = give('stardust', 'mon', 1);
  assert.equal(d.duelBonus(hero, foe, false), 0);
  assert.equal(d.duelBonus(hero, bubble, true), 0);
  d.phase = 'battle';
  await d.attack(0, hero.uid, foe.uid);
  assert.equal(d.atk(hero), 1900);
  assert.ok(!d.zoneOf(foe) && d.zoneOf(hero));
});

test('齿轮镇降低解放数量，弹射器破坏齿轮镇可连续特召，只有弹射器无视巨人限制', async () => {
  const { me, d, give, cast } = game();
  const golem = give(83104731, 'deck'), other = give(44874522, 'deck');
  const location = give(37694547), launch = give(44052074);
  assert.equal(d.tributesNeeded(0, golem), 2);
  assert.ok(!d.canActivateSpell(0, launch));
  await cast(location); assert.equal(d.tributesNeeded(0, golem), 1);
  await cast(launch);
  assert.ok(me.monsters.includes(golem) && me.monsters.includes(other));
  assert.ok(me.gy.includes(location));
  assert.ok(golem.def.cannotSpecial);
  assert.equal(d.tributesNeeded(0, golem), 2);
});

test('巨人攻击封锁炸裂装甲并贯通，热核反应机龙攻击后可清理魔陷', async () => {
  for (const id of [83104731, 44874522]) {
    const { d, give, op } = game();
    const a = give(id, 'mon'), trap = give('sakuretsu', 'st', 1), t = give('speed_warrior', 'mon', 1, 'def');
    d.phase = 'battle';
    await d.attack(0, a.uid, t.uid);
    assert.ok(d.zoneOf(a) && op.gy.includes(t));
    if (id === 83104731) assert.ok(op.st.includes(trap) && op.lp < 8000);
    else assert.ok(op.gy.includes(trap));
  }
});

test('古代机械飞龙不能检索同名，模型可丢弃一张手牌检索巨人', async () => {
  const { d, give, me, ignite } = game();
  const town = give(37694547, 'deck'), other = give(17663375, 'deck'), x = give(17663375, 'mon');
  await d.summonFx(x, 'special');
  assert.ok(me.hand.includes(town) && me.deck.includes(other));
  const frame = give(1278431, 'mon'), golem = give(83104731, 'deck');
  await ignite(frame);
  assert.ok(me.gy.includes(town) && me.hand.includes(golem));
});

test('暗黑界的交易丢弃龙神可破坏卡，武神被对手效果丢弃可以复活并破坏', async () => {
  const { me, op, give, cast, ignite } = game();
  const x = give(34230233), enemy = give(78004197, 'hand', 1), victim = give('mst', 'st', 1);
  const mine = give('mst', 'st');
  await cast(give(74117290));
  assert.ok(op.gy.includes(victim) && op.monsters.includes(enemy) && me.gy.includes(mine));
  const vassal = give(33731070, 'mon');
  await ignite(x);
  assert.ok(me.monsters.includes(x) && me.hand.includes(vassal));
});

test('暗黑界之门加攻守，每回合仅一次，猎人被效果丢弃能再抽，代价丢弃不触发', async () => {
  const { d, me, give, cast, ignite } = game();
  const x = give(33731070, 'mon'), paid = give(33731070, 'gy'), hunter = give(79126789);
  const gates = give(33017655);
  await cast(gates);
  assert.equal(d.atk(x), x.def.atk + 300);
  assert.equal(d.defv(x), x.def.def + 300);
  await ignite(gates);
  assert.ok(me.banished.includes(paid) && me.gy.includes(hunter));
  assert.equal(me.hand.length, 2);
  give(79126789);
  assert.ok(!d.ignitions(0).some((a) => a.card === gates));
  const other = game(), broww = other.give(79126789);
  const trap = other.give(4178474, 'st'); other.give('mst', 'st', 1);
  await other.ignite(trap);
  assert.ok(other.me.gy.includes(broww)); assert.equal(other.me.hand.length, 0);
});

test('暗黑界交易可触发术师检索、尖兵复活和策士破坏后场', async () => {
  for (const id of [60228941, 33731070, 51232472]) {
    const { me, op, give, cast } = game();
    const x = give(id), back = give('mst', 'st', 1), search = give(34230233, 'deck');
    give('mst', 'deck');
    await cast(give(74117290));
    if (id === 60228941) assert.ok(me.hand.includes(search));
    if (id === 33731070) assert.ok(me.monsters.includes(x));
    if (id === 51232472) assert.ok(op.gy.includes(back));
  }
});

test('三套 GX 预设都能在实战中完成对局并保持实体卡数量', async () => {
  for (const deck of Object.values(decks)) {
    const d = new Duel({ decks: [deck, DECKS.jack], seed: 5567, controllers: [AI, AI] });
    const total = verifyZones(d, deck.name);
    await d.start();
    for (let i = 0; i < 80 && !d.over(); i++) {
      await AI.takeTurn(d, d.current, 'greedy');
      assert.equal(verifyZones(d, deck.name), total);
    }
    assert.ok(d.over());
  }
});
