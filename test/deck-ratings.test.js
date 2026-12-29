'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { PLAY_DECKS, PLAYER_DECKS } = require('../src/cards');
const ratings = require('../src/deck-ratings');
const { recommended } = require('../src/wave-decks');

test('所有公用预设均参加同一轮双循环，评分为 1 至 10 分，胜场相同则同分', () => {
  const keys = Object.keys(PLAY_DECKS);
  assert.deepEqual(Object.keys(ratings).sort(), [...keys].sort());
  assert.equal(PLAYER_DECKS[recommended.id].difficulty, undefined);
  const games = 2 * (keys.length - 1);
  const sorted = keys.sort((a, b) => ratings[a].wins - ratings[b].wins);
  let total = 0;
  for (const [i, key] of sorted.entries()) {
    const row = ratings[key], prev = i && ratings[sorted[i - 1]];
    assert.equal(row.games, games);
    assert.ok(Number.isInteger(row.wins) && row.wins >= 0 && row.wins <= row.games);
    assert.ok(Number.isInteger(row.score) && row.score >= 1 && row.score <= 10);
    assert.equal(PLAY_DECKS[key].difficulty, row.score);
    if (prev) assert.ok(prev.wins === row.wins ? prev.score === row.score : prev.score <= row.score);
    total += row.wins;
  }
  assert.equal(total, games * keys.length / 2);
  assert.equal(ratings[sorted[0]].score, 1);
  assert.equal(ratings[sorted.at(-1)].score, 10);
});
