'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, THEME_DECKS } = require('../src/cards');
const { Duel } = require('../src/engine');
const { setup } = require('../src/tutorial');
const { decks, add } = require('../src/theme-dm');
const { verifyZones } = require('./zones');
const AI = require('../src/ai');

const trio = ['p99785935', 'p39256679', 'p11549357'];
const valkyrion = 'p75347539', delta = 'p12262393', epsilon = 'p52566270', magnetic = 'p4740489';
const fortress = 'p5556499', frame = 'p42940404', gold = 'p55010259', silver = 'p29021114';
const gadgets = ['p41172955', 'p86445415', 'p13839120'];
const valley = 'p47355498', recruiter = 'p93023479', stele = 'p99523325', ritual = 'p72405967';
const command = 'p17393207', spy = 'p24317029', descendant = 'p30213599', assassin = 'p25262697';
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

async function normal(d, id) {
  const result = await d.normalSummon(0, hand(d, id).uid);
  assert.ok(result.ok, result.err);
}
test('三套老牌主题已注册，配方没有待实装卡，技能可找到陷阱', () => {
  for (const pid of add) assert.equal(CARDS['p' + pid].impl, 'custom');
  for (const [key, deck] of Object.entries(decks)) {
    assert.ok(THEME_DECKS[key]);
    assert.ok(deck.main.includes(deck.ace));
    assert.ok(deck.main.length >= 20 && deck.main.length <= 24);
    assert.equal(deck.skill, 'security');
    assert.ok(deck.main.some(x => CARDS[x].kind === 'trap'));
    for (const id of deck.main) assert.ok(!['none', 'partial'].includes(CARDS[id].impl));
  }
});
test('磁石战士可从手牌和场上各取材料合体，再解放自身分离', async () => {
  const d = await game({ hand: [trio[1], trio[2], valkyrion], monsters: [trio[0]] });
  assert.ok(!d.canNormalSummon(0, hand(d, valkyrion)));
  await use(d, valkyrion);
  assert.ok(field(d, valkyrion));
  assert.ok(trio.every(id => has(d.P(0).gy, id)));
  await use(d, valkyrion);
  assert.ok(trio.every(id => field(d, id)));
  assert.ok(has(d.P(0).gy, valkyrion));
});
test('缺少任何一种磁石战士或分离位置不够时不可发动', async () => {
  const x = await game({ hand: [trio[0], trio[1], trio[1], valkyrion] });
  assert.ok(!action(x, valkyrion));
  const y = await game({ monsters: [valkyrion, delta, delta, epsilon], gy: trio });
  assert.ok(!action(y, valkyrion));
  const z = await game({ monsters: [delta, delta, delta, epsilon, epsilon], hand: [...trio, valkyrion] });
  assert.ok(!action(z, valkyrion));
});
test('伊普西隆登场可送墓并复活异名磁石，德尔塔被破坏可从卡组出动王牌', async () => {
  const d = await game({ hand: [epsilon], deck: [trio[1]] });
  await normal(d, epsilon);
  assert.ok(field(d, trio[1]));
  const x = await game({ monsters: [delta], gy: trio, deck: [valkyrion] });
  await x.kill(field(x, delta), '被效果破坏');
  assert.ok(field(x, valkyrion));
  assert.equal(x.P(0).banished.length, 3);
});
test('磁石力场复活限次，战斗后返回未被破坏的对手', async () => {
  const d = await game({ monsters: [trio[0]], gy: [trio[1], trio[2]], hand: [magnetic] }, { monsters: ['max_warrior'] });
  d.turn = 3;
  await play(d, magnetic);
  await use(d, magnetic);
  assert.ok(!action(d, magnetic));
  await d.enterBattle();
  assert.ok((await d.attack(0, field(d, trio[0]).uid, d.allMonsters(1)[0].uid)).ok);
  assert.ok(has(d.P(1).hand, 'max_warrior'));
});
test('金色小工具带出绿色并检索红色，同回合被破坏不能重复发动', async () => {
  const d = await game({ hand: [gold, gadgets[0]], deck: [gadgets[1], silver] });
  await normal(d, gold);
  assert.ok(field(d, gadgets[0]));
  assert.ok(hand(d, gadgets[1]));
  await d.kill(field(d, gold), '被效果破坏');
  assert.ok(!field(d, silver));
});
test('银色小工具被效果破坏可从卡组带出其他颜色', async () => {
  const d = await game({ monsters: [silver], deck: [gadgets[1], gadgets[2]] });
  await d.kill(field(d, silver), '被效果破坏');
  assert.ok(field(d, gadgets[1]));
  assert.ok(hand(d, gadgets[2]));
});
test('机甲传动架检索要塞，两张 4 星机械可从手牌或墓地启动', async () => {
  const d = await game({ hand: [frame, gold, silver], deck: [fortress] });
  await normal(d, frame);
  assert.ok(hand(d, fortress));
  await use(d, fortress);
  assert.ok(field(d, fortress));
  assert.equal(d.P(0).gy.length, 2);
  const x = await game({ hand: [gold, silver], gy: [fortress] });
  await use(x, fortress);
  assert.ok(field(x, fortress));
});
test('要塞自身能计入代价，非机械族不能充当代价', async () => {
  const d = await game({ hand: [fortress, gadgets[0]] });
  await use(d, fortress);
  assert.ok(field(d, fortress));
  assert.ok(has(d.P(0).gy, gadgets[0]));
  const x = await game({ hand: [fortress, 'max_warrior'] });
  assert.ok(!action(x, fortress));
});
test('司令官检索死灵谷，双方守墓攻守提高，墓地起动和死者苏生暂时被封锁', async () => {
  const d = await game({ hand: [command, 'monster_reborn', gold, silver], deck: [valley], gy: [fortress], monsters: [spy] },
    { monsters: [descendant] });
  await use(d, command);
  assert.ok(hand(d, valley));
  assert.ok(action(d, fortress));
  await play(d, valley);
  assert.equal(d.defv(field(d, spy)), 2500);
  assert.equal(d.atk(d.allMonsters(1)[0]), 2000);
  assert.ok(!action(d, fortress));
  assert.ok(!d.canActivateSpell(0, hand(d, 'monster_reborn')));
  await d.kill(d.P(0).st.find(x => x?.id === valley), '被效果破坏');
  assert.ok(action(d, fortress));
  assert.ok(d.canActivateSpell(0, hand(d, 'monster_reborn')));
});
test('守墓的末裔解放召唤师破坏对方卡片，同时获得补牌', async () => {
  const d = await game({ monsters: [descendant, recruiter], deck: [command] }, { monsters: ['max_warrior'] });
  await use(d, descendant);
  assert.ok(hand(d, command));
  assert.ok(has(d.P(1).gy, 'max_warrior'));
  assert.ok(field(d, descendant));
});
test('王家的牲祭需要己方死灵谷，双方只丢弃怪兽，石板可回收 2 只守墓怪兽', async () => {
  const d = await game({ hand: [ritual, valley, stele, spy, command] }, { hand: [fortress, 'mirror_force'] });
  assert.ok(!d.canActivateSpell(0, hand(d, ritual)));
  await play(d, valley); await play(d, ritual);
  assert.deepEqual(d.P(1).hand.map(x => x.id), ['mirror_force']);
  assert.equal(d.P(0).gy.filter(x => x.def.kind === 'monster').length, 2);
  await play(d, stele);
  assert.ok(hand(d, spy) && hand(d, command));
});
test('三套主题互相对战能正常分出胜负，场内外卡片数量守恒', async () => {
  const list = Object.values(decks);
  for (let i = 0; i < list.length; i++) {
    const d = new Duel({ decks: [list[i], list[(i + 1) % list.length]], seed: 902 + i, controllers: [AI, AI] });
    const n = verifyZones(d, '开局');
    await d.start();
    while (!d.over() && d.turn < 50) {
      await AI.takeTurn(d, d.current, 'greedy');
      assert.equal(verifyZones(d, '对战'), n);
    }
    assert.ok(d.over());
  }
});
