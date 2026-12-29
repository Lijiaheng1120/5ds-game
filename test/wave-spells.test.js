'use strict';
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, DECKS } = require('../src/cards');
const { Duel } = require('../src/engine');
const { verifyZones } = require('./zones');

const games = [];
afterEach(() => {
  for (const d of games.splice(0)) assert.equal(verifyZones(d, '新批次魔陷'), d.total, '任何效果都不能复制或吞掉实体卡');
});

function game() {
  const ctl = { choose(d, p, req) {
    if (req.kind === 'chainResp') {
      const i = req.opts.findIndex((o) => o.card.id === d.response);
      return i < 0 ? [] : [i];
    }
    if (req.kind === 'yesno') return [/发动陷阱|神奇车库|代替/.test(req.prompt)];
    return req.options.slice(0, req.min).map((x) => x.value);
  } };
  const d = new Duel({ decks: [DECKS.yusei, DECKS.jack], seed: 17, controllers: [ctl, ctl] });
  d.turn = 2; d.phase = 'main'; d.total = verifyZones(d, '初始'); games.push(d);
  const me = d.P(0), op = d.P(1);
  const give = (id, zone = 'hand', p = 0, pos = 'atk') => {
    if (typeof id === 'number') id = 'p' + id;
    const pl = d.P(p), i = pl.deck.findLastIndex((x) => !x.fixture);
    assert.ok(i >= 0);
    const x = Object.assign(pl.deck.splice(i, 1)[0], { id, def: CARDS[id], fixture: true });
    assert.ok(x.def, id);
    if (zone === 'st') { pl.st[d.freeZone(p, 'st')] = x; x.setTurn = 0; }
    else if (zone === 'mon') assert.ok(d.place(p, x, pos, 'special'));
    else if (zone === 'deck') pl.deck.unshift(x);
    else pl[zone].push(x);
    return x;
  };
  const use = async (pid) => {
    const kind = CARDS['p' + pid].kind;
    const src = give(pid, kind === 'spell' ? 'hand' : 'st');
    const r = kind === 'spell' ? await d.activateSpell(0, src.uid) : await d.ignite(0, src.uid, 'g:trap');
    assert.ok(r.ok, src.def.name + ' 应可发动，' + r.err);
    return src;
  };
  const respond = (pid, p = 1) => {
    const c = give(pid, 'st', p); d.response = c.id; return c;
  };
  return { me, op, d, give, use, respond };
}
const count = (cards, id) => cards.filter((x) => x?.id === id).length;
const normal = 'p7359741';

test('新魔陷保留卡池原文，配置幂等且不覆盖原本完整的卡', () => {
  const pool = Object.values(CARDS).filter((c) => c.waveSpell);
  assert.ok(pool.length >= 95);
  for (const c of pool) {
    assert.ok(c.official && c.text && c.short && c.fx.length);
    assert.equal(c.impl, 'custom');
    assert.deepEqual(c.notes, []);
    assert.ok(!/未实现/.test(c.short));
  }
  const c = { kind: 'spell', impl: 'full', text: '已实现' };
  require('../src/wave-spells').configure({ p81439173: c });
  assert.equal(c.text, '已实现');
});

test('愚蠢埋葬、副葬、投石攻击只能选规定类型，副葬同名限制在下一回合解除', async () => {
  const { give, d, use, me, op } = game();
  const rock = give('medium_golem', 'deck'), spell = give('mst', 'deck');
  await use(35726888);
  assert.ok(me.gy.includes(spell) && me.deck.includes(rock));
  const second = give(35726888);
  assert.equal(d.canActivateSpell(0, second), false);
  const top = give(normal, 'deck');
  await use(81439173);
  assert.ok(me.gy.includes(top));
  await use(20781762);
  assert.equal(op.lp, 7500);
  assert.ok(me.gy.some((x) => x.def.race === '岩石'));
  d.turn += 2;
  assert.ok(d.canActivateSpell(0, second));
});

test('指定代价在连锁前支付；魔宫的贿赂无效后不退还代价，另给发动者抽 1 张', async () => {
  const { give, d, me, op, respond } = game();
  const spell = give(39701395), other = give(normal);
  assert.ok(!d.canActivateSpell(0, spell));
  const tuner = give('debris_dragon'), counter = respond(77538567);
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.ok(me.gy.includes(tuner) && me.gy.includes(spell) && op.gy.includes(counter));
  assert.ok(me.hand.includes(other));
  assert.equal(me.hand.length, 2);
  assert.equal(d.stats[1].traps, 1);
});

