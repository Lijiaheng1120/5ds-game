'use strict';
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const Arena = require('../src/arena.js');
const Riding = require('../src/riding.js');
const AI = require('../src/ai.js');
const { DECKS } = require('../src/cards.js');
const { Duel, RULES } = require('../src/engine.js');
const { storage } = require('../src/progress.js');

beforeEach(() => storage.removeItem(Arena.KEY));

async function duel(opts) {
  const d = new Duel({ decks: [DECKS.yusei, DECKS.jack], seed: 2026, first: 0, riding: true, ...opts });
  await d.start();
  return d;
}

async function enter(tab, opts, deck = DECKS.yusei) {
  const state = { ...Arena.load(), tab, ...opts };
  const run = await Arena.create(state, deck, 144);
  Arena.save(state);
  return run;
}

test('标准决斗保持原规则，骑乘决斗双方每回合加速，非己方主要阶段不能消费', async () => {
  const normal = await duel({ riding: false });
  assert.equal(normal.P(0).speedCounters, undefined);
  assert.equal((await Riding.use(normal, 0, 'shield')).ok, false);
  assert.equal(await normal.hurt(0, 1200, '效果'), 1200);

  const d = await duel();
  assert.deepEqual(d.players.map((p) => p.speedCounters), [3, 3]);
  assert.equal((await Riding.use(d, 1, 'shield')).ok, false);
  assert.equal((await Riding.use(d, 0, 'draw')).ok, false);
  await d.enterBattle();
  assert.equal((await Riding.use(d, 0, 'shield')).ok, false);
  await d.endTurn();
  assert.deepEqual(d.players.map((p) => p.speedCounters), [4, 4]);
  assert.equal((await Riding.use(d, 1, 'draw')).ok, true);
  assert.deepEqual([d.P(1).speedSpent, d.P(1).speedCounters, d.P(1).hand.length], [4, 0, RULES.HAND + 2]);
});

test('同调成功后仅己方获得两点，最多十二点，同回合不能重复使用骑乘行动', async () => {
  const d = await duel(), pl = d.P(0);
  const ids = ['junk_synchron', 'speed_warrior'].map((id) => {
    const c = [...pl.hand, ...pl.deck].find((x) => x.id === id);
    d.removeFrom(pl.hand.includes(c) ? pl.hand : pl.deck, c);
    d.place(0, c, 'atk', 'normal');
    return c.uid;
  });
  const sc = pl.extra.find((x) => x.id === 'junk_warrior');
  assert.equal((await d.synchroSummon(0, sc.uid, ids)).ok, true);
  assert.deepEqual(d.players.map((p) => p.speedCounters), [5, 3]);
  for (let i = 0; i < 4; i++) Riding.synchro(d, 0);
  assert.equal(pl.speedCounters, 12);
  assert.equal((await Riding.use(d, 0, 'draw')).ok, true);
  assert.equal((await Riding.use(d, 0, 'strike')).ok, false);
  assert.equal(pl.speedCounters, 8);
  await d.endTurn();
  await d.endTurn();
  assert.equal((await Riding.use(d, 0, 'strike')).ok, true);
  assert.deepEqual([pl.speedSpent, pl.speedCounters, d.P(1).lp], [10, 4, RULES.LP - 1200]);
});

test('护盾跨回合生效，战斗免伤不消耗护盾，模拟局面及实际伤害各自独立', async () => {
  const d = await duel(), pl = d.P(0);
  assert.equal((await Riding.use(d, 0, 'shield')).ok, true);
  const sim = d.clone(44);
  sim.damage(0, 1500, '效果');
  assert.deepEqual([sim.P(0).lp, sim.P(0).speedShield], [RULES.LP - 300, 0]);
  assert.deepEqual([pl.lp, pl.speedShield], [RULES.LP, 1200]);
  await d.endTurn();
  await d.enterBattle();
  d.noDmgTurn = { turn: d.turn, p: 0 };
  assert.equal(await d.hurt(0, 750, '战斗'), 0);
  assert.equal(pl.speedShield, 1200);
  assert.equal(await d.hurt(0, 400, '效果'), 0);
  assert.equal(pl.speedShield, 800);
  await d.endTurn();
  pl.speedCounters = 4;
  assert.equal((await Riding.use(d, 0, 'shield')).ok, false);
  assert.equal(await d.hurt(0, 1000, '效果'), 200);
  assert.equal(d.stats[1].dmg[d.turn], 200);
  assert.equal(pl.speedShield, 0);
});

test('AI 自动使用骑乘资源，能通过冲刺直接结束比赛', async () => {
  const d = await duel({ controllers: [null, AI], first: 1 });
  assert.deepEqual([d.P(1).speedSpent, d.P(1).speedShield], [3, 1200]);
  await d.endTurn();
  d.P(0).lp = 1000;
  d.P(1).speedCounters = 5;
  await d.endTurn();
  assert.equal(d.winner, 1);
  assert.equal(d.P(1).speedSpent, 9);
  assert.equal((await Riding.use(d, 1, 'draw')).ok, false);
});

test('骑乘单局尊重先后攻和对手 LP，重复及过期的结算均不计入纪录', async () => {
  const old = await enter('riding');
  const active = await enter('riding', { first: 1, hard: true, opp: 'aporia' });
  const config = Arena.match(active);
  assert.deepEqual([config.riding, config.first, config.hard, config.oppLP], [true, 1, true, 12000]);
  const d = await duel();
  await Riding.use(d, 0, 'shield');
  assert.equal(Arena.settle(old, { win: true }), '');
  assert.match(Arena.settle(active, { win: true, duel: d }), /3 点/);
  assert.equal(Arena.settle(active, { win: false }), '');
  const stats = Arena.load().stats;
  assert.deepEqual([stats.rides, stats.rideWins, stats.spent], [1, 1, 3]);
});

