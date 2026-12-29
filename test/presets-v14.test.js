'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, DECKS } = require('../src/cards.js');
const { Duel } = require('../src/engine.js');
const AI = require('../src/ai.js');
const Lab = require('../src/decklab.js');

// 使用真实实例和公开行动入口，双方自动同意可选效果，不主动追加连锁。
function duel() {
  const ctl = { choose(d, p, req) { return req.kind === 'chainResp' ? [] : AI.choose(d, p, req); } };
  const d = new Duel({ decks: [DECKS.yusei, DECKS.jack], seed: 55, controllers: [ctl, ctl] });
  d.turn = 2; d.phase = 'main';
  return d;
}
function give(d, p, id, zone = 'monsters', pos = 'atk') {
  const pl = d.P(p);
  const c = Object.assign(pl.deck.pop(), { id, def: CARDS[id] });
  assert.ok(c.def, id);
  if (zone === 'monsters') assert.ok(d.place(p, c, pos, 'special'));
  else if (zone === 'st') { pl.st[d.freeZone(p, 'st')] = c; c.setTurn = 0; }
  else if (zone === 'deck') pl.deck.unshift(c);
  else pl[zone].push(c);
  return c;
}
async function activate(d, c, key) {
  const ig = d.ignitions(0).find((x) => x.card === c && (!key || x.key === key));
  assert.ok(ig, c.def.name + ' 应能发动');
  assert.ok((await d.ignite(0, c.uid, ig.key)).ok);
}
async function attack(d, a, t) {
  d.phase = 'battle';
  assert.ok((await d.attack(0, a.uid, t ? t.uid : 'direct')).ok);
}

test('十套预设每个卡位均进入默认池，全部 60 个额外目标有主卡组素材', () => {
  assert.equal(Object.keys(DECKS).length, 10);
  for (const deck of Object.values(DECKS)) {
    assert.equal(deck.extra.length, 6);
    for (const id of [...deck.main, ...deck.extra]) assert.ok(Lab.implemented(CARDS[id]), id);
    for (const route of Lab.synchroRoutes(deck)) assert.ok(route.reachable, deck.name + route.target.name);
  }
});

test('雷破须先支付手牌代价，能通过盖放区起动并破坏目标', async () => {
  const d = duel(), trap = give(d, 0, 'p4178474', 'st'), enemy = give(d, 1, 'max_warrior');
  assert.ok(!d.ignitions(0).some((i) => i.card === trap));
  const card = give(d, 0, 'speed_warrior', 'hand');
  await activate(d, trap, 'g:trap');
  assert.ok(d.P(0).gy.includes(card) && d.P(0).gy.includes(trap) && d.P(1).gy.includes(enemy));
});

test('魔术花盆要求表侧永续陷阱并消耗它抽两张', async () => {
  const d = duel(), spell = give(d, 0, 'p1073952', 'hand');
  const trap = give(d, 0, Object.values(CARDS).find((x) => x.kind === 'trap' && x.sub === 'Continuous').id, 'st');
  assert.equal(d.canActivateSpell(0, spell), false);
  trap.faceUp = true;
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.ok(d.P(0).gy.includes(trap)); assert.equal(d.P(0).hand.length, 2);
});

test('保安球能改变攻击者表示形式，盖放时被旋风破坏触发反击', async () => {
  const d = duel(), a = give(d, 0, 'max_warrior');
  give(d, 1, 'p26533075', 'st');
  await attack(d, a);
  assert.equal(a.pos, 'def'); assert.equal(d.P(1).lp, 8000);
  d.phase = 'main';
  give(d, 1, 'p26533075', 'st');
  await d.activateSpell(0, give(d, 0, 'mst', 'hand').uid);
  assert.ok(d.P(0).gy.includes(a));
});

test('黑旋风按攻击力检索，盖尔使攻守减半，风落袭作素材改变表示形式', async () => {
  const d = duel(), wind = give(d, 0, 'p91351370', 'hand');
  const gale = give(d, 0, 'p2009101', 'deck'), normal = give(d, 0, 'p81105204', 'hand');
  const enemy = give(d, 1, 'max_warrior');
  assert.ok((await d.activateSpell(0, wind.uid)).ok);
  await d.normalSummon(0, normal.uid);
  assert.ok(d.P(0).hand.includes(gale));
  await activate(d, gale); await activate(d, gale);
  assert.deepEqual([d.atk(enemy), d.defv(enemy)], [900, 400]);
  const oroshi = give(d, 0, 'p73652465', 'gy');
  await d.gTrig(oroshi, 'synMat');
  assert.equal(enemy.pos, 'def');
  await d.chainRun({ p: 1, kind: 'spell', name: '雷击', resolve: () => d.kill(normal, '效果破坏') });
  assert.ok(d.zoneOf(normal));
  await d.chainRun({ p: 1, kind: 'trap', name: '雷破', resolve: () => d.kill(normal, '效果破坏') });
  assert.ok(d.P(0).gy.includes(normal));
});

