'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, THEME_DECKS, isExtra } = require('../src/cards');
const { Duel } = require('../src/engine');
const { verifyZones } = require('./zones');

const wave = 'p54693926', dragoon = 'p37818794', judgment = 'p41420027', pot = 'p55144522';
const jar = 'p83968380';
const response = (d, p, card) => d.gResponses(p, { event: 'chain', link: {
  p: 1-p, card, kind: card.def.kind, name: card.def.name, acts: card.def.fx[0].acts,
} });
function game(extra = [dragoon, dragoon, 'p11901678', 'p90660762', 'stardust', 'hundred_eyes']) {
  const ctrl = { choose(d, p, req) {
    if (req.kind === 'chainResp') {
      const o = req.options.find((x) => req.ctx.link.p !== p && (x.meta.dragoon || [judgment, jar].includes(x.card.id)));
      return o ? [o.value] : [];
    }
    if (req.kind === 'yesno') return [true];
    return req.optional ? [] : req.options.slice(0, req.min).map((x) => x.value);
  } };
  const src = THEME_DECKS.redEyesFusion;
  const deck = { ...src, main: [wave, judgment, jar, 'red_resonator', pot, pot, 'p12580477', 'p6172122',
    'p74677422', 'p74677422', 'p74677422', 'p46986414', 'p46986414', 'p70781052', 'p64271667',
    'mst', 'monster_reborn', 'p24094653', 'mirror_force', 'p44397496', 'ccapac_apu',
    'infernity_guardian', 'dark_resonator', 'sonic_chick', 'shield_warrior', 'p89631139', 'p43436049', 'speed_warrior'],
    extra };
  const d = new Duel({ decks: [deck, deck], controllers: [ctrl, ctrl], seed: 9, first: 1 });
  d.turn = 1; d.phase = 'main';
  const me = d.P(0), op = d.P(1);
  const take = (pl, id) => {
    const from = isExtra(CARDS[id]) ? pl.extra : pl.deck;
    const i = from.findIndex((x) => x.id === id);
    assert.notEqual(i, -1, id);
    return from.splice(i, 1)[0];
  };
  const put = (pl, id, pos = 'atk') => {
    const c = take(pl, id);
    assert.ok(d.place(pl.idx, c, pos, 'special'));
    return c;
  };
  const hand = (pl, id) => {
    const x = take(pl, id); pl.hand.push(x); return x;
  };
  const cast = async (c) => assert.ok((await d.activateSpell(c.owner, c.uid)).ok, c.def.name);
  const spell = hand(me, wave);
  const prepare = async () => {
    await cast(hand(op, 'p6172122'));
    const boss = op.monsters[0];
    assert.equal(boss.id, dragoon);
    assert.equal(boss.fusionNormals, 2);
    hand(op, 'p74677422');
    await d.endTurn();
    return boss;
  };
  return { d, me, op, take, put, hand, cast, spell, prepare };
}

test('冥王结界波需要对方表侧有效果的怪兽，里侧卡与无效果融合怪兽不满足', () => {
  const { d, me, op, put, spell } = game();
  d.current = 0;
  assert.equal(spell.def.fx[0].acts[0].a, 'darkRuler');
  put(me, 'red_resonator');
  put(op, 'p74677422'); put(op, 'p11901678');
  const c = put(op, 'red_resonator', 'set');
  assert.equal(d.canActivateSpell(0, spell), false);
  c.faceUp = true;
  assert.equal(d.canActivateSpell(0, spell), true);
  c.negTurn = d.turn;
  assert.equal(d.canActivateSpell(0, spell), false);
});

test('双方龙骑兵都不能直接连锁结界波，结算后只无效当时对方的表侧怪兽，可接雷击', async () => {
  const { d, me, op, put, spell, cast, hand, prepare } = game();
  const count = verifyZones(d), boss = await prepare();
  const ally = put(me, dragoon), other = put(op, 'red_resonator'), hidden = put(op, 'p74677422', 'set');
  const bolt = hand(me, 'p12580477');
  assert.ok(!d.canTargetEffect(boss, 0) && d.effectImmune(boss));
  for (const p of [0,1]) {
    assert.ok(response(d, p, bolt).some((o) => o.dragoon));
    assert.ok(!response(d, p, spell).some((o) => o.card.def.kind === 'monster'));
  }
  await cast(spell);
  assert.ok(!boss.used.dragoonCounter && d.canTargetEffect(boss, 0) && !d.effectImmune(boss));
  assert.equal(other.negTurn, d.turn);
  assert.notEqual(hidden.negTurn, d.turn);
  assert.notEqual(ally.negTurn, d.turn);
  const later = put(op, dragoon);
  assert.ok(d.effectImmune(later));
  assert.ok(response(d, 1, bolt).some((o) => o.card === later));
  d.toGY(later);
  await cast(bolt);
  assert.ok(op.gy.includes(boss));
  assert.equal(verifyZones(d), count);
});

test('结界波允许魔陷反击，神之宣告无效后既不压制效果也不防止伤害', async () => {
  const { d, op, take, spell, cast, prepare } = game();
  const boss = await prepare(), trap = take(op, judgment);
  op.st[0] = trap; trap.setTurn = 1;
  assert.ok(response(d, 1, spell).some((o) => o.card === trap));
  await cast(spell);
  assert.ok(op.gy.includes(trap) && d.effectImmune(boss));
  assert.equal(op.lp, 4000);
  assert.equal(await d.hurt(1, 500, '效果伤害'), 500);
  assert.equal(op.lp, 3500);
});