test('连战保留报名时的自组卡组和比赛顺序，逐轮加难，失败后保留纪录', async () => {
  const custom = { ...DECKS.yusei, main: DECKS.yusei.main.slice(), name: '测试' };
  const run = await enter('streak', { mine: 'custom', riding: true }, custom);
  custom.main.pop();
  const original = Arena.match(run);
  original.mine.main.pop();
  const fresh = Arena.match(Arena.load().runs.streak);
  assert.deepEqual(fresh.mine.main, DECKS.yusei.main);
  assert.equal(fresh.seed, original.seed);
  assert.equal(fresh.first, original.first);
  assert.equal(fresh.riding, true);
  const order = Arena.order(run);
  assert.equal(new Set(order).size, 10);
  assert.ok(order.slice(0, 6).every((k) => !DECKS[k].elite));
  assert.ok(order.slice(6).every((k) => DECKS[k].elite));
  for (let i = 0; i < 21; i++) {
    const ticket = Arena.load().runs.streak;
    const match = Arena.match(ticket);
    assert.equal(match.oppLP, (match.opp.lp || RULES.LP) + Math.min(3000, Math.floor(i / 3) * 500));
    if (i < 10) assert.equal(match.oppKey, order[i]);
    Arena.settle(ticket, { win: i < 20 });
    assert.equal(Arena.settle(ticket, { win: true }), '');
  }
  const state = Arena.load();
  assert.deepEqual([state.runs.streak.status, state.stats.best], ['out', 20]);
  const next = await enter('streak');
  assert.equal(next.wins, 0);
  assert.equal(Arena.settle(run, { win: true }), '');
  assert.equal(Arena.load().stats.best, 20);
});

test('八人单败签表由实际 AI 决斗晋级，可按种子复现；连赢三场夺冠，战败即止', async () => {
  const first = await enter('cup', { riding: true });
  const second = await enter('cup', { riding: true });
  assert.deepEqual(first.rounds, second.rounds);
  assert.deepEqual(first.rounds.map((r) => r.length), [8, 4, 2]);
  assert.equal(new Set(first.rounds[0]).size, 8);
  assert.equal(first.rounds[0].includes('yusei'), false);
  for (let i = 0; i < 3; i++) {
    const ticket = Arena.load().runs.cup;
    assert.equal(Arena.match(ticket).oppKey, first.rounds[i][1]);
    assert.match(Arena.settle(ticket, { win: true }), /晋级|冠军/);
    assert.equal(Arena.settle(ticket, { win: true }), '');
  }
  assert.equal(Arena.load().runs.cup.status, 'won');
  const lost = await enter('cup', { riding: false, hard: true });
  assert.match(Arena.settle(lost, { win: false }), /八强赛/);
  const { runs, stats } = Arena.load();
  assert.deepEqual([runs.cup.status, stats.titles, stats.cups, stats.rides], ['out', 1, 2, 3]);
});

test('损坏存档隔离到对应赛程，其他纪录与挑战保留', async () => {
  const run = await enter('streak');
  await enter('cup');
  const state = Arena.load();
  state.runs.cup.rounds[1][1] = 'bad';
  state.stats.best = 9;
  Arena.save(state);
  const fresh = Arena.load();
  assert.equal(fresh.runs.cup, undefined);
  assert.equal(fresh.runs.streak.id, run.id);
  assert.equal(fresh.stats.best, 9);
  storage.setItem(Arena.KEY, '{');
  assert.equal(Arena.load().tab, 'riding');
});

test('导入时检查比赛、卡组和纪录，兼容附加字段且不覆盖本机存档', async () => {
  assert.equal(Arena.validSave(Arena.load()), true);
  const solo = await enter('riding');
  Arena.settle(solo, { win: true });
  const streak = await enter('streak', { mine: 'custom-1' });
  Arena.settle(streak, { win: true });
  await enter('cup');
  const sample = Arena.load();
  sample.future = { feature: 1 };
  sample.stats.extra = 7;
  sample.runs.cup.extra = true;
  assert.equal(Arena.validSave(sample), true);
  for (const bad of [null, 0, 'cup', [], {}, { tab: 'riding' }]) assert.equal(Arena.validSave(bad), false);
  for (const mutate of [
    (s) => { s.stats.rideWins = 2; },
    (s) => { s.stats.best = -1; },
    (s) => { s.stats.titles = 1.25; },
    (s) => { s.first = 'random'; },
    (s) => { s.mine = []; },
    (s) => { s.runs.cup.rounds[1][1] = s.runs.cup.rounds[0][1]; },
    (s) => { s.runs.cup.deck.main[0] = s.runs.cup.deck.extra[0]; },
    (s) => { s.runs.cup.deck.skill = ['gather_stars']; },
    (s) => { s.runs.cup.seed = -1; },
    (s) => { s.runs.streak.id = s.runs.cup.id; },
    (s) => { s.runs.streak.status = 'won'; },
    (s) => { s.runs.streak.deck.main[0] = 'missing'; },
    (s) => { s.runs.streak.wins = 42; },
    (s) => { s.runs.streak.hard = 1; },
  ]) {
    const copy = structuredClone(sample);
    mutate(copy);
    assert.equal(Arena.validSave(copy), false, mutate.toString());
  }
  assert.equal(Arena.load().stats.best, 1);
});
