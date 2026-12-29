'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { THEME_DECKS: { blueEyes }, DECKS, CARDS, PLAY_DECKS, PLAYER_DECKS } = require('../src/cards');
const { recommended } = require('../src/wave-decks');
const { retryDecks } = require('../src/report');
const { Duel } = require('../src/engine');
const { synchroRoutes } = require('../src/decklab');
const { validDeck } = require('../src/archive');
const { verifyZones } = require('./zones');
const AI = require('../src/ai');

const white = 'p89631139', alt = 'p38517737', jet = 'p30576089', spirit = 'p45467446';
const sage = 'p8240199', ancients = 'p71039903', legend = 'p79814787';
const silver = 'p40908371', azure = 'p59822133';
const melody = 'p48800175', roar = 'p17725109', shrine = 'p41620959', burst = 'p17655904';
function game(mine = blueEyes) {
  const ctl = { choose(d, p, req) {
    if (req.kind === 'chainResp' || req.kind === 'summonTrap') return [];
    return req.options.slice(0, req.max || 1).map(o => o.value);
  } };
  const d = new Duel({ decks: [mine, DECKS.jack], seed: 29, controllers: [ctl, ctl] });
  d.turn = 2;
  d.phase = 'main';
  return d;
}
function take(d, id, zone = 'hand', p = 0) {
  const pl = d.P(p);
  const src = CARDS[id].mtype === 'synchro' ? pl.extra : pl.deck;
  let c = src.find(x => x.id === id);
  if (!c) c = Object.assign(src[src.length - 1], { id, def: CARDS[id] });
  assert.ok(d.removeFrom(src, c));
  if (zone === 'field') assert.ok(d.place(p, c, 'atk', 'special'));
  else if (zone === 'st') pl.st[d.freeZone(p, 'st')] = c;
  else pl[zone].push(c);
  return c;
}
const action = (d, c) => d.ignitions(0).find(x => x.card === c);
async function use(d, c) {
  const ig = action(d, c);
  assert.ok(ig, c.def.name);
  assert.ok((await d.ignite(0, c.uid, ig.key)).ok);
}
async function play(d, id) {
  const c = take(d, id);
  assert.ok((await d.activateSpell(0, c.uid)).ok, c.def.name);
  return c;
}

test('喷气龙推荐构筑可联机、可复盘，保留原版青眼和自由对战的对手池', () => {
  assert.ok(validDeck(recommended, true));
  assert.equal(recommended.main.length, 20);
  assert.equal(recommended.extra.length, 6);
  assert.ok(synchroRoutes(recommended).every((r) => r.reachable));
  assert.equal(PLAYER_DECKS[recommended.id], recommended);
  assert.ok(!Object.hasOwn(PLAY_DECKS, recommended.id));
  assert.ok(!PLAY_DECKS.blueEyes.main.includes(jet));
  const decks = retryDecks({ myDeckKey: recommended.id, oppKey: 'blueEyes' });
  assert.deepEqual(decks.map((d) => d.main), [recommended.main, blueEyes.main]);
});

test('后攻用旋律丢弃喷气龙，亚白龙和白龙展开，雷击后喷气龙复活，三次直攻获胜', async () => {
  const d = game(recommended), pl = d.P(0), count = verifyZones(d);
  take(d, 'red_resonator', 'field', 1);
  const jetCard = take(d, jet);
  await play(d, melody);
  assert.ok(pl.gy.includes(jetCard));
  await use(d, pl.hand.find((x) => x.id === alt));
  assert.ok((await d.useSkill(0)).ok);
  assert.ok((await d.normalSummon(0, pl.hand.find((x) => x.id === white).uid)).ok);
  await play(d, 'p12580477');
  assert.ok(d.allMonsters(0).includes(jetCard));
  await d.enterBattle();
  for (const attacker of d.allMonsters(0)) {
    assert.deepEqual(d.attackTargets(0, attacker), ['direct']);
    await d.attack(0, attacker.uid, 'direct');
  }
  assert.equal(d.winner, 0);
  assert.equal(verifyZones(d), count);
});

test('青眼预设全卡可用，六个额外卡位的路线都能直接同调', async () => {
  assert.equal(blueEyes.ace, white);
  assert.ok(validDeck(blueEyes, true));
  for (const id of [...blueEyes.main, ...blueEyes.extra, jet]) {
    assert.ok(['custom', 'full'].includes(CARDS[id].impl), id);
    assert.ok(CARDS[id].text);
  }
  assert.equal(blueEyes.extra.length, 6);
  for (const { target, routes } of synchroRoutes(blueEyes)) {
    assert.ok(routes.length, target.name);
    const d = game(), t = d.P(0).extra.find(x => x.id === target.id);
    const r = routes[0], ids = [r.tuner, ...r.nonTuners].map(x => take(d, x.id, 'field').uid);
    const count = verifyZones(d);
    assert.ok((await d.synchroSummon(0, t.uid, ids)).ok);
    assert.equal(d.controllerOf(t), 0);
    assert.equal(verifyZones(d), count);
  }
});

