'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS } = require('../src/cards');
const { Duel } = require('../src/engine');
const { setup } = require('../src/tutorial');
const { synchroRoutes } = require('../src/decklab');
const { decks, add } = require('../src/theme-red');
const { verifyZones } = require('./zones');
const AI = require('../src/ai');

const dragon = 'p74677422', stone = 'p66574418', meteor = 'p27657173', metal = 'p88264978';
const dark = 'p96561011', steel = 'p93969023', knight = 'p85651167', retro = 'p53485634';
const wyvern = 'p67300516', insight = 'p92353449', cards = 'p32566831', blast = 'p52684508';
const banner = 'p39387565', spirit = 'p44397496';
const fill = ['mst', 'fissure', 'tuning', 'double_summon', 'mirror_force', 'scrap_iron', 'monster_reborn', 'rush_recklessly'];
const ctl = { choose(_d, _p, req) {
  if (req.kind === 'chainResp' || req.kind === 'summonTrap') return [];
  return req.options.slice(0, req.min || 1).map(o => o.value);
} };
async function game(a = {}, b = {}) {
  const players = [a, b];
  const decks = players.map((cfg, i) => {
    const ids = [cfg.hand, cfg.gy, cfg.monsters, cfg.st, cfg.deck].flatMap(x => x || []).map(x => x.id || x);
    const main = ids.filter(x => CARDS[x].mtype !== 'synchro');
    const extra = ids.filter(x => CARDS[x].mtype === 'synchro');
    const padding = fill.filter(x => !ids.includes(x)).flatMap(x => [x, x, x]);
    return { name: '测试' + i, main: main.concat(padding).slice(0, 20), extra };
  });
  const d = new Duel({ decks, seed: 701, first: 0, shuffle: false, controllers: [ctl, ctl], setup: setup({ players }) });
  await d.start();
  return d;
}
const has = (zone, id) => zone.some(c => c?.id === id);
const hand = (d, id) => d.P(0).hand.find(x => x.id === id);
const field = (d, id) => d.allMonsters(0).find(x => x.id === id);
const action = (d, id) => d.ignitions(0).find(x => x.card.id === id);
async function use(d, id) {
  const ig = action(d, id);
  assert.ok(ig, CARDS[id].name + ' 应能发动');
  const before = verifyZones(d, id);
  const result = await d.ignite(0, ig.card.uid, ig.key);
  assert.ok(result.ok, result.err);
  assert.equal(verifyZones(d, id), before);
}
async function play(d, id) {
  const c = hand(d, id);
  assert.ok(c && d.canActivateSpell(0, c), CARDS[id].name);
  const result = await d.activateSpell(0, c.uid);
  assert.ok(result.ok, result.err);
}
test('真红眼预设完整，所有额外怪兽都有可行的同调素材', () => {
  const deck = decks.redEyes;
  assert.ok(deck.main.length >= 20 && deck.main.length <= 24);
  assert.equal(deck.ace, dragon);
  assert.ok(deck.main.includes(dragon));
  assert.equal(deck.skill, 'security');
  for (const pid of add) assert.equal(CARDS['p' + pid].impl, 'custom');
  for (const id of deck.main.concat(deck.extra)) {
    const c = CARDS[id];
    assert.ok(c && !['none', 'partial'].includes(c.impl), id);
  }
  assert.equal(synchroRoutes(deck).filter(x => x.reachable).length, deck.extra.length);
});

