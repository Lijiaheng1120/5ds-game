'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, THEME_DECKS, DECKS, PLAY_DECKS } = require('../src/cards');
const { Duel } = require('../src/engine');
const { validDeck } = require('../src/archive');
const { synchroRoutes, implemented, autoBuild } = require('../src/decklab');
const { retryDecks } = require('../src/report');
const { verifyZones } = require('./zones');
const { setup } = require('../src/tutorial');

test('主题卡池无重复卡号，新增卡及晋升卡均可直接使用', () => {
  const prior = new Map(require('../src/cardpool').POOL.map((c) => [c.id, c]));
  const added = require('../src/theme-pool');
  const counters = new Set([14558127, 83326048, 54693926, 55063751]);
  assert.ok(added.length >= 57);
  assert.equal(new Set(added.map((x) => x.pid)).size, added.length);
  for (const { id, pid, text } of added) {
    assert.ok(!prior.has(id) && id === 'p' + pid);
    assert.equal(CARDS[id].official, text);
    assert.equal(CARDS[id].batch, counters.has(pid) ? '2.3' : '2.2');
  }
  const cards = Object.values(CARDS);
  assert.equal(cards.filter((c) => c.batch === '2.2').length, 158);
  assert.deepEqual(new Set(cards.filter((c) => c.batch === '2.3').map((c) => c.pid)), counters);
  for (const c of cards.filter((x) => ['2.2', '2.3'].includes(x.batch))) {
    assert.ok(implemented(c) && c.text && c.short && !c.short.includes('未实现'), c.name);
    if (prior.has(c.id)) assert.ok(['partial', 'none'].includes(prior.get(c.id).impl));
  }
});

test('全部主题卡组合规且可复盘，每条推荐同调路线都能从该卡组取出对应实体并通过实战校验', () => {
  assert.equal(Object.keys(DECKS).length, 10);
  assert.ok(Object.keys(THEME_DECKS).length >= 20);
  for (const [key, deck] of Object.entries(THEME_DECKS)) {
    assert.equal(PLAY_DECKS[key], deck);
    assert.ok(validDeck(deck, true) && deck.plan && [...deck.main, ...deck.extra].includes(deck.ace), key);
    assert.equal(retryDecks({ myDeckKey: key, oppKey: 'blueEyes' })[0].name, deck.name);
    const d = new Duel({ decks: [deck, DECKS.jack], seed: 7 }), pl = d.P(0);
    d.turn = 1; d.phase = 'main'; pl.summonsLeft = 1;
    if (deck.skill === 'kings_presence') {
      const high = pl.deck.findIndex((x) => x.def.level >= 5 && !x.def.cannotNormal);
      assert.ok(high >= 0);
      pl.hand.push(pl.deck.splice(high, 1)[0]);
    }
    assert.ok(d.canUseSkill(0), key);
    pl.deck.push(...pl.hand.splice(0));
    for (const r of synchroRoutes(deck)) {
      const label = key + ' / ' + r.target.name;
      assert.ok(r.reachable, label);
      const sc = pl.extra.find((x) => x.id === r.target.id);
      for (const route of r.routes) {
        const uids = [route.tuner, ...route.nonTuners].map((m) => {
          const x = pl.deck.find((candidate) => candidate.id === m.id);
          assert.ok(x && d.removeFrom(pl.deck, x), label);
          d.place(0, x, 'atk', 'normal');
          return x.uid;
        });
        assert.ok(d.validMaterials(0, sc, uids), label);
        pl.deck.push(...d.allMonsters(0));
        pl.monsters.fill(null);
      }
    }
  }
});

const ctrl = { choose(d, p, r) {
  if (['chainResp', 'summonTrap', 'attackTrap'].includes(r.kind)) return [];
  return r.options.slice(0, r.min || 1).map((o) => o.value);
} };
async function game(key, mine, foe = {}, other = key) {
  const d = new Duel({ decks: [THEME_DECKS[key], THEME_DECKS[other]], seed: 21, controllers: [ctrl, ctrl],
    shuffle: false, setup: setup({ label: key, players: [mine, foe], turnBefore: 1 }) });
  await d.start();
  return d;
}
const effect = (d, id) => d.ignitions(0).find((x) => x.card.id === id);
async function ignite(d, id) {
  const a = effect(d, id);
  assert.ok(a, CARDS[id].name);
  const n = verifyZones(d);
  assert.ok((await d.ignite(0, a.card.uid, a.key)).ok);
  assert.equal(verifyZones(d), n);
}
test('军刀必须先占两个表侧怪兽区，佛洛托尔才可从手牌登场，再复活低星军刀', async () => {
  const boss = 'p51808422';
  const d = await game('xSaber', { monsters:['p5998840'], hand:[boss, 'p31383545'], gy:['p90508760'] });
  assert.ok(!effect(d, boss));
  assert.ok(!d.canNormalSummon(0, d.P(0).hand[0]));
  await d.normalSummon(0, d.P(0).hand[1].uid);
  await ignite(d, boss);
  await ignite(d, boss);
  assert.ok(d.synchroOptions(0).some((x) => x.sc.id === 'p52352005'));
  assert.ok(!effect(d, boss));
});

