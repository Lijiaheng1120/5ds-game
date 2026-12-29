'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, THEME_DECKS, DECKS } = require('../src/cards');
const { Duel } = require('../src/engine');
const { fusionRoutes } = require('../src/decklab');
const { verifyZones } = require('./zones');
const { decks: gx } = require('../src/theme-gx-fusion');
const red = 'p74677422', dm = 'p46986414', dragoon = 'p37818794', poly = 'p24094653', ref = 'p6172122';
const avian = 'p21844576', burst = 'p58932615', clay = 'p84327329', spark = 'p20721928';
const wing = 'p35809262', bond = 'p37630732', cyber = 'p70095154';
function game(key, preferred = '') {
  const ctl = { choose(d, p, req) {
    if (req.optional) return [];
    if (req.kind === 'fusion' && preferred) return [req.options.find(o => o.card.id === preferred).value];
    return req.options.slice(0, req.min).map(o => o.value);
  } };
  const d = new Duel({ decks: [THEME_DECKS[key], DECKS.jack], seed: 131, controllers: [ctl, ctl] });
  d.turn = 2; d.phase = 'main';
  return d;
}
function get(d, id, zone = 'hand', p = 0) {
  const pl = d.P(p), x = pl.deck.find(c => c.id === id);
  assert.ok(x && d.removeFrom(pl.deck, x), '缺少卡 ' + CARDS[id]?.name);
  if (zone === 'field') assert.ok(d.place(p, x, 'atk', 'special'));
  else pl[zone].push(x);
  return x;
}
async function cast(d, id) {
  const n = verifyZones(d);
  const x = d.P(0).hand.find(c => c.id === id) || get(d, id);
  assert.ok(d.canActivateSpell(0, x), x.def.name);
  assert.ok((await d.activateSpell(0, x.uid)).ok);
  assert.equal(verifyZones(d), n);
}
test('GX 八套融合构筑的全部额外卡有合法素材与融合魔法，不能当作同调怪兽', () => {
  assert.equal(Object.keys(gx).length, 8);
  for (const key of [...Object.keys(gx), 'redEyesFusion']) {
    const d = game(key), dk = THEME_DECKS[key];
    const routes = fusionRoutes(dk);
    assert.equal(routes.length, dk.extra.length);
    for (const r of routes) assert.ok(r.reachable, key + r.target.name);
    for (const sc of d.P(0).extra) assert.deepEqual(d.synchroCombos(0, sc), []);
    assert.ok(!d.synchroOptions(0).length);
  }
});
test('真红眼结合可以用卡组的指定素材，使用后本回合禁止召唤和特召，仍能盖放', async () => {
  const d = game('redEyesFusion', dragoon), pl = d.P(0);
  const stone = get(d, 'p66574418'), spell2 = get(d, ref);
  await cast(d, ref);
  const x = d.faceUpMonsters(0)[0];
  assert.equal(x.id, dragoon);
  assert.equal(x.fusionNormals, 2);
  assert.ok(x.asRedEyes);
  assert.deepEqual(pl.gy.map(x => x.id).sort(), [red, dm, ref].sort());
  assert.ok(!d.canActivateSpell(0, get(d, ref)));
  assert.ok(!d.canActivateSpell(0, get(d, poly)));
  assert.ok(!d.canNormalSummon(0, stone));
  assert.deepEqual(d.handActions(0, stone).map(x => x.key), ['set']);
  assert.ok((await d.normalSummon(0, stone.uid, { set: true })).ok);
  d.turn += 2;
  assert.ok(d.canActivateSpell(0, get(d, ref)));
  assert.ok(pl.gy.includes(spell2));
});
test('真红眼结合不能用其他龙族代替黑龙，普通融合可用手牌与场上的龙族效果怪兽', async () => {
  const d = game('redEyesFusion', dragoon), pl = d.P(0);
  for (let i = 0; i < 3; i++) get(d, red, 'gy');
  assert.ok(!d.canActivateSpell(0, get(d, ref)));
  const spell = get(d, poly);
  assert.ok(!d.canActivateSpell(0, spell));
  get(d, dm); get(d, 'p88264978', 'field');
  await cast(d, poly);
  const x = d.allMonsters(0)[0];
  assert.equal(x.id, dragoon); assert.equal(x.fusionNormals, 1);
  assert.ok(!x.asRedEyes);
  await d.gBounce(x);
  assert.ok(pl.extra.includes(x) && !pl.hand.includes(x));
  assert.ok(!x.fusionNormals);
});
test('已通常召唤的怪兽离场后也不能发动真红眼结合', async () => {
  const d = game('redEyesFusion'), stone = get(d, 'p66574418');
  assert.ok((await d.normalSummon(0, stone.uid)).ok);
  d.toGY(stone);
  assert.ok(!d.canActivateSpell(0, get(d, ref)));
});
test('融合贤者拿融合，火焰翼人可以继续当素材召唤闪耀光焰翼人并获得墓地加攻', async () => {
  const d = game('flameWingman');
  await cast(d, 'p26902560');
  assert.ok(d.P(0).hand.some(x => x.id === poly));
  get(d, avian); get(d, burst, 'field');
  await cast(d, poly);
  assert.equal(d.faceUpMonsters(0)[0].id, wing);
  get(d, spark); await cast(d, poly);
  const boss = d.faceUpMonsters(0)[0];
  assert.equal(boss.id, 'p25366484');
  assert.equal(d.atk(boss), boss.def.atk + 4 * 300);
});
test('火焰翼人战斗破坏成功后追加原攻伤害', async () => {
  const d = game('flameWingman');
  get(d, avian); get(d, burst); await cast(d, poly);
  const victim = get(d, 'red_resonator', 'field', 1);
  await d.enterBattle();
  assert.ok((await d.attack(0, d.allMonsters(0)[0].uid, victim.uid)).ok);
  assert.equal(d.P(1).lp, 8000 - CARDS[wing].atk);
});
test('暗黑结合才可召唤邪恶英雄，保护只限当回合对手效果', async () => {
  const d = game('evilHero');
  get(d, spark); get(d, clay);
  assert.deepEqual(d.fusionOptions(0, poly).map(x => x.sc.id), ['p61204971']);
  await cast(d, 'p94820406');
  const x = d.allMonsters(0)[0];
  assert.equal(x.id, 'p21947653');
  assert.ok(d.canTargetEffect(x, 0) && !d.canTargetEffect(x, 1));
  d.turn++; assert.ok(d.canTargetEffect(x, 1));
});
test('电子龙核仅在场上能替代电子龙，力量焊接使攻击翻倍，结束阶段支付对应伤害', async () => {
  const d = game('cyberEnd'), core = get(d, 'p23893227');
  get(d, cyber);
  assert.equal(d.fusionOptions(0, bond).length, 0);
  assert.ok((await d.normalSummon(0, core.uid)).ok);
  await cast(d, bond);
  const twin = d.allMonsters(0)[0];
  assert.equal(twin.id, 'p74157028');
  assert.equal(d.atk(twin), 5600);
  await d.endTurn();
  assert.equal(d.P(0).lp, 5200);
});
test('三体融合要求三个不同实体，古代机械究极巨人允许指定同系列素材', async () => {
  const d = game('ultimateGear');
  get(d, 'p83104731'); get(d, 'p56094445');
  assert.ok(!d.fusionOptions(0, bond).length);
  get(d, 'p56094445'); await cast(d, bond);
  assert.equal(d.atk(d.allMonsters(0)[0]), 8800);
  const r = game('vehicroid');
  for (const id of ['p44729197','p71218746','p99861526']) get(r, id);
  await cast(r, poly);
  assert.equal(r.allMonsters(0)[0].id, 'p36256625');
});
