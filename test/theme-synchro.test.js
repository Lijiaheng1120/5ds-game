'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { THEME_DECKS: decks, CARDS, DECKS } = require('../src/cards');
const { Duel } = require('../src/engine');
const AI = require('../src/ai');
const { validDeck } = require('../src/archive');
const { synchroRoutes } = require('../src/decklab');
const { verifyZones } = require('./zones');

const shi = 'p29981921', united = 'p72345736', kage = 'p1498130', kageki = 'p2511717', kizan = 'p49721904';
const jd = 'p57774843', wolf = 'p58996430', jain = 'p96235275', lyla = 'p22624373', lumina = 'p95503687';
const raiden = 'p77558536', michael = 'p4779823', solar = 'p691925', charge = 'p94886282';
const beast = 'p19139516', goblin = 'p83135907', chimera = 'p56746202', storm = 'p48445393';
const scrapDragon = 'p76774528', twin = 'p50278554';
const keys = ['sixSamurai', 'lightsworn', 'scrap'];
function game(key) {
  const ctl = { choose(d, p, req) {
    if (req.kind === 'chainResp' || req.kind === 'summonTrap') return [];
    return req.options.slice(0, req.max || 1).map(o => o.value);
  } };
  const d = new Duel({ decks: [decks[key], DECKS.jack], controllers: [ctl, ctl], seed: 12 });
  d.turn = 2; d.phase = 'main';
  return d;
}
function take(d, id, area = 'hand', p = 0) {
  const pl = d.P(p), pile = CARDS[id].mtype === 'synchro' ? pl.extra : pl.deck;
  const c = pile.find(x => x.id === id) || Object.assign(pile[pile.length - 1], { id, def: CARDS[id] });
  assert.ok(d.removeFrom(pile, c));
  if (area === 'field') assert.ok(d.place(p, c, 'atk', 'special'));
  else if (area === 'st') pl.st[d.freeZone(p, 'st')] = c;
  else if (area === 'top') pl.deck.unshift(c);
  else pl[area].push(c);
  return c;
}
const action = (d, c) => d.ignitions(0).find(x => x.card === c);
async function use(d, c) {
  const ig = action(d, c); assert.ok(ig, c.def.name);
  assert.ok((await d.ignite(0, c.uid, ig.key)).ok);
}
async function play(d, id) {
  const c = take(d, id);
  assert.ok((await d.activateSpell(0, c.uid)).ok, c.def.name);
  return c;
}
test('三套同调时期预设合法，逐个验证 18 个额外卡位的实战召唤', async () => {
  for (const key of keys) {
    const deck = decks[key];
    assert.ok(validDeck(deck, true));
    assert.ok(deck.main.concat(deck.extra).includes(deck.ace));
    assert.equal(deck.extra.length, 6);
    assert.ok(deck.main.every(id => ['full', 'custom'].includes(CARDS[id].impl)));
    for (const { target, routes } of synchroRoutes(deck)) {
      assert.ok(routes.length, target.name);
      const d = game(key), count = verifyZones(d), pl = d.P(0);
      const x = pl.extra.find(c => c.id === target.id);
      const r = routes[0], ids = [r.tuner, ...r.nonTuners].map(c => take(d, c.id, 'field').uid);
      assert.ok((await d.synchroSummon(0, x.uid, ids)).ok, target.name);
      // 黑蔷薇龙发动同调召唤效果时会把自己也破坏。
      assert.deepEqual(d.stats[0].synchros, [target.id]);
      assert.equal(verifyZones(d), count);
    }
  }
});

test('凝聚力记录景清与影武者，机山特召加攻，紫炎以友军代破', async () => {
  const d = game('sixSamurai'), pl = d.P(0), u = await play(d, united);
  const a = take(d, kageki), b = take(d, kage), k = take(d, kizan);
  assert.ok(!action(d, u) && !action(d, k));
  assert.ok((await d.normalSummon(0, a.uid)).ok);
  assert.equal(d.atk(a), 1700); assert.equal(u.bushido, 2);
  await use(d, k);
  assert.equal(d.atk(k), 2100); assert.equal(u.bushido, 2);
  await use(d, u);
  assert.ok(pl.gy.includes(u) && pl.hand.length === 2);
  const x = pl.extra.find(c => c.id === shi);
  assert.ok((await d.synchroSummon(0, x.uid, [a.uid, b.uid])).ok);
  await d.kill(x, '战斗破坏');
  assert.ok(d.zoneOf(x) && pl.gy.includes(k));
});

