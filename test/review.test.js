'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Duel } = require('../src/engine');
const { DECKS, CLASSIC_DECKS } = require('../src/cards');
const Report = require('../src/report');
const Review = require('../src/review');
const Puzzle = require('../src/puzzle');
const Progress = require('../src/progress');

async function setup(puzzle) {
  const config = Puzzle.config(puzzle), events = [];
  const d = new Duel({ ...config, decks: [config.mine, config.opp],
    controllers: [{ choose: async (_d, _p, req) => [req.options[0].value] }, null],
    onLog: (message) => events.push(Report.capture(d, 0, message)) });
  await d.start();
  return { config, events, d };
}

test('回放逐步还原动态攻守、位置、计数器与场面变化，不泄露对手手牌或盖卡', async () => {
  const puzzle = Puzzle.sample();
  puzzle.players[1].st.push({ id: 'mirror_force' });
  puzzle.players[1].hand.push('fissure');
  puzzle.players[1].monsters[0].pos = 'set';
  const { d, events } = await setup(puzzle);
  const attacker = d.P(0).monsters[0];
  attacker.atkMod = 200;
  d.P(1).speedCounters = 4;
  d.P(0).speedShield = 1200;
  events.push(Report.decision(d, 0));
  attacker.atkMod = 0;
  attacker.pos = 'def';
  d.P(0).speedShield = 0;
  events.push(Report.decision(d, 0, 'response', false));
  const options = { mine: d.P(0).name, opp: d.P(1).name, storyId: 'ch2', seed: 17, first: 0, mode: 'arena', riding: true };
  const report = JSON.parse(JSON.stringify(Report.finalize(events, options)));
  const steps = Report.steps(report);
  assert.equal(steps.length, events.length);
  for (const [i, event] of events.entries()) assert.deepEqual(steps[i].players, event.players);
  assert.equal(steps.at(-2).players[0].monsters[0].atk, 2500);
  assert.equal(steps.at(-2).players[0].shield, 1200);
  assert.equal(steps.at(-1).players[1].speed, 4);
  assert.equal(steps.at(-1).players[1].st[0].id, null);
  assert.equal(steps.at(-1).players[1].monsters[0].id, null);
  assert.equal(steps.at(-1).players[1].hand, 1);
  assert.doesNotMatch(JSON.stringify(report.frames), /mirror_force|mad_archfiend|fissure/);
  assert.deepEqual([report.storyId, report.seed, report.first, report.mode, report.riding], ['ch2', 17, 0, 'arena', true]);
});

test('180 个连续步骤可精确回放，传统战报保持最近 160 项，旧存档可读', async () => {
  const { d } = await setup(Puzzle.sample());
  const events = Array.from({ length: 180 }, (_, i) => {
    d.P(0).lp = 8000 - i;
    return Report.capture(d, 0, '记录 ' + i);
  });
  const r = Report.finalize(events, { mine: d.P(0).name, opp: d.P(1).name });
  const steps = Report.steps(JSON.parse(JSON.stringify(r)));
  assert.equal(r.events.length, 160);
  assert.equal(steps.length, 180);
  assert.deepEqual(steps.map((e) => e.players[0].lp), events.map((e) => e.players[0].lp));
  assert.equal(steps[0].message, '记录 0');
  assert.ok(JSON.stringify(r).length < JSON.stringify(events).length / 2);
  assert.equal(Report.steps({ events })[0], events[0]);
});

test('决策分析区分已用和错过的同调机会、放弃响应和可直接攻击的剩余伤害', async () => {
  const sample = Puzzle.sample();
  sample.players[0].monsters = ['junk_synchron', 'speed_warrior'].map((id) => ({ id, pos: 'atk' }));
  sample.players[1].monsters = [];
  const { d, events } = await setup(sample);
  events.push(Report.decision(d, 0));
  await d.enterBattle();
  events.push(Report.decision(d, 0));
  await d.endTurn();
  events.push(Report.decision(d, 0, 'response', false));
  const notes = Review.decisions(Report.steps(Report.finalize(events)));
  assert.ok(notes.some((n) => n.label === '离开同调窗口' && n.text.includes('废品战士')));
  assert.ok(notes.some((n) => n.label === '未用直接攻击'));
  assert.ok(notes.some((n) => n.label === '保留响应'));
  const used = Review.decisions([{ actor: 0, phase: 'main', choice: {}, canSynchro: ['废品战士'] },
    { actor: 0, phase: 'main', type: 'synchro', message: '同调召唤！废品战士' }]);
  assert.deepEqual(used.map((n) => n.label), ['完成同调']);
});

test('按卡组记录累计胜率、困难胜率和平均回合，排除练习和重复结算', () => {
  Progress.reset();
  Progress.storage.removeItem('ygo-review-v1');
  for (let i = 0; i < 12; i++) {
    const report = { id: 'game' + i, mine: '游星', myDeckKey: 'yusei', hard: i < 4, win: i < 6, turns: 5, events: [] };
    Progress.recordDuel({ ...report, report });
    Review.record(report);
    Review.record(report);
  }
  Review.record({ myDeckKey: 'jack', win: true, practice: true });
  assert.equal(Progress.replays().length, 8);
  const rows = Review.deckStats(Review.statistics().rows);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].games, rows[0].wins, rows[0].rate, rows[0].hardRate, rows[0].average], [12, 6, 50, 100, '5.0']);
});

