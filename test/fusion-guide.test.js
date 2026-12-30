'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Duel } = require('../src/engine');
const { PLAY_DECKS, CARDS } = require('../src/cards');
const { guide } = require('../src/theme-fusion');

function fixture(key) {
  const d = new Duel({ decks: [PLAY_DECKS[key], PLAY_DECKS.jack], seed: 1 });
  d.turn = 1; d.phase = 'main';
  const pl = d.P(0);
  const take = pid => {
    const at = pl.deck.findIndex(c => c.def.pid === pid);
    assert.ok(at >= 0);
    const c = pl.deck.splice(at, 1)[0];
    pl.hand.push(c);
    return c;
  };
  return { d, pl, take };
}

test('融合条件读取同一规则，正确区分手牌、卡组、表侧场地及召唤限制', () => {
  const {d, pl, take} = fixture('redEyesFusion');
  const poly=take(24094653), ref=take(6172122);
  assert.match(guide(d,0,poly,CARDS).reason,/黑魔导/);
  const before=JSON.stringify(d.players);
  const fromDeck=guide(d,0,ref,CARDS);
  assert.ok(!fromDeck.reason && fromDeck.lines.some(x=>x.ready && x.target.includes('龙骑兵')));
  assert.equal(JSON.stringify(d.players),before);
  take(46986414);
  assert.match(guide(d,0,poly,CARDS).reason,/龙族效果怪兽/);
  take(74677422);
  assert.equal(guide(d,0,poly,CARDS).lines.filter(x=>x.ready).length,1);
  pl.lastSummonTurn=d.turn;
  assert.match(guide(d,0,ref,CARDS).reason,/已经召唤/);
  assert.ok(!guide(d,0,poly,CARDS).reason);
  d.barrierFusionTurn=d.turn;
  assert.match(guide(d,0,poly,CARDS).reason,/次元障壁/);
  d.barrierFusionTurn=0;
  pl.redFusionTurn=d.turn;
  assert.match(guide(d,0,poly,CARDS).reason,/已使用真红眼结合/);
  assert.equal(guide(d,1,ref,CARDS),null);
  assert.equal(guide(d,0,pl.hand[2],CARDS),null);
});

test('手上的电子龙核不当本体用，重复素材按张计数，场上别名只在表侧生效', () => {
  const {d,pl,take}=fixture('cyberEnd');
  const spell=take(37630732);
  take(70095154);take(70095154);
  const core=take(23893227);
  const end=()=>guide(d,0,spell,CARDS).lines.find(x=>x.target==='电子终极龙');
  assert.match(end().state,/还需要「电子龙」/);
  d.place(0,pl.hand.pop(),'set','normal');
  assert.equal(end().ready,false);
  core.faceUp=true;
  assert.ok(end().ready);
  assert.equal(end().materials.length,3);
  assert.equal(guide(d,0,spell,CARDS).lines.filter(x=>x.ready).length,d.fusionOptions(0,spell.id).length);
  pl.st=Array(5).fill({});
  assert.match(guide(d,0,spell,CARDS).reason,/魔法陷阱区/);
});
