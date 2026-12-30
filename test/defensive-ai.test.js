'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { Duel } = require('../src/engine');
const AI = require('../src/ai');
const { verifyZones } = require('./zones');

const ref = 'p6172122', boss = 'p37818794', magician = 'p46986414', red = 'p74677422';
const bribe = 'p77538567', judgment = 'p41420027', pit = 'p29401950', mirror = 'mirror_force';
const turtle = 'p55063751', warrior = 'p7572887', ruler = 'p54693926', bolt = 'p12580477', pot = 'p55144522';
const stages = ['greedy', 'hard'];
const deck = {
  name: '对策测试', skill: 'security', extra: [boss, 'p29981921', 'p84815190'],
  main: [red, red, magician, ref, bribe, judgment, pit, mirror, turtle, warrior, ruler, bolt, pot,
    'fissure', 'threatening_roar', 'p89631139', 'red_resonator', 'p24094653', 'defense_draw', 'p70781052',
    'p83326048', 'p14558127'],
};
function game() {
  const d = new Duel({ decks: [deck, deck], seed: 19, controllers: [AI, AI], shuffle: false });
  d.turn = 2; d.phase = 'main';
  for (const pl of d.players) pl.skillUsed = true;
  return d;
}
function put(d, p, id, area = 'hand') {
  const pl = d.P(p), src = pl.extra.some(c => c.id === id) ? pl.extra : pl.deck;
  const card = src.find(c => c.id === id);
  assert.ok(card && d.removeFrom(src, card), id);
  if (area === 'field') {
    assert.ok(d.place(p, card, 'atk', card.def.mtype === 'effect' || card.def.mtype === 'normal' ? 'special' : card.def.mtype));
    if (card.id === boss) card.fusionNormals = 2;
  } else if (area === 'st') {
    pl.st[d.freeZone(p, 'st')] = card;
    card.setTurn = 1;
  } else pl[area].push(card);
  return card;
}
async function playFusion(d) {
  const spell = put(d, 0, ref);
  assert.ok(d.fusionOptions(0, ref).some(o => o.sc.id === boss));
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.ok(d.P(0).gy.includes(spell));
}

test('先攻从卡组找次元障壁、盖放，下一回合响应真红眼结合时宣言融合', async () => {
  for (const mode of stages) {
    const d = game(), n = verifyZones(d);
    d.turn = 1;
    d.current = 1;
    d.P(1).skillUsed = false;
    await AI.takeTurn(d, 1, mode);
    assert.ok(d.P(1).st.some(x => x?.id === 'p83326048' && !x.faceUp), mode);
    await playFusion(d);
    assert.ok(d.barrierActive('fusion') && !d.barrierActive('synchro'));
    assert.equal(d.P(0).redFusionTurn, d.turn);
    assert.equal(d.allMonsters(0).length, 0);
    assert.equal(verifyZones(d), n);
  }
});

test('手牌有灰流丽时不无效自己的抽卡，保留到对手发动真红眼结合', async () => {
  const d = game(), ash = put(d, 1, 'p14558127');
  d.current = 1;
  assert.ok((await d.activateSpell(1, put(d, 1, pot).uid)).ok);
  assert.ok(d.P(1).hand.includes(ash));
  await d.endTurn();
  await playFusion(d);
  assert.ok(d.P(1).gy.includes(ash));
  assert.equal(d.P(0).redFusionTurn, d.turn);
  assert.equal(d.allMonsters(0).length, 0);
});

test('魔宫的贿赂与神之宣告会在真红眼结合发动时阻断融合，实际结算抽卡或 LP 代价', async () => {
  for (const id of [bribe, judgment]) {
    const d = game(), trap = put(d, 1, id, 'st'), n = verifyZones(d);
    await playFusion(d);
    assert.ok(d.P(1).gy.includes(trap));
    assert.equal(d.faceUpMonsters(0).length, 0);
    assert.ok(d.P(0).extra.some(x => x.id === boss));
    assert.deepEqual(d.P(0).gy.map(x => x.id), [ref]);
    assert.equal(d.P(0).hand.length, id === bribe ? 1 : 0);
    assert.equal(d.P(1).lp, id === judgment ? 4000 : 8000);
    assert.equal(verifyZones(d), n);
  }
});

