'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const { CARDS } = require('../src/cards');
const { Duel } = require('../src/engine');
const AI = require('../src/ai');
const { verifyZones } = require('./zones');
const { roomHub } = require('../tools/rooms');

const turtle = 'p55063751', offer = 'g:kaiju:offer', self = 'g:kaiju:self';
const ref = 'p6172122', dragoon = 'p37818794', red = 'p74677422', dark = 'p46986414';
const trap = 'p29401950', sangan = 'p26202165';
const vanilla = Object.values(CARDS).filter(c => c.level === 4 && c.mtype === 'normal' && c.impl === 'full')
  .slice(0, 20).map(c => c.id);
const deck = {
  name: '海龟测试', skill: 'security', extra: [dragoon],
  main: [ref, turtle, turtle, turtle, 'monster_reborn', red, dark, trap, sangan, 'red_resonator', ...vanilla.slice(0, 10)],
};
function game() {
  const d = new Duel({ decks: [deck, deck], seed: 17, shuffle: false });
  d.current = 0; d.turn = 2; d.phase = 'main';
  return d;
}
function give(d, p, id, area = 'hand') {
  const pl = d.P(p), c = pl.deck.find(x => x.id === id);
  assert.ok(c && d.removeFrom(pl.deck, c), id);
  if (area === 'field' || area === 'set') assert.ok(d.place(p, c, area === 'field' ? 'atk' : 'set', 'special'));
  else if (area === 'st') { pl.st[d.freeZone(p, 'st')] = c; c.setTurn = 0; }
  else pl[area].push(c);
  return c;
}
const acts = (d, p, c) => d.handActions(p, c).map(x => x.key);

test('Node 与浏览器加载同一张海龟坏兽，明示指示物尚未实现', () => {
  const lib = require('../src/theme-kaiju'), scope = {};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/theme-kaiju'), 'utf8'), scope);
  assert.deepEqual(lib.add, [55063751]);
  assert.equal(typeof scope.ThemeKaiju.install, 'function');
  const copy = { [turtle]: { official: '保留本地资料' } };
  scope.ThemeKaiju.configure(copy);
  assert.equal(copy[turtle].official, '保留本地资料');
  assert.equal(copy[turtle].text, CARDS[turtle].text);
  assert.match(copy[turtle].text, /未实现坏兽指示物/);
  assert.match(copy[turtle].short, /不含指示物效果/);
  assert.deepEqual([CARDS[turtle].level, CARDS[turtle].atk, CARDS[turtle].def, CARDS[turtle].arch], [8, 2200, 3000, 'Kaiju']);
});

test('真实先攻真红眼结合后，后手解放有弃牌的龙骑兵，不取对象、不开连锁、不会记作击杀', async () => {
  const d = new Duel({ decks: [deck, deck], seed: 9, shuffle: false });
  const n = verifyZones(d);
  await d.start();
  const pl = d.P(0), spell = pl.hand.find(x => x.id === ref);
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  const boss = d.faceUpMonsters(0)[0];
  assert.equal(boss.id, dragoon);
  await d.endTurn();
  assert.equal(d.current, 1);
  const hand = pl.hand.length, guests = d.P(1).hand.filter(x => x.id === turtle);
  assert.ok(hand && d.effectImmune(boss) && !d.canTargetEffect(boss, 1));
  assert.deepEqual(d.kaijuTributes(1), [boss]);
  const events = [];
  d.controllers[0] = { choose(duel, p, req) { events.push(req.kind); return [req.options[0].value]; } };
  assert.ok(acts(d, 1, guests[0]).includes('ig:' + offer));
  assert.ok((await d.ignite(1, guests[0].uid, offer)).ok);
  assert.ok(pl.gy.includes(boss));
  assert.deepEqual(events, []);
  assert.equal(pl.hand.length, hand);
  assert.equal(d.P(1).summonsLeft, 1);
  assert.equal(d.stats[1].kills, 0);
  assert.deepEqual(d.stats[0].summoned, [dragoon]);
  assert.deepEqual(d.stats[1].summoned, [turtle]);
  assert.equal(pl.lastSummonTurn, 1);
  assert.equal(d.P(1).lastSummonTurn, 2);
  assert.equal(guests[0].owner, 1);
  assert.equal(d.controllerOf(guests[0]), 0);
  assert.equal(guests[0].pos, 'atk');
  assert.equal(guests[0].summonKind, 'special');
  assert.deepEqual(acts(d, 1, guests[1]), ['ig:' + self]);
  assert.ok((await d.ignite(1, guests[1].uid, self)).ok);
  assert.equal(d.controllerOf(guests[1]), 1);
  assert.deepEqual(acts(d, 1, guests[2]), []);
  assert.ok(!(await d.ignite(1, guests[2].uid, self)).ok);
  await d.enterBattle();
  assert.ok((await d.attack(1, guests[1].uid, guests[0].uid)).ok);
  assert.ok(d.P(1).gy.includes(guests[0]) && d.P(1).gy.includes(guests[1]));
  assert.equal(verifyZones(d), n);
});