test('伐他使用合计 8 星素材特召黑翼龙，指示物吸收效果伤害并反击', async () => {
  const d = duel(), vata = give(d, 0, 'p71187462'), boss = give(d, 0, 'p9012916', 'extra');
  const x = give(d, 0, 'p9109991', 'deck'), y = give(d, 0, 'p81105204', 'deck');
  const enemy = give(d, 1, 'max_warrior');
  await activate(d, vata);
  assert.ok([vata, x, y].every((c) => d.P(0).gy.includes(c)));
  assert.ok(d.zoneOf(boss));
  await d.hurt(0, 500, '火球'); await d.hurt(0, 300, '战斗');
  assert.equal(d.P(0).lp, 7700); assert.equal(d.atk(boss), boss.def.atk - 700);
  await activate(d, boss);
  assert.equal(d.P(1).lp, 7300); assert.equal(d.atk(enemy), 1100); assert.equal(d.atk(boss), boss.def.atk);
  give(d, 0, 'debris_dragon'); give(d, 0, 'max_warrior');
  assert.equal(d.synchroCombos(0, d.P(0).extra.find((c) => c.id === 'stardust')).length, 0);
});

test('星影之诺顿克给予伤害和额外召唤，西洛可集中攻击力，短剑每回合挡一次', async () => {
  const d = duel(), n = give(d, 0, 'p95040215'), enemy = give(d, 1, 'max_warrior');
  await d.summonFx(n, 'special');
  assert.equal(d.P(1).lp, 7200); assert.equal(d.atk(enemy), 1000);
  const short = give(d, 0, 'p28190303', 'hand');
  await activate(d, short);
  assert.ok(d.battleIndestructible(short, enemy)); assert.ok(!d.battleIndestructible(short, enemy));
  d.P(0).summonsLeft = 0;
  const kris = give(d, 0, 'p81105204', 'hand');
  assert.ok((await d.normalSummon(0, kris.uid)).ok);
  assert.ok(!d.canNormalSummon(0, give(d, 0, 'p2009101', 'hand')));
  const sir = give(d, 0, 'p75498415');
  const sum = d.faceUpMonsters(0).reduce((s, x) => s + d.atk(x), 0);
  await activate(d, sir);
  d.phase = 'battle';
  assert.deepEqual(d.faceUpMonsters(0).filter((x) => d.canAttack(0, x)).map((x) => d.atk(x)), [sum]);
});

test('武装之翼攻击守备怪兽时强化和贯通，装甲之翼可以取除楔指示物', async () => {
  const d = duel(), a = give(d, 0, 'p76913983'), t = give(d, 1, 'max_warrior', 'monsters', 'def');
  await attack(d, a, t);
  assert.equal(d.P(1).lp, 8000 - a.def.atk - 500 + 800);
  assert.equal(d.atk(a), a.def.atk);
  const armor = give(d, 0, 'p69031175'), red = give(d, 1, 'red_dragon');
  await attack(d, armor, red); assert.equal(d.P(0).lp, 8000); assert.ok(red.wedge);
  d.phase = 'main'; await activate(d, armor);
  assert.equal(d.atk(red), 0); assert.equal(d.defv(red), 0);
  d.turn++; assert.equal(d.atk(red), red.def.atk);
});

test('鹰匠复活墓地鸟兽族，银风破坏对方怪兽并限制战斗', async () => {
  const d = duel(), hawk = give(d, 0, 'p81983656'), wing = give(d, 0, 'p76913983', 'gy');
  await activate(d, hawk); assert.ok(d.zoneOf(wing));
  const silver = give(d, 0, 'p33236860'), t = give(d, 1, 'max_warrior');
  // 只选对手一只，避免测试依赖 AI 对己方素材的排序。
  d.controllers[0] = { choose: (d, p, req) => req.kind === 'bounce' ? [t.uid] : AI.choose(d, p, req) };
  await d.gTrig(silver, 'synchro');
  assert.ok(d.P(1).gy.includes(t)); assert.equal((await d.enterBattle()).ok, false);
  d.current = 1; assert.ok(d.battleIndestructible(wing, t)); assert.ok(!d.battleIndestructible(wing, t));
});

