'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS } = require('../src/cards');
const { Duel } = require('../src/engine');
const { decks } = require('../src/theme-classics');
const { setup } = require('../src/tutorial');
const { verifyZones } = require('./zones');
const AI = require('../src/ai');

const seals = ['p33396948', 'p7902349', 'p70903634', 'p44519536', 'p8124921'];
const pieces = seals.slice(0, 4), last = seals[4];
const charity = 'p79571449', factory = 'p90928333', incarnate = 'p58604027', blaze = 'p64043465';
const channeler = 'p90238142', perfumer = 'p39392286', queen = 'p75064463';
const hunting = 'p75782277', lady = 'p91932350', sisters = 'p12206212', mirror = 'p90219263', slash = 'p63261835';
const cyber = 'p70095154', core = 'p23893227', herz = 'p56364287', vier = 'p29975188', next = 'p1142880';
const duplication = 'p63995093', repair = 'p86686671', revival = 'p33041277';
const trap = 'p4178474', pot = 'p55144522';
const padding = ['mst', 'fissure', 'tuning', 'rush_recklessly', 'double_summon', 'mirror_force', 'scrap_iron',
  'monster_reborn', 'threatening_roar', 'into_the_void'];
const ctl = { choose(d, p, req) {
  if (req.kind === 'chainResp' || req.kind === 'summonTrap') return [];
  if (req.kind === 'removal') {
    const target = req.options.find(x => x.card && d.controllerOf(x.card) === d.opp(p));
    if (target) return [target.value];
  }
  return req.options.slice(0, req.min || 1).map(o => o.value);
} };
function build(cfg, i) {
  const ids = [cfg.hand, cfg.gy, cfg.st, cfg.monsters, cfg.deck, cfg.deckTop].flatMap(x => x || []).map(x => x.id || x);
  const main = ids.filter(id => CARDS[id].mtype !== 'synchro');
  const extra = ids.filter(id => CARDS[id].mtype === 'synchro').concat(cfg.extra || []);
  const fill = padding.filter(id => !ids.includes(id)).flatMap(id => [id, id, id]);
  return { name: '测试' + i, main: main.concat(fill).slice(0, 20), extra };
}
async function game(a = {}, b = {}) {
  const players = [a, b];
  const d = new Duel({ decks: players.map(build), controllers: [ctl, ctl], seed: 142, shuffle: false,
    setup: setup({ players, label: '经典主题' }) });
  await d.start();
  return d;
}
const inHand = (d, id, p = 0) => d.P(p).hand.find(c => c.id === id);
const field = (d, id, p = 0) => d.allMonsters(p).find(c => c.id === id);
const has = (list, id) => list.some(c => c?.id === id);
const count = (list, id) => list.filter(c => c?.id === id).length;
const action = (d, id) => d.ignitions(0).find(x => x.card.id === id);
const playable = (d, id) => d.canActivateSpell(0, inHand(d, id));
async function use(d, id) {
  const x = action(d, id);
  assert.ok(x, CARDS[id].name + ' 应可发动');
  const n = verifyZones(d, '发动前');
  const r = await d.ignite(0, x.card.uid, x.key);
  assert.ok(r.ok, r.err);
  assert.equal(verifyZones(d, '发动后'), n);
}
async function play(d, id) {
  assert.ok(playable(d, id), CARDS[id].name + ' 应可发动');
  const n = verifyZones(d, '魔法发动前');
  const r = await d.activateSpell(0, inHand(d, id).uid);
  assert.ok(r.ok, r.err);
  assert.equal(verifyZones(d, '魔法结算后'), n);
}
async function normal(d, id) {
  const result = await d.normalSummon(0, inHand(d, id).uid);
  assert.ok(result.ok, result.err);
}
function won(d, p) {
  assert.equal(d.winner, p);
  assert.equal(d.phase, 'over');
  assert.match(d.endReason, /艾克佐迪亚/);
  assert.ok(seals.every(id => inHand(d, id, p)));
}

