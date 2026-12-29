'use strict';
const assert = require('node:assert/strict');
const { test, beforeEach } = require('node:test');
const P = require('../src/progress');
const Career = require('../src/career');
const C = require('../src/campaign');
const { DECKS, CARDS, SKILLS } = require('../src/cards');
const { Duel } = require('../src/engine');
const AI = require('../src/ai');
const { synchroRoutes } = require('../src/decklab');
const { verifyZones } = require('./zones');

beforeEach(() => P.reset());

test('旧进度沿用同一存档，按历史战绩折算经验，称号可佩戴且重载保留', () => {
  const old = { gems: 11, coll: { stardust: 2 }, stats: { duels: 12, wins: 5, hardWins: 1, synchros: 10 },
    claimed: { win1: true }, story: { ch1: 2 }, tutorial: { t1: 1 } };
  P.storage.setItem('ygo-progress-v1', JSON.stringify(old));
  const s = P.load();
  for (const k of Object.keys(old)) assert.deepEqual(s[k], old[k]);
  assert.equal(P.profile().xp, 430);
  assert.equal(P.profile().level, 4);
  assert.equal(P.profile().shards, 40);
  assert.equal(P.equipTitle('master'), false);
  assert.equal(P.equipTitle('sync'), true);
  P.load();
  assert.equal(P.profile().title, '同调指挥');
  assert.equal(P.profile().xp, 430);
  assert.equal(C.episodes.filter((e) => C.unlocked(e.id)).length, 1);
});

test('每日挑战按本地日期轮换，跨年、刷新和重复领取不重复加奖', () => {
  const date = new Date(2026, 11, 31, 23, 59), next = new Date(2027, 0, 1, 0, 0);
  const initial = P.daily(date);
  assert.equal(initial.date, '2026-12-31');
  assert.equal(P.claimDaily('duels', initial.date, date), null);
  const r = P.recordDuel({ win: true, hard: true, oppKey: initial.oppKey, synchros: ['one', 'two'],
    spells: 5, traps: 3, kills: 4, bestTurnDamage: 3300 }, date);
  assert.equal(r.career.dailyDone, 3);
  assert.equal(r.career.shards, 12);
  assert.deepEqual(r.career.achievements, ['初露锋芒']);
  assert.equal(P.profile().xp, 70);
  assert.deepEqual(P.claimDaily('duels', initial.date, date), { shards: 10, xp: 20 });
  P.load();
  assert.equal(P.claimDaily('duels', initial.date, date), null);
  assert.equal(P.profile().level, 2);
  assert.equal(P.profile().shards, 62);
  assert.equal(P.claimDaily('featured', initial.date, next), null);
  const day = P.daily(next);
  assert.equal(day.date, '2027-01-01');
  assert.notEqual(day.oppKey, initial.oppKey);
  assert.notEqual(day.tasks[1].id, initial.tasks[1].id);
  assert.ok(day.tasks.every((t) => !t.done && !t.claimed));
  P.recordDuel({ win: false, oppKey: day.oppKey }, next);
  assert.equal(P.claimDaily('duels', initial.date, next), null);
  assert.ok(P.claimDaily('duels', day.date, next));
  assert.equal(P.daily(next).tasks[2].done, false);
  assert.equal(P.stat('dailyClaims'), 2);
});

test('每日累计进度与单回合最高伤害分开处理，普通、困难和失败共享生涯', () => {
  for (let day = 1; day <= 6; day++) {
    const date = new Date(2027, 0, day);
    P.recordDuel({ win: true, hard: day % 2 === 0, bestTurnDamage: 1900, synchros: ['one'], spells: 2 }, date);
    P.recordDuel({ win: true, bestTurnDamage: 1700, synchros: ['two'], spells: 1 }, date);
    const active = P.daily(date).tasks[1];
    if (active.id === 'best') assert.equal(active.cur, 1900);
    if (['sync', 'spells'].includes(active.id)) assert.equal(active.done, true);
  }
  assert.equal(P.stat('bestStreak'), 12);
  const lost = P.recordDuel({ win: false }, new Date(2027, 0, 6));
  assert.equal(lost.career.xp, 20);
  assert.equal(lost.career.shards, 4);
  assert.equal(P.profile().streak, 0);
  assert.ok(P.equipTitle('combo'));
});

