'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Duel } = require('../src/engine.js');
const { DECKS } = require('../src/cards.js');
const Report = require('../src/report.js');

const ctl = { choose: async (_d, _p, req) => req.optional ? [] : [req.options[0].value] };

test('战报事件分类覆盖召唤、同调、攻击、伤害和胜负', () => {
  assert.equal(Report.classify('🌟 通常召唤 废品同调士'), 'summon');
  assert.equal(Report.classify('✨ 同调召唤！星尘龙'), 'synchro');
  assert.equal(Report.classify('🗡 星尘龙攻击'), 'attack');
  assert.equal(Report.classify('受到 2500 点伤害'), 'damage');
  assert.equal(Report.classify('LP 归零，杰克获胜'), 'result');
});

test('战报快照隐藏对手盖卡身份，但保留自己盖卡信息', async () => {
  const d = new Duel({ decks: [DECKS.yusei, DECKS.jack], first: 0, seed: 3, controllers: [ctl, ctl] });
  await d.start();
  const own = d.P(0).hand.find((c) => c.def.kind === 'trap');
  const opp = d.P(1).hand.find((c) => c.def.kind === 'trap');
  if (own) { d.removeFrom(d.P(0).hand, own); d.P(0).st[0] = own; own.controller = 0; own.faceUp = false; }
  if (opp) { d.removeFrom(d.P(1).hand, opp); d.P(1).st[0] = opp; opp.controller = 1; opp.faceUp = false; }
  const e = Report.capture(d, 0, `${d.P(0).name} 受到 2000 点伤害`);
  if (own) assert.equal(e.players[0].st[0].name, own.def.name);
  if (opp) { assert.equal(e.players[1].st[0].name, '盖卡'); assert.equal(e.players[1].st[0].id, null); }
});

test('战报按回合分组，并识别错过同调、最大伤害和空场败北', () => {
  const blank = (lp, hand, monsters) => ({ name: '玩家', lp, hand, deck: 10, gy: 2, extra: 4, monsters: monsters || Array(5).fill(null), st: Array(5).fill(null) });
  const events = [
    { turn: 2, actor: 0, type: 'info', message: '主要阶段', canSynchro: ['星尘龙'], players: [blank(8000, 5), blank(8000, 4)] },
    { turn: 2, actor: 0, type: 'phase', message: '结束回合', canSynchro: [], players: [blank(8000, 5), blank(8000, 4)] },
    { turn: 3, actor: 1, type: 'damage', message: '玩家 受到 3000 点伤害', canSynchro: [], players: [blank(5000, 5), blank(8000, 3)] },
    { turn: 5, actor: 1, type: 'result', message: '玩家 LP 归零', canSynchro: [], players: [blank(0, 5), blank(4000, 2)] },
  ];
  assert.equal(Report.groupTurns(events).length, 3);
  const list = Report.insights(events, { win: false, me: 0 });
  assert.ok(list.some((x) => /3000/.test(x.title)));
  assert.ok(list.some((x) => /可同调但未同调/.test(x.title)));
  assert.ok(list.some((x) => /5 张手牌/.test(x.title)));
  assert.ok(list.some((x) => /没有怪兽/.test(x.title)));
});

test('完整战报最多保存160个事件并生成回合卡片流', () => {
  const events = Array.from({ length: 300 }, (_, i) => ({ turn: Math.floor(i / 10) + 1, actor: i % 2, type: 'info', message: '事件' + i,
    canSynchro: [], players: [{ lp: 8000, monsters: [] }, { lp: 8000, monsters: [] }] }));
  const r = Report.finalize(events, { win: true, turns: 30, mine: '我', opp: '对手' });
  assert.equal(r.events.length, 160);
  assert.ok(JSON.stringify(r).length < 180000, '单份战报应控制在约180KB以内');
  assert.ok(r.turnGroups.length > 0);
  assert.ok(r.insights.length > 0);
});

test('进度系统只保留最近8份完整战报', () => {
  const Progress = require('../src/progress.js');
  Progress.reset();
  for (let i = 0; i < 10; i++) Progress.recordDuel({ win: i % 2 === 0, turns: i + 1, report: { id: 'r' + i, events: [] } });
  assert.equal(Progress.replays().length, 8);
  assert.equal(Progress.replays()[0].id, 'r9');
  assert.equal(Progress.replays()[7].id, 'r2');
});