test('艾克佐迪亚起手集齐五种部件，即使后攻也在第一回合前获胜', async () => {
  const d = new Duel({ decks: [build({}, 0), build({ hand: seals }, 1)], shuffle: false, first: 0 });
  await d.start();
  won(d, 1);
  assert.equal(d.turn, 0);
  assert.ok(!(await d.endTurn()).ok);
  assert.equal(d.turn, 0);
});
test('同名重复、墓地或场上的部件、缺少本体均不能触发特殊胜利', async () => {
  const d = await game({ hand: [...pieces, pieces[1]], gy: [last], monsters: [last] },
    { hand: [...seals.slice(1), last], gy: [seals[0]] });
  assert.equal(d.winner, null);
  assert.equal(d.phase, 'main');
  d.changed();
  assert.equal(d.winner, null);
});
test('抽卡阶段集齐立即结束，不进入主要阶段；直接抽卡也可触发', async () => {
  const d = await game({}, { hand: pieces, deckTop: last });
  await d.endTurn();
  won(d, 1);
  const x = await game({ hand: [...pieces, pieces[2]], deckTop: last });
  const sim = x.clone();
  assert.ok(sim.draw(0));
  won(sim, 0);
  assert.equal(x.winner, null);
  assert.ok(x.draw(0));
  won(x, 0);
});
test('天使的施舍抽齐后在同一效果内丢弃部件，不提前判胜', async () => {
  const d = await game({ hand: [...pieces, charity], deckTop: last });
  let discards = 0;
  d.controllers[0] = { choose(state, p, req) {
    if (req.kind !== 'discard') return ctl.choose(state, p, req);
    if (!discards++) {
      assert.ok(seals.every(id => inHand(state, id)));
      state.changed();
      assert.equal(state.winner, null);
      return [inHand(state, last).uid];
    }
    return [req.options.find(x => !x.card.def.seal).value];
  } };
  await play(d, charity);
  assert.equal(discards, 2);
  assert.equal(d.winner, null);
  assert.ok(has(d.P(0).gy, last));
});
test('天使的施舍完整结算，最后留下五种部件才获胜', async () => {
  const d = await game({ hand: [...pieces, charity], deckTop: last });
  let discards = 0;
  d.controllers[0] = { choose(state, p, req) {
    if (req.kind !== 'discard') return ctl.choose(state, p, req);
    discards++;
    assert.equal(state.winner, null);
    return [req.options.find(x => !x.card.def.seal).value];
  } };
  await play(d, charity);
  assert.equal(discards, 2);
  won(d, 0);
});
test('三眼怪和黑森林女巫被破坏后检索最后的部件', async () => {
  for (const id of ['p26202165', 'p78010363']) {
    const d = await game({ hand: pieces, deck: [last], monsters: [id] });
    const n = verifyZones(d, '检索前');
    await d.kill(field(d, id), '被效果破坏');
    won(d, 0);
    assert.equal(verifyZones(d, '检索后'), n);
  }
});
test('暗的量产工厂只能回收两只通常怪兽，回收左右足可以获胜', async () => {
  const d = await game({ hand: [factory, ...seals.slice(0, 3)], gy: seals.slice(3) });
  await play(d, factory);
  won(d, 0);
  const x = await game({ hand: [factory], gy: [seals[0], last] });
  assert.equal(playable(x, factory), false);
});
test('召唤神不能通常召唤，解放部件后按墓地数量加攻，结束阶段取回最后一件获胜', async () => {
  const d = await game({ hand: [...pieces, incarnate], monsters: [last, 'speed_warrior'] });
  assert.ok(!d.canNormalSummon(0, inHand(d, incarnate)));
  await use(d, incarnate);
  const boss = field(d, incarnate);
  assert.equal(d.atk(boss), 1000);
  await d.kill(boss, '被效果破坏');
  assert.ok(d.zoneOf(boss));
  await d.endTurn();
  won(d, 0);
  const x = await game({ hand: [incarnate], monsters: [{ id: last, faceUp: false, pos: 'def' }] });
  assert.ok(!action(x, incarnate));
});
test('魔神火炎炮送墓部件并弹回对手，发动与场上起动共用次数', async () => {
  const d = await game({ st: [blaze, blaze], deck: seals.slice(1) }, { monsters: ['max_warrior', 'speed_warrior'] });
  await use(d, blaze);
  assert.equal(d.P(0).gy.filter(x => x.def.seal).length, 1);
  assert.equal(d.allMonsters(1).length, 1);
  assert.ok(!action(d, blaze));
  assert.equal(d.P(0).st.filter(c => c?.id === blaze && c.faceUp).length, 1);
  await d.endTurn(); await d.endTurn();
  await use(d, blaze);
  assert.equal(d.P(0).gy.filter(x => x.def.seal).length, 2);
  assert.equal(d.allMonsters(1).length, 0);
});