test('怪兽可以回应中间插入的陷阱，结界波仍然正常结算', async () => {
  const { d, me, op, take, put, spell, cast, prepare } = game();
  const boss = await prepare(), ally = put(me, dragoon), trap = take(op, jar);
  op.st[0] = trap; trap.setTurn = 1;
  await cast(spell);
  // 结界波 → 强欲之瓶 → 我方龙骑兵 → 对方龙骑兵。
  assert.ok(ally.used.dragoonCounter && boss.used.dragoonCounter && op.gy.includes(trap));
  assert.equal(d.atk(ally), 3000);
  assert.equal(boss.negTurn, d.turn);
  assert.equal(op.rulerNoDamageTurn, d.turn);
});

test('不清除龙骑兵已获得的加攻，换回合后恢复抗性、无效与伤害', async () => {
  const { d, me, op, hand, spell, cast, prepare } = game();
  const boss = await prepare();
  await cast(hand(me, pot));
  assert.equal(d.atk(boss), 4000);
  await cast(spell);
  assert.ok(!d.effectImmune(boss));
  assert.equal(boss.atkMod, 1000);
  assert.equal(await d.hurt(1, 900, '效果伤害'), 0);
  d.damage(1, 300, '效果伤害');
  assert.equal(op.lp, 8000);
  assert.equal(await d.hurt(0, 200, '自身效果伤害'), 200);
  assert.ok(await d.gPayCost(1, { lp: 500 }, boss));
  assert.equal(op.lp, 7500);
  const copy = d.clone(89);
  assert.equal(await copy.hurt(1, 500, '效果伤害'), 0);
  await d.endTurn();
  assert.ok(d.effectImmune(boss) && !d.canTargetEffect(boss, 0));
  assert.equal(d.atk(boss), 4000);
  assert.equal(boss.fusionNormals, 2);
  assert.ok(response(d, 1, spell).every((o) => !o.dragoon));
  assert.ok(response(d, 1, hand(me, pot)).some((o) => o.dragoon));
  assert.equal(await d.hurt(1, 900, '效果伤害'), 900);
});

test('结界波不阻止攻击与战斗破坏，对方不受战斗或直接攻击伤害', async () => {
  const { d, me, op, put, spell, cast, prepare } = game();
  const boss = await prepare();
  await cast(spell);
  const a = put(me, 'p90660762'), b = put(me, 'p74677422');
  await d.enterBattle();
  assert.ok((await d.attack(0, a.uid, boss.uid)).ok);
  assert.ok(op.gy.includes(boss));
  assert.ok((await d.attack(0, b.uid, 'direct')).ok);
  assert.equal(op.lp, 8000);
  assert.equal(d.stats[0].best, 0);
});

test('结界波后星尘龙不能拦截雷击，百眼龙和空手永火守护者失去破坏抗性', async () => {
  const { d, me, op, put, hand, cast, spell } = game();
  d.current = 0; d.turn = 2;
  const star = put(op, 'stardust'), eyes = put(op, 'hundred_eyes'), guard = put(op, 'infernity_guardian');
  assert.ok(d.effectImmune(eyes) && d.effectImmune(guard));
  await cast(spell);
  assert.ok(!d.effectImmune(eyes) && !d.effectImmune(guard));
  assert.ok(!d.battleIndestructible(guard, star));
  await cast(hand(me, 'p12580477'));
  assert.ok([star, eyes, guard].every((c) => op.gy.includes(c)));
  assert.equal(d.pendingReturn.length, 0);
});

test('地缚神恢复为可攻击目标，黑暗共鸣者和音速雏鸡失去自身保护，墓地盾牌战士仍可代替破坏', async () => {
  const { d, me, op, put, take, cast, spell } = game();
  d.current = 0; d.turn = 2;
  const god = put(op, 'ccapac_apu'), dark = put(op, 'dark_resonator'), chick = put(op, 'sonic_chick');
  const attacker = put(me, 'p89631139');
  await cast(spell);
  await d.enterBattle();
  assert.ok(d.attackTargets(0, attacker).includes(god.uid));
  assert.ok(!d.battleIndestructible(dark, attacker));
  assert.ok(!d.battleIndestructible(chick, attacker));
  const shield = take(op, 'shield_warrior');
  op.gy.push(shield);
  assert.ok(d.battleIndestructible(chick, attacker));
  assert.ok(op.banished.includes(shield));
});

test('灾亡效果被无效时，光属性攻击怪兽正常进入伤害计算', async () => {
  const { d, me, op, put, cast, spell } = game(['catastor']);
  d.current = 0; d.turn = 2;
  const cat = put(op, 'catastor');
  const attacker = put(me, 'p89631139');
  await cast(spell);
  await d.enterBattle();
  assert.ok((await d.attack(0, attacker.uid, cat.uid)).ok);
  assert.ok(op.gy.includes(cat) && me.monsters.includes(attacker));
});

test('废品破坏者无效双方后，旧卡起动效果和疾行战士的战斗加攻也暂停', async () => {
  const { d, me, op, put, hand } = game(['junk_archer']);
  d.current = 0; d.turn = 2;
  const archer = put(me, 'junk_archer');
  put(op, 'red_resonator');
  assert.ok(d.ignitions(0).some((x) => x.card === archer));
  me.summonsLeft = 2;
  const speed = hand(me, 'speed_warrior'), tuner = hand(me, 'p43436049');
  assert.ok((await d.normalSummon(0, speed.uid)).ok);
  assert.ok((await d.normalSummon(0, tuner.uid)).ok);
  const effect = d.ignitions(0).find((x) => x.card === tuner);
  assert.ok((await d.ignite(0, tuner.uid, effect.key)).ok);
  assert.ok(!d.ignitions(0).some((x) => x.card === archer));
  await d.enterBattle();
  assert.equal(d.atk(speed), speed.def.atk);
});
