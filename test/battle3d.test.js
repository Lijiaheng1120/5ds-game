'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS } = require('../src/cards');
const { design, weights, play } = require('../src/battle-3d');
const { Duel } = require('../src/engine');
const { DECKS } = require('../src/cards');

test('每种怪兽都有可用的 3D 模型与配色，三种龙的配色可区分', () => {
  const kinds = new Set();
  for (const d of Object.values(CARDS).filter(c => c.kind === 'monster')) {
    const { kind, palette } = design(d);
    kinds.add(kind);
    for (const k of ['base','shade','glow','trim']) assert.ok(Number.isInteger(palette[k]) && palette[k]>=0 && palette[k]<=0xffffff);
  }
  assert.deepEqual([...kinds].sort(), ['beast','dragon','knight','mage','mech']);
  const dragons = ['p30576089','p74677422','p37818794'].map(id => design(CARDS[id]));
  assert.ok(dragons.every(x=>x.kind==='dragon'));
  assert.equal(new Set(dragons.map(x => x.palette.base)).size,3);
  assert.equal(design(CARDS.p46986414).kind,'mage');
});

test('战斗进度可往返拖动，蓄力早于命中，结束时恢复待机', async () => {
  const impact = weights(.6);
  for (let i=0;i<=1000;i++) {
    for (const x of Object.values(weights(i/1000))) assert.ok(x>=0 && x<=1);
  }
  assert.deepEqual(impact,weights(.6));
  assert.ok(weights(.32).charge>.9 && !weights(.32).hit);
  assert.ok(impact.beam && impact.hit);
  for (const k of ['hit','charge','beam','strike','burst','recoil']) assert.ok(weights(1)[k]<.002);
  assert.equal(await play({attacker:CARDS.stardust,speed:0}),false);
});

test('3D 特效不可用也只结算一次伤害，直接攻击事件保存伤害前的 LP',async () => {
  const events=[];
  const d = new Duel({ decks:[DECKS.yusei,DECKS.jack],first:0,seed:2,onFx(ev){
    if (ev.type === 'clash') { events.push(ev); throw new Error('WebGL unavailable'); }
  }});
  d.phase='battle'; d.turn=3; d.current=0;
  const stardust = d.P(0).extra.find(c=>c.id==='stardust');
  d.removeFrom(d.P(0).extra,stardust); d.place(0,stardust,'atk','synchro');
  const lp=d.P(1).lp;
  assert.ok((await d.attack(0,stardust.uid,'direct')).ok);
  assert.equal(events.length,1);
  assert.equal(events[0].tv,lp);
  assert.equal(events[0].target,null);
  assert.equal(d.P(1).lp,lp-events[0].av);
});
