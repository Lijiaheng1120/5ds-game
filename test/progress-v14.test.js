'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const Cards = require('../src/cards.js');
const { rng } = require('../src/engine.js');
const source = fs.readFileSync(require.resolve('../src/progress.js'), 'utf8');

function progressWith(storage) {
  const sandbox = { YGOCards: Cards };
  Object.defineProperty(sandbox, 'localStorage', { get() {
    if (!storage) throw new Error('storage disabled');
    return storage;
  } });
  vm.runInNewContext(source, sandbox);
  return sandbox.YGOProgress;
}

test('旧存档保留原有收藏和胜场，补齐缺失字段并裁掉重复分组', () => {
  const state = { coll: { stardust: 1 }, stats: { wins: 7 }, gems: 0, replays: [{ id: 'old', events: [], turnGroups: [] }] };
  const p = progressWith({ getItem: () => JSON.stringify(state) });
  assert.equal(p.get().coll.stardust, 1);
  assert.equal(p.get().gems, 0);
  assert.equal(p.stat('wins'), 7);
  assert.equal(p.replay('old').turnGroups, undefined);
  assert.ok(p.tutorialUnlocked(0));
  assert.ok(p.claimable().some((m) => m.id === 'win1'));
  assert.equal(p.recordDuel({ win: true, storyId: 'ch1' }).story.first, true);
  assert.equal(p.stat('wins'), 8);
});

test('空间不足时先移除最旧战报，核心进度可落盘，完全不可用时保留本页记录', () => {
  let limit = 1, stored;
  const p = progressWith({ getItem: () => stored, setItem: (_, value) => {
    if (JSON.parse(value).replays.length > limit) throw new Error('quota');
    stored = value;
  } });
  const finish = (id) => p.recordDuel({ win: true, report: { id, events: [] } });
  finish('old'); finish('recent');
  assert.deepEqual(JSON.parse(stored).replays.map((r) => r.id), ['recent']);
  assert.equal(p.trimmed, true);
  assert.equal(p.storage.temporary, false);
  limit = 0;
  assert.equal(finish('new').saved, true);
  assert.equal(JSON.parse(stored).stats.wins, 3);
  assert.equal(JSON.parse(stored).replays.length, 0);
  limit = -1;
  assert.equal(finish('memory').saved, false);
  assert.equal(p.storage.temporary, true);
  assert.equal(p.replay('memory').id, 'memory');
  assert.equal(p.load().stats.wins, 4);
});

test('浏览器禁止读取 localStorage 时仍可临时保存卡组、进度和战报', () => {
  const p = progressWith(null);
  assert.equal(p.storage.setItem('ygo-decks', '[1]'), false);
  assert.equal(p.storage.getItem('ygo-decks'), '[1]');
  p.recordDuel({ win: true, report: { id: 'temp', events: [] } });
  assert.equal(p.load().stats.wins, 1);
  assert.ok(p.replay('temp'));
  assert.equal(p.storage.temporary, true);
});

test('卡包三张保底均可在完整规则模式使用，满三张后的重复卡返还宝石', () => {
  const p = progressWith(null), rand = rng(75);
  for (let i = 0; i < 100; i++) {
    const cards = p.rollPack(rand).map((id) => Cards.CARDS[id]);
    for (const c of cards.slice(5)) assert.ok(['full', 'custom'].includes(c.impl));
    for (const c of cards.slice(5, 7)) assert.ok(c.fx.length && c.mtype !== 'synchro');
    assert.equal(cards[7].mtype, 'synchro');
  }
  const pack = p.rollPack(() => 0.5);
  for (const id of pack) p.get().coll[id] = 3;
  const before = p.get().gems;
  p.openPack(() => 0.5);
  assert.equal(p.get().gems, before - p.PACK_COST + p.PACK_SIZE * p.EXTRA_CARD_GEMS);
  for (const id of pack) assert.equal(p.get().coll[id], 3);
});

test('反复完成对战可持续获得宝石并达成 2000 种收藏任务', () => {
  const p = progressWith(null), rand = rng(121);
  const start = p.get().gems;
  assert.equal(p.recordDuel({ win: false }).gems, 20);
  assert.equal(p.recordDuel({ win: true }).gems, 50);
  assert.equal(p.recordDuel({ win: true, hard: true }).gems, 75);
  assert.equal(p.get().gems, start + 145);
  for (let i = 0; i < 800 && p.stat('collected') < 2000; i++) {
    p.recordDuel({ win: true, hard: true });
    while (p.get().gems >= p.PACK_COST) p.openPack(rand);
  }
  assert.ok(p.stat('collected') >= 2000);
  assert.equal(p.claim('coll2000'), 1500);
  assert.equal(p.claim('coll2000'), 0);
});

test('恢复存档写满时不预删原进度，并还原已改动的卡组', () => {
  const original = { 'ygo-progress-v1': '{"gems":100}', 'ygo-decks': '[{"id":"original"}]' };
  const disk = new Map(Object.entries(original));
  const p = progressWith({ getItem: (k) => disk.get(k) ?? null, removeItem: (k) => disk.delete(k), setItem: (k, v) => {
    if (k === 'ygo-progress-v1') throw new Error('quota');
    disk.set(k, v);
  } });
  assert.throws(() => p.storage.restore([['ygo-progress-v1', '{"gems":1000}'], ['ygo-decks', '[]']]), /已撤销/);
  assert.deepEqual(Object.fromEntries(disk), original);
  assert.equal(p.load().gems, 100);
  assert.equal(p.storage.temporary, false);
});
