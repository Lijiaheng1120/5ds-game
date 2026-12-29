'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, DECKS } = require('../src/cards');
const { Duel } = require('../src/engine');
const Lab = require('../src/decklab');
const added = Object.values(CARDS).filter((c) => c.synRule);
const cardId = (key) => added.find((c) => c.synRule === key)?.id || key;

function game() {
  const ctl = { choose(d, p, req) {
    if (req.kind === 'chainResp' || req.kind === 'summonTrap') return [];
    return req.options.slice(0, req.max || 1).map((o) => o.value);
  } };
  const d = new Duel({ decks: [DECKS.yusei, DECKS.jack], seed: 123, controllers: [ctl, ctl] });
  d.turn = 2; d.phase = 'main';
  return d;
}
function give(d, p, key, area = 'field', pos = 'atk', kind = 'special') {
  const pl = d.P(p), id = cardId(key), c = Object.assign(pl.deck.pop(), { id, def: CARDS[id] });
  assert.ok(c.def, id);
  if (area === 'field') assert.ok(d.place(p, c, pos, kind));
  else if (area === 'st') { pl.st[d.freeZone(p, 'st')] = c; c.setTurn = 0; }
  else pl[area].push(c);
  return c;
}
async function summon(d, key, mats) {
  const c = give(d, 0, key, 'extra');
  const result = await d.synchroSummon(0, c.uid, mats.map((m) => m.uid));
  assert.ok(result.ok, c.id + ' ' + result.err);
  return c;
}
const can = (d, c) => d.ignitions(0).find((x) => x.card === c && x.key === 'g:synchro');
async function use(d, c) {
  const ig = can(d, c);
  assert.ok(ig, c.def.name);
  assert.ok((await d.ignite(0, c.uid, ig.key)).ok);
}
async function attack(d, a, t) {
  d.phase = 'battle';
  assert.ok((await d.attack(0, a.uid, t?.uid || 'direct')).ok, a.def.name);
}

test('新同调逐只按实验室牌表实际同调召唤，保留资料文本和独立规则说明', async () => {
  assert.equal(added.length, 40);
  for (const c of added) {
    assert.equal(c.impl, 'custom');
    assert.deepEqual(c.notes, []);
    assert.ok(c.official && c.text.includes(c.short));
    const deck = Lab.autoBuild(c.id);
    const d = new Duel({ decks: [deck, DECKS.jack], seed: 10, shuffle: false });
    await d.start();
    const p = d.P(0), route = Lab.synchroRoutes(deck)[0].routes[0];
    const mats = [route.tuner, ...route.nonTuners].map((m) => {
      const source = p.hand.some((x) => x.id === m.id) ? p.hand : p.deck;
      const x = source.find((t) => t.id === m.id);
      assert.ok(x && d.removeFrom(source, x) && d.place(0, x, 'atk', 'normal'), m.name);
      return x;
    });
    const sc = p.extra.find((x) => x.id === c.id);
    assert.ok((await d.synchroSummon(0, sc.uid, mats.map((x) => x.uid))).ok, c.name);
    assert.deepEqual(d.stats[0].synchros, [c.id]);
    const cards = ['deck', 'extra', 'gy', 'banished', 'hand', 'monsters', 'st'].flatMap((k) => p[k]).filter(Boolean);
    assert.equal(cards.length, deck.main.length + deck.extra.length, c.name);
    assert.equal(new Set(cards.map((x) => x.uid)).size, cards.length, c.name);
  }
});

test('三叉龙需要至少两只非调整，除外手牌、盖卡、墓地各一张，不误送墓', async () => {
  const d = game();
  const hand = give(d, 1, 'mst', 'hand'), st = give(d, 1, 'mst', 'st'), gy = give(d, 1, 'mst', 'gy');
  const tuner = give(d, 0, 'junk_synchron'), six = give(d, 0, 'junk_gardna');
  const sc = give(d, 0, 'trishula', 'extra');
  assert.equal(d.validMaterials(0, sc, [tuner.uid, six.uid]), null);
  const four = give(d, 0, 'max_warrior'), two = give(d, 0, 'speed_warrior');
  assert.ok((await d.synchroSummon(0, sc.uid, [tuner, four, two].map((c) => c.uid))).ok);
  assert.deepEqual(d.P(1).banished, [hand, st, gy]);
  assert.ok(d.zoneOf(six) && !d.zoneOf(st));
});