test('抽卡代价精确检查属性、种族、星级、区域及张数，按指定去向处理', async () => {
  for (const [id, source, zone, n, destination, draw] of [
    [39701395, 'debris_dragon', 'hand', 1, 'gy', 2], [21831848, 44250812, 'gy', 3, 'banished', 2],
    [45725480, 2964201, 'mon', 1, 'banished', 2], [73244186, 13429800, 'mon', 1, 'banished', 2],
    [78543464, 'mist_wurm', 'mon', 1, 'gy', 2], [73866096, 39432962, 'hand', 1, 'gy', 2],
    [53519297, 22835145, 'mon', 2, 'banished', 2], [55673611, 22916281, 'gy', 2, 'banished', 2],
    [18756904, 97204936, 'mon', 1, 'gy', 2], [24707869, 22916281, 'banished', 2, 'gy', 1],
    [68663748, 57869175, 'banished', 1, 'gy', 2],
  ]) {
    const { give, me, use } = game();
    me.lp = 7500;
    const paid = Array.from({ length: n }, () => give(source, zone));
    await use(id);
    assert.equal(me.hand.length, draw, String(id));
    assert.ok(paid.every((x) => me[destination].includes(x)), String(id));
  }
  const { me, give, use } = game();
  for (let i = 0; i < 7; i++) give(normal, 'gy');
  await use(73680966);
  assert.equal(me.banished.length, 5);
  assert.equal(me.hand.length, 3);
});

test('血量和场面门槛生效，边界值与额外抽卡均可验证', async () => {
  const { me, d, give, use } = game();
  const leaf = give(11830996);
  me.lp = 8999; assert.equal(d.canActivateSpell(0, leaf), false);
  me.lp = 9000; await d.activateSpell(0, leaf.uid);
  assert.equal(me.lp, 7000); assert.equal(me.hand.length, 2);
  me.lp = 9; await use(53442500); assert.equal(me.hand.length, 6);
  const sword = give(41587307, 'st');
  sword.faceUp = true;
  await use(74029853); assert.equal(me.hand.length, 8);
  const clean = game();
  for (let i = 0; i < 4; i++) clean.give(normal, 'banished');
  await clean.use(97439308); assert.equal(clean.me.hand.length, 2);
});

test('墓地及手牌回收按张数洗回，同调只回额外卡组', async () => {
  for (const [id, source, zone, n, draw] of [
    [67169062, normal, 'gy', 5, 2], [82633308, 22916281, 'gy', 3, 2], [3868277, 1315120, 'gy', 3, 2],
    [17183908, 61488417, 'gy', 3, 2], [24285858, 3030892, 'gy', 3, 1],
    [98891840, 3030892, 'hand', 2, 3], [22123627, 487395, 'hand', 2, 3],
  ]) {
    const { me, give, use } = game();
    const paid = Array.from({ length: n }, (_, i) => give(i === 0 && id === 67169062 ? 'stardust' : source, zone));
    await use(id);
    assert.equal(me.hand.length, draw, String(id));
    assert.ok(paid.every((x) => !me.gy.includes(x)));
    if (id === 67169062) assert.ok(me.extra.includes(paid[0]) && !me.deck.includes(paid[0]));
  }
});

test('同名复制、手牌交换和无可除外对象时的全弃牌', async () => {
  for (const pid of [34460239, 7076131, 1033312]) {
    const { give, use, me } = game();
    const copies = [give(normal, 'deck'), give(normal, 'deck')];
    if (pid !== 1033312) give(normal, 'mon');
    await use(pid);
    assert.equal(count(me.hand, normal), pid === 7076131 ? 0 : 1);
    assert.ok(copies.some((x) => !me.deck.includes(x)));
    assert.equal(count(me.gy, normal), 1);
  }
  const { give, use, me, op } = game();
  const mine = give(normal), theirs = give(normal, 'hand', 1);
  give('mst', 'deck');
  await use(16435215);
  assert.ok(me.gy.includes(mine) && op.gy.includes(theirs));
  assert.equal(me.hand.length, 1); assert.equal(op.hand.length, 1);
  give('mst', 'deck'); give('fissure', 'deck'); await use(1475311);
  assert.equal(me.hand.length, 0);
  give(normal, 'deck'); await use(40465719);
  assert.equal(me.hand.length, 1);
  assert.equal(me.banished[0].id, normal);
  const light = give(1929294, 'gy');
  await use(16255442); assert.ok(me.hand.includes(light));
});

