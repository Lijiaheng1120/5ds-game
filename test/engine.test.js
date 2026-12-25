'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { DECKS, CARDS } = require('../src/cards.js');
const { Duel, RULES } = require('../src/engine.js');
const AI = require('../src/ai.js');

function newDuel(seed, first) {
  return new Duel({ decks: [DECKS.yusei, DECKS.jack], seed: seed || 1, first: first || 0, controllers: [AI, AI] });
}
// 把某张卡从卡组/额外移到手牌（测试用）
function give(d, p, id) {
  const pl = d.P(p);
  const h = pl.hand.find((c) => c.id === id);
  if (h) return h;
  let i = pl.deck.findIndex((c) => c.id === id);
  if (i >= 0) { const c = pl.deck.splice(i, 1)[0]; pl.hand.push(c); return c; }
  throw new Error('no ' + id);
}
function put(d, p, id, pos) {
  const c = give(d, p, id);
  d.removeFrom(d.P(p).hand, c);
  d.place(p, c, pos || 'atk', 'special');
  return c;
}
async function started(seed, first) {
  const d = newDuel(seed, first);
  await d.start();
  return d;
}

test('速度决斗基础规则：4000 LP、起手 4 张、3 格区域、先攻不抽卡', async () => {
  const d = await started(3, 0);
  assert.equal(d.P(0).lp, 4000);
  assert.equal(d.P(0).hand.length, 4);
  assert.equal(d.P(1).hand.length, 4);
  assert.equal(d.P(0).monsters.length, 3);
  assert.equal(d.P(0).st.length, 3);
  assert.equal(d.turn, 1);
  assert.equal(d.phase, 'main');
  assert.equal(RULES.HAND_LIMIT, 6);
});

test('卡组张数：主卡组 20，额外卡组 ≤5', () => {
  for (const k of Object.keys(DECKS)) {
    assert.ok(DECKS[k].main.length >= 20 && DECKS[k].main.length <= 30, k);
    assert.ok(DECKS[k].extra.length <= 5, k);
    for (const id of DECKS[k].main.concat(DECKS[k].extra)) assert.ok(CARDS[id], id);
  }
});

test('先攻第一回合不能攻击', async () => {
  const d = await started(4, 0);
  const m = put(d, 0, 'max_warrior');
  await d.enterBattle();
  const r = await d.attack(0, m.uid, 'direct');
  assert.equal(r.ok, false);
});

test('同调召唤：调整 + 非调整等级合计一致才行', async () => {
  const d = await started(5, 0);
  put(d, 0, 'debris_dragon'); // ★4 调整
  put(d, 0, 'max_warrior');   // ★4
  const sd = d.P(0).extra.find((c) => c.id === 'stardust');
  const nitro = d.P(0).extra.find((c) => c.id === 'nitro_warrior');
  assert.equal(d.synchroCombos(0, sd).length, 1);
  assert.equal(d.synchroCombos(0, nitro).length, 0);
  const r = await d.synchroSummon(0, sd.uid);
  assert.ok(r.ok);
  assert.ok(d.P(0).monsters.includes(sd));
  assert.equal(d.P(0).gy.length, 2);
  assert.equal(d.allMonsters(0).length, 1);
});

test('两只调整不能互相做素材', async () => {
  const d = await started(6, 0);
  put(d, 0, 'junk_synchron');
  put(d, 0, 'debris_dragon');
  const aa = d.P(0).extra.find((c) => c.id === 'nitro_warrior');
  assert.equal(d.synchroCombos(0, aa).length, 0);
});

test('废品战士必须用废品同调士，且吸收 2 星以下怪兽攻击力', async () => {
  const d = await started(7, 0);
  put(d, 0, 'debris_dragon');
  put(d, 0, 'sonic_chick');
  const jw = d.P(0).extra.find((c) => c.id === 'junk_warrior');
  assert.equal(d.synchroCombos(0, jw).length, 0, '碎片龙不能做废品战士');
  const d2 = await started(8, 0);
  put(d2, 0, 'junk_synchron');
  put(d2, 0, 'speed_warrior');
  put(d2, 0, 'sonic_chick');
  const jw2 = d2.P(0).extra.find((c) => c.id === 'junk_warrior');
  const r = await d2.synchroSummon(0, jw2.uid);
  assert.ok(r.ok);
  // 素材是 废品同调士★3 + 疾行战士★2，场上剩音速雏鸡 300
  assert.equal(d2.atk(jw2), 2300 + 300);
});

test('废品同调士召唤时复活 2 星以下怪兽，接着同调', async () => {
  const d = await started(9, 0);
  const sw = give(d, 0, 'speed_warrior');
  d.removeFrom(d.P(0).hand, sw); d.P(0).gy.push(sw);
  const js = give(d, 0, 'junk_synchron');
  await d.normalSummon(0, js.uid);
  assert.equal(d.allMonsters(0).length, 2);
  const jw = d.P(0).extra.find((c) => c.id === 'junk_warrior');
  assert.ok((await d.synchroSummon(0, jw.uid)).ok);
});

test('调和装置作为同调素材时抽 1 张', async () => {
  const d = await started(10, 0);
  put(d, 0, 'tuningware');
  put(d, 0, 'quillbolt');
  put(d, 0, 'speed_warrior');
  const aa = d.P(0).extra.find((c) => c.id === 'magical_android');
  const before = d.P(0).hand.length;
  assert.ok((await d.synchroSummon(0, aa.uid)).ok);
  assert.equal(d.P(0).hand.length, before + 1);
});

