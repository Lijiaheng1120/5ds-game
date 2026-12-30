'use strict';
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, PLAY_DECKS } = require('../src/cards');
const { Duel } = require('../src/engine');
const P = require('../src/progress');
const Report = require('../src/report');
const Review = require('../src/review');
const Schema = require('../src/review-schema');
const AI = require('../src/ai');
const { verifyZones } = require('./zones');

const poly = 'p24094653', avian = 'p21844576', burst = 'p58932615', wing = 'p35809262';
const ref = 'p6172122', barrier = 'p83326048', dragoon = 'p37818794';
beforeEach(() => P.reset());

function game(deck = PLAY_DECKS.flameWingman) {
  const events = [];
  const d = new Duel({ decks: [deck, PLAY_DECKS.flameWingman], seed: 21, first: 0,
    onLog: msg => events.push(Report.capture(d, 0, msg)) });
  d.turn = 3; d.phase = 'main';
  function take(id, p = 0, area = 'hand') {
    const pl = d.P(p), c = pl.deck.find(x => x.id === id);
    assert.ok(c && d.removeFrom(pl.deck, c), id);
    if (area === 'st') { pl.st[d.freeZone(p, 'st')] = c; c.setTurn = d.turn - 1; }
    else pl[area].push(c);
    return c;
  }
  return { d, events, take };
}

test('融合被障壁阻止、推演融合及复活融合怪兽均不计入实战融合次数', async () => {
  const { d, events, take } = game(PLAY_DECKS.redEyesFusion);
  const n = verifyZones(d), spell = take(ref);
  const sim = d.clone(42);
  assert.ok((await sim.activateSpell(0, spell.uid)).ok);
  assert.ok(sim.faceUpMonsters(0).some(c => c.id === dragoon));
  assert.deepEqual(d.stats[0].fusions, []);
  take(barrier, 1, 'st');
  d.controllers[1] = AI;
  events.push(Report.decision(d, 0));
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.ok(d.barrierActive('fusion'));
  assert.ok(!events.some(Report.fusionEvent));
  assert.deepEqual(d.stats[0].fusions, []);
  assert.equal(verifyZones(d), n);
  const other = game({ ...PLAY_DECKS.redEyesFusion,
    main: ['monster_reborn', ...PLAY_DECKS.redEyesFusion.main.filter(id => id !== 'monster_reborn')] });
  const pl = other.d.P(0), sc = pl.extra.find(c => c.id === dragoon);
  other.d.removeFrom(pl.extra, sc);
  pl.gy.push(sc);
  assert.ok((await other.d.activateSpell(0, other.take('monster_reborn').uid)).ok);
  assert.ok(pl.monsters.includes(sc));
  assert.ok(other.d.stats[0].summoned.includes(dragoon));
  assert.deepEqual(other.d.stats[0].fusions, []);
});

test('融合与同调独立累计、合计奖励封顶，称号和任务只奖励一次，重载保留', () => {
  const first = P.recordDuel({ win: false, fusions: [wing], summoned: [wing, dragoon] });
  assert.equal(first.career.xp, 25);
  assert.ok(first.newly.some(m => m.id === 'fusion1'));
  assert.equal(P.claim('fusion1'), 50);
  assert.equal(P.claim('fusion1'), 0);
  assert.equal(P.stat('synchros'), 0);
  assert.equal(P.stat('fusions'), 1);
  assert.equal(P.equipTitle('fusion'), false);
  const mixed = P.recordDuel({ win: true, hard: true, synchros: ['stardust', 'junk_warrior'], fusions: [wing, wing, dragoon] });
  assert.equal(mixed.career.xp, 80);
  P.recordDuel({ fusions: [wing, wing, wing] });
  const last = P.recordDuel({ fusions: [wing, wing, wing] });
  assert.ok(last.career.achievements.includes('融合专家'));
  assert.ok(P.equipTitle('fusion'));
  P.load();
  assert.equal(P.profile().title, '融合专家');
  assert.equal(P.stat('fusions'), 10);
  assert.equal(P.stat('synchros'), 2);
  assert.equal(P.claim('fusion20'), 0);
});