test('图书馆员双方各自抽卡且不响应自身，充能战士的抽卡同名每回合一次', async () => {
  const d = game();
  const sync = (name) => summon(d, name, [give(d, 0, 'p49633574'), give(d, 0, name === 'charge' ? 'max_warrior' : 'p56410040')]);
  await sync('librarian');
  assert.equal(d.P(0).hand.length, 0);
  give(d, 1, 'librarian');
  await sync('charge');
  assert.deepEqual(d.players.map((p) => p.hand.length), [2, 1]);
  await sync('charge');
  assert.deepEqual(d.players.map((p) => p.hand.length), [3, 2]);
});

test('充能战士可逐只攻击特召怪兽，不得重复、补直接攻击或转攻通常召唤怪兽', async () => {
  const d = game(), c = give(d, 0, 'charge');
  const a = give(d, 1, 'speed_warrior'), b = give(d, 1, 'speed_warrior');
  const normal = give(d, 1, 'max_warrior', 'field', 'atk', 'normal');
  await attack(d, c, a);
  assert.deepEqual(d.attackTargets(0, c), [b.uid]);
  await attack(d, c, b);
  assert.ok(!d.canAttack(0, c));
  assert.ok(d.zoneOf(normal));
  d.toGY(normal);
  assert.deepEqual(d.attackTargets(0, c), []);
});

test('废品破坏神严格要求废品同调士，并按非调整数量破坏。军刀迅雷只破坏魔陷', async () => {
  const d = game(), enemies = [give(d, 1, 'max_warrior'), give(d, 1, 'mst', 'st'), give(d, 1, 'mst', 'st')];
  const wrong = give(d, 0, 'dark_resonator'), a = give(d, 0, 'speed_warrior'), b = give(d, 0, 'p56410040');
  const sc = give(d, 0, 'junk', 'extra');
  assert.equal(d.validMaterials(0, sc, [wrong.uid, a.uid, b.uid]), null);
  const right = give(d, 0, 'junk_synchron');
  assert.ok((await d.synchroSummon(0, sc.uid, [right.uid, a.uid, b.uid])).ok);
  assert.deepEqual(d.P(1).gy, enemies.slice(0, 2));
  const mon = give(d, 1, 'max_warrior');
  await summon(d, 'hyunlei', [wrong, give(d, 0, 'p42737833')]);
  assert.deepEqual(d.P(1).gy, enemies);
  assert.ok(d.zoneOf(mon));
});

test('废品狂战鬼支付除外代价，直接破坏守备怪兽。星尘冲锋战士从墓地复活废品', async () => {
  const d = game(), c = give(d, 0, 'berserker'), gy = give(d, 0, 'junk_synchron', 'gy');
  const t = give(d, 1, 'max_warrior', 'field', 'def');
  await use(d, c);
  assert.ok(d.P(0).banished.includes(gy));
  assert.equal(d.atk(t), t.def.atk - gy.def.atk);
  await attack(d, c, t);
  assert.equal(d.P(1).lp, 8000);
  assert.ok(d.P(1).gy.includes(t));
  const other = game(), tuner = give(other, 0, 'junk_synchron');
  const sc = await summon(other, 'assault', [tuner, give(other, 0, 'p56410040')]);
  assert.equal(other.controllerOf(tuner), 0);
  const enemy = give(other, 1, 'max_warrior', 'field', 'def');
  await attack(other, sc, enemy);
  assert.equal(other.P(1).lp, 8000 - sc.def.atk + enemy.def.def);
});

test('暗黑俯冲轰炸机解放自身也能结算，并限制另一张同名卡', async () => {
  const d = game(), a = give(d, 0, 'strike'), b = give(d, 0, 'strike');
  await use(d, a);
  assert.ok(d.P(0).gy.includes(a));
  assert.equal(d.P(1).lp, 6600);
  assert.equal(can(d, b), undefined);
  await d.endTurn(); await d.endTurn();
  assert.ok(can(d, b));
});

