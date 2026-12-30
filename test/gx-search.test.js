'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DECKS, CARDS } = require('../src/cards');
const { Duel } = require('../src/engine');
const AI = require('../src/ai');
const { searchBonus } = require('../src/theme-gx-fusion');
const { verifyZones } = require('./zones');

const poly = 'p24094653', dark = 'p94820406', bond = 'p37630732', sage = 'p26902560';
const stratos = 'p40044918', avian = 'p21844576', burst = 'p58932615', wing = 'p35809262', evil = 'p22160245';
const core = 'p23893227', cyber = 'p70095154', twin = 'p74157028', end = 'p1546123';
const golem = 'p83104731', frame = 'p1278431', wyvern = 'p17663375', ultimate = 'p12652643';
const malicious = 'p9411399';
function game(ids, extra) {
  const filler = Object.values(CARDS).filter((c) => c.mtype === 'normal' && c.level === 4 && !ids.includes(c.id));
  const main = ids.concat(filler.slice(0, 20 - ids.length).map((c) => c.id));
  const d = new Duel({ decks: [{ ...DECKS.yusei, main, extra }, DECKS.jack], controllers: [AI, AI], seed: 27 });
  d.turn = 2; d.phase = 'main';
  const pl = d.P(0), find = (id) => pl.deck.find((x) => x.id === id);
  function move(id, zone = 'hand') {
    const x = find(id);
    assert.ok(x && d.removeFrom(pl.deck, x));
    if (zone === 'field') assert.ok(d.place(0, x, 'atk', 'special'));
    else if (zone === 'st') pl.st[0] = x;
    else pl[zone].push(x);
    return x;
  }
  return { d, pl, find, move, bonus: (id) => searchBonus(d, 0, find(id)) };
}

test('大气人优先检索缺少的低攻融合素材，随后能真正发动融合', async () => {
  const { d, pl, move, bonus } = game([stratos, stratos, avian, avian, burst, poly], [wing, wing]);
  const hero = move(stratos), spell = move(poly);
  move(avian);
  assert.equal(bonus(stratos), 0);
  assert.equal(bonus(avian), 0);
  assert.ok(bonus(burst) > 1800 - CARDS[burst].atk);
  assert.ok((await d.normalSummon(0, hero.uid)).ok);
  assert.ok(pl.hand.some((x) => x.id === burst));
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.ok(pl.monsters.some((x) => x?.id === wing));
});

test('按融合魔法限制和当前额外卡组判断，暗黑结合与普通融合不能混用', () => {
  for (const [target, spell] of [[evil, poly], [wing, dark], [wing, bond]]) {
    const { move, bonus } = game([avian, burst, spell], [target]);
    move(avian); move(spell);
    assert.equal(bonus(burst), 0);
  }
  const { d, pl, move, bonus } = game([avian, burst, dark], [evil]);
  move(avian);
  const later = bonus(burst);
  move(dark, 'st');
  assert.ok(later > 0 && bonus(burst) > later);
  pl.redFusionTurn = d.turn;
  assert.equal(bonus(burst), 0);
  const hand = game([avian, burst, poly, sage, bond], [wing]);
  hand.move(avian); hand.move(burst);
  assert.ok(hand.bonus(poly) > 0 && hand.bonus(sage) > 0);
  assert.equal(hand.bonus(bond), 0);
  hand.move(poly);
  assert.equal(hand.bonus(sage), 0);
});

test('电子龙核仅在表侧场上替代本体，一张卡不能重复充当素材', () => {
  const { bonus, move } = game([cyber, core, core, bond], [twin]);
  move(bond); move(core);
  assert.equal(bonus(cyber), 0);
  const field = move(core, 'field');
  assert.ok(bonus(cyber) > 0);
  field.faceUp = false;
  assert.equal(bonus(cyber), 0);
  const triple = game([cyber, cyber, cyber, bond], [end]);
  triple.move(bond); triple.move(cyber);
  assert.equal(triple.bonus(cyber), 0);
  triple.move(cyber);
  assert.ok(triple.bonus(cyber) > 0);
});

test('究极巨人需要指定巨人和另两只古代机械，检索只读己方且不改变局面', () => {
  const { d, pl, move, find, bonus } = game([golem, frame, frame, wyvern, bond], [ultimate]);
  move(bond); move(wyvern, 'field');
  assert.equal(bonus(golem), 0);
  move(frame);
  const own = { turn: d.turn, P(p) { assert.equal(p, 0); return pl; } };
  const snapshot = JSON.stringify(pl);
  assert.ok(searchBonus(own, 0, find(golem)) > 0);
  assert.equal(bonus(frame), 0);
  assert.equal(JSON.stringify(pl), snapshot);
  move(golem);
  assert.equal(bonus(frame), 0);
  assert.equal(d.fusionOptions(0, bond)[0].sc.id, ultimate);
});

test('满场且素材全在手牌时不奖励检索，不给无关的额外卡组加分', () => {
  const { pl, move, bonus } = game([poly, avian, burst], [wing]);
  move(poly); move(avian);
  for (let i = 0; i < 5; i++) move(pl.deck.at(-1).id, 'field');
  assert.equal(bonus(burst), 0);
  const other = game([poly, avian, burst], ['stardust']);
  other.move(poly); other.move(avian);
  assert.equal(other.bonus(burst), 0);
});

test('邪虐魔侠仅可从墓地除外自己，连续特召同名副本，无目标或满场不能发动', async () => {
  const { d, pl, move } = game([malicious, malicious, malicious], []);
  const total = verifyZones(d);
  const action = () => d.ignitions(0).find((x) => x.card.id === malicious);
  const first = move(malicious, 'field');
  assert.equal(action(), undefined);
  d.toGY(first);
  for (let n = 1; n <= 2; n++) {
    const ig = action();
    assert.ok(ig && pl.gy.includes(ig.card));
    assert.ok((await d.ignite(0, ig.card.uid, ig.key)).ok);
    assert.equal(pl.banished.length, n);
    assert.equal(verifyZones(d), total);
    const summoned = pl.monsters.find(Boolean);
    assert.equal(summoned.id, malicious);
    d.toGY(summoned);
  }
  assert.equal(action(), undefined);
  const full = game([malicious, malicious], []);
  full.move(malicious, 'gy');
  for (let i = 0; i < 5; i++) full.move(full.pl.deck.at(-1).id, 'field');
  assert.ok(!full.d.ignitions(0).some((x) => x.card.id === malicious));
});
