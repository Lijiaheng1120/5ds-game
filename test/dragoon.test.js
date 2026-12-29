'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { CARDS, THEME_DECKS } = require('../src/cards');
const { Duel } = require('../src/engine');
const { verifyZones } = require('./zones');
const AI = require('../src/ai');
const id = 'p37818794';
function game(counter = []) {
  const ctl = { choose(d, p, req) {
    if (req.kind === 'chainResp') {
      const x = req.options.find(o => o.meta?.dragoon && req.ctx.link.p !== p && counter.includes(p));
      return x ? [x.value] : [];
    }
    if (req.kind === 'yesno') return [true];
    return req.optional ? [] : req.options.slice(0, req.min).map(o => o.value);
  } };
  const deck = THEME_DECKS.redEyesFusion;
  const d = new Duel({ decks: [deck, deck], controllers: [ctl, ctl], seed: 19, shuffle: false });
  d.turn = 2; d.phase = 'main';
  return d;
}
function give(d, p, key, zone = 'field', pos = 'atk') {
  const pl = d.P(p), c = Object.assign(pl.deck.pop(), { id: key, def: CARDS[key] });
  assert.ok(c.def, key);
  if (zone === 'field') assert.ok(d.place(p, c, pos, 'special'));
  else if (zone === 'st') { pl.st[d.freeZone(p, 'st')] = c; c.setTurn = 0; }
  else pl[zone].push(c);
  return c;
}
function dragoon(d, p = 0, normals = 2) {
  const pl = d.P(p), c = pl.extra.find(x => x.id === id);
  assert.ok(d.removeFrom(pl.extra, c) && d.place(p, c, 'atk', 'fusion'));
  c.fusionNormals = normals;
  return c;
}
const burn = (d, c) => d.ignitions(c.owner).find(x => x.card === c);
async function fire(d, c) {
  const ig = burn(d, c);
  assert.ok(ig);
  assert.ok((await d.ignite(c.owner, c.uid, ig.key)).ok);
}
const opts = (d, p, link) => d.gResponses(p, { event: 'chain', link }).filter(x => x.dragoon);

test('浏览器入口和 Node 入口均保留素材、卡号和官方资料', () => {
  const scope = {};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/dragoon'), 'utf8'), scope);
  assert.equal(typeof scope.Dragoon.install, 'function');
  const copy = { [id]: { ...CARDS[id], impl: 'none' } };
  scope.Dragoon.configure(copy);
  assert.equal(copy[id].impl, 'custom');
  assert.equal(copy[id].official, CARDS[id].official);
  assert.deepEqual(copy[id].fusionMaterials, CARDS[id].fusionMaterials);
  assert.deepEqual(copy[id].fx.map(x => x.t).join(','), CARDS[id].fx.map(x => x.t).join(','));
});

test('真红眼结合从卡组融合与融合魔法使用效果龙，分别提供两次和一次破坏', async () => {
  for (const [spell, expected] of [['p6172122', 2], ['p24094653', 1]]) {
    const d = game(), s = give(d, 0, spell, 'hand');
    if (expected === 1) {
      give(d, 0, 'p46986414', 'hand');
      give(d, 0, 'vice_dragon', 'hand');
    }
    const n = verifyZones(d);
    assert.ok((await d.activateSpell(0, s.uid)).ok);
    const c = d.faceUpMonsters(0).find(x => x.id === id);
    assert.equal(c.summonKind, 'fusion');
    assert.equal(c.fusionNormals, expected);
    for (let i = 0; i <= expected; i++) give(d, 1, 'red_resonator');
    for (let i = 0; i < expected; i++) await fire(d, c);
    assert.ok(!burn(d, c));
    assert.equal(verifyZones(d), n);
  }
});