test('合成仅展示可用卡，按类型定价、计入收藏且拒绝不足和第四张', () => {
  const normal = Career.search('', 'monster', true).find((c) => c.mtype === 'normal');
  const extra = Career.search('', 'synchro', true)[0];
  assert.equal(P.craftCost(normal.id), 20);
  assert.equal(P.craftCost(extra.id), 60);
  assert.equal(P.craftCost('mst'), 40);
  assert.ok(Career.search(String(normal.pid), '', true).includes(normal));
  assert.ok(Career.search(normal.name, '', true).includes(normal));
  assert.ok(Career.search('', 'tuner', false).every((c) => c.tuner));
  assert.equal(P.craft(extra.id), false);
  assert.equal(P.craft('constructor'), false);
  assert.equal(P.craft('stardust'), false);
  assert.equal(P.craft(Object.values(CARDS).find((c) => !P.craftCost(c.id)).id), false);
  assert.equal(P.profile().shards, 40);
  const before = P.stat('collected');
  assert.equal(P.craft(normal.id), true);
  assert.equal(P.stat('collected'), before + 1);
  assert.ok(!Career.search('', '', true).includes(normal));
  assert.equal(P.craft(normal.id), true);
  assert.equal(P.craft(normal.id), false);
  P.get().career.shards = 100;
  assert.equal(P.craft(normal.id), true);
  assert.equal(P.craft(normal.id), false);
  P.load();
  assert.equal(P.get().coll[normal.id], 3);
  assert.equal(P.profile().shards, 80);
  assert.equal(P.equipTitle('craft'), true);
});

const victory = (st = {}) => ({ win: true, duel: { turn: 14 }, stats: { synchros: [], spells: 0, traps: 0, best: 0, ...st } });
test('夜航线章目标、分支和两种结局能独立回溯，首通只发放一次', () => {
  assert.equal(C.retry(null, 'jack', 'yusei'), null);
  assert.match(C.complete('signal', victory()), /未开放/);
  assert.equal(P.get().gems, 300);
  assert.match(C.complete('dock', { win: false }), /未通关/);
  assert.equal(C.unlocked('radio'), false);
  assert.match(C.complete('dock', victory()), /首次通关/);
  assert.match(C.complete('dock', victory()), /已领取/);
  assert.equal(P.get().gems, 400);
  assert.equal(P.profile().shards, 55);
  assert.ok(C.unlocked('radio') && C.unlocked('shore'));
  assert.match(C.complete('shore', victory()), /未完成/);
  assert.match(C.complete('radio', victory()), /未完成/);
  assert.equal(C.unlocked('junction'), false);
  C.complete('radio', victory({ traps: 1 }));
  assert.ok(C.unlocked('junction'));
  assert.match(C.complete('junction', victory({ best: 1999 })), /未完成/);
  C.complete('junction', victory({ best: 2000 }));
  assert.ok(!C.unlocked('beacon') && C.unlocked('signal'));
  const signal = C.retry({}, 'campaign-signal', 'yusei');
  assert.equal(signal.expired({ turn: 14 }), false);
  assert.equal(signal.expired({ turn: 15 }), true);
  assert.match(signal.settle({ win: true, duel: { turn: 15 } }), /未通关/);
  assert.match(signal.settle(victory()), /夜班调频员/);
  P.load();
  assert.ok(P.equipTitle('signal'));
  assert.ok(!P.equipTitle('harbor'));
  C.complete('shore', victory({ synchros: ['one'] }));
  assert.ok(C.unlocked('beacon'));
  const beacon = C.retry({}, 'campaign-beacon', 'yusei');
  assert.ok(!beacon.success({ stats: [{ synchros: [1, 2] }] }));
  assert.ok(beacon.success({ stats: [{ synchros: [1, 2, 3] }] }));
  assert.match(beacon.settle(victory()), /守灯人、长夜领航员/);
  assert.ok(P.equipTitle('harbor'));
  assert.deepEqual(P.get().story, {});
  assert.equal(P.STORY.length, 6);
});

test('六套原创对手卡组合法且额外卡全部可达，强化游星可以通过全章', async () => {
  const seen = new Set();
  for (const e of C.episodes) {
    const { main, extra, skill, ace } = e.deck;
    assert.ok(main.length >= 20 && main.length <= 30 && extra.length <= 6 && extra.includes(ace) && SKILLS[skill]);
    const all = main.concat(extra);
    assert.ok(all.every((id, i) => P.craftCost(id) && all.filter((x) => x === id).length <= 3 &&
      (CARDS[id].mtype === 'synchro') === (i >= main.length)));
    assert.ok(synchroRoutes(e.deck).every((r) => r.reachable), e.id);
    seen.add(main.slice().sort().join(','));
    // 验证每章至少存在一条实际可通关的对局，避免将旧版卡序作为玩法约束。
    let d;
    for (let seed = 1; seed <= 12; seed++) {
      d = new Duel({ decks: [DECKS.yusei, e.deck], seed, first: 0, lp: [null, e.lp], controllers: [AI, AI] });
      const total = verifyZones(d, e.id);
      await d.start();
      let timeout = 80;
      while (!d.over() && --timeout) {
        await AI.takeTurn(d, d.current, e.hard ? 'hard' : 'greedy');
        if (!d.over() && e.expired?.(d)) d.lose(0, '限定回合');
        if (!d.over() && e.success?.(d)) d.lose(1, '同调目标');
        assert.equal(verifyZones(d, e.id), total);
      }
      assert.ok(d.over(), e.id);
      if (d.winner === 0) break;
    }
    assert.equal(d.winner, 0, e.id);
    assert.match(C.complete(e.id, { win: d.winner === 0, duel: d, stats: d.stats[0] }), /首次通关/, e.id);
  }
  assert.equal(seen.size, 6);
});