test('暗红恶魔限制同伴攻击，荣光右痕仅按实际破坏的特召效果怪兽烧血', async () => {
  const d = game(), hot = give(d, 0, 'hot'), mine = give(d, 0, 'max_warrior');
  const atk = give(d, 1, 'max_warrior'), def = give(d, 1, 'max_warrior', 'field', 'def');
  await use(d, hot);
  assert.ok(!d.zoneOf(atk) && !d.zoneOf(mine) && d.zoneOf(def));
  const ally = give(d, 0, 'max_warrior');
  d.phase = 'battle';
  assert.ok(d.canAttack(0, hot) && !d.canAttack(0, ally));
  const e = game(), red = give(e, 0, 'scarlight'), buddy = give(e, 0, 'mad_archfiend');
  const normal = give(e, 1, 'mad_archfiend', 'field', 'atk', 'normal'), immune = give(e, 1, 'hundred_eyes');
  give(e, 1, 'mad_archfiend');
  await use(e, red);
  assert.equal(e.P(1).lp, 7000);
  assert.ok(e.zoneOf(immune) && e.zoneOf(normal) && !e.zoneOf(buddy));
});

test('灼银之机龙支付除外调整代价，被效果破坏后取回。暗黑终结龙送墓不触发破坏', async () => {
  const d = game(), c = give(d, 0, 'vermillion', 'field', 'atk', 'synchro'), t = give(d, 1, 'max_warrior');
  assert.equal(can(d, c), undefined);
  const tuner = give(d, 0, 'junk_synchron', 'gy');
  await use(d, c);
  assert.ok(d.P(0).banished.includes(tuner) && d.P(1).gy.includes(t));
  await d.kill(c, '效果破坏');
  assert.ok(d.P(0).hand.includes(tuner));
  const end = give(d, 0, 'darkEnd'), wolf = give(d, 1, 'sirius');
  await use(d, end);
  assert.equal(d.atk(end), end.def.atk - 500);
  assert.equal(d.defv(end), end.def.def - 500);
  assert.ok(d.P(1).gy.includes(wolf));
});

test('强袭黑羽有黑羽素材才作为调整，雷切看其他黑羽数量，千鸟看己方墓地', async () => {
  const d = game(), wing = give(d, 0, 'p49003716'), mate = give(d, 0, 'p49003716');
  const rain = await summon(d, 'raikiri', [give(d, 0, 'junk_synchron'), wing]);
  assert.equal(rain.def.tuner, true);
  assert.equal(CARDS[rain.id].tuner, false);
  const foe = give(d, 1, 'max_warrior'), other = give(d, 1, 'max_warrior');
  await use(d, rain);
  assert.ok(!d.zoneOf(foe) && d.zoneOf(other));
  d.toGY(rain);
  assert.equal(rain.def.tuner, false);
  const bird = await summon(d, 'chidori', [give(d, 0, 'junk_synchron'), mate]);
  assert.equal(d.atk(bird), bird.def.atk + 900);
  await d.kill(bird, '效果破坏');
  assert.equal(d.controllerOf(rain), 0);
});

test('鬼岩城和迅足龙按素材计算攻守，巨兽龙持续读取朱罗纪墓地', async () => {
  const d = game(), castle = await summon(d, 'castle', [give(d, 0, 'junk_synchron'), give(d, 0, 'max_warrior'), give(d, 0, 'speed_warrior')]);
  assert.deepEqual([d.atk(castle), d.defv(castle)], [castle.def.atk + 400, castle.def.def + 400]);
  const one = give(d, 0, 'chain_resonator'), four = give(d, 0, 'p11012887');
  const dinosaur = await summon(d, 'velphito', [one, four]), power = one.def.atk + four.def.atk;
  assert.deepEqual([d.atk(dinosaur), d.defv(dinosaur)], [power, power]);
  const buff = give(d, 0, 'giganoto');
  assert.equal(d.atk(dinosaur), power + 200);
  d.toGY(buff);
  assert.equal(d.atk(dinosaur), power);
  await attack(d, dinosaur, give(d, 1, 'max_warrior', 'field', 'set'));
  assert.equal(d.P(1).lp, 8000);
});