test('神鹰替代调整只用于裂碎爪，不能扩展到任意同调怪兽或非神鹰素材', async () => {
  const d = await game({ monsters: [perfumer, channeler], extra: [slash, 'stardust'] });
  assert.deepEqual(d.synchroOptions(0).map(x => x.sc.id), [slash]);
  const [sc] = d.P(0).extra;
  const result = await d.synchroSummon(0, sc.uid, d.allMonsters(0).map(x => x.uid));
  assert.ok(result.ok);
  assert.ok(field(d, slash));
  const x = await game({ monsters: ['max_warrior', 'max_warrior'], extra: [slash] });
  assert.equal(x.synchroOptions(0).length, 0);
  const y = await game({ monsters: [lady, 'max_warrior'], extra: [slash] });
  assert.equal(y.synchroOptions(0).length, 1);
  const z = await game({ monsters: ['debris_dragon', 'debris_dragon'], extra: [slash] });
  assert.equal(z.synchroOptions(0).length, 0);
});
test('通灵者必须丢弃神鹰卡，调香师登场检索万华镜，三姐妹不能通常召唤', async () => {
  const d = await game({ hand: [channeler, queen], deck: [perfumer, mirror], extra: [slash] });
  await normal(d, channeler);
  await use(d, channeler);
  assert.ok(has(d.P(0).gy, queen));
  assert.equal(field(d, perfumer).pos, 'def');
  assert.ok(inHand(d, mirror));
  const x = await game({ monsters: [channeler], hand: [pot], deck: [perfumer] });
  assert.ok(!action(x, channeler));
  const y = await game({ monsters: [perfumer, 'max_warrior'], hand: [mirror, sisters] });
  assert.equal(y.canNormalSummon(0, inHand(y, sisters)), false);
  await play(y, mirror);
  assert.ok(field(y, sisters));
  const z = await game({ monsters: [{ id: perfumer, faceUp: false, pos: 'def' }], hand: [mirror, sisters] });
  assert.equal(playable(z, mirror), false);
});
test('狩猎场强化鸟兽族、破坏对方后场，女郎１另给双方风属性加攻', async () => {
  const d = await game({ hand: [hunting, lady] }, { st: ['mirror_force'], monsters: [queen] });
  await play(d, hunting);
  await normal(d, lady);
  assert.ok(has(d.P(1).gy, 'mirror_force'));
  for (const c of [field(d, lady), field(d, queen, 1)]) {
    assert.equal(d.atk(c), c.def.atk + 500);
    assert.equal(d.defv(c), c.def.def + 200);
  }
});
test('裂碎爪响应魔法每回合一次，可以响应对方正常结算的魔法', async () => {
  const d = await game({ hand: [pot, pot], monsters: [{ id: slash, extra: true }] },
    { monsters: ['max_warrior', 'speed_warrior'], hand: [pot] });
  await play(d, pot); await play(d, pot);
  assert.equal(d.allMonsters(1).length, 1);
  await d.endTurn();
  assert.ok((await d.activateSpell(1, inHand(d, pot, 1).uid)).ok);
  assert.equal(d.allMonsters(1).length, 0);
});
test('裂碎爪响应陷阱，先结算雷破的破坏，再弹回剩余的怪兽', async () => {
  const d = await game({ hand: [queen], st: [trap], monsters: [{ id: slash, extra: true }] },
    { monsters: ['max_warrior', 'speed_warrior'] });
  await use(d, trap);
  assert.equal(d.allMonsters(1).length, 0);
  assert.equal(d.P(1).gy.length, 1);
  assert.equal(d.P(1).hand.length, 1);
});
test('怪兽起动后连锁 2 的雷破也会触发留场的裂碎爪', async () => {
  const d = await game({ monsters: [channeler, { id: slash, extra: true }], hand: [queen], deck: [perfumer] },
    { monsters: ['max_warrior'], st: [trap], hand: ['speed_warrior'] });
  d.controllers[1] = { choose(state, p, req) {
    if (req.kind === 'chainResp') return [req.options[0].value];
    return ctl.choose(state, p, req);
  } };
  await use(d, channeler);
  assert.ok(has(d.P(1).gy, trap));
  assert.ok(has(d.P(0).gy, channeler));
  assert.ok(field(d, slash));
  assert.ok(field(d, perfumer));
  assert.ok(inHand(d, 'max_warrior', 1));
});
test('神鹰羽毛休憩回收裂碎爪时进额外卡组，场上有高星神鹰时抽二', async () => {
  const rest = 'p39275698';
  const d = await game({ monsters: [{ id: slash, extra: true }, sisters], gy: [perfumer, lady], hand: [rest] });
  d.toGY(field(d, slash));
  await play(d, rest);
  assert.ok(has(d.P(0).extra, slash));
  assert.ok(!has(d.P(0).deck, slash));
  assert.equal(d.P(0).hand.length, 2);
});