test('通常素材为 0、1、2 时分别可用 0、1、2 次，伤害按原攻，下一回合重置', async () => {
  for (const n of [0, 1, 2]) {
    const d = game(), c = dragoon(d, 0, n), count = verifyZones(d);
    for (let i = 0; i < 3; i++) give(d, 1, 'red_resonator').atkMod = 1300;
    for (let i = 0; i < n; i++) await fire(d, c);
    assert.ok(!burn(d, c));
    assert.equal(d.P(1).lp, 8000 - n * CARDS.red_resonator.atk);
    await d.endTurn();
    assert.ok(!burn(d, c));
    await d.endTurn();
    assert.equal(!!burn(d, c), n > 0);
    assert.equal(verifyZones(d), count);
  }
});

test('同场两张的次数独立，AI 克隆不消耗原局的使用次数', async () => {
  const d = game(), a = dragoon(d, 0, 1), b = dragoon(d, 0, 1);
  give(d, 1, 'red_resonator'); give(d, 1, 'vice_dragon');
  const sim = d.clone(2);
  await fire(sim, sim.P(0).monsters[0]);
  assert.ok(burn(d, a) && burn(d, b));
  await fire(d, a);
  assert.ok(!burn(d, a) && burn(d, b));
});

test('连锁结算后才挑选破坏的怪兽，里侧信息不泄露，非取对象可选保护对象', async () => {
  const d = game(), c = dragoon(d), old = give(d, 1, 'red_resonator');
  let selected = false, moved = false;
  const choose = d.choose.bind(d), window = d.gWindow.bind(d);
  d.choose = async (p, req) => {
    if (req.kind === 'removal') {
      assert.ok(moved && req.nonTarget);
      assert.equal(req.options.length, 1);
      assert.ok(!req.options[0].card && !req.options[0].label.includes('恶魔'));
      selected = true;
    }
    return choose(p, req);
  };
  d.gWindow = async (p, ctx) => {
    if (!moved && p === 1 && ctx.link?.card === c) {
      await d.chainRun({ p, kind: 'monster', name: '测试换位', resolve: async () => {
        d.toGY(old); give(d, 1, 'max_warrior', 'field', 'set'); moved = true;
      } });
      return true;
    }
    return window(p, ctx);
  };
  await fire(d, c);
  assert.ok(selected);
  assert.equal(d.P(1).lp, 8000 - CARDS.max_warrior.atk);
  const protectedCard = give(d, 1, 'vice_dragon');
  protectedCard.darkShield = d.turn;
  d.choose = choose;
  assert.ok(!d.canTargetEffect(protectedCard, 0));
  await fire(d, c);
  assert.ok(d.P(1).gy.includes(protectedCard));
});

test('抗性和代替破坏均不会误结算伤害，烧血次数仍消耗', async () => {
  const d = game(), a = dragoon(d), b = dragoon(d, 1);
  await fire(d, a);
  assert.ok(d.zoneOf(b)); assert.equal(d.P(1).lp, 8000);
  d.toGY(b);
  const monster = give(d, 1, 'vice_dragon'), revival = give(d, 1, 'p6853254', 'gy');
  await fire(d, a);
  assert.ok(d.zoneOf(monster) && d.P(1).banished.includes(revival));
  assert.ok(!burn(d, a)); assert.equal(d.P(1).lp, 8000);
});

