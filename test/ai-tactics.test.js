'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PLAY_DECKS } = require('../src/cards');
const { Duel } = require('../src/engine');
const AI = require('../src/ai');
const { verifyZones } = require('./zones');

const end = 'p1546123', twin = 'p74157028', cyber = 'p70095154', core = 'p23893227', copy = 'p63995093';
const dragoon = 'p37818794', dm = 'p46986414', red = 'p74677422', metal = 'p88264978', white = 'p89631139';
const poly = 'p24094653', ref = 'p6172122', bond = 'p37630732', pot = 'p55144522', baronne = 'p84815190';
const deck = {
  name: '战术检验', skill: 'security', extra: [dragoon, baronne, end, twin],
  main: [dm, red, red, white, white, metal, 'red_resonator', 'mirror_force', 'threatening_roar',
    'defense_draw', pot, ref, poly, 'p14558127', cyber, cyber, cyber, core, copy, bond, 'quillbolt'],
};
function game(mine = deck) {
  const d = new Duel({ decks: [mine, deck], seed: 19, controllers: [AI, AI], shuffle: false });
  d.turn = 2; d.phase = 'main';
  for (const pl of d.players) pl.skillUsed = true;
  return d;
}
function put(d, p, id, area = 'hand') {
  const pl = d.P(p), src = pl.extra.some(c => c.id === id) ? pl.extra : pl.deck;
  const c = src.find(x => x.id === id);
  assert.ok(c && d.removeFrom(src, c), id);
  if (area === 'atk' || area === 'def') assert.ok(d.place(p, c, area, 'special'));
  else if (area === 'st') { pl.st[d.freeZone(p, 'st')] = c; c.setTurn = 1; }
  else pl[area].push(c);
  return c;
}
async function cast(d, id) {
  const c = put(d, 0, id);
  assert.ok((await d.activateSpell(0, c.uid)).ok);
}
test('600 攻直接攻击会致命时用陷阱，非致命时可保留', async () => {
  for (const id of ['mirror_force', 'defense_draw', 'threatening_roar']) for (const lp of [500, 600, 601]) {
    const d = game(), a = put(d, 0, 'red_resonator', 'atk'), trap = put(d, 1, id, 'st');
    d.P(1).lp = lp;
    await d.enterBattle();
    assert.ok((await d.attack(0, a.uid, 'direct')).ok);
    assert.equal(d.winner, null);
    assert.equal(d.P(1).lp, lp <= 600 ? lp : 1);
    assert.equal(d.P(1).gy.includes(trap), lp <= 600);
  }
});
test('龙骑兵融合优先两只通常怪兽，手牌换序不改变可破坏次数', async () => {
  for (const order of [[metal, red], [red, metal]]) {
    const d = game(), n = verifyZones(d);
    for (const id of [dm, ...order]) put(d, 0, id);
    put(d, 1, white, 'atk'); put(d, 1, 'red_resonator', 'atk');
    await cast(d, poly);
    const [boss] = d.allMonsters(0);
    assert.equal(boss.id, dragoon);
    assert.equal(boss.fusionNormals, 2);
    assert.deepEqual(d.P(0).hand.map(c => c.id), [metal]);
    for (let i = 0; i < 2; i++) assert.ok((await d.ignite(0, boss.uid, 'g:ign:0')).ok);
    assert.equal(d.P(1).lp, 4400);
    assert.equal(verifyZones(d), n);
  }
});
test('融合素材同名时优先卡组并保留可攻击的场上怪兽', async () => {
  const d = game(), body = put(d, 0, red, 'atk');
  d.turn++;
  await cast(d, ref);
  assert.ok(d.zoneOf(body));
  assert.ok(d.allMonsters(0).some(c => c.id === dragoon));
  const c = game();
  const onField = put(c, 0, cyber, 'atk');
  put(c, 0, cyber); put(c, 0, cyber);
  c.P(1).lp = 7700;
  await cast(c, poly);
  assert.ok(c.zoneOf(onField));
  assert.ok(c.allMonsters(0).some(m => m.id === twin));
  await AI.greedyBattle(c, 0);
  assert.equal(c.winner, 0);
});
async function cyberBoard() {
  const d = game(PLAY_DECKS.cyberEnd);
  const nucleus = put(d, 0, core);
  assert.ok((await d.normalSummon(0, nucleus.uid)).ok);
  await cast(d, copy);
  assert.deepEqual(d.faceUpMonsters(0).map(c => c.id), [core, cyber, cyber]);
  assert.deepEqual(new Set(d.fusionOptions(0, bond).map(x => x.sc.id)), new Set([end, twin]));
  return d;
}
test('电子龙核＋复制术后，终极龙贯通斩杀时优先于双头龙', async () => {
  const d = await cyberBoard(), n = verifyZones(d);
  for (const id of [white, white]) put(d, 1, id, 'def');
  d.P(1).lp = 5500;
  await cast(d, bond);
  const [boss] = d.faceUpMonsters(0);
  assert.equal(boss.id, end);
  assert.equal(d.atk(boss), 8000);
  assert.equal(d.P(1).lp, 5500);
  assert.equal(d.P(0).bondDamage, 4000);
  assert.equal(verifyZones(d), n);
  await AI.hardBattle(d, 0);
  assert.equal(d.winner, 0);
});
test('力量焊接的反伤足以败北，双头龙能保命时不选终极龙', async () => {
  const d = await cyberBoard();
  d.P(0).lp = 4000;
  d.P(1).lp = 16000;
  await cast(d, bond);
  assert.ok(d.allMonsters(0).some(c => c.id === twin));
  await d.endTurn();
  assert.equal(d.P(0).lp, 1200);
  assert.equal(d.winner, null);
});
test('两条路线都能获胜时，优先一次攻击，反伤有致命风险时保留退路', async () => {
  for (const [lp, choice] of [[8000, end], [4000, twin]]) {
    const d = await cyberBoard();
    d.P(0).lp = lp;
    await cast(d, bond);
    const boss = d.faceUpMonsters(0).find(c => c.summonKind === 'fusion');
    assert.equal(boss.id, choice);
    await AI.hardBattle(d, 0);
    assert.equal(d.winner, 0);
    assert.equal(boss.attacks, choice === end ? 1 : 2);
  }
});
test('普通融合对付 3000 攻的威胁时选择可突破的终极龙', async () => {
  const d = await cyberBoard(), target = put(d, 1, white, 'atk');
  await cast(d, poly);
  assert.equal(d.faceUpMonsters(0)[0].id, end);
  await AI.greedyBattle(d, 0);
  assert.ok(d.P(1).gy.includes(target));
  assert.equal(d.P(1).lp, 7000);
});
test('融合试算不读取对方手牌、盖卡和里侧怪兽身份，也不会提前造成伤害', async () => {
  for (const [hidden, trap, hand] of [[white, 'mirror_force', 'p14558127'], ['red_resonator', 'defense_draw', red]]) {
    const d = await cyberBoard(), n = verifyZones(d);
    const set = put(d, 1, hidden, 'def'); set.faceUp = false;
    put(d, 1, trap, 'st'); put(d, 1, hand);
    await cast(d, poly);
    assert.ok(d.allMonsters(0).some(m => m.id === twin));
    assert.equal(set.faceUp, false);
    assert.equal(d.P(1).lp, 8000);
    assert.equal(d.stats[0].kills, 0);
    assert.equal(verifyZones(d), n);
  }
});
test('可见的无效效果还没用时先试探，留真红眼结合继续展开', async () => {
  for (const mode of ['greedyMain', 'hardMain']) {
    const d = game(), counter = put(d, 1, baronne, 'atk');
    const key = put(d, 0, ref), bait = put(d, 0, pot);
    await AI[mode](d, 0);
    assert.ok(counter.used.n1 || d.P(1).gy.includes(counter));
    assert.ok(d.P(0).gy.indexOf(bait) >= 0 && d.P(0).gy.indexOf(bait) < d.P(0).gy.indexOf(key), mode);
    assert.ok(d.faceUpMonsters(0).some(c => c.id === dragoon), mode);
  }
  const spent = game(), counter = put(spent, 1, baronne, 'atk');
  counter.used.n1 = true;
  put(spent, 0, ref); put(spent, 0, pot);
  assert.equal(AI.openingAnswer(spent, 0), undefined);
});
test('支付弃牌代价保留唯一融合路线、手坑，复数弃牌优先送走其他牌', async () => {
  const d = game();
  for (const id of [poly, dm, red, 'p14558127', white, 'quillbolt']) put(d, 0, id);
  const opts = d.P(0).hand.map(card => ({ card, value: card.uid }));
  const picked = await AI.choose(d, 0, { kind: 'discardN', min: 2, max: 2, options: opts });
  assert.deepEqual(opts.filter(o => picked.includes(o.value)).map(o => o.card.id), [white, 'quillbolt']);
  assert.ok(await d.gPayCost(0, { discard: 2 }));
  assert.deepEqual(d.P(0).hand.map(c => c.id), [poly, dm, red, 'p14558127']);
  assert.ok((await d.activateSpell(0, d.P(0).hand[0].uid)).ok);
  assert.equal(d.faceUpMonsters(0)[0].id, dragoon);
});
test('连续弃两张时重新计算可替换素材，不把两条路线一起弃掉', async () => {
  const d = game();
  for (const id of [poly, dm, red, metal, 'p14558127']) put(d, 0, id);
  assert.ok(await d.gPayCost(0, { discard: 2 }));
  assert.ok(d.P(0).hand.some(c => c.id === poly));
  assert.deepEqual(d.fusionOptions(0, poly).map(o => o.sc.id), [dragoon]);
});
test('有立即致胜的攻击目标时不先打另一只高攻怪兽', async () => {
  for (const mode of ['greedyBattle', 'hardBattle']) {
    const d = game();
    put(d, 0, white, 'atk');
    const large = put(d, 1, red, 'atk'), small = put(d, 1, 'red_resonator', 'atk');
    d.P(1).lp = 2400;
    await AI[mode](d, 0);
    assert.equal(d.winner, 0, mode);
    assert.ok(d.zoneOf(large) && d.P(1).gy.includes(small));
  }
});