test('电子龙核通常召唤检索，机械复制术从卡组召唤两只电子龙本体', async () => {
  const d = await game({ hand: [core, duplication], deck: [cyber, cyber, core, repair] });
  await normal(d, core);
  assert.ok(inHand(d, repair));
  await play(d, duplication);
  assert.equal(count(d.allMonsters(0), cyber), 2);
  assert.equal(count(d.allMonsters(0), core), 1);
  assert.ok(has(d.P(0).deck, core));
});
test('机械复制术检查当前攻击力、表侧状态、空位和卡组同名卡', async () => {
  const d = await game({ hand: [duplication], monsters: [core, vier], deck: [cyber] });
  assert.equal(d.atk(field(d, core)), CARDS[core].atk + 500);
  assert.equal(d.defv(field(d, core)), CARDS[core].def + 500);
  assert.ok(!playable(d, duplication));
  const x = await game({ hand: [duplication], monsters: [{ id: core, pos: 'def', faceUp: false }], deck: [cyber] });
  assert.ok(!playable(x, duplication));
  const y = await game({ hand: [duplication], monsters: [core], deck: [core] });
  assert.ok(!playable(y, duplication));
  const full = await game({ hand: [duplication], monsters: [core, 'max_warrior', 'max_warrior', 'speed_warrior', 'speed_warrior'], deck: [cyber] });
  assert.ok(!playable(full, duplication));
  const z = await game({ hand: [duplication], monsters: [core, 'max_warrior', 'max_warrior', 'speed_warrior'], deck: [cyber, cyber] });
  await play(z, duplication);
  assert.equal(count(z.allMonsters(0), cyber), 1);
  assert.equal(count(z.P(0).deck, cyber), 1);
});
test('机械复制术可以只选一只，其他机械族按原本卡名处理', async () => {
  const id = 'tuningware';
  const d = await game({ hand: [duplication], monsters: [id], deck: [id, id, cyber] });
  d.controllers[0] = { choose(state, p, req) {
    return req.kind === 'yesno' ? [false] : ctl.choose(state, p, req);
  } };
  await play(d, duplication);
  assert.equal(count(d.allMonsters(0), id), 2);
  assert.equal(count(d.P(0).deck, id), 1);
  assert.ok(!field(d, cyber));
});
test('电子龙核检索与墓地效果共用同名次数，除外时须只有对方有怪兽', async () => {
  const d = await game({ hand: [core], deck: [cyber, repair] }, { monsters: ['max_warrior'] });
  await normal(d, core);
  d.toGY(field(d, core));
  assert.ok(!action(d, core));
  await d.endTurn(); await d.endTurn();
  await use(d, core);
  assert.ok(has(d.P(0).banished, core));
  assert.ok(field(d, cyber));
  const x = await game({ gy: [core], deck: [cyber] });
  assert.ok(!action(x, core));
});
test('革新系统区分手牌和墓地中的电子龙卡名，保护只维持到离场', async () => {
  const d = await game({ hand: [revival, core] });
  assert.ok(!playable(d, revival));
  const x = await game({ hand: [revival], gy: ['p26439287'] });
  assert.ok(!playable(x, revival));
  const y = await game({ hand: [revival], gy: ['p5373478'] });
  await play(y, revival);
  const c = field(y, 'p5373478');
  await y.kill(c, '被效果破坏');
  assert.ok(y.zoneOf(c));
  await y.kill(c, '被战斗破坏');
  assert.ok(y.P(0).gy.includes(c));
  assert.equal(y.effectImmune(c), false);
});
test('次代丢弃电子龙并复活，四代随后守备登场并强化电子龙', async () => {
  const d = await game({ hand: [next, cyber, vier] });
  assert.ok(!action(d, vier));
  await use(d, next);
  assert.ok(field(d, next));
  assert.ok(field(d, cyber));
  await use(d, vier);
  assert.equal(field(d, vier).pos, 'def');
  assert.equal(d.atk(field(d, cyber)), 2600);
});
test('电子龙芯改变等级限本回合，使用后本回合送墓不能再检索', async () => {
  const d = await game({ hand: [revival], gy: [herz], deck: [cyber] });
  await play(d, revival);
  assert.equal(d.level(field(d, herz)), 5);
  await d.kill(field(d, herz), '被战斗破坏');
  assert.ok(!inHand(d, cyber));
  const x = await game({ hand: [revival], gy: [herz], deck: [cyber] });
  await play(x, revival);
  await x.endTurn();
  assert.equal(x.level(field(x, herz)), 1);
  await x.kill(field(x, herz), '被战斗破坏');
  assert.ok(inHand(x, cyber));
});
test('电子修理工厂需要墓地有电子龙，同名每回合只能发动一次', async () => {
  const d = await game({ hand: [repair, repair], gy: [core], deck: [cyber, cyber] });
  await play(d, repair);
  assert.ok(inHand(d, cyber));
  assert.ok(!playable(d, repair));
  const x = await game({ hand: [repair], gy: ['p26439287'], deck: [cyber] });
  assert.ok(!playable(x, repair));
});
test('AI 搜索缺失的部件，且不会把唯一部件作为弃牌首选', async () => {
  const d = await game({ hand: [...pieces, 'speed_warrior'], monsters: ['p26202165'], deck: [pieces[1], last] });
  d.controllers[0] = AI;
  const values = await AI.choose(d, 0, { kind: 'discard', min: 1, max: 1,
    options: d.P(0).hand.map(card => ({ card, value: card.uid })) });
  assert.deepEqual(values, [inHand(d, 'speed_warrior').uid]);
  await d.kill(field(d, 'p26202165'), '被效果破坏');
  won(d, 0);
});
test('三个主题轮换 AI 对战，每局能结束且每回合区域内实体卡不丢失、不重复', async () => {
  const list = [decks.harpie, decks.cyberDragon, decks.exodia];
  for (let i = 0; i < list.length; i++) {
    const d = new Duel({ decks: [list[i], list[(i + 1) % list.length]], seed: 317 + i, controllers: [AI, AI] });
    const n = verifyZones(d, '初始');
    await d.start();
    while (!d.over() && d.turn < 50) {
      await AI.takeTurn(d, d.current, 'greedy');
      assert.equal(verifyZones(d, '对战'), n);
    }
    assert.ok(d.over());
  }
});