test('检索、回收和弃牌必须满足指定筛选，代价不会被检索到', async () => {
  for (const [id, src, n, zone, wanted, destination] of [
    [15576074, 'red_resonator', 2, 'gy', normal, 'deck'], [94681654, 22835145, 1, 'mon', 73652465, 'deck'],
    [78811937, normal, 2, 'gy', normal, 'banished'], [90887783, 11091375, 1, 'hand', 20315854, 'deck'],
  ]) {
    const { give, use, me } = game();
    const cards = Array.from({ length: n }, () => give(src, zone));
    const selected = give(wanted, 'deck');
    await use(id);
    if (id === 94681654) assert.ok(me.hand[0].def.arch === 'Blackwing');
    else { assert.ok(me.hand.includes(selected), String(id)); assert.ok(cards.every((x) => me[destination].includes(x))); }
  }
  const { give, use, me, op } = game();
  const target = give(21502796, 'deck');
  const top = [give(normal, 'deck'), give('mst', 'deck'), give(normal, 'deck')];
  await use(94886282);
  assert.ok(top.every((x) => me.gy.includes(x)));
  assert.ok(me.hand.includes(target));
  const enemy = give(normal, 'gy', 1);
  await use(96127902);
  assert.ok(op.banished.includes(enemy));
  const tuner = give('nitro_synchron', 'gy');
  give(normal, 'mon');
  await use(38680149); assert.ok(me.hand.includes(tuner));
});

test('特殊召唤来源、解放数量、里侧表示与回合结束破坏', async () => {
  for (const [id, source, zone, cost] of [
    [61181383, 47346845, 'gy', 500], [50243722, normal, 'gy', 2000], [8949584, 21844576, 'deck', 4000],
    [72549351, 13140300, 'deck', 0], [96965364, 17535764, 'deck', 0], [37745919, 45593005, 'gy', 0],
    [5728014, normal, 'hand', 0], [68396778, normal, 'hand', 0],
  ]) {
    const { d, me, give, use } = game();
    if (id === 72549351) { give(11091375, 'mon'); give(20315854, 'mon'); }
    if (id === 96965364) give('speed_warrior', 'mon');
    if ([5728014, 68396778].includes(id)) give(normal, 'mon', 1);
    const x = give(source, zone);
    await use(id);
    assert.ok(me.monsters.includes(x), String(id));
    assert.equal(me.lp, 8000 - cost);
    assert.equal(x.faceUp, id !== 50243722);
    if (id === 37745919) { await d.endTurn(); assert.ok(me.gy.includes(x)); }
  }
});

test('动态伤害只统计指定一方与区域，死亡流星不能在 3000 LP 时发动', async () => {
  for (const [id, expected] of [[20264508, 400], [51394546, 100], [8628798, 300], [24068492, 500],
    [27053506, 600], [32723153, 200], [69196160, 300], [33767325, 1000]]) {
    const { me, op, give, use, d } = game();
    give(normal, 'mon', 1); give(normal, 'gy', 1); give('mst', 'hand', 1); give('mst', 'st', 1);
    give(normal, 'banished', 1); give(normal, 'mon'); give('mst', 'gy');
    await use(id);
    assert.equal(op.lp, 8000 - expected, String(id));
    assert.equal(me.lp, 8000);
    if (id === 33767325) { op.lp = 3000; assert.ok(!d.canActivateSpell(0, give(id))); }
  }
  const { me, op, give, use } = game();
  give(normal); give(normal); await use(70865988);
  assert.equal(me.hand.length, 0); assert.equal(op.lp, 7600);
  for (let i = 0; i < 8; i++) give(normal, 'hand', 1);
  await use(52417194); assert.equal(op.hand.length, 2);
  give(22916281, 'mon'); await use(31328739); assert.equal(op.hand.length, 3);
});

