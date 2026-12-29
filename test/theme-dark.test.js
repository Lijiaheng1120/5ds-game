'use strict';
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, DECKS, THEME_DECKS } = require('../src/cards');
const { Duel } = require('../src/engine');
const { add, decks } = require('../src/theme-dark');
const { synchroRoutes } = require('../src/decklab');
const AI = require('../src/ai');
const { verifyZones } = require('./zones');

const games = [], master = 'p46986414', girl = 'p38033121', rod = 'p7084129', apprentice = 'p30603688';
const summon = 'p97631303', bond = 'p60709218', blast = 'p49702428', illusion = 'p73616671';
const circle = 'p47222536', servant = 'p23020408', field = 'p95477924', heir = 'p41735184';
const eternal = 'p48680970', door = 'p7922915', knives = 'p63391643', attack = 'p2314238';
afterEach(() => {
  for (const d of games.splice(0)) assert.equal(verifyZones(d, '黑魔导'), d.total);
});
function game() {
  const ctl = { choose(d, p, req) {
    if (req.kind === 'chainResp') {
      const i = req.opts.findIndex((x) => x.card.id === d.respond);
      return i >= 0 ? [i] : [];
    }
    if (req.kind === 'yesno') return [!req.prompt.includes('回收墓地的魔术师之杖') || d.takeRod];
    if (d.self && req.options.some((o) => o.value === 'self')) return ['self'];
    if (d.hold && req.options.some((o) => o.value === 'hold')) return ['hold'];
    return req.options.slice(0, req.max).map((o) => o.value);
  } };
  const d = new Duel({ decks: [DECKS.yusei, DECKS.jack], seed: 5542, controllers: [ctl, ctl] });
  d.phase = 'main'; d.turn = 2; d.total = verifyZones(d, '起点'); games.push(d);
  const me = d.P(0), op = d.P(1);
  const give = (id, area = 'hand', p = 0, pos = 'atk') => {
    const pl = d.P(p), i = pl.deck.findLastIndex((x) => !x.test);
    assert.ok(i >= 0);
    const x = Object.assign(pl.deck.splice(i, 1)[0], { id, def: CARDS[id], test: true });
    if (area === 'mon') d.place(p, x, pos, 'special');
    else if (area === 'st') { pl.st[d.freeZone(p, 'st')] = x; x.setTurn = 0; }
    else if (area === 'deck') pl.deck.unshift(x);
    else pl[area].push(x);
    return x;
  };
  const cast = async (x, p = 0) => assert.ok((await d.activateSpell(p, x.uid)).ok, x.def.name);
  const ignite = async (x) => {
    const action = d.ignitions(0).find((ig) => ig.card === x);
    assert.ok(action, x.def.name + ' 应能发动');
    assert.ok((await d.ignite(0, x.uid, action.key)).ok);
  };
  return { d, me, op, give, cast, ignite };
}

test('黑魔导预设为 24 张主卡，4 种额外均可达，7 种新卡与 5 种补全卡均接入', () => {
  const deck = THEME_DECKS.darkMagician;
  assert.deepEqual(deck, decks.darkMagician);
  assert.equal(deck.main.length, 24);
  assert.equal(deck.ace, master);
  assert.equal(deck.extra.length, 4);
  assert.ok(synchroRoutes(deck).every((r) => r.reachable));
  for (const id of [...add.map((pid) => 'p' + pid), rod, apprentice, heir, eternal, door]) {
    const c = CARDS[id];
    assert.ok(c.official && c.short && c.fx.length && c.text !== c.official, id);
    assert.equal(c.impl, 'custom');
    assert.equal(c.batch, '2.2');
  }
});

test('杖检索专属魔陷，千把刀与黑・魔・导必须有黑魔导本体，女孩和杖不可冒充', async () => {
  const { d, me, give } = game();
  const x = give(rod), picked = give(circle, 'deck');
  give(girl, 'mon'); give('max_warrior', 'mon', 1); give('mst', 'st', 1);
  assert.ok((await d.normalSummon(0, x.uid, {})).ok);
  assert.ok(me.hand.includes(picked));
  const a = give(knives), b = give(attack);
  assert.ok(!d.canActivateSpell(0, a) && !d.canActivateSpell(0, b));
  give(master, 'mon');
  assert.ok(d.canActivateSpell(0, a) && d.canActivateSpell(0, b));
});