test('每日融合目标按成功次数累计，旧档当天任务和已领奖状态不变', () => {
  const date = new Date(2026, 11, 31);
  const old = { stats: { synchros: 4 }, career: { xp: 100, shards: 55,
    daily: { date: '2026-12-31', counts: { wins: 1 }, claimed: { wins: true } } } };
  P.storage.setItem('ygo-progress-v1', JSON.stringify(old));
  P.load();
  assert.equal(P.profile().xp, 100);
  assert.equal(P.stat('fusions'), 0);
  assert.equal(P.daily(date).tasks[1].id, 'wins');
  assert.equal(P.claimDaily('wins', '2026-12-31', date), null);
  const next = Array.from({ length: 7 }, (_, i) => new Date(2027, 0, 1 + i))
    .find(t => P.daily(t).tasks[1].id === 'fusion');
  assert.ok(next);
  const day = P.daily(next).date;
  P.recordDuel({ win: false, fusions: [wing] }, next);
  P.load();
  assert.equal(P.daily(next).tasks[1].cur, 1);
  assert.equal(P.claimDaily('fusion', day, next), null);
  P.recordDuel({ win: true, fusions: [dragoon] }, next);
  assert.deepEqual(P.claimDaily('fusion', day, next), { shards: 15, xp: 30 });
  assert.equal(P.claimDaily('fusion', day, next), null);
});

test('实际融合写入战报和回放，胜局不再显示零次同调，旧战报也能识别融合', async () => {
  const { d, events, take } = game();
  take(avian); take(burst);
  const spell = take(poly);
  events.push(Report.decision(d, 0));
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.deepEqual(d.stats[0].fusions, [wing]);
  assert.deepEqual(d.stats[1].fusions, []);
  const report = Report.finalize(events, { win: true, ...d.stats[0] });
  const steps = Report.steps(JSON.parse(JSON.stringify(report)));
  assert.ok(Schema.validReport(report));
  assert.ok(steps.some(e => e.type === 'fusion' && e.important));
  assert.match(report.insights[0].title, /1 次融合召唤/);
  assert.doesNotMatch(report.insights[0].title, /同调/);
  assert.deepEqual(Review.decisions(steps).map(o => o.label), ['完成融合']);
  const old = steps.map(e => e.type === 'fusion' ? { ...e, type: 'summon' } : e);
  assert.ok(Review.decisions(old).some(o => o.label === '完成融合'));
  assert.match(Report.finalize(old, { win: true }).insights[0].title, /1 次融合召唤/);
  const none = Report.finalize([{ type: 'summon', message: '次元障壁生效，无法融合召唤', actor: 0 },
    { actor: 1, type: 'fusion', message: '融合召唤！' }], { win: true });
  assert.doesNotMatch(none.insights[0].title, /融合|同调/);
});

test('决策只展示己方可用的融合目标，排除受限魔法和重复项，离开主要阶段出现复盘提示', async () => {
  const { d, take, events } = game();
  take(avian); take(burst);
  assert.equal(Report.decision(d, 0).canFusion, undefined);
  take(poly); take(poly, 0, 'st');
  const step = Report.decision(d, 0);
  assert.deepEqual(step.canFusion, [CARDS[wing].name]);
  assert.equal(Report.decision(d, 1).canFusion, undefined);
  assert.equal(Report.decision(d, 0, 'response').canFusion, undefined);
  assert.ok(!JSON.stringify(step).includes(avian));
  d.barrierFusionTurn = d.turn;
  assert.equal(Report.decision(d, 0).canFusion, undefined);
  delete d.barrierFusionTurn;
  events.push(step);
  await d.enterBattle();
  const report = Report.finalize(events, { win: false });
  assert.ok(report.insights.some(i => i.turn === d.turn && i.title.includes('仍可融合')));
  assert.ok(Review.decisions(Report.steps(report)).some(n => n.label === '离开融合窗口' && n.text.includes('火焰翼人')));
});

test('构筑版本和本局表现随战报保留，再战不丢版本，旧存档无需这些字段', () => {
  const deck = { ...PLAY_DECKS.flameWingman, variant: 'competitive' };
  const oppDeck = { ...PLAY_DECKS.jack, variant: 'classic' };
  const performance = { opening: true, ace: false };
  const r = JSON.parse(JSON.stringify(Report.finalize([], { deck, oppDeck, performance })));
  assert.ok(Schema.validReport(r));
  assert.deepEqual(r.performance, performance);
  assert.deepEqual(Report.retryDecks(r).map(d => d.variant), ['competitive', 'classic']);
  const old = Report.finalize([], { deck: PLAY_DECKS.flameWingman, oppDeck: PLAY_DECKS.jack });
  assert.equal(Object.hasOwn(old, 'performance'), false);
  assert.ok(Schema.validReport(old));
});