test('场上代价不能兼作对象，必要素材必须满足种族，列号对应正确', async () => {
  for (const [pid, own, other, stay] of [[80584548, normal, normal, false], [58873391, 13429800, normal, false],
    [84125619, 'speed_warrior', normal, false], [96875080, 97127906, 'mst', false],
    [47264717, 'stardust', normal, true], [35537860, 'stardust', normal, true]]) {
    const { d, me, op, give, use } = game();
    const material = give(own, 'mon'), victim = give(other, other === 'mst' ? 'st' : 'mon', 1);
    await use(pid);
    assert.ok(op.gy.includes(victim), String(pid));
    assert.equal(!!d.zoneOf(material), stay);
    if ([58873391, 84125619].includes(pid)) assert.equal(me.hand.length, 1);
  }
  const { d, give, use, me, op } = game();
  const cost = give('mst', 'st'), spell = give(83102080);
  assert.equal(d.canActivateSpell(0, spell), false);
  const victim = give(normal, 'mon', 1);
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.ok(me.gy.includes(cost) && op.gy.includes(victim));
  const a = give(normal, 'mon', 1), b = give(normal, 'mon', 1);
  give('mst', 'st');
  await use(51091138);
  assert.ok(op.gy.includes(b) && op.monsters.includes(a));
  give(45593005);
  await use(44424095);
  assert.ok(op.gy.includes(a));
});

test('全场破坏、手牌代价与表侧魔法数值伤害依结算时场面处理', async () => {
  for (const id of [5479217, 18591904]) {
    const { d, give, use } = game();
    give(85520851, 'mon'); give(normal, 'mon', 1); give('mst', 'st', 1);
    if (id === 18591904) for (let i = 0; i < 5; i++) give(normal);
    await use(id);
    assert.equal(d.players.flatMap((pl) => pl.monsters.concat(pl.st)).filter(Boolean).length, 0);
  }
  const { d, give, me, op, use } = game();
  const open = give('mst', 'st', 1); open.faceUp = true;
  const hidden = give('mst', 'st', 1), trap = give('sakuretsu', 'st', 1); trap.faceUp = true;
  await use(93260132);
  assert.equal(op.lp, 7500);
  assert.ok(op.gy.includes(open) && op.st.includes(hidden) && op.st.includes(trap));
  const dragon = give(2964201, 'mon');
  await use(28596933);
  assert.ok(me.hand.includes(dragon) && op.gy.includes(hidden) && op.gy.includes(trap));
  const friend = give(normal, 'mon'), foe = give(732302, 'mon', 1);
  await use(2994495);
  assert.ok(d.zoneOf(friend) && !d.zoneOf(foe));
});

test('表示形式反转与次回合限制只在对应回合有效', async () => {
  const { d, give, use } = game();
  const x = give(normal, 'mon', 1, 'set'), y = give(normal, 'mon', 1);
  give(normal); await use(72767833);
  assert.ok(x.faceUp && x.pos === 'atk' && y.pos === 'def');
  await use(48642904); await d.endTurn();
  assert.ok(!(await d.changePosition(1, y.uid)).ok);
  await d.endTurn(); await d.endTurn();
  assert.ok((await d.changePosition(1, y.uid)).ok);
});

test('反击链只响应合规窗口，无效效果和无效并破坏有不同结果', async () => {
  for (const id of [49010598, 71098407, 31548215]) {
    const { d, me, op, give, respond } = game();
    const source = give(normal, id === 31548215 ? 'gy' : 'mon');
    const trap = respond(id), discard = give('mst', 'hand', 1);
    let fired = false;
    const link = { p: 0, kind: 'monster', card: source, name: source.def.name, resolve: async () => { fired = true; } };
    assert.ok(!d.gResponses(1, { event: 'end' }).some((x) => x.card === trap));
    await d.chainRun(link);
    assert.equal(fired, false, String(id));
    assert.ok(op.gy.includes(trap));
    if (id === 49010598) assert.ok(op.gy.includes(discard) && me.gy.includes(source));
    if (id === 71098407) assert.ok(me.monsters.includes(source) && source.pos === 'def');
    if (id === 31548215) assert.equal(me.lp, 6000);
  }
  const { d, op, give, respond, use } = game();
  const victim = give(normal, 'mon');
  respond(46253216);
  await use(33767325);
  assert.ok(!d.zoneOf(victim)); assert.equal(op.lp, 7000);
  const unit = give(24433920, 'deck', 1);
  give('mst', 'hand', 1); respond(72563071);
  await use(51394546);
  assert.ok(op.monsters.includes(unit));
});