test('黑之魔导阵处理顶三张和独立除外次数，魔术师双魂可从手牌发动并复活黑魔导', async () => {
  const { d, me, op, give, cast, ignite } = game();
  const top = give(knives, 'deck'), a = give('mst', 'deck'), b = give(rod, 'deck');
  await cast(give(circle));
  assert.ok(me.hand.includes(top));
  assert.deepEqual(me.deck.slice(0, 2), [b, a]);
  const another = give(circle);
  assert.ok(!d.canActivateSpell(0, another));
  const victim = give('max_warrior', 'mon', 1), second = give('mst', 'st', 1);
  const boss = give(master, 'deck'), x = give(summon);
  await ignite(x);
  assert.ok(me.gy.includes(x) && me.monsters.includes(boss));
  assert.ok(op.banished.includes(victim));
  await d.summonFx(give(master, 'mon'), 'special');
  assert.ok(op.st.includes(second));
  const copy = give(summon);
  give(master, 'deck');
  assert.ok(!d.ignitions(0).some((i) => i.card === copy));
  d.turn++;
  assert.ok(d.canActivateSpell(0, another));
  await d.summonFx(give(master, 'mon'), 'special');
  assert.ok(op.banished.includes(second));
});

test('双魂另一条路线可先自身登场，再送手牌与后场 2 张魔陷抽二，复制局面互不污染', async () => {
  const { d, me, give, ignite } = game();
  d.self = true;
  const x = give(summon), sent = give(girl, 'deck'), one = give('mst'), two = give('sakuretsu', 'st');
  await ignite(x);
  assert.ok(me.monsters.includes(x) && me.gy.includes(sent));
  const sim = d.clone(20);
  const action = sim.ignitions(0).find((ig) => ig.card.uid === x.uid);
  assert.ok((await sim.ignite(0, x.uid, action.key)).ok);
  assert.ok(me.hand.includes(one) && me.st.includes(two));
  await ignite(x);
  assert.equal(me.hand.length, 2);
  assert.ok(me.gy.includes(one) && me.gy.includes(two));
  assert.ok(!d.ignitions(0).some((ig) => ig.card === x));
});

test('魂之侍从置顶后可在墓地除外，双方场上与墓地按不同卡名计数且不重复抽牌', async () => {
  const { d, me, give, cast, ignite } = game();
  give(girl, 'mon'); give(master, 'gy'); give(master, 'gy', 1);
  const selected = give(circle, 'deck'), x = give(servant);
  await cast(x);
  assert.equal(me.deck[0], selected);
  assert.ok(me.gy.includes(x));
  const n = me.hand.length;
  await ignite(x);
  assert.equal(me.hand.length, n + 2); assert.ok(me.hand.includes(selected) && me.banished.includes(x));
  const second = give(servant, 'gy');
  assert.ok(!d.ignitions(0).some((ig) => ig.card === second));
});

test('师徒羁绊特召女孩、盖放爆裂破，只有对方表侧怪兽会被清除', async () => {
  const { d, me, op, give, cast } = game();
  const x = give(bond), learner = give(girl, 'deck'), bomb = give(blast, 'deck');
  assert.ok(!d.canActivateSpell(0, x));
  give(master, 'mon'); give(master, 'gy');
  await cast(x);
  assert.ok(me.monsters.includes(learner) && me.st.includes(bomb));
  assert.equal(d.atk(learner), 2300);
  const a = give('max_warrior', 'mon', 1), b = give('speed_warrior', 'mon', 1, 'set');
  await cast(bomb);
  assert.ok(op.gy.includes(a) && op.monsters.includes(b) && me.monsters.includes(learner));
});

test('魔术师救助从卡组盖永远之魂且当回合不可翻开，黑魔导登场时可复活女孩', async () => {
  const { d, give, me, cast } = game();
  const trap = give(eternal, 'deck'), x = give(girl, 'gy');
  await cast(give(field));
  assert.ok(me.st.includes(trap) && !trap.faceUp && trap.setTurn === d.turn);
  assert.ok(!d.ignitions(0).some((ig) => ig.card === trap));
  await d.summonFx(give(master, 'mon'), 'special');
  assert.ok(me.monsters.includes(x));
});