test('双方场满依然可把对方里侧怪兽解放，原位置放置，选取前不泄露身份，弹回原持有者手牌', async () => {
  const d = game(), c = give(d, 0, turtle), n = verifyZones(d);
  for (const p of [0, 1]) for (const i of d.P(p).monsters.keys()) give(d, p, vanilla[i], i === 1 ? 'set' : 'field');
  const hidden = d.P(1).monsters[1];
  d.controllers[0] = { choose(duel, p, req) {
    assert.equal(req.kind, 'kaijuTribute');
    assert.ok(req.nonTarget);
    assert.equal(req.options.length, d.P(1).monsters.length);
    const op = req.options[1];
    assert.equal(op.value, hidden.uid);
    assert.ok(!op.card && !op.label.includes(hidden.def.name));
    return [op.value];
  } };
  assert.equal(d.freeZone(0), -1); assert.equal(d.freeZone(1), -1);
  assert.ok((await d.ignite(0, c.uid, offer)).ok);
  assert.equal(d.P(1).monsters[1], c);
  assert.ok(d.P(1).gy.includes(hidden));
  const other = give(d, 0, turtle);
  assert.ok(!acts(d, 0, other).includes('ig:' + self));
  await d.gBounce(c);
  assert.ok(d.P(0).hand.includes(c) && !d.P(1).hand.includes(c));
  assert.equal(verifyZones(d), n);
});

test('解放后再处理送墓诱发，召唤响应交给召唤玩家的对手，海龟离场回持有者墓地', async () => {
  const d = game(), c = give(d, 0, turtle), released = give(d, 1, sangan, 'field');
  const trapCard = give(d, 1, trap, 'st'), mine = give(d, 0, trap, 'st');
  const seen = [];
  d.controllers[1] = { choose(duel, p, req) {
    seen.push(req.kind);
    if (req.kind === 'summonTrap') assert.equal(req.target, c);
    return [req.options[0].value];
  } };
  const n = verifyZones(d);
  assert.ok((await d.ignite(0, c.uid, offer)).ok);
  assert.equal(seen[0], 'summonTrap');
  assert.ok(d.P(1).gy.includes(trapCard) && d.P(1).gy.includes(released));
  assert.ok(d.P(0).st.includes(mine) && d.P(0).gy.includes(c));
  assert.equal(released.lastCtl, 1);
  assert.equal(d.P(1).hand.length, 1);
  assert.equal(verifyZones(d), n);
});

test('双方召唤限制、时点和无效选项在执行前复核，不能先放海龟再发动真红眼结合', async () => {
  const d = game(), c = give(d, 0, turtle), spell = give(d, 0, ref);
  assert.ok(!acts(d, 0, c).includes('ig:' + offer));
  const victim = give(d, 1, vanilla[0], 'field');
  for (const prop of ['battle', 'turn', 'fusion', 'badChoice']) {
    if (prop === 'battle') d.phase = 'battle';
    if (prop === 'turn') d.current = 1;
    if (prop === 'fusion') d.P(0).redFusionTurn = d.turn;
    if (prop === 'badChoice') d.controllers[0] = { choose: () => [c.uid] };
    assert.ok(!(await d.gIgnite(0, c, offer)).ok);
    assert.ok(d.P(0).hand.includes(c) && d.zoneOf(victim));
    d.phase = 'main'; d.current = 0; d.P(0).redFusionTurn = null; d.controllers[0] = null;
  }
  assert.ok(d.canActivateSpell(0, spell));
  assert.ok((await d.ignite(0, c.uid, offer)).ok);
  assert.ok(!d.canActivateSpell(0, spell));
  const other = give(d, 0, turtle);
  d.P(0).redFusionTurn = d.turn;
  assert.ok(!(await d.ignite(0, other.uid, self)).ok);
});