test('正反双方的单体效果、装备与手工起动均过滤龙骑兵，战斗与解放仍有效', async () => {
  const d = game(), c = dragoon(d), a = give(d, 1, 'junk_archer'), b = give(d, 1, 'brionac');
  const rush = give(d, 0, 'rush_recklessly', 'hand');
  assert.ok(!d.canActivateSpell(0, rush));
  const steel = give(d, 0, 'p93969023', 'hand');
  assert.ok(!d.ignitions(0).some(ig => ig.card === steel));
  for (const p of [0, 1]) {
    assert.ok(!d.canTargetEffect(c, p));
    assert.ok(!d.gEquipTargets(p, { atk: 1000 }).includes(c));
    for (const key of ['bounce', 'banish', 'destroy', 'negateMon', 'steal', 'weaken', 'pump']) {
      assert.ok(!d.gTargets(p, { a: key }, rush).includes(c), key);
    }
  }
  await d.kill(c, '被效果破坏');
  assert.ok(d.zoneOf(c));
  d.current = 1;
  const spell = give(d, 1, 'p35537860', 'hand');
  assert.ok(!d.canActivateSpell(1, spell));
  assert.ok(!d.ignitions(1).some(x => x.card === a || x.card === b));
  d.phase = 'battle';
  assert.ok(d.attackTargets(1, a).includes(c.uid));
  assert.ok(d.gCostOk(0, { tribute1: true }, rush));
  a.atkMod += 2500;
  assert.ok((await d.attack(1, a.uid, c.uid)).ok);
  assert.ok(d.P(0).gy.includes(c));
  assert.equal(c.fusionNormals, 0);
  d.removeFrom(d.P(0).gy, c); d.place(0, c, 'atk', 'special');
  d.current = 0; d.phase = 'main';
  assert.ok(!burn(d, c) && d.effectImmune(c));
});

test('神鹰竖琴师不能强制弹回唯一的龙骑兵，有其他合法候选时只弹回合法对象', async () => {
  const d = game(), c = dragoon(d, 1), ally = give(d, 0, 'p76812113'), harp = give(d, 0, 'p56585883');
  await d.gTrig(harp, 'summon');
  assert.ok(d.zoneOf(c) && d.zoneOf(ally));
  const victim = give(d, 1, 'red_resonator');
  await d.gTrig(harp, 'summon');
  assert.ok(d.zoneOf(c) && d.P(0).hand.includes(ally) && d.P(1).hand.includes(victim));
});

test('青眼贤士送墓己方效果怪兽时也不能选择龙骑兵', async () => {
  const d = game(), c = dragoon(d), sage = give(d, 0, 'p8240199', 'hand');
  const ally = give(d, 0, 'red_resonator', 'hand');
  const white = give(d, 0, 'p89631139', 'deck');
  assert.ok(!burn(d, sage));
  d.removeFrom(d.P(0).hand, ally); d.place(0, ally, 'atk', 'normal');
  await fire(d, sage);
  assert.ok(d.zoneOf(c) && d.zoneOf(white) && d.P(0).gy.includes(ally));
});

test('炸裂装甲不能取龙骑兵为对象，反射镜力可以发动但不会让存活的龙骑兵停攻', async () => {
  const d = game(), c = dragoon(d);
  const ally = give(d, 0, 'red_resonator'), targeted = give(d, 1, 'sakuretsu', 'st'), all = give(d, 1, 'mirror_force', 'st');
  d.controllers[1] = AI;
  d.phase = 'battle';
  assert.ok((await d.attack(0, c.uid, 'direct')).ok);
  assert.ok(d.zoneOf(targeted) && d.P(1).gy.includes(all) && d.P(0).gy.includes(ally));
  assert.ok(d.zoneOf(c));
  assert.equal(d.P(1).lp, 5000);
});

test('龙骑兵效果无效时失去抗性，暗黑融合保护只限制对手且限本回合', async () => {
  const d = game(), c = dragoon(d), x = give(d, 1, 'red_resonator');
  x.darkShield = d.turn;
  assert.ok(!d.canTargetEffect(x, 0) && d.canTargetEffect(x, 1));
  d.presetSource = { p: 1 };
  assert.ok(d.canTargetEffect(x));
  d.presetSource = null;
  assert.ok(!d.canTargetEffect(x));
  c.negTurn = d.turn;
  assert.ok(d.canTargetEffect(c, 1) && !d.effectImmune(c) && !burn(d, c));
  await d.kill(c, '效果破坏');
  assert.ok(!d.zoneOf(c));
  await d.endTurn();
  assert.ok(d.canTargetEffect(x, 0));
});