test('霞鸟的归零与无效持续当回合，甲化铠的伤害屏障会到期', async () => {
  const d = game(), bird = give(d, 0, 'clausolas'), t = give(d, 1, 'gazer');
  give(d, 0, 'chain_resonator', 'gy');
  assert.equal(d.atk(t), t.def.atk + 200);
  await use(d, bird);
  assert.equal(d.atk(t), 0);
  assert.equal(t.negTurn, d.turn);
  const armor = await summon(d, 'inzektron', [give(d, 0, 'junk_synchron'), give(d, 0, 'p56410040')]);
  await d.kill(armor, '效果破坏');
  assert.ok(d.zoneOf(armor) && d.battleIndestructible(armor, t));
  assert.equal(await d.hurt(0, 500, '效果'), 0);
  await d.endTurn();
  assert.equal(d.atk(t), t.def.atk + 200);
  assert.equal(await d.hurt(0, 500, '效果'), 500);
  await d.kill(armor, '效果破坏');
  assert.ok(!d.zoneOf(armor));
});

test('甲化铠之外的免战破、战士保护与天蝇王的减伤和攻击限制', async () => {
  const d = game(), a = give(d, 0, 'beelzeus'), mine = give(d, 0, 'max_warrior');
  const t = give(d, 1, 'scarred'), buddy = give(d, 1, 'max_warrior');
  await use(d, a);
  assert.equal(d.atk(t), 0);
  assert.equal(d.P(0).lp, 8000 + t.def.atk);
  d.phase = 'battle';
  assert.deepEqual(d.attackTargets(0, a), [t.uid]);
  assert.ok(!d.canAttack(0, mine));
  await attack(d, a, t);
  assert.equal(d.P(1).lp, 8000 - a.def.atk / 2);
  assert.ok(d.zoneOf(t) && !d.battleIndestructible(t, a));
  assert.ok(d.zoneOf(buddy));
  await d.kill(a, '效果破坏');
  assert.ok(d.zoneOf(a));
});

test('炎狱魔神、链条龙与乌鲁贝鲁姆仅在真实战斗伤害后触发', async () => {
  const d = game(), fire = give(d, 0, 'uruquizas'), chain = give(d, 0, 'iron'), saber = give(d, 0, 'urbellum');
  give(d, 0, 'p53274132', 'gy');
  await use(d, chain);
  assert.equal(d.atk(chain), chain.def.atk + 200);
  const t = give(d, 1, 'max_warrior', 'field', 'def');
  await attack(d, fire, t);
  assert.equal(d.P(1).lp, 8000 - fire.def.atk + t.def.def);
  assert.equal(d.atk(fire), fire.def.atk + 300);
  const n = d.P(1).deck.length;
  await attack(d, chain);
  assert.equal(d.P(1).deck.length, n - 3);
  for (let i = 0; i < 4; i++) give(d, 1, 'mst', 'hand');
  await attack(d, saber);
  assert.equal(d.P(1).hand.length, 3);
  assert.equal(d.P(1).deck[0].id, 'mst');
});

test('战斗破坏的效果伤害与陆军元帅里侧抽卡分别按战果结算', async () => {
  for (const [id, burn] of [['mighty', 900], ['lightning', 600], ['marshal', 0]]) {
    const d = game(), c = give(d, 0, id), t = give(d, 1, 'max_warrior', 'field', 'set');
    give(d, 1, 'mst', 'hand'); give(d, 1, 'mst', 'hand');
    await attack(d, c, t);
    assert.equal(d.P(1).lp, 8000 - burn);
    assert.equal(d.P(0).hand.length, id === 'marshal' ? 1 : 0);
  }
});

test('魔轰神补至两张，水晶机巧只转特殊召唤的怪兽并在自身破坏时复活同系列', async () => {
  const d = game();
  await summon(d, 'ragin', [give(d, 0, 'p29905795'), give(d, 0, 'max_warrior')]);
  assert.equal(d.P(0).hand.length, 2);
  const spec = give(d, 1, 'max_warrior'), normal = give(d, 1, 'max_warrior', 'field', 'atk', 'normal');
  const tuner = give(d, 0, 'p20050865');
  const syn = await summon(d, 'ametrix', [tuner, give(d, 0, 'p56410040')]);
  assert.deepEqual([spec.pos, normal.pos], ['def', 'atk']);
  await d.kill(syn, '战斗破坏');
  assert.equal(d.controllerOf(tuner), 0);
});