test('黑蔷薇之魔女公开非怪兽时破坏自身，不能被死者苏生复活', async () => {
  const d = duel(), witch = give(d, 0, 'p17720747', 'hand'), spell = give(d, 0, 'mst', 'deck');
  await d.normalSummon(0, witch.uid);
  assert.ok(d.P(0).gy.includes(witch) && d.P(0).gy.includes(spell));
  assert.equal(d.canActivateSpell(0, give(d, 0, 'monster_reborn', 'hand')), false);
});

test('夜蔷薇之骑士只特召一只植物并保护它，白蔷薇龙可因龙族调整特召', async () => {
  const d = duel(), knight = give(d, 0, 'p2986553', 'hand');
  const plant = give(d, 0, 'p83011278', 'hand'), other = give(d, 0, 'max_warrior', 'hand');
  await d.normalSummon(0, knight.uid);
  assert.ok(d.zoneOf(plant) && !d.zoneOf(other));
  give(d, 0, 'debris_dragon');
  await activate(d, give(d, 0, 'p12213463', 'hand'));
  d.current = 1; d.phase = 'battle';
  const foe = give(d, 1, 'red_dragon');
  assert.ok(!d.attackTargets(1, foe).includes(plant.uid));
  assert.ok(d.attackTargets(1, foe).includes(knight.uid));
});

test('蔷薇圣骑士解放拉植物，上古精灵龙特召后本回合不能战斗', async () => {
  const d = duel(), paladin = give(d, 0, 'p96385345'), plant = give(d, 0, 'p83011278', 'deck');
  await attack(d, paladin, give(d, 1, 'speed_warrior'));
  assert.ok(d.P(0).gy.includes(paladin) && d.zoneOf(plant));
  assert.equal(plant.pos, 'def');
  d.phase = 'main';
  const fairy = give(d, 0, 'p25862681'), low = give(d, 0, 'max_warrior', 'hand');
  await activate(d, fairy);
  assert.ok(d.zoneOf(low)); assert.equal((await d.enterBattle()).ok, false);
});

test('动力工具龙选取装备并替代破坏，恶魔之斧可回到卡组顶', async () => {
  const d = duel(), tool = give(d, 0, 'p2403771');
  for (let i = 0; i < 3; i++) give(d, 0, 'p40619825', 'deck');
  await activate(d, tool); const axe = d.P(0).hand[0];
  assert.equal(axe.id, 'p40619825');
  await d.activateSpell(0, axe.uid); assert.equal(d.atk(tool), tool.def.atk + 1000);
  await d.kill(tool, '效果破坏'); assert.ok(d.zoneOf(tool)); assert.ok(d.P(0).gy.includes(axe));
  await activate(d, axe); assert.equal(d.P(0).deck[0], axe);
});

test('冰结界天枪按丢弃的张数破坏，废铁龙双方各破坏一张', async () => {
  const d = duel(), g = give(d, 0, 'p65749035');
  give(d, 0, 'mst', 'hand'); give(d, 0, 'fissure', 'hand');
  give(d, 1, 'max_warrior'); give(d, 1, 'speed_warrior');
  await activate(d, g);
  assert.equal(d.P(0).hand.length, 0); assert.equal(d.P(1).gy.length, 2);
  const scrap = give(d, 0, 'p76774528'), foe = give(d, 1, 'max_warrior');
  await activate(d, scrap); assert.ok(d.P(1).gy.includes(foe)); assert.equal(d.allMonsters(0).length, 1);
});

test('红莲蔷薇龙同调除外墓地，后续可解放自身无效破坏并特召黑蔷薇龙', async () => {
  const d = duel(), ruddy = give(d, 0, 'p40139997', 'extra');
  const black = give(d, 0, 'p73580471'), tuner = give(d, 0, 'junk_synchron');
  const foe = give(d, 1, 'max_warrior');
  assert.ok((await d.synchroSummon(0, ruddy.uid, [black.uid, tuner.uid])).ok);
  assert.ok(d.P(0).banished.includes(black) && d.P(0).banished.includes(tuner));
  assert.ok(d.P(1).gy.includes(foe) && d.zoneOf(ruddy));
  const another = give(d, 0, 'p73580471', 'extra');
  assert.ok(await d.destroyNegated(1, '雷击')); assert.ok(d.P(0).gy.includes(ruddy) && d.zoneOf(another));
});

test('冲锋队长和指令骑士提供攻击限制与增益，滚滚球战斗后盖放对方怪兽', async () => {
  const d = duel(), captain = give(d, 0, 'p2460565', 'hand'), knight = give(d, 0, 'p10375182', 'hand');
  await d.normalSummon(0, captain.uid);
  assert.ok(d.zoneOf(knight)); assert.equal(d.atk(captain), captain.def.atk + 400);
  const ball = give(d, 1, 'p59797187');
  d.current = 1; d.phase = 'battle'; assert.deepEqual(d.attackTargets(1, ball), [captain.uid]);
  d.current = 0; await attack(d, captain, ball); assert.equal(captain.faceUp, false);
});