test('黑石从满场解放自身开空位，不能在同一回合发动回收', async () => {
  const d = await game({ monsters: [stone, 'speed_warrior', 'speed_warrior', 'quillbolt', 'quillbolt'], deck: [dragon], gy: [retro] });
  await use(d, stone);
  assert.ok(field(d, dragon));
  assert.equal(d.freeZone(0), -1);
  assert.ok(!action(d, stone));
  await d.endTurn(); await d.endTurn();
  await use(d, stone);
  assert.ok(hand(d, stone));
  assert.ok(has(d.P(0).deck, retro));
  d.toGY(field(d, 'speed_warrior'));
  assert.ok((await d.normalSummon(0, hand(d, stone).uid)).ok);
  assert.ok(!action(d, stone));
});
test('黑石回收墓地的真红眼同调怪兽时将其送回额外卡组', async () => {
  const d = await game({ monsters: [{ id: 'p28240337', extra: true }], gy: [stone] });
  d.toGY(field(d, 'p28240337'));
  await use(d, stone);
  assert.ok(has(d.P(0).extra, 'p28240337'));
  assert.ok(!has(d.P(0).deck, 'p28240337'));
});
test('黑星龙送墓通常怪兽，暗铁龙除外黑星龙后苏生黑龙，次数和模拟局隔离', async () => {
  const d = await game({ hand: [meteor, metal, metal], deck: [dragon] });
  assert.ok(!action(d, metal));
  await use(d, meteor);
  assert.equal(d.level(field(d, meteor)), 7);
  assert.ok(has(d.P(0).gy, dragon));
  const sim = d.clone();
  await use(sim, metal);
  assert.ok(field(d, meteor));
  await use(d, metal);
  assert.ok(has(d.P(0).banished, meteor));
  await use(d, metal);
  assert.ok(field(d, dragon));
  assert.ok(!action(d, metal));
});
test('暗龙只能解放真红眼黑龙登场，攻击力随墓地龙族变化', async () => {
  const d = await game({ hand: [dark], monsters: [dragon, steel, 'max_warrior'] });
  assert.equal(d.canNormalSummon(0, hand(d, dark)), false);
  await use(d, dark);
  assert.equal(d.atk(field(d, dark)), 2700);
  d.toGY(field(d, steel));
  assert.equal(d.atk(field(d, dark)), 3000);
  const x = await game({ gy: [dark], hand: ['monster_reborn'] });
  assert.ok(!x.canActivateSpell(0, hand(x, 'monster_reborn')));
});
test('洞悉送墓真红眼并检索灵魂，盖放回合不能发动，下一回合能复活黑龙', async () => {
  const d = await game({ hand: [insight, insight], deck: [dragon, spirit, banner] });
  await play(d, insight);
  assert.ok(has(d.P(0).gy, dragon));
  const trap = hand(d, spirit) || hand(d, banner);
  assert.ok(trap);
  assert.ok(!d.canActivateSpell(0, hand(d, insight)));
  const x = await game({ hand: [spirit], gy: [dragon] });
  await x.setSpellTrap(0, hand(x, spirit).uid);
  assert.ok(!action(x, spirit));
  await x.endTurn(); await x.endTurn();
  await use(x, spirit);
  assert.ok(field(x, dragon));
});
test('洞悉不能将黑钢龙、传说的黑石当作真红眼，也不能检索黑炎弹', async () => {
  const d = await game({ hand: [insight], deck: [steel, stone, spirit] });
  assert.ok(!d.canActivateSpell(0, hand(d, insight)));
  const x = await game({ hand: [insight], deck: [dragon, blast, cards] });
  assert.ok(!x.canActivateSpell(0, hand(x, insight)));
});
test('红玉宝牌必须有 7 星真红眼手牌，支付代价后抽二', async () => {
  const d = await game({ hand: [cards, dragon] });
  await play(d, cards);
  assert.equal(d.P(0).hand.length, 2);
  assert.ok(has(d.P(0).gy, dragon));
  const x = await game({ hand: [cards, meteor] });
  assert.ok(!x.canActivateSpell(0, hand(x, cards)));
});
test('铠旋保持表侧、次数每回合重置，被对手破坏可再复活真红眼', async () => {
  const d = await game({ st: [banner], monsters: [knight], gy: [dragon, dragon, metal] });
  await use(d, banner);
  assert.ok(d.P(0).st[0].faceUp);
  assert.ok(!action(d, banner));
  await d.endTurn();
  assert.equal(d.gResponses(0, { event: 'end' }).filter(x => x.card.id === banner).length, 1);
  await d.endTurn();
  await use(d, banner);
  assert.equal(d.allMonsters(0).filter(x => x.id === dragon).length, 2);
  await d.endTurn();
  await d.kill(d.P(0).st[0], '被对方效果破坏');
  assert.ok(field(d, metal));
  assert.ok(has(d.P(0).gy, banner));
});
test('黑炎弹按原本攻击力结算，只有真红眼黑龙本回合禁止攻击', async () => {
  const d = await game({ hand: [blast, steel], monsters: [dragon, knight] });
  d.turn = 3;
  await use(d, steel);
  assert.equal(d.atk(field(d, dragon)), 3000);
  await play(d, blast);
  assert.equal(d.P(1).lp, 5600);
  await d.enterBattle();
  assert.equal(d.canAttack(0, field(d, dragon)), false);
  assert.equal(d.canAttack(0, field(d, knight)), true);
});
test('铁骑士送墓黑钢龙复活黑龙，黑钢龙检索且不会同时留在装备区', async () => {
  const d = await game({ hand: [steel], monsters: [knight], gy: [dragon], deck: [metal] });
  await use(d, steel);
  assert.equal(d.atk(field(d, knight)), 2400);
  await use(d, knight);
  assert.ok(field(d, dragon));
  assert.ok(hand(d, metal));
  assert.ok(has(d.P(0).gy, steel));
  assert.equal(d.atk(field(d, knight)), 1800);
});
test('黑钢龙从怪兽区装备后随对象离场，触发一次检索', async () => {
  const d = await game({ monsters: [steel, dragon], deck: [metal, meteor] });
  await use(d, steel);
  assert.ok(!field(d, steel));
  await d.kill(field(d, dragon), '被效果破坏');
  assert.equal(d.P(0).hand.length, 1);
  assert.ok(has(d.P(0).gy, steel));
  await d.endTurn();
  assert.equal(d.P(0).hand.length, 1);
});
test('溯刻龙在对手破坏时守备登场并还原被破坏怪兽的表示形式', async () => {
  const d = await game({ hand: [retro], monsters: [dragon] });
  await d.endTurn();
  await d.kill(field(d, dragon), '被对方效果破坏');
  assert.equal(field(d, retro).pos, 'def');
  assert.equal(field(d, dragon).pos, 'atk');
  const x = await game({ hand: [retro], monsters: [dragon] });
  await x.kill(field(x, dragon), '被解放', 'tribute');
  assert.ok(hand(x, retro));
});
test('飞龙只在自己没有通常召唤或盖放的结束阶段除外并复活', async () => {
  const d = await game({ gy: [wyvern, dragon] });
  await d.endTurn();
  assert.ok(field(d, dragon));
  assert.ok(has(d.P(0).banished, wyvern));
  const x = await game({ gy: [wyvern, dragon], hand: [knight] });
  await x.normalSummon(0, hand(x, knight).uid, { set: true });
  await x.endTurn();
  assert.ok(!field(x, dragon));
  assert.ok(has(x.P(0).gy, wyvern));
});
test('真红眼镜像 AI 实战结束且每回合实体牌总数守恒', async () => {
  const d = new Duel({ decks: [decks.redEyes, decks.redEyes], seed: 67, first: 0, controllers: [AI, AI] });
  const n = verifyZones(d, '开局');
  await d.start();
  while (!d.over() && d.turn < 60) {
    await AI.takeTurn(d, d.current, 'greedy');
    assert.equal(verifyZones(d, '真红眼'), n);
  }
  assert.ok(d.over());
});
test('洞悉被魔宫的贿赂无效后，仍保留送墓代价和发动次数', async () => {
  const d = await game({ hand: [insight, insight], deck: [dragon, dragon, spirit] }, { st: ['p77538567'] });
  d.controllers[1] = { choose(_d, _p, req) { return [req.options[0].value]; } };
  await play(d, insight);
  assert.ok(has(d.P(0).gy, dragon));
  assert.ok(has(d.P(1).gy, 'p77538567'));
  assert.ok(d.logs.some(x => x.includes('真红眼洞悉') && x.includes('无效')));
  assert.ok(!d.canActivateSpell(0, hand(d, insight)));
});
test('铁骑士破坏装备与对方盖卡，选择过程不显示对手牌面', async () => {
  const d = await game({ hand: [steel], monsters: [knight], deck: [metal] }, { st: ['mirror_force'] });
  let selected = false;
  d.controllers[0] = { choose(duel, p, req) {
    if (req.kind === 'removal') {
      selected = true;
      assert.ok(!req.options[0].card);
      assert.ok(!req.options[0].label.includes(CARDS.mirror_force.name));
      return [req.options[0].value];
    }
    return ctl.choose(duel, p, req);
  } };
  await use(d, steel);
  assert.ok(selected);
  assert.ok(has(d.P(1).gy, 'mirror_force'));
  assert.ok(has(d.P(0).gy, steel));
  assert.ok(hand(d, metal));
});
test('铠旋可以在对方战斗窗口响应且继续留场，不能在同一回合重复复活', async () => {
  const d = await game({ st: [banner], monsters: [knight], gy: [dragon, dragon] });
  await d.endTurn();
  d.controllers[0] = { choose(_d, _p, req) { return [req.options[0].value]; } };
  await d.enterBattle();
  assert.ok(field(d, dragon));
  assert.ok(d.P(0).st[0].faceUp);
  assert.ok(!d.gResponses(0, { event: 'end' }).some(op => op.card.id === banner));
});