test('旋律需有手牌代价，丢弃传说的白石后检索 2 只龙，白石再检索 1 次', async () => {
  const d = game(), pl = d.P(0), spell = take(d, melody);
  assert.ok(!d.canActivateSpell(0, spell));
  const stone = take(d, legend), n = verifyZones(d);
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.deepEqual(pl.hand.map(x => x.id), [white, alt, white]);
  assert.ok(pl.gy.includes(stone));
  await d.endTurn();
  assert.equal(pl.hand.length, 3);
  assert.equal(verifyZones(d), n);
});

test('亚白龙须展示白龙，不能通常召唤或重复登场，破坏后禁攻且不污染其他副本', async () => {
  const d = game(), a = take(d, alt), b = take(d, alt), pl = d.P(0);
  pl.noTribute = true;
  assert.ok(!d.canNormalSummon(0, a) && !action(d, a));
  const held = take(d, white);
  await use(d, a);
  assert.ok(!action(d, b) && pl.hand.includes(held));
  assert.ok(d.gMatch(a, { arch: 'Blue-Eyes White Dragon' }));
  assert.ok(!a.def.cannotSpecial && b.def.cannotSpecial && CARDS[alt].cannotSpecial);
  const victim = take(d, 'red_resonator', 'field', 1);
  await use(d, a);
  assert.ok(d.P(1).gy.includes(victim));
  d.phase = 'battle';
  assert.ok(!d.canAttack(0, a));
  const sim = d.clone(7), copy = sim.P(0).monsters.find(Boolean);
  await sim.gBounce(copy); sim.changed();
  assert.ok(copy.def.cannotSpecial && !a.def.cannotSpecial);
  d.toGY(a);
  assert.ok(d.gMatch(a, { arch: 'Blue-Eyes White Dragon' }) && !a.def.cannotSpecial);
});

test('贤士通常召唤检索不同名 1 星光调整，手牌效果送墓己方效果怪兽再拉青眼', async () => {
  const d = game(), c = take(d, sage), pl = d.P(0);
  assert.ok((await d.normalSummon(0, c.uid)).ok);
  assert.equal(pl.hand.length, 1);
  assert.ok([ancients, legend].includes(pl.hand[0].id));
  const other = take(d, sage);
  await use(d, other);
  assert.ok(pl.gy.includes(c) && pl.gy.includes(other));
  assert.equal(d.faceUpMonsters(0)[0].id, white);
});

test('龙之灵庙按通常怪兽追加堆墓，太古的白石只在送墓回合结束生效，除外回收不复制卡', async () => {
  const d = game(), pl = d.P(0), count = verifyZones(d);
  await play(d, shrine);
  const stone = pl.gy.find(c => c.id === ancients), dragon = pl.gy.find(c => c.id === white);
  assert.ok(stone && dragon);
  assert.ok(!d.canActivateSpell(0, take(d, shrine)));
  await d.endTurn();
  assert.equal(d.faceUpMonsters(0).length, 1);
  await d.endTurn();
  assert.equal(d.faceUpMonsters(0).length, 1);
  await use(d, stone);
  assert.ok(pl.banished.includes(stone) && pl.hand.includes(dragon));
  assert.equal(verifyZones(d), count);
});

test('青眼龙轰临限制首只白龙和本回合龙族同调，除外区也可选', async () => {
  const d = game(), pl = d.P(0), t = take(d, sage, 'field');
  const dragons = [take(d, white, 'banished'), take(d, white), take(d, white)];
  await play(d, roar);
  assert.ok(d.faceUpMonsters(0).includes(dragons[0]));
  assert.equal(dragons[0].pos, 'def');
  assert.ok(!d.canActivateSpell(0, take(d, roar)));
  const wall = pl.extra.find(c => c.id === 'p9348522'), sc = pl.extra.find(c => c.id === azure);
  assert.ok(!d.synchroCombos(0, wall).length);
  assert.ok(d.validMaterials(0, sc, [t.uid, dragons[0].uid]));
  await d.endTurn(); await d.endTurn();
  assert.ok(d.synchroCombos(0, wall).length);
});

