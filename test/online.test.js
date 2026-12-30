'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { once } = require('node:events');
const vm = require('node:vm');
const os = require('node:os'), fs = require('node:fs'), path = require('node:path');
const { DECKS, CARDS } = require('../src/cards');
const Archive = require('../src/archive');
const Progress = require('../src/progress');
const { roomHub } = require('../tools/rooms');
const { saveStore } = require('../tools/saves');
const { createServer } = require('../tools/serve');

const standard = { ...DECKS.yusei, main: Object.values(CARDS)
  .filter((c) => c.level === 4 && c.mtype === 'normal' && c.impl === 'full').slice(0, 20).map((c) => c.id), extra: [] };
const fails = (status) => (e) => e.status === status;
async function pair(options = {}) {
  const hub = roomHub(options);
  const a = await hub({ op: 'create', name: '甲', deck: options.hostDeck || standard, riding: options.riding });
  const b = await hub({ op: 'join', code: a.code, name: '乙', deck: standard });
  const send = (p, op = 'state', body = {}) => hub({ code: a.code, token: [a, b][p].token, op, ...body });
  async function act(p, key) {
    const view = await send(p), index = view.actions.findIndex((a) => a.key === key);
    assert.ok(index >= 0, key);
    return send(p, 'move', { index, revision: view.revision });
  }
  return { a, b, send, act, hub, first: b.current, other: 1 - b.current };
}

test('房间校验牌组和座位，盖放卡和手牌只对己方可见，重复请求不多执行一次', async () => {
  const { a, b, send, hub, first, other } = await pair();
  assert.notEqual(a.token, b.token);
  assert.equal(a.status, 'waiting');
  await assert.rejects(hub({ op: 'join', code: a.code, deck: standard, name: '丙' }), fails(409));
  await assert.rejects(hub({ op: 'state', code: a.code }), fails(403));
  await assert.rejects(hub({ op: 'create', name: '甲', deck: { ...standard, main: Array(20).fill('mst') } }), fails(400));
  const me = await send(first);
  assert.equal(me.players[first].hand.length, 5);
  assert.equal(me.players[other].hand, undefined);
  assert.equal(me.players[other].extra, undefined);
  assert.equal(me.players[first].deck, undefined);
  assert.deepEqual((await send(other)).actions, []);
  const request = { revision: me.revision, index: me.actions.findIndex((m) => m.key === 'set') };
  assert.ok(request.index >= 0);
  await assert.rejects(send(other, 'move', request), fails(409));
  await assert.rejects(send(first, 'move', { ...request, index: 999 }), fails(400));
  const [r1, r2] = await Promise.allSettled([send(first, 'move', request), send(first, 'move', request)]);
  assert.equal(r1.status, 'fulfilled');
  assert.equal(r2.reason.status, 409);
  const id = r1.value.players[first].monsters[0].id;
  const opponent = await send(other);
  assert.deepEqual(opponent.players[first].monsters[0], { hidden: true, pos: 'def' });
  assert.ok(!opponent.log.join('').includes(CARDS[id].name));
  assert.ok(!JSON.stringify(opponent).includes(a.token));
  assert.equal(opponent.players[first].handSize, 4);
  assert.deepEqual(await send(other, 'state', { since: opponent.revision }), { same: true });
});

test('等待选择时仅向操作者展示选项，不能重复或跳过必选，认输唤醒挂起对局', async () => {
  const { send, first } = await pair();
  let p = first;
  for (let turn = 1; turn <= 4; turn++) {
    const s = await send(p);
    const result = await send(p, 'move', { revision: s.revision, index: s.actions.findIndex((a) => a.key === 'end') });
    if (turn < 4) { p = 1 - p; continue; }
    assert.ok(result.choice && !result.choice.optional);
    assert.equal((await send(1 - p)).choice, undefined);
    const rev = result.revision;
    for (const choices of [[], [1, 1], [-1], [9999]]) {
      await assert.rejects(send(p, 'answer', { revision: rev, choices }), fails(400));
    }
    const next = await send(p, 'answer', { revision: rev, choices: [0] });
    assert.equal(next.turn, 5);
    assert.equal(next.players[p].handSize, 6);
    const discard = await send(1 - p, 'move', { revision: next.revision, index: (await send(1 - p)).actions.findIndex((a) => a.key === 'end') });
    assert.ok(discard.choice);
    assert.equal((await send(p, 'resign', { revision: discard.revision })).winner, 1 - p);
  }
});