test('战斗阶段反击陷阱无效攻击陷阱，被对手解掉目标后不能改选', async () => {
  const { d, me, op, give, respond } = game();
  const a = give(normal, 'mon'), attackerTrap = give(19252988, 'st');
  const defense = give(24068492, 'st', 1);
  const ctx = { event: 'chain', link: { p: 1, kind: 'trap', card: defense } };
  assert.ok(!d.gResponses(0, ctx).some((x) => x.card === attackerTrap));
  d.phase = 'battle'; d.response = attackerTrap.id;
  const choice = d.gResponses(1, { event: 'attack', attacker: a }).find((x) => x.card === defense);
  await d.gRespond(1, choice, { event: 'attack', attacker: a });
  assert.equal(me.lp, 8000); assert.ok(me.gy.includes(attackerTrap) && op.gy.includes(defense));
  d.phase = 'main';
  give('stardust', 'mon');
  const first = give(normal, 'mon', 1), second = give(normal, 'mon', 1);
  const trap = give(47264717, 'st');
  const ctl = d.controllers[1], original = ctl.choose;
  ctl.choose = (duel, p, req) => {
    if (p === 1 && req.kind === 'chainResp' && d.zoneOf(first)) d.toGY(first);
    return original(duel, p, req);
  };
  respond(77538567); d.response = '';
  await d.ignite(0, trap.uid, 'g:trap');
  assert.ok(op.gy.includes(first) && op.monsters.includes(second));
});

test('七种攻击宣言响应按目标、种族、数量与召唤方式区分，盖放当回合不能使用', async () => {
  for (const [id, target] of [[48017809, normal], [24545464, 'stardust'], [97705809, 18325492],
    [2779999, 13193642], [21481146, null], [89041555, null], [37507488, normal]]) {
    const { d, give, respond, me, op } = game();
    const a = give(11091375, 'mon'), t = target && give(target, 'mon', 1);
    if (id === 21481146) { give(normal, 'mon'); give(normal, 'mon'); }
    if (id === 89041555) a.tributeSummoned = true;
    if (id === 37507488) give(11091375, 'hand', 1);
    const c = respond(id);
    c.setTurn = d.turn; d.phase = 'battle';
    const event = { event: 'attack', attacker: a, target: t, res: {} };
    assert.ok(!d.gResponses(1, event).some((o) => o.card === c));
    c.setTurn = 0;
    assert.ok((await d.attack(0, a.uid, t ? t.uid : 'direct')).ok);
    assert.ok(op.gy.includes(c), String(id));
    if ([24545464, 2779999, 21481146, 89041555].includes(id)) assert.ok(me.gy.includes(a));
    if ([48017809, 89041555].includes(id)) assert.equal(me.lp, 7000);
    if (id === 97705809) assert.equal(op.hand.length, 2);
    if (id === 37507488) assert.ok(op.hand.includes(t) && d.faceUpMonsters(1).some((x) => x.id === 'p11091375'));
  }
});

test('被破坏、送墓、解放有独立判定，常驻效果只在表侧时生效', async () => {
  const { d, me, op, give, use } = game();
  const supply = await use(17626381);
  await use(82705573);
  const fire = give('nitro_synchron', 'mon');
  await d.kill(fire, '被解放', 'tribute');
  assert.equal(me.hand.length, 0); assert.equal(op.lp, 8000);
  await d.kill(give('nitro_synchron', 'mon'), '被战斗破坏');
  await d.kill(give('nitro_synchron', 'mon'), '被效果破坏');
  assert.equal(me.hand.length, 1); assert.equal(op.lp, 7000);
  await d.endTurn();
  await d.kill(give(normal, 'mon'), '被战斗破坏');
  assert.equal(me.hand.length, 2);
  d.toGY(supply); assert.ok(!supply.waveActive);
  const draw = give(28486799, 'hand', 1);
  assert.ok((await d.activateSpell(1, draw.uid)).ok);
  await d.hurt(0, 500, '伤害');
  await d.hurt(1, 1200, '反弹');
  assert.equal(op.hand.length, 1);
  await d.endTurn(); await d.hurt(1, 2600, '直接攻击');
  assert.equal(op.hand.length, 3);
});

