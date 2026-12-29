'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Duel } = require('../src/engine');
const { CARDS, DECKS } = require('../src/cards');
const { POOL } = require('../src/cardpool');
const AI = require('../src/ai');
const { verifyZones } = require('./zones');

function game(extra = ['magical_android', 'stardust']) {
  const ctl = { choose(d, p, req) {
    return req.kind === 'chainResp' ? [] : AI.choose(d, p, req);
  } };
  const d = new Duel({ seed: 42, controllers: [ctl, ctl], decks: [{ ...DECKS.yusei, extra }, DECKS.jack] });
  d.turn = 2; d.phase = 'main';
  return d;
}
function put(d, p, key, area = 'field', pos = 'atk') {
  const id = typeof key === 'number' ? 'p' + key : key;
  const pl = d.P(p);
  const c = Object.assign(pl.deck.pop(), { id, def: CARDS[id] });
  assert.ok(c.def, id);
  if (area === 'field') assert.ok(d.place(p, c, pos, 'special'));
  else if (area === 'st') { pl.st[d.freeZone(p, 'st')] = c; c.setTurn = 0; }
  else if (area === 'deck') pl.deck.unshift(c);
  else pl[area].push(c);
  return c;
}
const option = (d, c) => d.ignitions(0).find((x) => x.card === c);
async function activate(d, c) {
  const ig = option(d, c);
  assert.ok(ig, c.def.name);
  assert.ok((await d.ignite(0, c.uid, ig.key)).ok);
}
async function attack(d, a, t) {
  d.phase = 'battle';
  assert.ok((await d.attack(0, a.uid, t?.uid || 'direct')).ok);
}
test('新增可用标记只覆盖原有部分和未实现卡，保留原文及本地标识', () => {
  const old = new Map(POOL.map((x) => [x.id, x]));
  const all = Object.values(CARDS).filter((c) => c.batch === '2.1');
  assert.ok(all.length >= 420);
  for (const c of all) {
    const source = old.get(c.id);
    assert.ok(['none', 'partial'].includes(source.impl), c.name);
    assert.equal(c.pid, source.pid);
    assert.equal(c.official, source.text);
    assert.ok(c.text && c.short && !c.short.includes('未实现') && c.impl === 'custom', c.name);
  }
});
test('计算器人和强力协调按实际等级、调整数量动态计算，副本与里侧不污染实战', () => {
  const d = game(), a = put(d, 0, 51196174), b = put(d, 0, 50621530), t = put(d, 0, 'junk_synchron');
  put(d, 1, 'debris_dragon', 'field', 'set');
  assert.equal(d.atk(a), (2 + b.def.level + 3) * 300);
  assert.equal(d.atk(b), b.def.atk + 500);
  const sim = d.clone(5);
  sim.P(0).monsters[2].lvSet = 7;
  assert.equal(sim.atk(sim.P(0).monsters[0]), d.atk(a) + 1200);
  d.toGY(t);
  assert.equal(d.atk(b), b.def.atk);
  a.negTurn = d.turn;
  assert.equal(d.atk(a), 0);
});
test('属性光环影响双方且可以失效，手牌、墓地和除外区独立计数', () => {
  const d = game(), aura = put(d, 0, 67629977), dark = put(d, 1, 'junk_synchron');
  const m = put(d, 1, 46657337), g = put(d, 1, 1434352), b = put(d, 1, 36584821);
  assert.equal(d.atk(dark), dark.def.atk - 400);
  aura.negTurn = d.turn;
  assert.equal(d.atk(dark), dark.def.atk);
  d.draw(1, 2);
  assert.equal(d.atk(m), m.def.atk + 600);
  assert.equal(d.defv(m), m.def.def + 600);
  put(d, 1, 'max_warrior', 'gy'); put(d, 1, 'mst', 'gy'); put(d, 1, 'mst', 'banished');
  assert.deepEqual([d.atk(g), d.atk(b), d.defv(b)], [300, 400, 400]);
});
test('帝王海马可独自解放召唤光属性上级，不能用其他怪兽冒充或越过属性限制', async () => {
  const d = game(), high = put(d, 0, 89631139, 'hand'), sea = put(d, 0, 17444133);
  const other = put(d, 0, 'speed_warrior');
  assert.equal(d.tributesNeeded(0, high), 1);
  assert.equal(d.tributesNeeded(0, put(d, 0, 74677422, 'hand')), 2);
  assert.equal((await d.normalSummon(0, high.uid, { tributes: [other.uid] })).ok, false);
  assert.ok((await d.normalSummon(0, high.uid)).ok);
  assert.ok(d.P(0).gy.includes(sea) && d.zoneOf(high) && d.zoneOf(other));
});
test('黑祭司只在上级召唤时回血，三连星联盟在结束阶段复活', async () => {
  const d = game(), a = put(d, 0, 16268841), b = put(d, 0, 34796454);
  assert.ok((await d.normalSummon(0, put(d, 0, 89631139, 'hand').uid)).ok);
  assert.equal(d.P(0).lp, 10000);
  assert.ok(d.P(0).gy.includes(a) && d.P(0).gy.includes(b));
  await d.endTurn();
  assert.ok(d.zoneOf(b));
  const fake = put(d, 0, 16268841);
  await d.kill(fake, '被解放', 'tribute');
  assert.equal(d.P(0).lp, 10000);
});
test('魔法打击者除外魔法特召，越过怪兽直接攻击，不消耗通常召唤', async () => {
  const d = game(), c = put(d, 0, 93187568, 'hand');
  put(d, 1, 'stardust');
  assert.equal(option(d, c), undefined);
  const cost = put(d, 0, 'mst', 'gy');
  await activate(d, c);
  assert.equal(d.P(0).summonsLeft, 1);
  assert.ok(d.P(0).banished.includes(cost));
  d.phase = 'battle';
  assert.equal(AI.pickTarget(d, 0, c), 'direct');
  await attack(d, c);
  assert.equal(d.P(1).lp, 8000 - c.def.atk);
});
test('诡术师支付手牌代价，深空巡洋舰限机械族，不能丢自身', async () => {
  for (const id of [14778250, 1586457]) {
    const d = game(), c = put(d, 0, id, 'hand');
    assert.ok(!option(d, c));
    const spare = put(d, 0, 'speed_warrior', 'hand');
    if (id === 1586457) {
      assert.ok(!option(d, c));
      put(d, 0, 'tuningware', 'hand');
    }
    await activate(d, c);
    assert.ok(d.zoneOf(c) && d.P(0).gy.length === 1);
    assert.equal(d.P(0).hand.includes(spare), id === 1586457);
  }
});
test('先史遗产要求空场，圣骑士高文要求光属性通常怪兽', async () => {
  const d = game(), a = put(d, 0, 38007744, 'hand'), b = put(d, 0, 19680539, 'hand');
  assert.ok(!option(d, a) && !option(d, b));
  put(d, 1, 'mst', 'st');
  await activate(d, a);
  put(d, 0, 89631139);
  await activate(d, b);
  assert.equal(b.pos, 'def');
});
test('雷龙检索两张同名卡，再用乌鸦除外对方墓地，移动前后实体唯一', async () => {
  const d = game(), n = verifyZones(d), a = put(d, 0, 31786629, 'hand');
  put(d, 0, 31786629, 'deck'); put(d, 0, 31786629, 'deck');
  await activate(d, a);
  assert.equal(d.P(0).hand.filter((m) => m.id === a.id).length, 2);
  const crow = put(d, 0, 24508238, 'hand');
  assert.ok(!option(d, crow));
  const x = put(d, 1, 'quillbolt', 'gy');
  await activate(d, crow);
  assert.ok(d.P(1).banished.includes(x));
  assert.equal(verifyZones(d), n);
});
test('同调素材抽卡和星尘小龙连锁复活，等级调整能改变可选路线', async () => {
  const d = game(), small = put(d, 0, 68543408, 'gy');
  const a = put(d, 0, 'junk_synchron'), b = put(d, 0, 'max_warrior'), raft = put(d, 0, 34659866);
  const star = d.P(0).extra[1];
  assert.ok((await d.synchroSummon(0, star.uid, [a.uid, b.uid, raft.uid])).ok);
  assert.ok(d.zoneOf(small));
  assert.equal(d.P(0).hand.length, 1);
  const g = game(), tuner = put(g, 0, 'junk_synchron');
  put(g, 0, 34659866);
  assert.equal(g.synchroOptions(0).length, 0);
  await activate(g, put(g, 0, 45620686, 'hand'));
  assert.equal(g.level(tuner), 4);
  assert.equal(g.synchroOptions(0).length, 1);
  await g.endTurn();
  assert.equal(g.level(tuner), 3);
});
test('盾翼鸟每回合恰好两次防破坏，第三次进入墓地', async () => {
  const d = game(), b = put(d, 1, 28859794, 'field', 'def');
  for (let i = 0; i < 3; i++) {
    await attack(d, put(d, 0, 'max_warrior'), b);
    assert.equal(d.P(1).gy.includes(b), i === 2);
  }
});
test('战斗前破坏与战斗后弹回各自发生在正确窗口', async () => {
  const d = game(), a = put(d, 0, 61679541), t = put(d, 1, 31812496, 'field', 'set');
  await attack(d, a, t);
  assert.ok(d.P(1).gy.includes(t));
  assert.equal(d.P(0).lp, 8000);
  const g = game(), x = put(g, 0, 'max_warrior'), y = put(g, 1, 13945283, 'field', 'def');
  await attack(g, x, y);
  assert.ok(g.P(0).hand.includes(x));
  assert.equal(g.P(0).lp, 8000 - (y.def.def - x.def.atk));
});
test('伤害修正按战斗前的效果计算，直接伤害翻倍、反弹翻倍、被破坏后减半', async () => {
  const d = game(), a = put(d, 0, 50823978);
  await attack(d, a);
  assert.equal(d.P(1).lp, 8000 - a.def.atk * 2);
  const g = game(), m = put(g, 0, 'max_warrior');
  await attack(g, m, put(g, 1, 31812496, 'field', 'def'));
  assert.equal(g.P(0).lp, 7600);
  const z = game(), t = put(z, 1, 64145892);
  await attack(z, put(z, 0, 'stardust'), t);
  assert.equal(z.P(1).lp, 8000 - Math.floor((2500 - t.def.atk) / 2));
});
test('暗黑精灵按宣言支付代价，目标非法时不扣血，迟到的兽人要等下次攻击', async () => {
  const d = game(), a = put(d, 0, 21417692), b = put(d, 0, 64892035, 'hand');
  await d.normalSummon(0, b.uid);
  d.phase = 'battle';
  assert.ok(!d.canAttack(0, b));
  d.P(0).lp = 1000;
  assert.ok(!d.canAttack(0, a));
  d.P(0).lp = 2000;
  assert.ok(!(await d.attack(0, a.uid, 'invalid')).ok);
  assert.equal(d.P(0).lp, 2000);
  await attack(d, a);
  assert.equal(d.P(0).lp, 1000);
});
test('双头猛兽可攻击两次，异次元女战士能带着战斗对手一同除外', async () => {
  const d = game(), a = put(d, 0, 82035781);
  await attack(d, a); await attack(d, a);
  assert.ok(!d.canAttack(0, a));
  const g = game(), n = verifyZones(g), b = put(g, 0, 7572887), t = put(g, 1, 'max_warrior');
  await attack(g, b, t);
  assert.ok(g.P(0).banished.includes(b) && g.P(1).banished.includes(t));
  assert.equal(verifyZones(g), n);
});
test('羽翼库里波免伤与异界的棘紫龙手牌特召分开结算，解放不触发', async () => {
  const d = game(), thorn = put(d, 1, 25206027, 'hand'), shield = put(d, 1, 57116033);
  await d.kill(put(d, 1, 'speed_warrior'), '被解放', 'tribute');
  assert.ok(!d.zoneOf(thorn));
  await attack(d, put(d, 0, 'max_warrior'), shield);
  assert.ok(d.zoneOf(thorn) && d.P(1).gy.includes(shield));
  await attack(d, put(d, 0, 'stardust'), thorn);
  assert.equal(d.P(1).lp, 8000);
});
test('变形壶丢弃全部手牌再抽卡，食使徒虫要求两个不同目标', async () => {
  const d = game(), jar = put(d, 0, 33508719, 'field', 'set');
  d.draw(0, 2); d.draw(1, 3);
  assert.ok((await d.flipSummon(0, jar.uid)).ok);
  assert.deepEqual(d.players.map((p) => [p.gy.length, p.hand.length]), [[2, 5], [3, 5]]);
  const g = game(), bug = put(g, 0, 65878864, 'field', 'set');
  put(g, 1, 'max_warrior'); put(g, 1, 'speed_warrior');
  assert.ok((await g.flipSummon(0, bug.uid)).ok);
  assert.equal(g.P(1).gy.length, 2);
});
test('战斗中翻开不触发反转召唤专有效果，主动反转可以破坏后场', async () => {
  const d = game(), a = put(d, 1, 55758589, 'field', 'set'), trap = put(d, 0, 'mst', 'st');
  await attack(d, put(d, 0, 'max_warrior'), a);
  assert.ok(d.zoneOf(trap));
  const g = game(), b = put(g, 0, 55758589, 'field', 'set'), spell = put(g, 1, 'mst', 'st');
  await g.flipSummon(0, b.uid);
  assert.ok(g.P(1).gy.includes(spell));
});
test('死亡袋熊只屏蔽效果伤害，攻击表示的微风精灵在准备阶段回复', async () => {
  const d = game();
  put(d, 0, 9637706); put(d, 0, 53530069);
  await d.hurt(0, 500, '效果'); assert.equal(d.P(0).lp, 8000);
  await d.hurt(0, 500, '战斗'); assert.equal(d.P(0).lp, 7500);
  await d.gStandby(0); assert.equal(d.P(0).lp, 8500);
});
test('AI 优先复活能组成同调的一星素材，隐藏区换牌不影响推演且保留手牌张数', async () => {
  const d = game(['magical_android']);
  put(d, 0, 'debris_dragon');
  const small = put(d, 0, 34659866, 'gy'), big = put(d, 0, 'max_warrior', 'gy');
  const choice = await AI.choose(d, 0, { kind: 'revive', min: 1, max: 1, options: [big, small].map((card) => ({ card, value: card.uid })) });
  assert.deepEqual(choice, [small.uid]);
  d.draw(1, 5);
  const h = AI.hiddenClone(d, 0, 42);
  for (const a of ['deck', 'hand', 'extra']) {
    assert.equal(h.P(1)[a].length, d.P(1)[a].length);
    assert.ok(h.P(1)[a].every((c) => c.id === 'unknown_card'));
  }
  assert.equal(h.handZero(1), false);
  assert.ok(!d.P(1).hand.some((c) => c.id === 'unknown_card'));
});