test('空场时只给出手方的可直攻怪兽标记直攻，点击一次即可扣血', async () => {
  const { send, act, first, other } = await pair();
  await act(first, 'end');
  await act(other, 'summon');
  const view = await act(other, 'battle');
  const attacker = view.players[other].monsters.find(Boolean);
  assert.deepEqual(view.actions.filter((a) => a.direct).map((a) => a.uid), [attacker.uid]);
  assert.deepEqual((await send(first)).actions, []);
  const after = await act(other, 'attack');
  assert.equal(after.players[first].lp, view.players[first].lp - attacker.atk);
  assert.ok(!after.actions.some((a) => a.direct));
  assert.deepEqual(after.clash, { seq: 1, p: other, attacker: attacker.id, target: null,
    av: attacker.atk, tv: view.players[first].lp, defending: false });
  assert.deepEqual((await send(first)).clash, after.clash);
  assert.deepEqual(await send(first, 'state', { since: after.revision }), { same: true });
  assert.deepEqual((await act(other, 'end')).clash, after.clash);
});

test('里侧守备怪兽只在翻开并进入伤害计算后同步卡名和守备力', async () => {
  const { send, act, first, other } = await pair();
  const set = await act(first, 'set'), target = set.players[first].monsters.find(Boolean);
  await act(first, 'end');
  await act(other, 'summon');
  const view = await act(other, 'battle'), attacker = view.players[other].monsters.find(Boolean);
  assert.equal(view.clash, undefined);
  assert.ok(view.players[first].monsters.some((m) => m?.hidden && !m.id));
  assert.ok(view.actions.some((m) => m.key === 'attack' && m.label.includes('里侧怪兽')));
  const after = await act(other, 'attack');
  assert.deepEqual(after.clash, { seq: 1, p: other, attacker: attacker.id, target: target.id,
    av: attacker.atk, tv: target.def, defending: true });
  assert.deepEqual((await send(first)).clash, after.clash);
});

test('攻击被陷阱拦截时不产生交战记录，也不提前公开被攻击的盖卡', async () => {
  const hostDeck = { ...standard, main: [...Array(3).fill('mirror_force'), ...standard.main.slice(3)] };
  const { send, act } = await pair({ hostDeck, deal: () => ({ seed: 2, first: 0 }) });
  await act(0, 'set');
  await act(0, 'setST');
  await act(0, 'end');
  await act(1, 'summon');
  await act(1, 'battle');
  const pending = await act(1, 'attack');
  assert.equal(pending.clash, undefined);
  assert.equal(pending.choice, undefined);
  assert.ok(pending.players[0].monsters[0].hidden);
  const defense = await send(0);
  assert.equal(defense.choice.options[0].id, 'mirror_force');
  const after = await send(0, 'answer', { revision: defense.revision, choices: [0] });
  assert.equal(after.clash, undefined);
  assert.ok(after.players[1].monsters.every((m) => !m));
  const attacker = await send(1);
  assert.equal(attacker.clash, undefined);
  assert.deepEqual(attacker.players[0].monsters[0], { hidden: true, pos: 'def' });
});

test('双方仅使用公开行动打完一局，确认再战后重置场面', async () => {
  const { send, b } = await pair();
  let state = b;
  for (let i = 0; i < 130 && state.status !== 'over'; i++) {
    const p = state.actor, view = await send(p), { revision, choice } = view;
    if (choice) state = await send(p, 'answer', { revision, choices: choice.optional ? [] : [0] });
    else {
      const index = ['summon', 'battle', 'attack', 'end'].map((key) => view.actions.findIndex((m) => m.key === key)).find((i) => i >= 0);
      state = await send(p, 'move', { index, revision });
    }
  }
  assert.equal(state.status, 'over');
  assert.ok([0, 1].includes(state.winner));
  assert.ok(state.clash.seq > 1);
  assert.equal((await send(0)).winner, (await send(1)).winner);
  const invite = await send(0, 'again', { revision: state.revision });
  const game = await send(1, 'again', { revision: invite.revision });
  assert.equal(game.round, 2);
  assert.equal(game.turn, 1);
  assert.equal(game.clash, undefined);
  assert.equal(game.status, 'playing');
  assert.deepEqual(game.players.map((pl) => [pl.lp, pl.handSize]), [[8000, 5], [8000, 5]]);
});