test('精灵龙和苍眼银龙各自限制素材，精灵龙可换出苍眼，保护只覆盖当时的龙族', async () => {
  const d = game(), p = d.P(0), a = take(d, alt), w = take(d, white), t = take(d, legend, 'field');
  await use(d, a);
  const sc = p.extra.find(c => c.id === azure), s = p.extra.find(c => c.id === silver);
  assert.ok(!d.validMaterials(0, s, [t.uid, a.uid]));
  const other = take(d, 'red_dragon', 'field');
  assert.ok(!d.validMaterials(0, sc, [t.uid, other.uid]));
  assert.ok((await d.synchroSummon(0, sc.uid, [t.uid, a.uid])).ok);
  assert.equal(p.hand.filter(c => c.id === white).length, 2);
  await use(d, sc);
  assert.ok(p.gy.includes(sc) && d.zoneOf(s) && s.pos === 'def');
  assert.ok(d.effectImmune(s) && d.effectImmune(other));
  d.removeFrom(p.hand, w); d.toGY(w);
  await d.endTurn();
  assert.ok(d.zoneOf(s) && d.effectImmune(s));
  await d.endTurn();
  assert.ok(d.zoneOf(w) && !d.effectImmune(s));
});

test('精灵龙只对墓地发动开无效窗口，支付除外代价后仍能无效且同回合限一次', async () => {
  const d = game(), sc = take(d, azure, 'field', 1);
  d.controllers[1] = { choose(d, p, req) {
    const negate = req.options.find(x => x.card === sc && x.meta?.type === 'negate');
    return negate ? [negate.value] : [];
  } };
  const w = take(d, white, 'gy'), stone = take(d, ancients, 'gy');
  const hand = take(d, sage);
  const opts = d.gResponses(1, { event: 'chain', link: { card: hand, kind: 'monster', p: 0 } });
  assert.ok(!opts.some(x => x.card === sc && x.type === 'negate'));
  await use(d, stone);
  assert.ok(d.P(0).banished.includes(stone) && d.P(0).gy.includes(w));
  assert.ok(sc.used.n0);
  await d.chainRun({ p: 0, card: w, kind: 'monster', name: '墓地触发', resolve: async () => { d.draw(0); } });
  assert.equal(d.P(0).hand.length, 2);
});

test('白之灵龙在手牌及墓地算通常怪兽，出场除外魔陷后解放换白龙', async () => {
  const d = game(), p = d.P(0), s = take(d, spirit), w = take(d, white);
  const set = take(d, 'mirror_force', 'st', 1);
  take(d, 'red_resonator', 'field', 1);
  assert.ok(d.gMatch(s, { normal: true }));
  d.removeFrom(p.hand, s); d.place(0, s, 'atk', 'special'); await d.summonFx(s, 'special');
  assert.ok(!d.gMatch(s, { normal: true }) && d.P(1).banished.includes(set));
  await use(d, s);
  assert.ok(p.gy.includes(s) && d.gMatch(s, { normal: true }) && d.zoneOf(w));
});

test('疾风弹清空对方场面，本回合禁止白龙和视为白龙的亚白龙攻击', async () => {
  const d = game(), a = take(d, alt), w = take(d, white, 'field'), t = take(d, sage, 'field');
  take(d, white); await use(d, a);
  take(d, 'red_resonator', 'field', 1); take(d, 'vice_dragon', 'field', 1);
  await play(d, burst);
  assert.equal(d.allMonsters(1).length, 0);
  d.phase = 'battle';
  assert.ok(!d.canAttack(0, a) && !d.canAttack(0, w) && d.canAttack(0, t));
});

test('喷气龙应破坏出场，保护其他卡，战斗前弹回目标，自己被破坏不会立即复活', async () => {
  const d = game(), w = take(d, white, 'field'), c = take(d, jet), victim = take(d, 'red_resonator', 'field', 1);
  await d.kill(victim, '战斗破坏');
  assert.ok(d.zoneOf(c));
  await d.chainRun({ p: 1, name: '效果破坏', kind: 'spell', resolve: () => d.kill(w, '效果破坏') });
  assert.ok(d.zoneOf(w));
  const other = take(d, 'vice_dragon', 'field', 1);
  d.phase = 'battle';
  await d.attack(0, c.uid, other.uid);
  assert.ok(d.P(1).hand.includes(other) && d.P(1).lp === 8000);
  await d.endTurn();
  await d.kill(c, '战斗破坏');
  assert.ok(d.P(0).gy.includes(c));
  await d.kill(w, '战斗破坏');
  assert.ok(d.zoneOf(c));
});

test('困难 AI 能用青眼完成实战，各区实例总数保持不变', async () => {
  const d = new Duel({ decks: [blueEyes, DECKS.yusei], first: 1, seed: 73, controllers: [AI, AI] });
  const count = verifyZones(d);
  await d.start();
  while (!d.over() && d.turn < 80) {
    await AI.takeTurn(d, d.current, 'hard');
    assert.equal(verifyZones(d), count);
  }
  assert.ok(d.over() && d.stats[0].summoned.some(id => [white, alt, spirit].includes(id)));
});
