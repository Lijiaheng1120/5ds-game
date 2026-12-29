'use strict';
const assert = require('node:assert/strict');
const { roomHub } = require('../tools/rooms');
const { DECKS } = require('../src/cards');

// 不访问服务端对局对象。两个客户端各自根据收到的可见选项完成对战。
async function play(a, b, seed, riding) {
  const label = [a, b, seed, riding].join('/');
  const hub = roomHub({ deal: () => ({ seed, first: seed % 2 }) });
  const host = await hub({ op: 'create', name: '甲', deck: DECKS[a], riding });
  const guest = await hub({ op: 'join', code: host.code, name: '乙', deck: DECKS[b] });
  const send = (p, op, info) => hub({ code: host.code, token: [host.token, guest.token][p], op, ...info });
  let state = guest;
  for (let i = 0; i < 350 && state.status !== 'over'; i++) {
    const p = state.actor;
    if (p !== state.me) state = await send(p, 'state');
    assert.equal(state.status, 'playing', label);
    const { revision, actions, choice, players } = state;
    assert.equal(players[1 - p].hand, undefined);
    assert.equal(players[1 - p].extra, undefined);
    assert.equal(players[p].handSize, players[p].hand.length);
    for (const c of players[1 - p].monsters.concat(players[1 - p].st)) {
      if (c?.hidden) assert.equal(c.id, undefined);
    }
    if (choice) {
      const choices = choice.optional ? [] : Array.from({ length: choice.min }, (_, idx) => idx);
      state = await send(p, 'answer', { revision, choices });
      continue;
    }
    const index = ['speed', 'summon', 'synchro', 'battle', 'attack', 'end']
      .map((key) => actions.findIndex((m) => m.key === key)).find((i) => i >= 0);
    assert.notEqual(index, undefined, label);
    state = await send(p, 'move', { revision, index });
  }
  assert.equal(state.status, 'over', label + ' 卡在 ' + state.log.slice(-4).join(' / '));
  const other = await send(1 - state.me, 'state');
  assert.equal(state.winner, other.winner);
  assert.deepEqual(state.players.map((s) => s.lp), other.players.map((s) => s.lp));
}
(async () => {
  let count = 0;
  for (const a of Object.keys(DECKS)) for (const b of Object.keys(DECKS)) {
    await play(a, b, 1301 + count, false);
    await play(a, b, 1301 + count, true);
    count += 2;
  }
  console.log('双人房间完成', count, '局，双方结果一致');
})().catch((e) => { console.error(e); process.exitCode = 1; });
