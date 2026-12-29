'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, DECKS, THEME_DECKS, isExtra } = require('../src/cards');
const { Duel } = require('../src/engine');
const Archive = require('../src/archive');
const Arena = require('../src/arena');
const Report = require('../src/report');
const Schema = require('../src/review-schema');
const Puzzle = require('../src/puzzle');
const Lab = require('../src/decklab');
const Progress = require('../src/progress');
const Career = require('../src/career');
const deck = THEME_DECKS.redEyesFusion, dragon = 'p37818794', ref = 'p6172122', poly = 'p24094653';

test('分享、战报、比赛存档共用融合怪兽的额外区限制，重赛能还原主题卡组', async () => {
  const state = { ...Arena.load(), tab: 'streak' };
  await Arena.create(state, deck, 112);
  assert.ok(Arena.validSave(state));
  const retry = Report.retryDecks({ myDeckKey: 'redEyesFusion', oppKey: 'jack' });
  assert.deepEqual(retry[0].extra, deck.extra);
  for (const which of ['ok', 'main', 'extra']) {
    const d = Report.snapshotDeck(deck);
    if (which === 'main') d.main[0] = dragon;
    if (which === 'extra') d.extra[0] = 'mst';
    const valid = which === 'ok';
    assert.equal(Archive.validDeck(d, true), valid);
    assert.equal(Report.playableDeck(d), valid);
    assert.equal(Schema.validReport({ id: 'match', decks: [d, DECKS.jack], events: [] }), valid);
    state.runs.streak.deck = d;
    assert.equal(Arena.validSave(state), valid);
  }
});

test('残局准备将融合怪兽放回额外区，允许预置到怪兽区，禁止作为同调目标或抽卡', async () => {
  const p = Puzzle.sample('empty'), me = p.players[0];
  me.deck = Report.snapshotDeck(deck);
  assert.ok(Puzzle.candidates(me, 'monsters').includes(dragon));
  assert.ok(!Puzzle.candidates(me, 'top').includes(dragon));
  me.monsters.push({ id: dragon, pos: 'atk' });
  const opts = Puzzle.config(p);
  const d = new Duel({ decks: [opts.mine, opts.opp], setup: opts.setup, seed: 12 });
  await d.start();
  assert.equal(d.P(0).monsters[0].summonKind, 'fusion');
  assert.equal(d.P(0).extra.length, deck.extra.length - 1);
  assert.ok(!d.P(0).deck.some((c) => isExtra(c.def)));
  assert.equal(Report.capture(d, 0, '融合召唤！').players[0].monsters[0].tuner, false);
  p.goal = 'synchro'; p.target = dragon;
  assert.match(Puzzle.validate(p), /同调/);
  p.goal = 'win'; me.hand = deck.main.slice();
  assert.match(Puzzle.validate(p), /预留/);
});

test('实验室区分两类额外目标，稳定化保留融合与材料，不注入同调', () => {
  const a = Lab.analyze(deck);
  assert.deepEqual(a.routes, []);
  assert.equal(a.counts.fusions, deck.extra.length);
  assert.equal(a.counts.synchros, 0);
  assert.ok(!a.warnings.some((s) => /调整|同调/.test(s)));
  assert.ok(a.fusionRoutes.every((r) => r.reachable));
  const out = Lab.stabilize(deck);
  assert.equal(out.ace, deck.ace);
  assert.deepEqual(out.extra, deck.extra);
  assert.equal(out.main.length, 20);
  assert.ok(out.main.every((id) => !isExtra(CARDS[id])));
  assert.ok(Lab.fusionRoutes(out).every((r) => r.reachable));
  assert.throws(() => Lab.autoBuild(dragon), /同调/);
  const mixed = Lab.analyze({ main: ['junk_synchron','speed_warrior'], extra: [dragon, 'junk_warrior'] });
  assert.ok(mixed.routes.length === 1 && mixed.routes[0].reachable);
  assert.ok(!mixed.fusionRoutes[0].reachable);
  assert.ok(mixed.warnings.some((s) => s.includes('融合魔法')));
});

test('普通融合能用其他龙族效果怪兽，真红眼结合需要指定素材', () => {
  const route = (spell) => Lab.fusionRoutes({ main: ['p46986414','vice_dragon',spell], extra: [dragon] })[0];
  assert.ok(route(poly).reachable);
  assert.equal(route(ref).reachable, false);
  assert.equal(route(ref).missing[0].id, 'p74677422');
});

test('融合进随机池与合成工坊，不占两个主卡效果位或同调保底位', () => {
  const pool = Object.values(CARDS).filter((c) => c.pool);
  const pick = (pool.findIndex((c) => c.id === dragon) + .5) / pool.length;
  const pack = Progress.rollPack(() => pick);
  assert.equal(pack[0], dragon);
  assert.ok(pack.slice(5,7).every((id) => !isExtra(CARDS[id])));
  assert.equal(CARDS[pack[7]].mtype, 'synchro');
  assert.equal(Progress.craftCost(dragon), 60);
  assert.ok(Career.search('', 'fusion', false).includes(CARDS[dragon]));
  assert.ok(!Career.search('', 'tuner', false).includes(CARDS[dragon]));
});

test('专属融合魔法按种族限制，高阶融合需能先融合出火焰翼人', () => {
  const avian = 'p21844576', burst = 'p58932615', wing = 'p35809262', shining = 'p25366484';
  const dark = 'p94820406', bond = 'p37630732', evil = 'p22160245', twin = 'p74157028';
  const ok = (target, main, others = []) => Lab.fusionRoutes({ main, extra: [target, ...others] })[0].reachable;
  assert.ok(!ok(evil, [avian, burst, poly]));
  assert.ok(ok(evil, [avian, burst, dark]));
  assert.ok(!ok(wing, [avian, burst, dark, bond]));
  assert.ok(ok(twin, ['p70095154', 'p23893227', bond]));
  assert.ok(!ok(twin, ['p70095154', bond]));
  const main = [avian, burst, 'p20721928', poly, poly];
  assert.ok(ok(shining, main, [wing]));
  assert.ok(!ok(shining, main));
  assert.ok(!ok(shining, main.slice(1), [wing]));
  assert.ok(!ok(shining, main.slice(0, -1), [wing]));
});