test('紫炎拒绝非战士调整，能在连锁中无效对方一次魔陷', async () => {
  const d = game('sixSamurai'), a = take(d, kageki, 'field'), t = take(d, 'red_resonator', 'field');
  const x = d.P(0).extra.find(c => c.id === shi);
  assert.ok(!d.validMaterials(0, x, [a.uid, t.uid]));
  const sc = take(d, shi, 'field');
  d.controllers[0] = AI;
  let resolved = 0;
  for (let i = 0; i < 2; i++) {
    const c = take(d, 'p12580477', 'st', 1); c.faceUp = true;
    await d.chainRun({ card: c, p: 1, name: c.def.name, kind: 'spell', acts: [{ a: 'destroyAll' }], resolve: () => { resolved++; } });
  }
  assert.equal(resolved, 1); assert.ok(sc.used.n0);
});

test('裁决之龙按不同名光道怪兽计数，付 1000 LP 后清空双方其他卡', async () => {
  const d = game('lightsworn'), c = take(d, jd);
  for (const id of [jain, jain, lyla, lumina, jd, solar]) take(d, id, 'gy');
  assert.ok(!action(d, c) && !d.canNormalSummon(0, c));
  take(d, raiden, 'gy'); await use(d, c);
  const ally = take(d, lumina, 'field'), other = take(d, 'red_resonator', 'field', 1), set = take(d, 'mirror_force', 'st', 1);
  await use(d, c);
  assert.equal(d.P(0).lp, 7000);
  assert.ok(d.zoneOf(c) && [ally, other, set].every(x => d.P(x.owner).gy.includes(x)));
});

test('太阳能转换丢弃沃尔夫只堆墓，抽二后从卡组送墓的另一张才会特召', async () => {
  const d = game('lightsworn'), p = d.P(0), held = take(d, wolf), sent = take(d, wolf, 'top');
  take(d, jain, 'top'); take(d, lyla, 'top');
  await play(d, solar);
  assert.equal(p.hand.length, 2);
  assert.ok(p.gy.includes(held) && d.zoneOf(sent));
  assert.ok(!d.gMatch(take(d, jd), { arch: 'Lightsworn' }));
});

test('光之援军代价、莱丁效果和结束阶段的堆墓都能正确触发光道兽', async () => {
  for (const method of ['cost', 'effect', 'end']) {
    const d = game('lightsworn'), w = take(d, wolf, 'top'), r = take(d, raiden, 'field');
    assert.ok(!d.canNormalSummon(0, w));
    if (method === 'cost') await play(d, charge);
    if (method === 'effect') { await use(d, r); assert.equal(d.atk(r), r.def.atk + 200); }
    if (method === 'end') await d.endTurn();
    assert.ok(d.zoneOf(w), method);
  }
});

test('麦可尔被破坏后回收墓地光道，裁决之龙不计入', async () => {
  const d = game('lightsworn'), c = take(d, michael, 'field'), p = d.P(0);
  const normal = take(d, raiden, 'gy'), dragon = take(d, jd, 'gy'), other = take(d, michael, 'gy');
  await d.kill(c, '被效果破坏');
  assert.ok(p.deck.includes(normal) && p.extra.includes(other) && p.gy.includes(dragon));
  assert.equal(p.lp, 8600);
});

test('废铁骤雨送墓并回收客迈拉，通常召唤复活野兽，只可同调废铁', async () => {
  const d = game('scrap'), beastCard = take(d, beast, 'field'), pl = d.P(0), total = verifyZones(d);
  await play(d, storm);
  const c = pl.hand.find(x => x.id === chimera);
  assert.ok(c && pl.gy.includes(beastCard));
  assert.ok((await d.normalSummon(0, c.uid)).ok && d.zoneOf(beastCard));
  const combos = id => d.synchroCombos(0, pl.extra.find(x => x.id === id));
  assert.ok(!combos('stardust').length && combos(scrapDragon).length);
  assert.equal(verifyZones(d), total);
});

test('废铁双头龙破坏己方卡，返回对方两张并触发废铁调整回收', async () => {
  const d = game('scrap'), target = take(d, goblin, 'field'), c = take(d, twin, 'field'), ch = take(d, chimera, 'gy');
  const a = take(d, 'red_resonator', 'field', 1), b = take(d, 'mirror_force', 'st', 1);
  await use(d, c);
  assert.ok(d.P(0).gy.includes(target) && d.P(0).hand.includes(ch));
  assert.ok(d.P(1).hand.includes(a) && d.P(1).hand.includes(b));
});

test('历史预设对战，逐回合核验卡片实例并正常结算', async () => {
  for (const key of keys) {
    const d = new Duel({ decks: [decks[key], DECKS.yusei], seed: 16, first: 1, controllers: [AI, AI] });
    const n = verifyZones(d); await d.start();
    while (!d.over() && d.turn < 80) {
      await AI.takeTurn(d, d.current, 'greedy');
      assert.equal(verifyZones(d), n);
    }
    assert.ok(d.over(), key);
  }
});
