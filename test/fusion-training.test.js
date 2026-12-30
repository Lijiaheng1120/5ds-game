'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, PLAY_DECKS, SKILLS } = require('../src/cards');
const { Duel } = require('../src/engine');
const AI = require('../src/ai');
const { verifyZones } = require('./zones');

const skill = 'fusion_training';
const trained = ['flameWingman', 'evilHero', 'vehicroid', 'cyberBlader', 'ojama'];
const poly = 'p24094653', dark = 'p94820406', bond = 'p37630732';
const avian = 'p21844576', burst = 'p58932615', spark = 'p20721928', clay = 'p84327329';
const wing = 'p35809262', evil = 'p22160245', giant = 'p61204971';
const twin = 'p74157028', cyber = 'p70095154';

function custom(ids, extra) {
  return { name: '自组融合', skill, main: ids.concat(PLAY_DECKS.yusei.main.slice(0, 20 - ids.length)), extra };
}
function game(deck, ctl = null) {
  const d = new Duel({ decks: [deck, PLAY_DECKS.flameWingman], controllers: [ctl, null], seed: 79 });
  d.phase = 'main'; d.turn = 2;
  return d;
}
function take(d, id, field = false) {
  const pl = d.P(0), c = pl.deck.find(x => x.id === id);
  assert.ok(c && d.removeFrom(pl.deck, c), id);
  if (field) assert.ok(d.place(0, c, 'atk', 'normal'));
  else pl.hand.push(c);
  return c;
}

test('融合特训只预装到五套 GX 预设，每套都能检索指定的一对卡并实际融合王牌', async () => {
  assert.equal(SKILLS[skill].name, '融合特训');
  assert.deepEqual(Object.keys(PLAY_DECKS).filter(k => PLAY_DECKS[k].skill === skill).sort(), [...trained].sort());
  for (const key of trained) {
    const deck = PLAY_DECKS[key], ace = deck.ace;
    const [missing, ...ready] = CARDS[ace].fusionMaterials;
    let choice;
    const d = game(deck, { choose(duel, p, req) {
      if (req.kind === 'fusionTraining') {
        assert.equal(p, 0);
        for (const o of req.options) {
          assert.equal(typeof o.value, 'number');
          assert.ok(pl.extra.includes(o.card));
          assert.ok(!o.card.def.fusionGroups && o.card.def.fusionMaterials.includes(o.material.id));
          assert.equal(o.material.def.kind, 'monster');
          assert.ok(pl.deck.includes(o.material) && pl.deck.includes(o.spell));
          assert.equal(o.spell.id, o.card.def.darkOnly ? dark : poly);
        }
        choice = req.options.find(o => o.card.id === ace && o.material.id === missing);
        assert.ok(choice, key);
        return [choice.value];
      }
      if (req.kind === 'fusion') return [req.options.find(o => o.card.id === ace).value];
      return req.optional ? [] : req.options.slice(0, req.min).map(o => o.value);
    } });
    const pl = d.P(0), total = verifyZones(d);
    for (const id of ready) take(d, id);
    const extra = [...pl.extra], n = pl.deck.length;
    const shuffle = d.shuffle;
    let shuffled = false;
    d.shuffle = function (cards) {
      if (cards === pl.deck && cards.length === n - 2) shuffled = true;
      return shuffle.call(this, cards);
    };
    assert.ok(d.canUseSkill(0), key);
    assert.ok((await d.useSkill(0)).ok, key);
    assert.ok(choice && shuffled && pl.skillUsed, key);
    assert.ok(d.logs.some(line => [choice.card, choice.material, choice.spell].every(c => line.includes(c.def.name))));
    assert.deepEqual(pl.extra, extra);
    assert.equal(pl.deck.length, n - 2);
    assert.equal(pl.hand.length, ready.length + 2);
    assert.ok(pl.hand.includes(choice.spell) && pl.hand.includes(choice.material));
    assert.equal(verifyZones(d), total);
    assert.ok((await d.activateSpell(0, choice.spell.uid)).ok, key);
    assert.ok(pl.monsters.some(c => c?.id === ace), key);
    assert.equal(verifyZones(d), total);
  }
});

test('每方每局各一次，仅限自己的主要阶段，换回合也不能重复使用', async () => {
  const d = game(PLAY_DECKS.flameWingman);
  const pl = d.P(0), total = verifyZones(d);
  assert.equal((await d.useSkill(1)).ok, false);
  assert.ok((await d.enterBattle()).ok);
  assert.equal((await d.useSkill(0)).ok, false);
  assert.ok(!pl.skillUsed && !d.P(1).skillUsed);
  await d.endTurn();
  assert.ok((await d.useSkill(1)).ok);
  const opp = JSON.stringify(d.P(1));
  await d.endTurn();
  assert.ok((await d.useSkill(0)).ok);
  assert.equal(JSON.stringify(d.P(1)), opp);
  assert.equal((await d.useSkill(0)).ok, false);
  await d.endTurn();
  assert.equal(d.canUseSkill(1), false);
  await d.endTurn();
  assert.equal(d.canUseSkill(0), false);
  assert.equal(verifyZones(d), total);
});