test('紫炎和鲜花之女男爵能用场上的无效效果应对真红眼结合', async () => {
  for (const id of ['p29981921', 'p84815190']) {
    const d = game(), defender = put(d, 1, id, 'field');
    await playFusion(d);
    assert.ok(d.zoneOf(defender));
    assert.ok(d.P(0).extra.some(x => x.id === boss));
    assert.equal(d.P(0).monsters.filter(Boolean).length, 0);
    assert.ok(d.P(0).deck.some(x => x.id === magician));
  }
});

test('龙骑兵有弃牌时，奈落和镜力不空发，4000 LP 不会因送出加攻而输', async () => {
  const d = game(), a = put(d, 1, pit, 'st'), b = put(d, 1, mirror, 'st');
  const discard = put(d, 0, pot);
  d.P(1).lp = 4000;
  await playFusion(d);
  const c = d.faceUpMonsters(0)[0];
  assert.equal(c.id, boss);
  assert.ok(d.P(1).st.includes(a));
  await d.enterBattle();
  assert.ok((await d.attack(0, c.uid, 'direct')).ok);
  assert.ok(d.P(1).st.includes(b) && d.P(0).hand.includes(discard));
  assert.equal(d.atk(c), 3000);
  assert.equal(d.P(1).lp, 1000);
  assert.equal(d.winner, null);
});

test('有镜力和咆哮时用咆哮挡下致命攻击，面对能破坏的攻击怪兽仍肯用镜力', async () => {
  const d = game(), c = put(d, 0, boss, 'field'), b = put(d, 1, mirror, 'st');
  const roar = put(d, 1, 'threatening_roar', 'st');
  d.P(1).lp = 3000;
  await d.enterBattle();
  assert.ok((await d.attack(0, c.uid, 'direct')).ok);
  assert.ok(d.P(1).gy.includes(roar) && d.P(1).st.includes(b));
  assert.equal(d.P(1).lp, 3000);
  const normal = game(), white = put(normal, 0, 'p89631139', 'field');
  put(normal, 1, mirror, 'st');
  await normal.enterBattle();
  assert.ok((await normal.attack(0, white.uid, 'direct')).ok);
  assert.ok(normal.P(0).gy.includes(white));
  assert.equal(normal.P(1).lp, 8000);
});

test('龙骑兵旁边有可破坏的怪兽时，仍会优先挡下致命直击而非发动镜力', async () => {
  for (const defense of ['threatening_roar', 'defense_draw']) {
    const d = game(), c = put(d, 0, boss, 'field'), ally = put(d, 0, 'red_resonator', 'field');
    const b = put(d, 1, mirror, 'st'), stop = put(d, 1, defense, 'st');
    d.P(1).lp = 3000;
    await d.enterBattle();
    assert.ok((await d.attack(0, c.uid, 'direct')).ok);
    assert.equal(d.winner, null, defense);
    assert.equal(d.P(1).lp, 3000);
    assert.ok(d.zoneOf(ally) && d.zoneOf(c));
    assert.ok(d.P(1).gy.includes(stop) && d.P(1).st.includes(b));
  }
});

test('海龟优先解放有无效能力的龙骑兵，再用手牌中排在前面的雷击清场', async () => {
  for (const mode of stages) {
    const d = game(), n = verifyZones(d);
    const vanilla = put(d, 1, 'p89631139', 'field'), dragoon = put(d, 1, boss, 'field');
    vanilla.atkMod = 1200;
    const discard = put(d, 1, red);
    put(d, 0, bolt); put(d, 0, turtle);
    await AI[mode + 'Main'](d, 0);
    assert.ok(d.P(1).hand.includes(discard), mode);
    assert.deepEqual(d.P(1).gy, [dragoon, vanilla], mode);
    assert.deepEqual(d.P(0).gy.map(x => x.id), [turtle, bolt], mode);
    assert.equal(d.allMonsters(1).length, 0);
    assert.equal(verifyZones(d), n);
  }
});