test('召唤触发与每回合次数，雷之制裁可选择对方场上卡', async () => {
  const { d, op, give, use } = game();
  await use(31467372); await use(63477921); await use(95084054);
  for (const id of [21239280, 21239280, normal, normal, 9430387, 9430387]) {
    const x = give(id, 'mon'); await d.summonFx(x, 'special'); d.toGY(x);
  }
  assert.equal(op.lp, 6000);
  const victim = give(normal, 'mon', 1);
  const response = give(85080048, 'st');
  const thunder = give(9430387, 'mon');
  await d.summonFx(thunder, 'normal');
  assert.ok(op.gy.includes(victim) && d.P(0).gy.includes(response));
});

test('被破坏后触发的盖卡从正确区域检索、抽牌或特殊召唤', async () => {
  for (const [id, destroyed, how, summonId] of [[22020907, normal, '被战斗破坏', 21844576],
    [37383714, normal, '被效果破坏', normal], [81791932, 53776525, '被战斗破坏', 53776525]]) {
    const { d, me, give } = game();
    const trap = give(id, 'st'), x = give(summonId, 'deck');
    await d.kill(give(destroyed, 'mon'), how);
    assert.ok(me.gy.includes(trap) && me.monsters.includes(x), String(id));
    assert.equal(me.lp, id === 37383714 ? 7000 : 8000);
  }
  for (const id of [10489311, 50684552]) {
    const { d, op, give } = game();
    const trap = give(id, 'st', 1), roid = give(18325492, 'hand', 1);
    const spell = give('mst');
    assert.ok((await d.activateSpell(0, spell.uid)).ok);
    if (id === 10489311) assert.ok((op.deck.includes(trap) || op.hand.includes(trap)) && op.hand.length === 2);
    else assert.ok(op.gy.includes(trap) && op.monsters.includes(roid));
  }
});

test('黑项链与独角兽之角按装备对象加成，失去对象时结算一次，直接送墓也能生效', async () => {
  const { d, me, op, give, use } = game(), x = give(normal, 'mon');
  const atk = d.atk(x), def = d.defv(x);
  const pendant = await use(65169794), horn = await use(64047146);
  assert.equal(d.atk(x), atk + 1200); assert.equal(d.defv(x), def + 700);
  const copy = d.clone(33);
  copy.toGY(copy.P(0).st[0]);
  assert.equal(copy.P(1).lp, 7500); assert.equal(op.lp, 8000);
  d.toGY(x); d.changed(); d.changed();
  assert.ok(me.gy.includes(pendant)); assert.equal(me.deck[0], horn); assert.equal(op.lp, 7500);
});

test('内置式爆弹的两种伤害与幸运铁斧头仅对方破坏时的抽卡', async () => {
  const { d, me, op, give, use } = game();
  give(normal, 'mon', 1); await use(18252559);
  assert.equal(op.lp, 7700);
  const x = give(normal, 'mon'), axe = await use(34664411);
  assert.equal(d.atk(x), x.def.atk + 500);
  const blast = give(18252559, 'st');
  await d.endTurn();
  for (const target of [axe, blast]) {
    const mst = give('mst', 'hand', 1);
    await d.activateSpell(1, mst.uid);
    assert.ok(me.gy.includes(target));
  }
  assert.equal(me.hand.length, 1); assert.equal(op.lp, 6700);
});

test('复活福音与海龙神的激昂能从墓地代替破坏，后者不代替战斗破坏且同名每回合限 1 次', async () => {
  const { d, me, give, use } = game();
  const x = give(13140300, 'gy'), dragon = await use(6853254);
  assert.ok(me.monsters.includes(x));
  await d.kill(x, '被战斗破坏');
  assert.ok(me.banished.includes(dragon) && me.monsters.includes(x));
  const trap = give(53582587, 'deck'), sea = await use(98804359);
  assert.ok(me.hand.includes(trap));
  const water = give(487395, 'mon'), second = give(98804359, 'gy');
  await d.kill(water, '被效果破坏');
  assert.ok(me.banished.includes(sea) && me.monsters.includes(water));
  await d.kill(water, '被效果破坏');
  assert.ok(me.gy.includes(second) && me.gy.includes(water));
  await d.endTurn();
  const another = give(487395, 'mon');
  await d.kill(another, '被战斗破坏');
  assert.ok(me.gy.includes(second) && me.gy.includes(another));
});