test('御用追缉者与捕食者捕获对手，盖亚骑士计入地战士同调数', async () => {
  for (const id of ['p63364266', 'p98637386']) {
    const d = duel(), a = give(d, 0, id), enemy = give(d, 1, 'max_warrior');
    give(d, 0, 'p97204936');
    if (id === 'p63364266') assert.equal(d.atk(a), a.def.atk + 300);
    await attack(d, a, enemy);
    assert.ok(d.P(0).monsters.includes(enemy));
    await attack(d, enemy); assert.equal(d.P(1).lp, 8000 - (d.atk(a) - 1800) - 900);
  }
});

test('科技属突击兵带出狼人，冲刺犀牛攻击加成，结束阶段检索不同名科技属', async () => {
  const d = duel(), striker = give(d, 0, 'p1315120', 'hand'), wolf = give(d, 0, 'p293542', 'hand');
  const rhino = give(d, 0, 'p36687247', 'deck'), foe = give(d, 1, 'max_warrior');
  await activate(d, striker); assert.ok(d.zoneOf(striker) && d.zoneOf(wolf));
  await d.kill(striker, '被破坏'); await d.endTurn(); assert.ok(d.P(0).hand.includes(rhino));
  await d.endTurn(); await d.normalSummon(0, rhino.uid);
  await attack(d, rhino, foe); assert.equal(d.P(1).lp, 8000 - (rhino.def.atk + 400 - foe.def.atk));
});

test('女男爵每次表侧在场只能无效一次，并能在准备阶段回额外复活怪兽', async () => {
  const d = duel(), baronne = give(d, 0, 'p84815190'), x = give(d, 0, 'max_warrior', 'gy');
  const link = { p: 1, kind: 'spell', name: '雷击', resolve: async () => {} };
  const ctx = { event: 'chain', link };
  await d.gRespond(0, d.gResponses(0, ctx)[0], ctx);
  assert.ok(link.negated);
  d.turn++; baronne.used = {}; assert.equal(d.gResponses(0, ctx).length, 0);
  await d.gStandby(1); assert.ok(d.P(0).extra.includes(baronne)); assert.ok(d.zoneOf(x));
});

test('太阳的神官检索调整，月影龙回复并换回太阳龙，太阳龙在下个准备阶段复活月影龙', async () => {
  const d = duel(), oracle = give(d, 1, 'p42280216'), supay = give(d, 1, 'p78552773', 'deck');
  await d.kill(oracle, '效果破坏'); assert.ok(d.P(1).hand.includes(supay));
  const moon = give(d, 1, 'p66818682'), sun = give(d, 1, 'p39823987', 'gy');
  const foe = give(d, 0, 'red_dragon');
  await attack(d, foe, moon);
  assert.equal(d.P(1).lp, 8000 + 1500 - (3000 - moon.def.atk)); assert.ok(d.zoneOf(sun));
  foe.atkMod = 400; foe.attacks = 0; await attack(d, foe, sun);
  assert.ok(d.P(0).gy.includes(foe)); assert.equal(d.P(0).lp, 6300);
  await d.endTurn(); assert.ok(d.zoneOf(moon));
});

test('机皇兵神智一型随同伴强化并只赋予其他机皇一次贯通', async () => {
  const d = duel(), wisel = give(d, 0, 'p39648965'), ally = give(d, 0, 'p2137678');
  assert.equal(d.atk(wisel), wisel.def.atk + 100);
  const target = give(d, 1, 'max_warrior', 'monsters', 'def');
  await attack(d, ally, target);
  assert.equal(d.P(1).lp, 8000 - (d.atk(ally) - target.def.def)); assert.ok(!ally.presetPierce);
});

test('同调触发的诺顿克效果允许女男爵响应，无效后不造成伤害或降攻', async () => {
  const d = duel();
  const tuner = give(d, 0, 'p22835145'), mat = give(d, 0, 'p58820853');
  const target = give(d, 0, 'p95040215', 'extra'), baronne = give(d, 1, 'p84815190');
  d.controllers[1] = { choose(_d, _p, req) {
    if (req.kind !== 'chainResp' || req.ctx.link?.card !== target) return [];
    return [req.options.find((o) => o.meta.card === baronne && o.meta.type === 'negate').value];
  } };
  assert.ok((await d.synchroSummon(0, target.uid, [tuner.uid, mat.uid])).ok);
  assert.ok(baronne.baronneUsed);
  assert.equal(d.P(1).lp, 8000);
  assert.equal(d.atk(baronne), 3000);
  assert.ok(d.P(0).gy.includes(target));
});