test('血魔按盖放和准备阶段分别造成伤害，玄翼龙每回合只堆墓一次', async () => {
  const d = game(), dragon = give(d, 0, 'darkrage');
  give(d, 1, 'mefist');
  const st = give(d, 0, 'mst', 'hand');
  const n = d.P(0).deck.length;
  await d.setSpellTrap(0, st.uid);
  assert.equal(d.P(0).lp, 7700);
  assert.equal(d.atk(dragon), dragon.def.atk + 400);
  assert.equal(d.P(0).deck.length, n - 5);
  await d.gStandby(0);
  assert.equal(d.P(0).lp, 7100);
  assert.equal(d.P(0).deck.length, n - 5);
});

test('夜鸟浮城限制低星怪兽的出场回合，魔界斗士仅效果破坏时复活', async () => {
  const d = game(), body = give(d, 0, 'castle', 'gy'), t = give(d, 0, 'max_warrior');
  const fortress = await summon(d, 'cloudcastle', [give(d, 0, 'junk_synchron'), give(d, 0, 'junk_gardna')]);
  assert.equal(d.controllerOf(body), 0);
  d.phase = 'battle';
  assert.ok(!d.canAttack(0, t) && d.canAttack(0, body));
  d.toGY(fortress);
  assert.ok(d.canAttack(0, t));
  const balmung = give(d, 0, 'balmung');
  await d.kill(balmung, '效果破坏');
  assert.ok(d.allMonsters(0).some((x) => x.id === 'junk_synchron'));
});

test('熔岩回收两只再弹回，天狼王被破坏后降低攻击力，超念导体可将交战双方除外', async () => {
  const d = game(), dragon = give(d, 0, 'laval'), t = give(d, 1, 'sirius');
  give(d, 0, 'p52786469', 'gy');
  assert.equal(can(d, dragon), undefined);
  give(d, 0, 'p52786469', 'gy');
  await use(d, dragon);
  assert.ok(d.P(1).extra.includes(t) && !d.P(0).gy.length);
  const other = give(d, 1, 'sirius');
  await d.kill(other, '效果破坏');
  assert.equal(d.atk(dragon), Math.max(0, dragon.def.atk - 2400));
  const psy = give(d, 0, 'psy'), strong = give(d, 1, 'beelzeus', 'field', 'def');
  await attack(d, psy, strong);
  assert.ok(d.P(0).banished.includes(psy) && d.P(1).banished.includes(strong));
});

test('真红眼不死尸龙读取双方不死族并复活战斗破坏的对方怪兽', async () => {
  const d = game(), dragon = give(d, 0, 'zombie'), undead = give(d, 1, 'p32274490');
  assert.equal(d.atk(dragon), dragon.def.atk + 200);
  await attack(d, dragon, undead);
  assert.equal(d.controllerOf(undead), 0);
  assert.equal(undead.owner, 1);
  assert.equal(d.defv(dragon), dragon.def.def + 200);
});

test('守方反击造成的实际伤害同样触发炎狱魔神，受保护后的零伤害不触发', async () => {
  const d = game(), guardian = give(d, 1, 'uruquizas');
  await attack(d, give(d, 0, 'speed_warrior'), guardian);
  assert.equal(d.atk(guardian), guardian.def.atk + 300);
  d.noDmgTurn = { p: 0, turn: d.turn };
  await attack(d, give(d, 0, 'speed_warrior'), guardian);
  assert.equal(d.atk(guardian), guardian.def.atk + 300);
});

test('荣光右痕的红莲魔龙名称仅在场上或墓地有效，回到额外卡组后不保留', async () => {
  const d = game(), c = give(d, 0, 'scarlight'), match = () => d.gMatch(c, { arch: '红莲魔龙' });
  assert.equal(match(), true);
  d.toGY(c);
  assert.equal(match(), true);
  d.removeFrom(d.P(0).gy, c);
  d.P(0).extra.push(c);
  assert.equal(match(), false);
});