test('解放规则：5-6 星 1 只，7 星以上 2 只', async () => {
  const d = await started(11, 1);
  const g = give(d, 1, 'big_piece_golem');
  assert.equal(d.canNormalSummon(1, g), false);
  put(d, 1, 'mad_archfiend');
  assert.equal(d.canNormalSummon(1, g), true);
  const r = await d.normalSummon(1, g.uid);
  assert.ok(r.ok);
  assert.equal(d.allMonsters(1).length, 1);
  assert.equal(d.P(1).summonsLeft, 0);
});

test('战斗伤害：攻击表示差值、守备表示不伤血、贯通', async () => {
  const d = await started(12, 1);
  d.turn = 2;
  const ma = put(d, 1, 'mad_archfiend'); // 1800 贯通
  const sw = put(d, 0, 'speed_warrior', 'def'); // 守 400
  await d.enterBattle();
  await d.attack(1, ma.uid, sw.uid);
  assert.equal(d.P(0).lp, 4000 - (1800 - 400));
  assert.ok(d.P(0).gy.includes(sw));
});

test('黑暗共鸣者每回合 1 次不被战斗破坏', async () => {
  const d = await started(13, 0);
  d.turn = 2;
  const mw = put(d, 0, 'max_warrior');
  const dr = put(d, 1, 'dark_resonator');
  await d.enterBattle();
  await d.attack(0, mw.uid, dr.uid);
  assert.ok(d.P(1).monsters.includes(dr));
  assert.equal(d.P(1).lp, 4000 - 500);
});

test('星尘龙无效炸裂装甲并在结束阶段回来', async () => {
  const d = await started(14, 0);
  d.turn = 2;
  const pl = d.P(0);
  const sd = pl.extra.find((c) => c.id === 'stardust');
  d.removeFrom(pl.extra, sd); d.place(0, sd, 'atk', 'synchro');
  const sk = give(d, 1, 'sakuretsu');
  d.removeFrom(d.P(1).hand, sk); d.P(1).st[0] = sk; sk.setTurn = 1;
  await d.enterBattle();
  await d.attack(0, sd.uid, 'direct');
  assert.ok(d.P(1).gy.includes(sk), '炸裂装甲被破坏');
  assert.ok(pl.gy.includes(sd), '星尘龙解放自身');
  await d.endTurn();
  assert.ok(pl.monsters.includes(sd), '结束阶段回到场上');
});

test('红莲魔龙攻击守备怪兽后破坏全部守备怪兽', async () => {
  const d = await started(15, 1);
  d.turn = 2;
  const pl = d.P(1);
  const rd = pl.extra.find((c) => c.id === 'red_dragon');
  d.removeFrom(pl.extra, rd); d.place(1, rd, 'atk', 'synchro');
  const a = put(d, 0, 'quillbolt', 'def');
  const b = put(d, 0, 'sonic_chick', 'def');
  await d.enterBattle();
  await d.attack(1, rd.uid, a.uid);
  assert.equal(d.allMonsters(0).length, 0);
  assert.ok(d.P(0).gy.includes(b));
});

test('卡组抽空判负', async () => {
  const d = await started(16, 0);
  d.P(1).deck = [];
  await d.endTurn();
  assert.equal(d.winner, 0);
});

test('AI 对 AI：200 局都能正常结束', async () => {
  const wins = [0, 0];
  let synchros = 0;
  for (let s = 1; s <= 200; s++) {
    const d = newDuel(s * 7919, s % 2);
    d.onLog = (m) => { if (m.startsWith('✨ 同调召唤')) synchros++; };
    await d.start();
    let guard = 0;
    while (!d.over() && guard++ < 200) await AI.takeTurn(d, d.current);
    assert.ok(d.over(), 'seed ' + s + ' 未结束');
    wins[d.winner]++;
  }
  console.log('游星胜', wins[0], '杰克胜', wins[1], '同调次数', synchros);
  assert.ok(synchros > 200, '同调应当经常出现');
  assert.ok(wins[0] > 40 && wins[1] > 40, '两边胜率不应太悬殊');
});

test('动画钩子：同调、召唤、破坏、伤害事件按顺序触发，且在状态变化前发出破坏事件', async () => {
  const d = await started(21, 0);
  const evs = [];
  d.onFx = async (ev) => { evs.push(ev.type); if (ev.type === 'destroy') assert.ok(d.zoneOf(ev.card), '破坏动画时卡还在场上'); };
  d.turn = 2;
  put(d, 0, 'debris_dragon'); put(d, 0, 'max_warrior');
  const sd = d.P(0).extra.find((c) => c.id === 'stardust');
  await d.synchroSummon(0, sd.uid);
  const t = put(d, 1, 'mad_archfiend');
  await d.enterBattle();
  await d.attack(0, sd.uid, t.uid);
  for (const k of ['synchro', 'synchroLand', 'phase', 'declare', 'clash', 'destroy', 'damage']) assert.ok(evs.includes(k), k);
  assert.ok(evs.indexOf('synchro') < evs.indexOf('synchroLand'));
  assert.equal(d.P(1).lp, 4000 - 700);
});