test('融合特训只为本回合首次融合召唤的展示怪兽加攻，回合结束后恢复', async () => {
  const d = game(custom([avian, avian, burst, burst, poly, poly], [wing, wing]), AI);
  const pl = d.P(0);
  take(d, avian);
  assert.ok((await d.useSkill(0)).ok);
  const fuse = async () => {
    const spell = pl.hand.find(c => c.id === poly);
    assert.ok((await d.activateSpell(0, spell.uid)).ok);
  };
  await fuse();
  take(d, avian); take(d, burst); take(d, poly);
  await fuse();
  const [first, second] = d.allMonsters(0);
  assert.equal(d.atk(first), CARDS[wing].atk + 1000);
  assert.equal(d.atk(second), CARDS[wing].atk);
  await d.endTurn();
  assert.equal(d.atk(first), CARDS[wing].atk);
});

test('没有成对的卡组素材和魔法时不消耗技能，排除非 GX、泛用素材和非指定魔法', async () => {
  for (const [ids, extra, hand] of [
    [[avian, burst, poly], []],
    [['p46986414', 'p74677422', poly], ['p37818794', 'stardust']],
    [['p83104731', 'p17663375', poly], ['p12652643']],
    [['p12482652', 'p42941100', poly], ['p40391316']],
    [[avian, burst, poly], [evil]],
    [[avian, burst, dark], [wing]],
    [[cyber, bond], [twin]],
    [['p23893227', poly], [twin]],
    [[avian, burst, poly], [wing], [poly]],
    [[avian, burst, poly], [wing], [avian, burst]],
  ]) {
    const d = game(custom(ids, extra));
    for (const id of hand || []) take(d, id);
    const before = JSON.stringify(d.players);
    assert.equal(d.canUseSkill(0), false, ids.join(','));
    assert.equal((await d.useSkill(0)).ok, false);
    assert.equal(JSON.stringify(d.players), before);
  }
});

test('自组也能检索。手牌已有同名素材但缺融合时，仍从卡组取出另一份和融合', async () => {
  const d = game(custom([cyber, cyber, poly], [twin]));
  const first = take(d, cyber);
  assert.ok((await d.useSkill(0)).ok);
  const pl = d.P(0), spell = pl.hand.find(c => c.id === poly);
  assert.ok(pl.hand.includes(first) && pl.hand.some(c => c.id === cyber && c !== first));
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.ok(pl.monsters.some(c => c?.id === twin));
});

test('同名额外和重复素材不会生成重复选项；卡组抽空后不使用手牌或对手的卡', async () => {
  const d = game(custom([cyber, cyber, avian, burst, poly, poly, dark], [twin, twin, wing, evil, evil]));
  const pl = d.P(0), before = JSON.stringify(d.players);
  const opts = d.trainingOptions(0);
  assert.deepEqual(opts.map(o => [o.card.id, o.material.id, o.spell.id]).sort(), [
    [twin, cyber, poly], [wing, avian, poly], [wing, burst, poly], [evil, avian, dark], [evil, burst, dark],
  ].sort());
  assert.equal(new Set(opts.map(o => o.value)).size, opts.length);
  assert.equal(JSON.stringify(d.players), before);
  pl.hand.push(...pl.deck.splice(0));
  assert.deepEqual(d.trainingOptions(0), []);
  assert.equal((await d.useSkill(0)).ok, false);
  assert.equal(pl.skillUsed, false);
});

test('AI 优先补齐手牌或场上已有的组合，跳过不能立即融合的高攻目标和重复素材', async () => {
  for (const [target, spellId, field] of [[wing, poly, false], [evil, dark, true]]) {
    const d = game(custom([spark, clay, avian, avian, burst, poly, dark], [giant, target]), AI);
    take(d, avian, field);
    const total = verifyZones(d), pl = d.P(0);
    assert.ok((await d.useSkill(0)).ok);
    assert.ok(pl.hand.some(c => c.id === burst));
    const spell = pl.hand.find(c => c.id === spellId);
    assert.ok(spell && d.canActivateSpell(0, spell));
    assert.ok((await d.activateSpell(0, spell.uid)).ok);
    assert.ok(pl.monsters.some(c => c?.id === target));
    assert.equal(verifyZones(d), total);
  }
});