test('联机动画只播放新交战，重连、重复版本和关闭动画不会补播', async () => {
  const { send, act } = await pair({ deal: () => ({ first: 0, seed: 5 }) });
  await act(0, 'end');
  await act(1, 'summon');
  await act(1, 'battle');
  await act(1, 'attack');
  const initial = await send(0);
  const buttons = Object.fromEntries(['#netInfo', '#netName', '#roomCode', '#createRoom', '#joinRoom', '#resumeRoom', '#netExit', 'time']
    .map((k) => [k, { value: '', isConnected: true }]));
  const root = { querySelector: (s) => buttons[s], querySelectorAll: () => [] };
  const played = [];
  let poll, response = initial, speed = 1;
  const win = {
    YGOCards: require('../src/cards'), YGOView: require('../src/view').YGOView,
    YGOArchive: Archive, YGOProgress: Progress, document: { hidden: false }, location: {},
    sessionStorage: { getItem: () => JSON.stringify({ code: initial.code, token: 'seat' }), setItem() {} },
    setTimeout(fn) { poll = fn; }, clearTimeout() {}, setInterval() {}, clearInterval() {}, AbortSignal,
    async fetch() {
      if (!response) throw new Error('断开连接');
      return { ok: true, json: async () => response };
    },
    Duel3D: { async play(data) { played.push(data); if (data.tv === 10) throw new Error('模拟动画不可用'); } },
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/online'), 'utf8'), win);
  win.YGOOnline.open({ root, decks: () => [], topBar: () => '', bindTop() {}, animationSpeed: () => speed });
  await buttons['#resumeRoom'].onclick();
  const update = async (seq, changes = {}, revision = response.revision + 1) => {
    response = { ...initial, revision, clash: { ...initial.clash, seq, ...changes } };
    await poll();
  };
  assert.equal(played.length, 0);
  await update(1);
  await update(2, {}, response.revision);
  assert.equal(played.length, 0);
  await update(2);
  assert.equal(played[0].target, null);
  assert.equal(played[0].attacker, CARDS[initial.clash.attacker]);
  assert.equal(played[0].mine, false);
  assert.equal(played[0].tv, 8000);
  await update(2);
  speed = 0;
  await update(3);
  speed = 0.5;
  await update(3);
  assert.equal(played.length, 1);
  const revision = response.revision;
  response = null;
  await poll();
  await update(4, {}, revision + 1);
  assert.equal(played.length, 1);
  await update(5, { p: 0, target: 'stardust', defending: true, tv: 10 });
  assert.deepEqual({ ...played[1] }, { attacker: CARDS[initial.clash.attacker], target: CARDS.stardust,
    av: initial.clash.av, tv: 10, mine: true, defending: true, speed: 0.5 });
  response = { ...initial, round: 2, revision: response.revision + 1 };
  await poll();
  assert.equal(played.length, 3);
});

test('骑乘好友房计数、操作超时和房间清理', async () => {
  let clock = 9000;
  const { first, other, send } = await pair({ now: () => clock, riding: true });
  const turn = await send(first);
  assert.equal(turn.players[first].speed, 3);
  const action = turn.actions.findIndex((x) => x.key === 'speed');
  const shield = await send(first, 'move', { index: action, revision: turn.revision });
  assert.equal(shield.players[first].speed, 0);
  assert.equal(shield.players[first].shield, 1200);
  clock += 5 * 60 * 1000;
  const final = await send(other);
  assert.equal(final.winner, other);
  assert.equal(final.reason, '操作超时');
  clock += 31 * 60 * 1000;
  await assert.rejects(send(first), fails(404));
});

function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'duel-save-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function fixture() {
  Progress.reset();
  return JSON.parse(JSON.stringify({ format: 'speed-duel/2', data: {
    'ygo-progress-v1': Progress.get(), 'ygo-decks': [{ ...standard, id: 'custom' }],
  } }));
}
test('存档只传输指定数据，旧版本不能覆盖或删除新存档，服务重启可恢复', (t) => {
  const dir = temp(t), run = saveStore(dir), archive = fixture();
  const { key, revision } = run({ op: 'create', archive });
  assert.equal(revision, 1);
  assert.equal(fs.readdirSync(dir).length, 1);
  assert.ok(!fs.readdirSync(dir)[0].includes(key));
  assert.deepEqual(saveStore(dir)({ op: 'pull', key }).archive, archive);
  archive.data['ygo-progress-v1'].gems += 150;
  const next = run({ op: 'push', key, revision, archive });
  assert.equal(next.revision, 2);
  for (const op of ['push', 'delete']) assert.throws(() => run({ op, key, revision, archive }), fails(409));
  assert.throws(() => run({ op: 'pull', key: 'x'.repeat(43) }), fails(404));
  assert.equal(run({ op: 'pull', key }).archive.data['ygo-progress-v1'].gems, 450);
  run({ op: 'delete', key, revision: 2 });
  assert.equal(fs.readdirSync(dir).length, 0);
  archive.data['ygo-sync-device'] = { key };
  assert.throws(() => run({ op: 'create', archive }), fails(400));
});
test('卡组码校验卡片区域、卡池和同名限制，损坏存档不能通过', () => {
  for (const d of Object.values(DECKS)) assert.ok(Archive.validDeck(d, true));
  assert.equal(Archive.validDeck({ ...standard, extra: ['mst'] }), false);
  assert.equal(Archive.validDeck({ ...standard, main: ['stardust', ...standard.main] }), false);
  assert.equal(Archive.validDeck({ ...standard, main: [...standard.main, 'toString'] }), false);
  const sandbox = Object.values(CARDS).find((c) => c.impl === 'none' && c.mtype !== 'synchro');
  assert.equal(Archive.validDeck({ ...standard, main: [...standard.main, sandbox.id] }, true), false);
  const archive = fixture();
  archive.data['ygo-progress-v1'].coll = { bad: 1 };
  assert.throws(() => Archive.validate(archive));
});
test('本机 HTTP 服务支持存档，拒绝跨站和非法请求', async (t) => {
  const server = createServer({ dataDir: temp(t) }).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const post = (body, origin = url) => fetch(url + '/api/saves', { method: 'POST',
    body, headers: { 'Content-Type': 'application/json', origin } });
  const input = JSON.stringify({ op: 'create', archive: fixture() });
  assert.equal((await post(input, 'https://example.org')).status, 403);
  assert.equal((await post('-')).status, 400);
  const response = await post(input);
  assert.equal(response.status, 200);
  const saved = await response.json();
  assert.equal(saved.revision, 1);
  assert.equal((await fetch(url + '/api/saves')).status, 405);
  assert.equal((await fetch(url + '/tools/saves.js')).status, 404);
});