test('变形斗士手机只翻开骰子指定的张数，防守表示时不提供起动选项', async () => {
  const phone = 'p93542102';
  const d = await game('morphtronic', { monsters:[phone], deckTop:'p55119278' });
  // 教学设置在第二回合会抽卡，将目标复位到顶端。
  d.P(0).deck.unshift(d.P(0).hand.pop());
  d.rand = () => 0;
  const c = d.allMonsters(0)[0];
  c.pos = 'def'; assert.ok(!effect(d, phone));
  c.pos = 'atk'; await ignite(d, phone);
  assert.ok(d.allMonsters(0).some((m) => m.id === 'p55119278'));
  assert.ok(!effect(d, phone));
});

test('不死族同调需要指定调整，马头鬼不能只凭自己发动，生者之书同时处理双方墓地', async () => {
  const horse = 'p92826944', book = 'p2204140', carrier = 'p33420078';
  const d = await game('zombies', { monsters: ['p17259470'], gy: [horse], hand:[book] }, { gy: [carrier] });
  assert.ok(!effect(d, horse));
  assert.ok(d.canActivateSpell(0, d.P(0).hand[0]));
  const pl = d.P(0), x = pl.deck.find((c) => c.id === carrier);
  d.removeFrom(pl.deck, x); pl.gy.push(x);
  await ignite(d, horse);
  assert.equal(pl.banished[0].id, horse);
  assert.ok(d.synchroOptions(0).some((a) => a.sc.id === 'p5309481'));
  d.toGY(x);
  assert.ok((await d.activateSpell(0, pl.hand[0].uid)).ok);
  assert.equal(d.P(1).banished[0].id, carrier);
  assert.equal(d.controllerOf(x), 0);
  assert.equal(synchroRoutes({ main:['p17259470','nitro_synchron'], extra:['p5309481'] })[0].reachable, false);
});

test('哈迪斯在场时战斗破坏金字塔龟，不触发被战斗破坏的特召效果', async () => {
  const d = await game('zombies', { monsters:[{ id:'p5309481', extra:true }] }, { monsters:['p77044671'] });
  await d.enterBattle();
  const result = await d.attack(0, d.allMonsters(0)[0].uid, d.allMonsters(1)[0].uid);
  assert.ok(result.ok);
  assert.equal(d.allMonsters(1).length, 0);
});

test('奥丁自动构筑优先满足凡娜迪丝限制，极神被破坏后在结束阶段消耗正确的调整', async () => {
  const odin = 'p93483212', vanadis = 'p61777313';
  const deck = autoBuild(odin);
  const route = synchroRoutes(deck)[0];
  assert.ok(route.reachable && route.routes.every((r) => r.tuner.id === vanadis && r.nonTuners.every((c) => c.arch === 'Nordic')));
  const d = await game('nordic', { monsters: [{ id: odin, extra: true }], gy: [vanadis] });
  const n = verifyZones(d), boss = d.allMonsters(0)[0], cards = d.P(0).hand.length;
  await d.kill(boss, '被战斗破坏');
  await d.endTurn();
  assert.equal(d.controllerOf(boss), 0);
  assert.equal(d.P(0).banished[0].id, vanadis);
  assert.equal(d.P(0).hand.length, cards + 1);
  assert.equal(verifyZones(d), n);
});

test('魔轰神吉娃必须丢弃其他魔轰神，丢弃刻耳柏拉尔能让两只怪兽一起登场', async () => {
  const chawa = 'p29905795', cerb = 'p82888408';
  const d = await game('fabled', { hand:[chawa, cerb] });
  await ignite(d, chawa);
  assert.deepEqual(d.allMonsters(0).map((c) => c.id).sort(), [chawa, cerb].sort());
  const x = await game('fabled', { hand:[chawa], deckTop:'p55144522' });
  assert.ok(!effect(x, chawa));
});

test('只剩一个空位时先结算吉娃，作为代价丢弃的刻耳柏拉尔留在墓地', async () => {
  const chawa = 'p29905795', cerb = 'p82888408';
  const d = await game('fabled', { hand: [chawa, cerb], monsters: Array(3).fill('p55277252').concat('p24040093') });
  await ignite(d, chawa);
  assert.ok(d.allMonsters(0).some((c) => c.id === chawa));
  assert.ok(d.P(0).gy.some((c) => c.id === cerb));
});