test('同时持有海龟和结界波时，优先解放并保留本回合造成伤害的机会', async () => {
  for (const mode of stages) {
    const d = game(), dragoon = put(d, 1, boss, 'field');
    put(d, 1, red);
    const wave = put(d, 0, ruler);
    put(d, 0, bolt); put(d, 0, turtle);
    await AI[mode + 'Main'](d, 0);
    assert.ok(d.P(1).gy.includes(dragoon));
    assert.ok(d.P(0).hand.includes(wave), mode);
    assert.deepEqual(d.P(0).gy.map(x => x.id), [turtle, bolt]);
    assert.notEqual(d.P(1).rulerNoDamageTurn, d.turn);
  }
});

test('不会把弱小怪兽换成对方的 2200 攻击力海龟', async () => {
  for (const mode of stages) {
    const d = game(), c = put(d, 0, turtle), small = put(d, 1, 'red_resonator', 'field');
    await AI[mode + 'Main'](d, 0);
    assert.ok(d.P(0).hand.includes(c) && d.zoneOf(small), mode);
  }
});

test('异次元女战士能从手牌正面召唤，承受伤害后将龙骑兵一起除外', async () => {
  for (const mode of stages) {
    const d = game(), c = put(d, 0, warrior), dragoon = put(d, 1, boss, 'field');
    d.P(0).lp = 2500;
    await AI[mode + 'Main'](d, 0);
    assert.ok(d.zoneOf(c) && c.faceUp && c.pos === 'atk', mode);
    await AI[mode + 'Battle'](d, 0);
    assert.equal(d.P(0).lp, 1000);
    assert.ok(d.P(0).banished.includes(c) && d.P(1).banished.includes(dragoon));
    assert.equal(d.winner, null);
  }
});

test('异次元女战士换怪时会检查致死边界，能剩 1 LP 时出击，恰好归零时停手', async () => {
  for (const mode of stages) for (const lp of [1500, 1501]) {
    const d = game(), c = put(d, 0, warrior, 'field'), dragoon = put(d, 1, boss, 'field');
    d.P(0).lp = lp;
    await AI[mode + 'Battle'](d, 0);
    assert.equal(d.P(0).lp, lp === 1501 ? 1 : 1500, mode);
    assert.equal(d.P(0).banished.includes(c), lp === 1501);
    assert.equal(d.P(1).banished.includes(dragoon), lp === 1501);
    assert.equal(d.winner, null);
  }
});

test('地裂和雷击不能清除唯一免疫怪兽时留在手中，能破坏时正常发动', async () => {
  for (const mode of stages) for (const spell of ['fissure', bolt]) {
    const d = game(), c = put(d, 0, spell), target = put(d, 1, boss, 'field');
    await AI[mode + 'Main'](d, 0);
    assert.ok(d.P(0).hand.includes(c) && d.zoneOf(target), mode);
    target.negTurn = d.turn;
    await AI[mode + 'Main'](d, 0);
    assert.ok(d.P(0).gy.includes(c) && d.P(1).gy.includes(target), mode);
  }
});

test('先结界波再解场，纵使破坏魔法在手牌首位，龙骑兵也没有机会弃牌反制', async () => {
  for (const mode of stages) for (const spell of ['fissure', bolt]) {
    const d = game(), dragoon = put(d, 1, boss, 'field'), discard = put(d, 1, red);
    put(d, 0, spell); put(d, 0, ruler);
    await AI[mode + 'Main'](d, 0);
    assert.deepEqual(d.P(0).gy.map(x => x.id), [ruler, spell], mode);
    assert.ok(d.P(1).hand.includes(discard) && d.P(1).gy.includes(dragoon));
    assert.equal(d.P(1).rulerNoDamageTurn, d.turn);
  }
});

test('手牌中强欲之壶排在最前面时，先用结界波保住抽牌和雷击', async () => {
  for (const mode of stages) {
    const d = game(), dragoon = put(d, 1, boss, 'field'), discard = put(d, 1, magician);
    put(d, 0, pot); put(d, 0, ruler); put(d, 0, bolt);
    await AI[mode + 'Main'](d, 0);
    assert.equal(d.P(0).gy[0]?.id, ruler, mode);
    assert.deepEqual(d.P(0).hand.map(c => c.id), [red, red], mode);
    assert.ok(d.P(1).hand.includes(discard) && d.P(1).gy.includes(dragoon), mode);
  }
});