test('永远之魂可选择保留效果，再主动发动。免疫对手效果破坏，但自身离场会反噬', async () => {
  const { d, me, give, ignite, cast } = game();
  const x = give(master), trap = give(eternal, 'st');
  d.hold = true; await ignite(trap);
  assert.ok(trap.faceUp && me.hand.includes(x));
  d.hold = false; await ignite(trap);
  assert.ok(me.monsters.includes(x));
  assert.ok(!d.ignitions(0).some((ig) => ig.card === trap));
  await d.endTurn();
  await cast(give('fissure', 'hand', 1), 1);
  assert.ok(me.monsters.includes(x));
  const learner = give(girl, 'mon');
  await cast(give('mst', 'hand', 1), 1);
  assert.ok([trap, x, learner].every((card) => me.gy.includes(card)));
});

test('永远之魂先检索再于对手回合响应，杖可解放另一只法师从墓地回收', async () => {
  const { d, me, give, ignite } = game();
  const target = give(knives, 'deck'), trap = give(eternal, 'st');
  await ignite(trap); assert.ok(me.hand.includes(target));
  const staff = give(rod, 'gy'), sacrifice = give(summon, 'mon'), x = give(master, 'gy');
  await d.endTurn();
  d.takeRod = true; d.respond = eternal;
  await d.gWindow(0, { event: 'battle' });
  assert.ok(me.monsters.includes(x));
  assert.ok(me.gy.includes(sacrifice) && me.hand.includes(staff));
  assert.ok(!d.gResponses(0, { event: 'end' }).some((o) => o.card === trap));
});

test('魔术师导门须有两个空位。下个回合可从墓地连锁无效魔法', async () => {
  const { d, me, give, cast, ignite } = game();
  const x = give(master), y = give(girl, 'deck'), trap = give(door, 'st');
  await ignite(trap);
  assert.ok(me.monsters.includes(x) && me.monsters.includes(y) && me.gy.includes(trap));
  const ctx = { event: 'chain', link: { p: 1, kind: 'spell' } };
  assert.ok(!d.gResponses(0, ctx).some((o) => o.card === trap));
  await d.endTurn(); d.respond = door;
  await cast(give('fissure', 'hand', 1), 1);
  assert.ok(me.banished.includes(trap) && me.monsters.includes(y));
  const full = game();
  for (let i = 0; i < full.me.monsters.length - 1; i++) full.give(rod, 'mon');
  full.give(master); full.give(girl, 'deck');
  const unusable = full.give(door, 'st');
  assert.ok(!full.d.ignitions(0).some((ig) => ig.card === unusable));
});

test('幻像魔术与黑魔术之继承各自支付解放和除外代价，检索对象及次数正确', async () => {
  const { d, me, give, cast } = game();
  const spell = give(illusion), cost = give(rod, 'mon'), a = give(master, 'deck'), b = give(master, 'gy');
  await cast(spell);
  assert.ok(me.gy.includes(cost) && me.hand.includes(a) && me.hand.includes(b));
  const next = give(heir), wanted = give(circle, 'deck');
  assert.ok(!d.canActivateSpell(0, next));
  const other = give('mst', 'gy');
  await cast(next);
  assert.ok(me.banished.includes(spell) && me.banished.includes(other) && me.hand.includes(wanted));
});

test('幻想见习魔导师可以丢弃特殊召唤、检索本体，支援战斗只持续该次伤害计算', async () => {
  const { d, me, give, ignite } = game();
  const x = give(apprentice), discard = give('mst'), got = give(master, 'deck');
  await ignite(x);
  assert.ok(me.monsters.includes(x) && me.gy.includes(discard) && me.hand.includes(got));
  const hero = give(master, 'mon'), enemy = give('red_dragon', 'mon', 1);
  d.phase = 'battle'; await d.attack(0, hero.uid, enemy.uid);
  assert.ok(me.gy.includes(x) && d.P(1).gy.includes(enemy));
  assert.equal(d.atk(hero), 2500);
});

test('固定种子实战可打出黑魔导，双方实体卡守恒', async () => {
  let seen = false;
  for (const seed of [8185, 8424, 8663]) {
    const d = new Duel({ decks: [decks.darkMagician, DECKS.yusei], controllers: [AI, AI], first: seed % 2, seed });
    const total = verifyZones(d, '初始');
    await d.start();
    for (let i = 0; i < 80 && !d.over(); i++) {
      await AI.takeTurn(d, d.current, 'greedy');
      assert.equal(verifyZones(d, '回合 ' + i), total);
    }
    assert.ok(d.over()); seen ||= d.stats[0].summoned.includes(master);
  }
  assert.ok(seen);
});
