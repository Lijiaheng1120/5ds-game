'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, DECKS, THEME_DECKS } = require('../src/cards');
const { Duel } = require('../src/engine');
const Lab = require('../src/decklab');
const { decks } = require('../src/gx-rivals');
const { verifyZones } = require('./zones');

const poly = 'p24094653', green = 'p12482652', yellow = 'p42941100', black = 'p79335209';
const drill = 'p91691605', dunk = 'p93431862', gym = 'p76763417', etoile = 'p11460577', skate = 'p97023549';
function game(key, ids, extra = decks[key].extra) {
  const ctl = { choose(d, p, req) {
    if (req.kind === 'chainResp') return [];
    if (req.kind === 'yesno') return [true];
    return req.options.slice(0, req.min || 1).map((o) => o.value);
  } };
  const deck = { ...decks[key], extra };
  const d = new Duel({ decks: [deck, DECKS.jack], controllers: [ctl,ctl], seed: 17 });
  d.turn = 2; d.phase = 'main';
  const pl = d.P(0), op = d.P(1), total = verifyZones(d, key);
  const hand = ids.map((id) => {
    const i = pl.deck.findIndex((x) => x.id === id);
    assert.ok(i >= 0, id);
    return pl.deck.splice(i, 1)[0];
  });
  pl.hand.push(...hand);
  const cast = async (c) => {
    assert.ok((await d.activateSpell(0, c.uid)).ok, c.def.name);
    assert.equal(verifyZones(d, key), total);
  };
  const enemy = (pos = 'atk') => {
    const i = op.deck.findIndex((c) => c.def.kind === 'monster');
    const x = op.deck.splice(i, 1)[0];
    assert.ok(d.place(1, x, pos, 'special')); return x;
  };
  const ignite = async (c) => {
    const a = d.ignitions(0).find((x) => x.card === c);
    assert.ok(a, c.def.name);
    assert.ok((await d.ignite(0, c.uid, a.key)).ok);
    assert.equal(verifyZones(d, key), total);
  };
  return { d, pl, op, hand, cast, enemy, ignite };
}

test('三位 GX 对手的角色别名、王牌、三张融合和稳定化路线均可用', () => {
  for (const [key, d] of Object.entries(decks)) {
    assert.deepEqual(THEME_DECKS[key], d);
    assert.match(d.aliases, /明日香|爱德|万丈目/);
    assert.ok(d.main.length >= 20 && d.main.length <= 24 && d.extra.includes(d.ace));
    assert.ok([...d.main, ...d.extra].every((id) => Lab.implemented(CARDS[id])));
    assert.equal(d.main.filter((id) => id === poly).length, 3);
    for (const deck of [d,Lab.stabilize(d)]) assert.ok(Lab.fusionRoutes(deck).every((r) => r.reachable));
  }
});

test('电子冰刀滑雪手按对方怪兽数切换战斗保护与攻击力，战士生还回收素材', async () => {
  const { d, pl, hand, cast, enemy } = game('cyberBlader', [etoile, skate, poly, 'p95281259']);
  await cast(hand[2]);
  const blade = pl.monsters[0], x = enemy();
  assert.equal(blade.id, decks.cyberBlader.ace);
  assert.equal(blade.summonKind, 'fusion');
  assert.ok(d.battleIndestructible(blade, x));
  enemy();
  assert.ok(!d.battleIndestructible(blade, x));
  assert.equal(d.atk(blade), 4200);
  await cast(hand[3]);
  assert.ok(pl.hand.includes(hand[0]));
});

test('电子体操员只破坏攻击表示，发动需丢弃手牌', async () => {
  const { d, pl, op, hand, enemy, ignite } = game('cyberBlader', [gym, skate]);
  const c = pl.hand.shift(); d.place(0, c, 'atk', 'normal');
  const def = enemy('def');
  assert.ok(!d.ignitions(0).some((x) => x.card === c));
  const atk = enemy();
  await ignite(c);
  assert.ok(pl.gy.includes(hand[1]) && op.gy.includes(atk) && op.monsters.includes(def));
});

test('命运英雄融合造成伤害，强化后可破坏对方卡并恢复攻击力', async () => {
  const { d, pl, op, hand, cast, enemy, ignite } = game('destinyHero', [drill, dunk, poly]);
  const before = op.lp;
  await cast(hand[2]);
  const boss = pl.monsters[0], target = enemy();
  assert.equal(before - op.lp, 1600);
  assert.ok(!d.ignitions(0).some((x) => x.card === boss));
  boss.tempAtk = 500;
  await ignite(boss);
  assert.ok(op.gy.includes(target));
  assert.equal(d.atk(boss), boss.def.atk);
});

test('绝命魔侠消耗手牌并从卡组送墓，按墓地的命运英雄张数提升攻击力', async () => {
  const { d, pl, hand, cast, ignite } = game('destinyHero', [drill, dunk, poly, dunk], ['p30757127']);
  await cast(hand[2]);
  const c = pl.monsters[0];
  await ignite(c);
  assert.equal(d.atk(c), c.def.atk + 800);
  assert.ok(!d.ignitions(0).some((x) => x.card === c));
});

test('扰乱王封锁空位，扰乱怪之乡交换双方原本攻守，离场时解除', async () => {
  const { d, pl, hand, cast, enemy, ignite } = game('ojama', [green, yellow, black, poly, 'p90011152', green]);
  const x = enemy();
  await cast(hand[3]); await cast(hand[4]);
  const boss = pl.monsters[0];
  assert.equal(boss.id, decks.ojama.ace);
  assert.equal(d.atk(boss), 3000); assert.equal(d.defv(boss), 0);
  assert.equal(d.atk(x), x.def.def);
  enemy();
  assert.equal(d.freeZone(1), -1);
  assert.equal(d.freeZone(1, 'st'), 0);
  await ignite(hand[4]);
  assert.equal(d.allMonsters(0).length, 2);
  d.toGY(boss); assert.equal(d.freeZone(1), 2);
  d.toGY(d.allMonsters(0)[0]); assert.equal(d.atk(x), x.def.atk);
});

test('扰乱怪蓝色被战斗破坏检索两张，红色通常召唤带出多只怪兽', async () => {
  const { d, pl } = game('ojama', ['p64627453','p37132349',green,black]);
  const c = pl.hand.shift(); pl.gy.push(c);
  await d.gTrig(c, 'battleDied');
  assert.equal(pl.hand.length, 5);
  const r = pl.hand.shift(); d.place(0, r, 'atk', 'normal');
  await d.summonFx(r, 'normal');
  assert.equal(d.allMonsters(0).length, 5);
});