test('残局编排校验卡牌来源、同名数量、区域、生命值、额外目标与抽卡余量', () => {
  const check = (change, expected) => {
    const puzzle = Puzzle.sample();
    change(puzzle);
    assert.match(Puzzle.validate(puzzle), expected);
    assert.throws(() => Puzzle.config(puzzle), expected);
  };
  check((p) => p.players[0].hand.push('stardust'), /无效/);
  check((p) => p.players[0].st.push({ id: 'junk_synchron' }), /无效/);
  check((p) => p.players[0].monsters.push({ id: 'stardust', pos: 'atk' }), /数量不足/);
  check((p) => { p.players[1].lp = 0; }, /LP/);
  check((p) => { p.goal = 'synchro'; }, /额外卡组/);
  check((p) => { p.players[0].hand = CLASSIC_DECKS.yusei.main.slice(); }, /预留/);
  check((p) => { p.goal = 'damage'; p.threshold = 2400; }, /目标 LP/);
  check((p) => { p.turns = 0; }, /回合/);
});

test('默认残局可实战通关，支持清场、LP 阈值与到期失败判断', async () => {
  const puzzle = Puzzle.sample();
  const { config, d } = await setup(puzzle);
  assert.equal(config.practice, true);
  assert.equal(config.success(d), false);
  await d.enterBattle();
  await d.attack(0, d.P(0).monsters[0].uid, d.P(1).monsters[0].uid);
  assert.equal(Puzzle.config({ ...puzzle, goal: 'clear' }).success(d), true);
  d.P(1).lp = 1000;
  assert.equal(Puzzle.config({ ...puzzle, goal: 'damage' }).success(d), true);
  await d.attack(0, d.P(0).monsters[1].uid, 'direct');
  assert.equal(d.winner, 0);
  assert.equal(config.success(d), true);
  const retry = await setup(puzzle);
  await retry.d.endTurn();
  assert.equal(retry.config.expired(retry.d), true);
  assert.equal(Puzzle.config({ ...puzzle, turns: 2 }).expired(retry.d), false);
});

test('残局重载可恢复保存时的自组卡牌表，指定同调目标按实际召唤记录判定', async () => {
  const puzzle = Puzzle.sample('synchro');
  puzzle.players[0].key = 'custom-deck';
  const { item } = Puzzle.save(puzzle);
  puzzle.players[0].deck.main.reverse();
  const stored = Puzzle.saved().find((x) => x.id === item.id);
  assert.deepEqual(stored.players[0].deck.main, CLASSIC_DECKS.yusei.main);
  const { config, d } = await setup(stored);
  assert.deepEqual(d.P(0).hand.map((c) => c.id), ['junk_synchron', 'mst']);
  await d.normalSummon(0, d.P(0).hand[0].uid);
  assert.equal(config.success(d), false);
  await d.synchroSummon(0, d.P(0).extra.find((c) => c.id === 'junk_warrior').uid, d.allMonsters(0).map((c) => c.uid));
  assert.equal(config.success(d), true);
  Puzzle.remove(stored.id);
  assert.equal(Puzzle.saved().length, 0);
});

const Schema = require('../src/review-schema');
test('存档校验允许合法名称、旧战报和有效的逐步回放，拒绝损坏帧和场面', async () => {
  const { d, events } = await setup(Puzzle.sample());
  events.push(Report.decision(d, 0));
  const report = JSON.parse(JSON.stringify(Report.finalize(events, {
    mine: 'LP < 500', opp: '测试 > 0', deck: DECKS.yusei, oppDeck: DECKS.jack, storyId: 'ch4', first: 0,
  })));
  assert.equal(Schema.validReport(report), true);
  const old = JSON.parse(JSON.stringify(Report.demo()));
  delete old.frames; delete old.mode; delete old.riding; delete old.totalEvents;
  assert.equal(Schema.validReport(old), true);
  assert.equal(Schema.validReport({ id: 'old', events: [] }), true);
  assert.equal(Schema.validReport({ ...old, events: [{ message: '失效', players: [] }] }), false);
  for (const error of [{ rows: [] }, { cards: [] }, { early: [{ message: '多出的步骤' }] }]) {
    assert.equal(Schema.validReport({ ...report, frames: { ...report.frames, ...error } }), false);
  }
  report.frames.rows[0] = [9, 999999];
  assert.equal(Schema.validReport(report), false);
  report.frames.rows[0] = [38, 0];
  assert.equal(Schema.validReport(report), false);
  report.frames.rows[0] = [0];
  assert.equal(Schema.validReport(report), false);
});

test('存档校验拒绝缺少有效卡组和不合法的残局，不改变名称', () => {
  const item = { ...Puzzle.sample(), id: 'pz-1', name: 'LP < 500' };
  assert.equal(Schema.validPuzzles([item]), true);
  assert.equal(item.name, 'LP < 500');
  assert.equal(Schema.validPuzzles([item, item]), false);
  assert.equal(Schema.validPuzzles({}), false);
  assert.equal(Schema.validPuzzles([]), true);
  item.players[1].monsters.push({ id: 'mirror_force', pos: 'atk' });
  assert.equal(Schema.validPuzzles([item]), false);
  assert.equal(Schema.validPuzzles([{ ...item, players: [null, null] }]), false);
});

test('存档校验拒绝损坏的胜率汇总，所有入口均返回布尔值', () => {
  const data = { v: 1, rows: Review.updateStats([], { myDeckKey: 'a', mine: 'A < B', hard: true, win: true, turns: 6 }) };
  assert.equal(Schema.validStats(data), true);
  assert.equal(Schema.validStats([]), false);
  data.rows[0].wins = 0;
  assert.equal(Schema.validStats(data), false);
  for (const check of Object.values(Schema)) {
    for (const bad of [null, undefined, 42, 'wrong']) assert.equal(check(bad), false);
  }
});