test('弃牌无效并实际破坏魔法才加攻，回合内限一次，加攻持续至离场', async () => {
  const d = game([1]), c = dragoon(d, 1);
  const spell = give(d, 0, 'p55144522', 'hand');
  const link = { p: 0, card: spell, name: spell.def.name, kind: 'spell' };
  assert.equal(opts(d, 1, link).length, 0);
  const paid = give(d, 1, 'mirror_force', 'hand');
  assert.equal(opts(d, 1, link).length, 1);
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.ok(d.P(1).gy.includes(paid) && d.P(0).gy.includes(spell));
  assert.equal(d.P(0).hand.length, 0);
  assert.equal(d.atk(c), 4000);
  give(d, 1, 'mst', 'hand');
  assert.equal(opts(d, 1, link).length, 0);
  const next = give(d, 0, 'p55144522', 'hand');
  await d.activateSpell(0, next.uid);
  assert.equal(d.P(0).hand.length, 2);
  await d.endTurn();
  assert.equal(d.atk(c), 4000);
  assert.equal(opts(d, 1, link).length, 1);
  d.toGY(c);
  assert.equal(d.atk(c), 3000);
});

test('无效对方龙骑兵的起动效果会消耗双方次数，破坏失败时不加攻', async () => {
  const d = game([1]), mine = dragoon(d, 0, 1), theirs = dragoon(d, 1);
  give(d, 1, 'mirror_force', 'hand');
  await fire(d, mine);
  assert.ok(!burn(d, mine) && d.zoneOf(mine) && d.zoneOf(theirs));
  assert.equal(d.atk(theirs), 3000);
  assert.equal(d.P(1).hand.length, 0);
  assert.ok(theirs.used.dragoonCounter);
});

test('墓地效果可无效但不能破坏墓地卡，反击陷阱不能由龙骑兵连锁', async () => {
  const d = game([1]), c = dragoon(d, 1), m = give(d, 0, 'red_resonator', 'gy');
  give(d, 1, 'mirror_force', 'hand');
  const counter = give(d, 0, 'p49010598', 'st');
  assert.equal(opts(d, 1, { p: 0, kind: 'trap', card: counter }).length, 0);
  let ran = false;
  await d.chainRun({ p: 0, card: m, kind: 'monster', name: m.def.name, resolve: async () => { ran = true; } });
  assert.ok(!ran && d.P(0).gy.includes(m));
  assert.equal(d.atk(c), 3000);
});

test('第三张连锁无效龙骑兵时，弃牌代价与次数不返还，原魔法正常结算', async () => {
  const d = game([1]), c = dragoon(d, 1), payment = give(d, 1, 'mirror_force', 'hand');
  const trap = give(d, 0, 'p49010598', 'st'), s = give(d, 0, 'p55144522', 'hand');
  give(d, 0, 'mst', 'hand');
  d.controllers[0] = { choose(d, p, req) {
    if (req.kind === 'chainResp') return req.options.filter(o => o.card === trap && req.ctx.link.card === c).map(o => o.value);
    return req.options.slice(0, req.min).map(o => o.value);
  } };
  await d.activateSpell(0, s.uid);
  assert.ok(d.P(0).gy.includes(trap) && d.P(1).gy.includes(payment));
  assert.equal(d.P(0).hand.length, 2);
  assert.ok(c.used.dragoonCounter && d.zoneOf(c));
  assert.equal(d.atk(c), 3000);
});

test('AI 能识别主动破坏和针对高威胁魔法的连锁', async () => {
  const d = game(), c = dragoon(d, 1);
  give(d, 0, 'red_resonator'); give(d, 1, 'mirror_force', 'hand');
  d.current = 1;
  assert.ok(AI.poolIgniteGood(d, 1, burn(d, c)));
  d.current = 0; d.controllers[1] = AI;
  const s = give(d, 0, 'p55144522', 'hand');
  await d.activateSpell(0, s.uid);
  assert.equal(d.atk(c), 4000);
});