test('表侧坏兽限制同时覆盖通常召唤、反转、死者苏生和通用复活，里侧可盖放', async () => {
  const d = game(), a = give(d, 0, turtle, 'field'), b = give(d, 0, turtle);
  give(d, 0, vanilla[0], 'field');
  const grave = give(d, 1, turtle, 'gy'), reborn = give(d, 0, 'monster_reborn');
  assert.ok(!d.canNormalSummon(0, b) && d.canSetMonster(0, b));
  assert.deepEqual(acts(d, 0, b), ['setTribute']);
  assert.ok(!d.canActivateSpell(0, reborn));
  assert.ok(!d.gTargets(0, { a: 'revive', any: true }, reborn).includes(grave));
  const hidden = give(d, 0, turtle, 'set');
  assert.ok(!(await d.flipSummon(0, hidden.uid)).ok);
  d.changed();
  hidden.faceUp = true;
  d.changed();
  assert.ok(d.zoneOf(a) && d.P(0).gy.includes(hidden));
  const normal = give(d, 1, vanilla[1], 'gy');
  assert.ok((await d.activateSpell(0, reborn.uid)).ok);
  assert.ok(d.zoneOf(normal) && d.P(1).gy.includes(grave));
});

test('困难 AI 的分支可以实际执行海龟行动，副本的场面、手牌和墓地不会回写原局', async () => {
  const d = game(), c = give(d, 0, turtle), target = give(d, 1, dark, 'field');
  const n = verifyZones(d), sim = AI.hiddenClone(d, 0, 5);
  const act = AI.mainActions(sim, 0).find(a => a.key === 'ig:' + offer);
  assert.ok(act && (await AI.apply(sim, 0, act)).ok);
  assert.equal(sim.P(1).monsters[0].id, turtle);
  assert.equal(sim.P(1).monsters[0].owner, 0);
  assert.ok(sim.P(1).gy.some(x => x.uid === target.uid));
  assert.ok(d.P(0).hand.includes(c) && d.zoneOf(target));
  assert.equal(d.P(1).gy.length, 0);
  assert.equal(verifyZones(d), n); assert.equal(verifyZones(sim), n);
});

test('本地双人房间可选择解放里侧卡，房间仅向操作者公开位置，双方同步看见海龟', async () => {
  const hub = roomHub({ deal: () => ({ first: 0, seed: 6 }) });
  const standard = { ...deck, main: vanilla, extra: [] };
  const host = await hub({ op: 'create', name: '先手', deck: standard });
  const guest = await hub({ op: 'join', name: '后手', code: host.code,
    deck: { ...standard, main: [turtle, ...vanilla.slice(1)] } });
  const send = (p, op = 'state', body = {}) => hub({ op, code: host.code, token: [host, guest][p].token, ...body });
  async function move(p, key) {
    const view = await send(p), index = view.actions.findIndex(x => x.key === key);
    assert.ok(index >= 0, key);
    return send(p, 'move', { index, revision: view.revision });
  }
  await move(0, 'set'); await move(0, 'end');
  const view = await move(1, 'effect');
  assert.deepEqual(view.choice.options, [{ label: '对方怪兽区1 号位' }]);
  assert.equal((await send(0)).choice, undefined);
  const after = await send(1, 'answer', { choices: [0], revision: view.revision });
  assert.equal(after.players[0].monsters[0].id, turtle);
  assert.equal((await send(0)).players[0].monsters[0].id, turtle);
  assert.equal(after.players[0].gy.length, 1);
});
