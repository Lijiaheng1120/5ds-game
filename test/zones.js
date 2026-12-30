'use strict';
const assert = require('node:assert/strict');
function verifyZones(duel, label) {
  const seen = new Map();
  for (const pl of duel.players) {
    for (const area of ['hand', 'deck', 'extra', 'gy', 'banished', 'monsters', 'st']) {
      for (const card of pl[area]) {
        if (!card) continue;
        const previous = seen.get(card.uid);
        assert.ok(!previous, label + ' 第' + duel.turn + '回合 ' + card.id + ' 同时存在于 ' + previous + ' 和 ' + pl.idx + '.' + area);
        seen.set(card.uid, pl.idx + '.' + area);
        for (const mat of card.overlay || []) {
          assert.ok(!seen.has(mat.uid), label + ' 叠放素材在其他区域重复出现 ' + mat.id);
          seen.set(mat.uid, 'overlay-' + card.uid);
        }
      }
    }
  }
  return seen.size;
}
module.exports = { verifyZones };
