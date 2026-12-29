'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
// 指定原版卡位的固定局面使用经典配方，随机对战和强度验证仍使用当前预设。
const { DECKS, CLASSIC_DECKS, CARDS } = require('../src/cards.js');
const { Duel, RULES } = require('../src/engine.js');
const AI = require('../src/ai.js');
AI.level = 'greedy';
const emptyZones = () => Array(RULES.ZONES).fill(null);

function newDuel(seed, first) {
  return new Duel({ decks: [CLASSIC_DECKS.yusei, CLASSIC_DECKS.jack], seed: seed || 1, first: first || 0, controllers: [AI, AI] });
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

test('速度决斗基础规则：8000 LP、起手 5 张、5 格区域、先攻不抽卡', async () => {
  const d = await started(3, 0);
  assert.equal(d.P(0).lp, RULES.LP);
  assert.equal(d.P(0).hand.length, 5);
  assert.equal(d.P(1).hand.length, 5);
  assert.equal(d.P(0).monsters.length, 5);
  assert.equal(d.P(0).st.length, 5);
  assert.equal(d.turn, 1);
  assert.equal(d.phase, 'main');
  assert.equal(RULES.HAND_LIMIT, 6);
});

test('卡组张数：主卡组 20-30，额外卡组 ≤6，同名 ≤3', () => {
  for (const k of Object.keys(DECKS)) {
    assert.ok(DECKS[k].main.length >= 20 && DECKS[k].main.length <= 30, k);
    assert.ok(DECKS[k].extra.length <= 6, k);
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
  put(d, 0, 'shield_warrior');
  put(d, 0, 'speed_warrior');
  const aa = d.P(0).extra.find((c) => c.id === 'turbo_warrior');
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
  assert.equal(d.P(0).lp, RULES.LP - (1800 - 400));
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
  assert.equal(d.P(1).lp, RULES.LP - 500);
});

test('星尘龙无效炸裂装甲并在结束阶段回来', async () => {
  const d = await started(14, 0);
  d.turn = 2;
  const pl = d.P(0);
  const sd = pl.extra.find((c) => c.id === 'stardust');
  d.removeFrom(pl.extra, sd); d.place(0, sd, 'atk', 'synchro');
  const sk = give(d, 1, 'sakuretsu');
  d.removeFrom(d.P(1).hand, sk); d.P(1).st[0] = sk; sk.setTurn = 1;
  d.P(1).hand = d.P(1).hand.filter((c) => c.id !== 'battle_fader');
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
    const d = new Duel({ decks: [DECKS.yusei, DECKS.jack], seed: s * 7919, first: s % 2, controllers: [AI, AI] });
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
  assert.equal(d.P(1).lp, RULES.LP - 700);
});

// ---------- 新卡效果 ----------
function extra(d, p, id) { const pl = d.P(p); const c = pl.extra.find((x) => x.id === id); d.removeFrom(pl.extra, c); d.place(p, c, 'atk', 'synchro'); return c; }
function setTrap(d, p, id) { const c = give(d, p, id); d.removeFrom(d.P(p).hand, c); d.P(p).st[d.freeZone(p, 'st')] = c; c.setTurn = 0; return c; }

test('速攻同调士：丢 1 只怪兽从手牌特召，刺猬再从墓地复活', async () => {
  const d = await started(30, 0);
  const qd = give(d, 0, 'quickdraw'); give(d, 0, 'quillbolt');
  d.P(0).hand = d.P(0).hand.filter((c) => c.def.kind !== 'monster' || c.id === 'quickdraw' || c.id === 'quillbolt');
  assert.ok((await d.ignite(0, qd.uid, 'quickdraw')).ok);
  assert.ok(d.P(0).monsters.includes(qd));
  const q = d.P(0).gy.find((c) => c.id === 'quillbolt');
  assert.ok(q, 'AI 选择丢弃刺猬');
  assert.ok((await d.ignite(0, q.uid, 'quillbolt')).ok);
  const jw = d.P(0).extra.find((c) => c.id === 'nitro_warrior');
  assert.ok((await d.synchroSummon(0, jw.uid)).ok, '★5 + ★2 = 氮气战士 ★7');
});

test('星光大道：对方要破坏 2 张以上时无效，并召唤星尘龙', async () => {
  const d = await started(31, 0);
  d.turn = 2;
  setTrap(d, 1, 'mirror_force'); d.P(1).hand = [];
  setTrap(d, 0, 'starlight_road');
  const a = put(d, 0, 'max_warrior'); put(d, 0, 'speed_warrior');
  await d.enterBattle();
  await d.attack(0, a.uid, 'direct');
  assert.ok(d.P(0).monsters.some((c) => c && c.id === 'stardust'), '星尘龙登场');
  assert.ok(d.P(0).monsters.includes(a), '攻击怪兽没被反射镜力破坏');
  assert.ok(d.P(1).gy.some((c) => c.id === 'mirror_force'));
});

test('战斗消除者：直接攻击时特召并结束战斗阶段', async () => {
  const d = await started(32, 0);
  d.turn = 2;
  give(d, 1, 'battle_fader');
  const a = put(d, 0, 'max_warrior'), b = put(d, 0, 'speed_warrior');
  await d.enterBattle();
  await d.attack(0, a.uid, 'direct');
  assert.equal(d.P(1).lp, RULES.LP);
  assert.ok(d.P(1).monsters.some((c) => c && c.id === 'battle_fader'));
  assert.equal(d.canAttack(0, b), false, '战斗阶段已结束');
});

test('盾牌战士：从墓地除外保护怪兽不被战斗破坏', async () => {
  const d = await started(33, 1);
  d.turn = 2; d.P(0).st = emptyZones();
  const sw = give(d, 0, 'shield_warrior'); d.removeFrom(d.P(0).hand, sw); d.P(0).gy.push(sw);
  const sp = put(d, 0, 'speed_warrior');
  const ma = put(d, 1, 'mad_archfiend');
  await d.enterBattle();
  await d.attack(1, ma.uid, sp.uid);
  assert.ok(d.P(0).monsters.includes(sp));
  assert.ok(d.P(0).banished.includes(sw));
  assert.equal(d.P(0).lp, RULES.LP - 900);
});

test('雾之壁蛇：至少 2 只非调整，同调时对方 3 张卡回手', async () => {
  const d = await started(34, 1);
  put(d, 1, 'chain_resonator'); put(d, 1, 'medium_golem');
  const mw = d.P(1).extra.find((c) => c.id === 'mist_wurm');
  assert.equal(d.synchroCombos(1, mw).length, 0, '只有 1 只非调整不行');
  const d2 = await started(35, 1);
  put(d2, 1, 'dark_resonator'); put(d2, 1, 'big_piece_golem'); put(d2, 1, 'chain_resonator');
  // 调整只能 1 只：黑暗共鸣者★3 + 大块头★5 + 链共鸣者是调整 → 不行；换成两只非调整
  d2.toGY(d2.P(1).monsters.find((c) => c && c.id === 'chain_resonator'));
  const r = give(d2, 1, 'red_sprinter'); d2.removeFrom(d2.P(1).hand, r); d2.place(1, r, 'atk', 'special');
  const mw2 = d2.P(1).extra.find((c) => c.id === 'mist_wurm');
  // ★3 + ★5 + ★4 = 12 ≠ 9；改用 链★1 + 大块头★5 + 疯狂恶魔... 直接验证组合计数逻辑
  assert.equal(d2.synchroCombos(1, mw2).length, 0);
  const d3 = await started(36, 1);
  put(d3, 1, 'flare_resonator'); put(d3, 1, 'mad_archfiend'); put(d3, 1, 'red_resonator');
  d3.toGY(d3.P(1).monsters.find((c) => c && c.id === 'red_resonator'));
  const mg = give(d3, 1, 'medium_golem'); d3.removeFrom(d3.P(1).hand, mg); d3.place(1, mg, 'atk', 'special');
  // 火焰★3 + 疯狂★4 + 中块头★4 = 11；验证 thought_ruler/red_dragon 不匹配，只是确认不会误判
  assert.equal(d3.synchroCombos(1, d3.P(1).extra.find((c) => c.id === 'mist_wurm')).length, 0);
  const d4 = await started(37, 1);
  put(d4, 1, 'dark_resonator'); put(d4, 1, 'mad_archfiend');
  const g = give(d4, 1, 'red_sprinter'); d4.removeFrom(d4.P(1).hand, g); d4.place(1, g, 'atk', 'special');
  // ★3 + ★4 + ★4 = 11 ≠ 9，换 链共鸣者★1 + 疯狂★4 + 赤色★4 = 9
  d4.toGY(d4.P(1).monsters.find((c) => c && c.id === 'dark_resonator'));
  const ch = give(d4, 1, 'chain_resonator'); d4.removeFrom(d4.P(1).hand, ch); d4.place(1, ch, 'atk', 'special');
  put(d4, 0, 'max_warrior'); put(d4, 0, 'speed_warrior'); setTrap(d4, 0, 'scrap_iron');
  const mw4 = d4.P(1).extra.find((c) => c.id === 'mist_wurm');
  assert.equal(d4.synchroCombos(1, mw4).length, 1);
  assert.ok((await d4.synchroSummon(1, mw4.uid)).ok);
  assert.equal(d4.allMonsters(0).length, 0);
  assert.equal(d4.P(0).st.filter(Boolean).length, 0);
});

test('火焰共鸣者：同调怪兽攻击力 +300', async () => {
  const d = await started(38, 1);
  put(d, 1, 'flare_resonator'); put(d, 1, 'big_piece_golem');
  const rd = d.P(1).extra.find((c) => c.id === 'red_dragon');
  assert.ok((await d.synchroSummon(1, rd.uid)).ok);
  assert.equal(d.atk(rd), 3300);
});

test('五阳卫士：战斗破坏的怪兽抢到自己场上', async () => {
  const d = await started(39, 1);
  d.turn = 2; d.P(0).hand = []; d.P(0).st = emptyZones();
  const go = extra(d, 1, 'goyo');
  const mw = put(d, 0, 'max_warrior');
  await d.enterBattle();
  await d.attack(1, go.uid, mw.uid);
  assert.ok(d.P(1).monsters.includes(mw));
  assert.equal(d.P(0).lp, RULES.LP - 1000);
});

test('废品弓箭手：除外对方怪兽，结束阶段回来', async () => {
  const d = await started(40, 0);
  const ja = extra(d, 0, 'junk_archer');
  const t = put(d, 1, 'mad_archfiend');
  assert.ok((await d.ignite(0, ja.uid, 'archer')).ok);
  assert.equal(d.allMonsters(1).length, 0);
  await d.endTurn();
  assert.ok(d.P(1).monsters.includes(t));
});

test('威吓的咆哮：无效攻击并结束战斗', async () => {
  const d = await started(41, 0);
  d.turn = 2; d.P(1).st = emptyZones();
  setTrap(d, 1, 'threatening_roar'); d.P(1).hand = [];
  const a = put(d, 0, 'max_warrior'), b = put(d, 0, 'speed_warrior');
  await d.enterBattle();
  await d.attack(0, a.uid, 'direct');
  assert.equal(d.P(1).lp, RULES.LP);
  assert.equal(d.canAttack(0, b), false);
});

test('红色共鸣者：召唤时从手牌特召 4 星以下，直接同调', async () => {
  const d = await started(42, 1);
  const rr = give(d, 1, 'red_resonator'); give(d, 1, 'mad_archfiend');
  d.P(1).hand = d.P(1).hand.filter((c) => c.def.kind !== 'monster' || c.id === 'red_resonator' || c.id === 'mad_archfiend');
  await d.normalSummon(1, rr.uid);
  assert.equal(d.allMonsters(1).length, 2);
  const goyo = d.P(1).extra.find((c) => c.id === 'goyo');
  assert.ok((await d.synchroSummon(1, goyo.uid)).ok, '★2 + ★4 = 五阳卫士 ★6');
});

test('困难 AI 明显强于普通 AI（推演不偷看对手手牌）', async () => {
  async function play(levels, seed, first) {
    const d = new Duel({ decks: [DECKS.yusei, DECKS.jack], seed, first, controllers: [AI, AI] });
    await d.start(); let g = 0;
    while (!d.over() && g++ < 120) await AI.takeTurn(d, d.current, levels[d.current]);
    return d.winner;
  }
  let hardY = 0, greedyY = 0;
  for (let s = 1; s <= 60; s++) {
    if ((await play(['hard', 'greedy'], s * 131, s % 2)) === 0) hardY++;
    if ((await play(['greedy', 'greedy'], s * 131, s % 2)) === 0) greedyY++;
  }
  console.log('游星胜场：困难', hardY, '/ 普通', greedyY, '（对手都是普通杰克，60 局）');
  assert.ok(hardY >= greedyY + 10);
});

// ---------- 鬼柳京介 ----------
function kDuel(seed, first) { return new Duel({ decks: [CLASSIC_DECKS.yusei, CLASSIC_DECKS.kiryu], seed, first: first || 0, controllers: [AI, AI] }); }
async function kStarted(seed, first) { const d = kDuel(seed, first); await d.start(); return d; }

test('地缚神：不能被选为攻击对象，可以直接攻击，战斗破坏时烧血', async () => {
  const d = await kStarted(50, 0);
  d.turn = 2; d.P(1).st = emptyZones();
  const apu = put(d, 1, 'ccapac_apu');
  const mw = put(d, 0, 'max_warrior');
  await d.enterBattle();
  assert.deepEqual(d.attackTargets(0, mw), ['direct'], '地缚神不能被攻击，可以直接攻击对手');
  d.current = 1; d.phase = 'battle'; d.P(0).hand = []; d.P(0).st = emptyZones();
  assert.ok(d.attackTargets(1, apu).includes('direct'));
  await d.attack(1, apu.uid, mw.uid);
  assert.equal(d.P(0).lp, RULES.LP - 1200 - 1800, '战斗伤害 1200 + 效果伤害 1800');
});

test('场上只能有 1 只地缚神', async () => {
  const d = await kStarted(51, 1);
  put(d, 1, 'ccapac_apu');
  const pl = d.P(1);
  const extra = pl.deck.find((c) => c.id === 'infernity_beast');
  const fake = Object.assign({}, extra, { uid: 99999, id: 'ccapac_apu', def: CARDS.ccapac_apu });
  pl.hand.push(fake); put(d, 1, 'infernity_beast'); put(d, 1, 'infernity_dwarf');
  assert.equal(d.canNormalSummon(1, fake), false);
});

test('永火守护者：手牌为 0 时不被战斗和效果破坏', async () => {
  const d = await kStarted(52, 0);
  d.turn = 2;
  const g = put(d, 1, 'infernity_guardian');
  d.P(1).hand = []; d.P(1).st = emptyZones();
  const ma = put(d, 0, 'max_warrior');
  await d.enterBattle();
  await d.attack(0, ma.uid, g.uid);
  assert.ok(d.P(1).monsters.includes(g));
  await d.kill(g, '被地裂破坏');
  assert.ok(d.P(1).monsters.includes(g), '效果也破坏不了');
  d.P(1).hand.push(d.P(1).deck.pop());
  await d.kill(g, '被地裂破坏');
  assert.ok(!d.P(1).monsters.includes(g), '有手牌时就会被破坏');
});

test('永火矮人：手牌为 0 时己方怪兽贯通；永火毁灭者额外 1600', async () => {
  const d = await kStarted(53, 1);
  d.turn = 2; d.P(0).st = emptyZones(); d.P(0).hand = [];
  put(d, 1, 'infernity_dwarf');
  const de = put(d, 1, 'infernity_destroyer');
  const sw = put(d, 0, 'shield_warrior', 'def');
  d.P(0).gy = d.P(0).gy.filter((c) => c.id !== 'shield_warrior');
  d.P(1).hand = [];
  await d.enterBattle();
  await d.attack(1, de.uid, sw.uid);
  assert.equal(d.P(0).lp, RULES.LP - (2300 - 1600) - 1600);
});

test('永火野兽：手牌为 0 攻击时对方不能发动陷阱', async () => {
  const d = await kStarted(54, 1);
  d.turn = 2; d.P(0).hand = [];
  setTrap(d, 0, 'sakuretsu');
  const b = put(d, 1, 'infernity_beast');
  d.P(1).hand = [];
  await d.enterBattle();
  await d.attack(1, b.uid, 'direct');
  assert.ok(d.P(1).monsters.includes(b));
  assert.equal(d.P(0).lp, RULES.LP - 1600);
});

test('虚无之抽卡：抽 1 张，结束阶段丢光手牌', async () => {
  const d = await kStarted(55, 1);
  const v = inject(d, 1, 'into_the_void', 'hand');
  while (d.P(1).hand.length < 4) d.P(1).hand.push(d.P(1).deck.pop());
  const before = d.P(1).hand.length;
  assert.ok((await d.activateSpell(1, v.uid)).ok);
  assert.equal(d.P(1).hand.length, before);  // -1 自身 +1 抽卡
  await d.endTurn();
  assert.equal(d.P(1).hand.length, 0);
});

test('永火发射器 + 永火复仇者：0 手牌复活 2 只；被战斗破坏时复仇者复活', async () => {
  const d = await kStarted(56, 1);
  const pl = d.P(1);
  const l = give(d, 1, 'infernity_launcher');
  const a1 = give(d, 1, 'infernity_beast'), a2 = give(d, 1, 'infernity_archfiend');
  for (const x of [a1, a2]) { d.removeFrom(pl.hand, x); pl.gy.push(x); }
  pl.hand = [l];
  await d.activateSpell(1, l.uid);
  assert.ok(pl.st.includes(l), '永续魔法留在场上');
  assert.ok((await d.ignite(1, l.uid, 'fire')).ok);
  assert.equal(d.allMonsters(1).length, 2);
  const av = give(d, 1, 'infernity_avenger'); d.removeFrom(pl.hand, av); pl.gy.push(av);
  d.current = 0; d.turn = 2; d.phase = 'battle'; d.P(0).hand = []; d.P(0).st = emptyZones();
  const sd = d.P(0).extra.find((c) => c.id === 'stardust'); d.removeFrom(d.P(0).extra, sd); d.place(0, sd, 'atk', 'synchro');
  await d.attack(0, sd.uid, a2.uid);
  assert.ok(pl.monsters.includes(av), '复仇者复活');
  assert.equal(d.level(av), 4, '等级变为永火恶魔的 4');
});

test('三套卡组 AI 对打都能正常结束', async () => {
  const keys = ['yusei', 'jack', 'kiryu'];
  for (let s = 1; s <= 30; s++) {
    const a = keys[s % 3], b = keys[(s + 1) % 3];
    const d = new Duel({ decks: [DECKS[a], DECKS[b]], seed: s * 313, first: s % 2, controllers: [AI, AI] });
    await d.start(); let g = 0;
    while (!d.over() && g++ < 150) await AI.takeTurn(d, d.current, s % 2 ? 'hard' : 'greedy');
    assert.ok(d.over(), `${a} vs ${b} seed ${s}`);
  }
});

// ---------- v5：扩展卡池与通用效果 ----------
const Progress = require('../src/progress.js');
const byEn = (en) => Object.values(CARDS).find((c) => c.en === en).id;
function poolDuel(seed) { return new Duel({ decks: [CLASSIC_DECKS.yusei, CLASSIC_DECKS.jack], seed, first: 0, controllers: [AI, AI] }); }
function inject(d, p, id, where) {
  const pl = d.P(p); const c = d.P(p).deck[0];
  const { CARDS: C } = require('../src/cards.js');
  const x = Object.assign({}, c, { uid: 900000 + Math.floor(Math.random() * 99999), id, def: C[id], owner: p, used: {} });
  if (where === 'hand') pl.hand.push(x); else if (where === 'gy') pl.gy.push(x); else if (where === 'deck') pl.deck.unshift(x);
  return x;
}
function onField(d, p, id, pos) { const x = inject(d, p, id, 'hand'); d.removeFrom(d.P(p).hand, x); d.place(p, x, pos || 'atk', 'special'); return x; }
function setST(d, p, id) { const x = inject(d, p, id, 'hand'); d.removeFrom(d.P(p).hand, x); d.P(p).st[d.freeZone(p, 'st')] = x; x.setTurn = 0; return x; }

test('扩展卡池：至少 5000 张，带中文名与官方效果', () => {
  const pool = Object.values(CARDS).filter((c) => c.pool);
  assert.ok(pool.length >= 5000, String(pool.length));
  assert.ok(pool.every((c) => c.name && c.text && c.pid));
  assert.ok(pool.filter((c) => c.impl !== 'none').length >= 2500);
  for (const k of ['crow', 'aki', 'trudge']) assert.ok(DECKS[k], k);
});

test('通用魔法：强欲之壶抽 2，雷击破坏对方全部怪兽', async () => {
  const d = poolDuel(60); await d.start();
  const pot = inject(d, 0, byEn('Pot of Greed'), 'hand');
  const n = d.P(0).hand.length;
  assert.ok((await d.activateSpell(0, pot.uid)).ok);
  assert.equal(d.P(0).hand.length, n + 1);
  onField(d, 1, 'max_warrior' in CARDS ? 'big_piece_golem' : 'big_piece_golem'); onField(d, 1, 'mad_archfiend');
  const r = inject(d, 0, byEn('Raigeki'), 'hand');
  assert.ok((await d.activateSpell(0, r.uid)).ok);
  assert.equal(d.allMonsters(1).length, 0);
});

test('通用陷阱：落穴在对方召唤时破坏；奈落只对攻击力 1500 以上生效', async () => {
  const d = poolDuel(61); await d.start();
  setST(d, 1, byEn('Trap Hole'));
  const m = give(d, 0, 'max_warrior');
  await d.normalSummon(0, m.uid);
  assert.ok(!d.P(0).monsters.includes(m), '落穴破坏了极限战士');
  const d2 = poolDuel(62); await d2.start();
  setST(d2, 1, byEn('Bottomless Trap Hole'));
  const s = give(d2, 0, 'speed_warrior');
  await d2.normalSummon(0, s.uid);
  assert.ok(d2.P(0).monsters.includes(s), '900 攻击力不触发奈落');
});

test('通用怪兽：杀手番茄被战斗破坏后从卡组特召暗属性；装备魔法恶魔之斧 +1000', async () => {
  const d = poolDuel(63); await d.start();
  d.turn = 2; d.current = 1; d.P(0).st = emptyZones(); d.P(0).hand = [];
  const tom = onField(d, 0, byEn('Mystic Tomato'));
  inject(d, 0, 'dark_resonator', 'deck');
  const att = onField(d, 1, 'big_piece_golem');
  d.phase = 'battle';
  await d.attack(1, att.uid, tom.uid);
  assert.ok(d.allMonsters(0).some((m) => m.def.attr === '暗' && m.def.atk <= 1500), '番茄拉出了暗属性怪兽');
  d.phase = 'main';
  const axe = inject(d, 1, byEn('Axe of Despair'), 'hand');
  assert.ok((await d.activateSpell(1, axe.uid)).ok);
  assert.equal(d.atk(att), 3100);
});

test('通用陷阱：和睦使者让本回合战斗伤害为 0 且不被战斗破坏', async () => {
  const d = poolDuel(64); await d.start();
  d.turn = 2; d.P(1).hand = [];
  setST(d, 1, byEn('Waboku'));
  const def = onField(d, 1, 'speed_warrior');
  const a = onField(d, 0, 'big_piece_golem');
  await d.enterBattle();
  await d.attack(0, a.uid, def.uid);
  assert.equal(d.P(1).lp, RULES.LP);
  assert.ok(d.P(1).monsters.includes(def));
});

test('黑羽：有其他黑羽时可以从手牌特召，黑羽调整才能同调武装之翼', async () => {
  const d = new Duel({ decks: [DECKS.crow, DECKS.jack], seed: 65, first: 0, controllers: [AI, AI] }); await d.start();
  d.P(0).hand = [];
  onField(d, 0, byEn('Blackwing - Bora the Spear'));
  const g = inject(d, 0, byEn('Blackwing - Gale the Whirlwind'), 'hand');
  const ig = d.ignitions(0).find((x) => x.card === g && x.key === 'g:handSS');
  assert.ok(ig, '疾风之盖尔可以特召');
  await d.ignite(0, g.uid, 'g:handSS');
  const aw = d.P(0).extra.find((c) => c.def.en === 'Blackwing Armed Wing');
  assert.equal(d.synchroCombos(0, aw).length, 0, '★3+★4=7 ≠ 6');
  const d2 = new Duel({ decks: [DECKS.crow, DECKS.jack], seed: 66, first: 0, controllers: [AI, AI] }); await d2.start();
  onField(d2, 0, byEn('Blackwing - Bora the Spear')); onField(d2, 0, byEn('Blackwing - Vata the Emblem of Wandering'));
  const aw2 = d2.P(0).extra.find((c) => c.def.en === 'Blackwing Armed Wing');
  assert.equal(d2.synchroCombos(0, aw2).length, 1, '黑羽调整★2+★4=6');
  onField(d2, 0, 'dark_resonator');
  assert.equal(d2.synchroCombos(0, aw2).filter((s) => s.some((m) => m.id === 'dark_resonator' && m.def.tuner)).length, 0, '非黑羽调整不行');
});

test('任务与剧情：胜利计入任务，剧情首通发奖励并解锁下一章', () => {
  Progress.reset();
  assert.equal(Progress.storyUnlocked(1), false);
  const g0 = Progress.get().gems;
  const r = Progress.recordDuel({ win: true, hard: true, myDeckKey: 'yusei', oppKey: 'trudge', turns: 9, lpLost: 100, synchros: ['stardust'], kills: 2, traps: 0, spells: 1, bestTurnDamage: 1000, storyId: 'ch1' });
  assert.ok(r.story.first);
  assert.ok(Progress.storyUnlocked(1));
  assert.ok(r.newly.some((m) => m.id === 'win1') && r.newly.some((m) => m.id === 'sig_stardust'));
  assert.ok(Progress.get().gems > g0);
  const before = Progress.get().gems; const got = Progress.claimAll();
  assert.ok(got > 0 && Progress.get().gems === before + got);
  const pack = Progress.openPack(() => 0.3);
  assert.equal(pack.length, 8);
  assert.equal(CARDS[pack[7]].mtype, 'synchro');
});

test('全部角色卡组 AI 互打都能正常结束', async () => {
  const keys = Object.keys(DECKS);
  let s = 0;
  for (const a of keys) for (const b of keys) {
    if (a === b) continue;
    s++;
    const d = new Duel({ decks: [DECKS[a], DECKS[b]], seed: s * 17, first: s % 2, controllers: [AI, AI] });
    await d.start(); let g = 0;
    while (!d.over() && g++ < 150) await AI.takeTurn(d, d.current, s % 2 ? 'hard' : 'greedy');
    assert.ok(d.over(), `${a} vs ${b}`);
  }
});

// ---------- v5.1：更多效果模板 ----------
test('对象类效果：武装忍者反转破坏魔陷；电子龙·次型从手牌丢怪兽自特召', async () => {
  const d = poolDuel(70); await d.start();
  d.turn = 2; d.current = 1;
  const st = setST(d, 0, 'mst');
  const ninja = onField(d, 1, byEn('Armed Ninja'), 'def'); ninja.faceUp = false; ninja.setTurn = 0;
  d.phase = 'main';
  await d.flipSummon(1, ninja.uid);
  assert.ok(!d.P(0).st.includes(st), '反转时破坏了魔陷');
  const d2 = poolDuel(71); await d2.start();
  const n = inject(d2, 0, byEn('Cyber Dragon Nachster'), 'hand');
  inject(d2, 0, 'max_warrior', 'hand');
  const ig = d2.ignitions(0).find((x) => x.card === n);
  assert.ok(ig, '可以从手牌发动');
  await d2.ignite(0, n.uid, ig.key);
  assert.ok(d2.P(0).monsters.includes(n));
});

test('墓地起动：喷气同调士丢 1 张手牌从墓地特召；作为同调素材时检索废品怪兽', async () => {
  const d = new Duel({ decks: [CLASSIC_DECKS.jack, CLASSIC_DECKS.yusei], seed: 72, first: 0, controllers: [AI, AI] }); await d.start();
  const js = inject(d, 0, byEn('Jet Synchron'), 'gy');
  const ig = d.ignitions(0).find((x) => x.card === js);
  assert.ok(ig, '墓地效果可发动');
  const h = d.P(0).hand.length;
  await d.ignite(0, js.uid, ig.key);
  assert.ok(d.P(0).monsters.includes(js));
  assert.equal(d.P(0).hand.length, h - 1, '丢了 1 张手牌');
  onField(d, 0, 'mad_archfiend');
  const cat = d.P(0).extra.find((c) => c.id === 'catastor');
  assert.ok((await d.synchroSummon(0, cat.uid)).ok, '★1 + ★4 = 灾亡 ★5');
  assert.ok(d.P(0).banished.includes(js), '复活的喷气同调士离场后除外，不进墓地，所以不触发检索');
  // 正常在场的喷气同调士作为素材 → 送墓 → 检索
  const d2 = new Duel({ decks: [CLASSIC_DECKS.jack, CLASSIC_DECKS.yusei], seed: 74, first: 0, controllers: [AI, AI] }); await d2.start();
  onField(d2, 0, byEn('Jet Synchron')); onField(d2, 0, 'mad_archfiend');
  inject(d2, 0, 'junk_synchron', 'deck');
  const cat2 = d2.P(0).extra.find((c) => c.id === 'catastor');
  const h2 = d2.P(0).hand.length;
  assert.ok((await d2.synchroSummon(0, cat2.uid)).ok);
  assert.equal(d2.P(0).hand.length, h2 + 1, '作为同调素材，检索 1 只「废品」怪兽');
  assert.ok(d2.P(0).hand.some((c) => /Junk/.test(c.def.en || '')), d2.P(0).hand.map((c) => c.def.name + '/' + c.def.en).join(','));
});

test('夺取控制权到回合结束会还回去；离场除外标记生效', async () => {
  const d = poolDuel(73); await d.start();
  const t = onField(d, 1, 'big_piece_golem');
  await d.gDoActs(0, [{ a: 'steal' }], { def: { name: '测试' } });
  assert.ok(d.P(0).monsters.includes(t));
  await d.endTurn();
  assert.ok(d.P(1).monsters.includes(t), '结束阶段回到对方场上');
  const x = onField(d, 1, 'max_warrior'); x.banishLeave = true;
  d.toGY(x, '测试');
  assert.ok(d.P(1).banished.includes(x));
});

// ---------- v5.2：连锁与对方回合发动 ----------
test('连锁：魔法封印之咒无效强欲之壶并破坏', async () => {
  const d = poolDuel(80); await d.start();
  setST(d, 1, byEn('Magic Jammer'));
  const pot = inject(d, 0, byEn('Pot of Greed'), 'hand');
  const h1 = d.P(1).hand.length, h0 = d.P(0).hand.length;
  await d.activateSpell(0, pot.uid);
  assert.equal(d.P(0).hand.length, h0 - 1, '强欲之壶被无效，没有抽卡');
  assert.equal(d.P(1).hand.length, h1 - 1, '对方丢了 1 张作为代价');
  assert.ok(d.P(0).gy.includes(pot));
});

test('三层连锁：对方用神之宣告无效我的反击陷阱，后发动的先结算', async () => {
  const d = poolDuel(81); await d.start();
  setST(d, 1, byEn('Magic Jammer'));
  setST(d, 0, byEn('Solemn Judgment'));
  const always = { choose: async (dd, q, req) => (req.kind === 'chainResp' ? [0] : AI.choose(dd, q, req)) };
  d.controllers = [always, always];
  const pot = inject(d, 0, byEn('Pot of Greed'), 'hand');
  const h0 = d.P(0).hand.length;
  await d.activateSpell(0, pot.uid);
  assert.equal(d.P(0).hand.length, h0 - 1 + 2, '魔法封印之咒被神之宣告无效，强欲之壶照常抽 2');
  assert.equal(d.P(0).lp, RULES.LP / 2, '支付一半 LP');
});

test('对方回合发动：栗子球让战斗伤害变 0；效果遮蒙者无效对方怪兽效果', async () => {
  const d = poolDuel(82); await d.start();
  d.turn = 2; d.P(1).st = emptyZones(); d.P(1).hand = [];
  inject(d, 1, byEn('Kuriboh'), 'hand');
  const a = onField(d, 0, 'big_piece_golem');
  await d.enterBattle();
  await d.attack(0, a.uid, 'direct');
  assert.equal(d.P(1).lp, RULES.LP);
  assert.ok(d.P(1).gy.some((c) => c.def.en === 'Kuriboh'));
  const d2 = poolDuel(83); await d2.start();
  const m = onField(d2, 1, byEn('Cyber Dragon Nachster'));
  inject(d2, 0, byEn('Effect Veiler'), 'hand');
  d2.current = 0;
  const opts = d2.gResponses(0, { event: 'battle' });
  const o = opts.find((x) => x.card.def.en === 'Effect Veiler');
  assert.ok(o, '遮蒙者可以作为快速效果发动');
  await d2.gRespond(0, o, { event: 'battle' });
  assert.equal(m.negTurn, d2.turn);
});

test('对方结束阶段可以发动盖放的陷阱（贪欲之瓶抽卡）', async () => {
  const d = poolDuel(84); await d.start();
  setST(d, 1, byEn('Jar of Greed'));
  const h = d.P(1).hand.length;
  await d.endTurn();
  assert.ok(d.P(1).hand.length >= h + 2, '结束阶段发动抽 1，再加正常抽卡');
});

test('完整连锁顺序：对方放弃后发动者还能自己连锁，结算从后往前', async () => {
  const d = poolDuel(85); await d.start();
  const jar = setST(d, 0, byEn('Jar of Greed'));
  const p0 = { choose: async (dd, q, req) => (req.kind === 'chainResp' ? [0] : AI.choose(dd, q, req)) };
  const p1 = { choose: async (dd, q, req) => (req.kind === 'chainResp' ? [] : AI.choose(dd, q, req)) };
  d.controllers = [p0, p1];
  const order = [];
  d.onLog = (m) => { if (/抽 \d 张卡/.test(m)) order.push(m); };
  const pot = inject(d, 0, byEn('Pot of Greed'), 'hand');
  const h = d.P(0).hand.length;
  await d.activateSpell(0, pot.uid);
  assert.equal(d.P(0).hand.length, h - 1 + 1 + 2, '贪欲之瓶 1 张 + 强欲之壶 2 张');
  assert.ok(d.logs.some((m) => m.includes('组连锁结束，从连锁 2 开始结算')));
  assert.ok(/1 张/.test(order[0]) && /2 张/.test(order[1]), '连锁 2（贪欲之瓶）先结算：' + order.join(' / '));
  assert.ok(d.P(0).gy.includes(jar) && d.P(0).gy.includes(pot));
});


test('五格场地：可以放满 5 只怪兽和 5 张魔陷，第 6 张会被拒绝', async () => {
  const d = await started(90, 0);
  d.P(0).monsters = emptyZones();
  d.P(0).st = emptyZones();
  const monsters = ['junk_synchron', 'speed_warrior', 'quillbolt', 'max_warrior', 'debris_dragon'];
  for (const id of monsters) put(d, 0, id);
  assert.equal(d.allMonsters(0).length, 5);
  assert.equal(d.freeZone(0), -1);
  const sixth = give(d, 0, 'sonic_chick');
  assert.equal(d.place(0, sixth, 'atk', 'special'), false);

  const sts = ['tuning', 'double_summon', 'monster_reborn', 'scrap_iron', 'defense_draw'];
  for (const id of sts) {
    const c = give(d, 0, id);
    assert.ok((await d.setSpellTrap(0, c.uid)).ok, id);
  }
  assert.equal(d.P(0).st.filter(Boolean).length, 5);
  assert.equal(d.freeZone(0, 'st'), -1);
  const extra = give(d, 0, 'sakuretsu');
  assert.equal((await d.setSpellTrap(0, extra.uid)).ok, false);
});


test('四位精英对手：卡组合法、额外 LP 生效、专属技能可以检索主题怪兽', async () => {
  const cfg = {
    antinomy: { lp: 9000, en: /T\.G\./ },
    sherry: { lp: 9000, en: /^Fleur Synchron$/ },
    godwin: { lp: 10000, en: /^(Supay|Fire Ant Ascator)$/ },
    aporia: { lp: 12000, en: /Meklord/ },
  };
  for (const [key, x] of Object.entries(cfg)) {
    const deck = DECKS[key];
    assert.equal(deck.main.length, 20, key);
    assert.equal(deck.extra.length, 6, key);
    const d = new Duel({ decks: [DECKS.yusei, deck], lp: [RULES.LP, deck.lp], seed: 100 + x.lp, first: 1, controllers: [AI, AI] });
    await d.start();
    assert.equal(d.P(1).lp, x.lp, key + ' LP');
    const before = d.P(1).hand.length;
    assert.ok(d.canUseSkill(1), key + ' skill ready');
    assert.ok((await d.useSkill(1)).ok);
    assert.ok(d.P(1).hand.length >= before, key + ' searched');
    assert.ok(d.P(1).hand.some((c) => x.en.test(c.def.en || '')), key + ' theme card');
  }
});