test('技能选卡时认输立即终止效果，离席后不能开始空座再战', async () => {
  const hub = roomHub(), deck = DECKS.aki;
  const a = await hub({ op: 'create', name: '甲', deck });
  const b = await hub({ op: 'join', name: '乙', deck, code: a.code });
  const send = (p, op = 'state', extra = {}) => hub({ op, code: a.code, token: [a, b][p].token, ...extra });
  const p = b.current, s = await send(p);
  const prompt = await send(p, 'move', { revision: s.revision, index: s.actions.findIndex((m) => m.key === 'skill') });
  assert.ok(prompt.choice);
  const end = await send(p, 'resign', { revision: prompt.revision });
  assert.equal(end.winner, 1 - p);
  assert.equal(end.players[p].lp, 8000);
  assert.equal(end.players[p].handSize, 5);
  const ready = await send(p, 'again', { revision: end.revision });
  assert.deepEqual(ready.ready, [p]);
  const exit = await send(p, 'leave');
  assert.deepEqual(exit.ready, []);
  assert.deepEqual(exit.left, [p]);
  await assert.rejects(send(1 - p, 'again', { revision: exit.revision }), fails(409));
});

test('恢复前拒绝损坏的附加存档，合法的名称可包含大小比较符号', () => {
  const sample = fixture();
  sample.data['ygo-decks'][0].name = 'LP < 500';
  assert.ok(Archive.validate(sample));
  for (const [k, value] of [['ygo-puzzles-v1', {}], ['ygo-review-v1', []], ['ygo-arena-v1', {}]]) {
    assert.throws(() => Archive.validate({ ...sample, data: { ...sample.data, [k]: value } }));
  }
  sample.data['ygo-progress-v1'].replays = [{ id: 'r202', events: [{ message: '测试', players: [] }] }];
  assert.throws(() => Archive.validate(sample));
});
