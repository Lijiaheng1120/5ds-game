'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { PLAYER_DECKS, PLAY_DECKS, CARDS } = require('../src/cards');
const { Duel } = require('../src/engine');
const match = require('../src/matchup');
const variants = require('../src/deck-variants');
const profiles = require('../src/deck-profiles');
const advanced = require('../src/advanced').decks;
const review = require('../src/review');
const schema = require('../src/review-schema');
const rated = require('../src/deck-ratings');

test('构筑评测表覆盖三版全卡组，比赛数和胜负守恒，强化版与原评分入口同源', () => {
  assert.deepEqual(Object.keys(profiles).sort(), Object.keys({ ...PLAYER_DECKS, ...advanced }).sort());
  for (const [key, variantsByKey] of Object.entries(profiles)) {
    const modes = advanced[key] ? ['standard'] : variants.keys;
    assert.deepEqual(Object.keys(variantsByKey), modes);
    for (const v of modes) {
      const r = match.profile(key, v);
      assert.equal(r.games, PLAY_DECKS[key] ? 76 : 78);
      assert.equal(r.wins, r.first + r.second);
      for (const val of [r.first,r.second]) assert.ok(Number.isInteger(val) && val >= 0 && val <= r.games / 2);
      for (const val of [r.ace,r.opening]) assert.ok(Number.isInteger(val) && val >= 0 && val <= r.games);
      assert.ok(r.score >= 1 && r.score <= 10);
      if (v === 'standard' && rated[key]) {
        assert.equal(r.wins, rated[key].wins);
        assert.equal(r.score, rated[key].score);
      }
    }
  }
});

test('势均力敌推荐按所选构筑的模拟胜率距离排，排除同卡组与玩家专属', () => {
  for (const key of Object.keys(PLAYER_DECKS)) for (const v of variants.keys) {
    const own = match.profile(key, v), candidates = match.suggest(key, variants.get(key,v), v, 'competitive', []);
    const gap = k => Math.abs(own.wins / own.games - profiles[k].competitive.wins / profiles[k].competitive.games);
    const needs = Object.keys(PLAY_DECKS).filter(k => k !== key).map(gap).sort((a,b) => a-b).slice(0,3);
    assert.deepEqual(candidates.map(c => c.gap), needs);
    assert.equal(new Set(candidates.map(c => c.key)).size, 3);
    for (const c of candidates) assert.ok(PLAY_DECKS[c.key] && c.key !== key);
  }
  for (const [k, deck] of Object.entries(advanced)) {
    const top = match.suggest('draft', deck, 'standard', 'standard', [])[0];
    assert.equal(top.key, k);
    assert.ok(top.reason.includes(deck.name));
    assert.ok(match.suggest(k, deck, 'standard', 'standard', []).every(x => x.key !== k));
  }
  assert.match(match.suggest('draft', PLAY_DECKS.jack, 'classic','standard',[])[0].reason, /杰克/);
  assert.match(match.suggest('draft', PLAY_DECKS.jack,'classic','standard',[{key:'draft', wins:4, games:6}])[0].reason, /6 局/);
});

test('起手检验隔离真实回合、手牌、牌库和随机状态，区分已满足素材的融合及本回合仅能盖卡', () => {
  const deck = PLAY_DECKS.redEyesFusion;
  const duel = new Duel({decks:[deck,deck],seed:56});
  const pl = duel.P(1);
  const take = id => pl.deck.splice(pl.deck.findIndex(c=>c.id===id),1)[0];
  const cards = ['p74677422','p46986414','p24094653','mirror_force','p44397496'];
  pl.hand = cards.map(take);
  assert.deepEqual(pl.hand.map(c=>c.id),cards);
  const before = JSON.stringify(duel.players);
  assert.equal(match.canOpen(duel,1),true);
  assert.equal(JSON.stringify(duel.players),before);
  assert.equal(duel.current,0);
  assert.equal(duel.phase,'setup');
  pl.hand[2] = take('p74677422');
  assert.equal(match.canOpen(duel,1),false);
  pl.hand[2] = take('p6172122');
  assert.equal(match.canOpen(duel,1),true);
  pl.hand[2] = take('p66574418');
  assert.equal(match.canOpen(duel,1),true);
  const other = new Duel({ decks:[deck,deck],seed:56 });
  assert.equal(duel.rand(),other.rand());
  const batch = match.sample(deck,52);
  assert.deepEqual(batch,match.sample(deck,52));
  assert.equal(batch.hand.length,5);
  assert.ok(batch.playable>0 && batch.playable<100);
  assert.ok(batch.hand.every(id=>CARDS[id]));
});

test('王牌登场只计算己方表侧召唤，排除盖放、对面送来、推演和返回', () => {
  const deck = PLAY_DECKS.blueEyes;
  const d = new Duel({decks:[deck,deck],seed:1});
  const ace = p => d.P(p).deck.splice(d.P(p).deck.findIndex(c=>c.id===deck.ace),1)[0];
  d.place(0,ace(0),'set','normal');
  d.place(0,ace(1),'atk','special');
  d.place(0,ace(0),'atk','return');
  const copy=d.clone();
  copy.place(0,copy.P(0).deck.find(c=>c.id===deck.ace),'atk','special');
  assert.deepEqual(match.performance(deck,d.stats[0],true),{ace:false, opening:true});
  d.place(0,ace(0),'atk','special');
  assert.deepEqual(match.performance(deck,d.stats[0],false),{ace:true, opening:false});
  assert.deepEqual(match.performance({...deck,ace:'absent'},d.stats[0]),{});
});

test('新统计分版本累积，旧存档不计入新分母，练习局和伪造数据排除', () => {
  const rows = [];
  const old = {myDeckKey:'yusei',mine:'不动游星',win:true,turns:7};
  review.updateStats(rows,old);
  const current = {...old,win:false,first:0,performance:{ace:true,opening:false}};
  review.updateStats(rows,current);
  review.updateStats(rows,{...current,first:1,win:true});
  review.updateStats(rows,{...current,decks:[{variant:'classic'}]});
  review.updateStats(rows,{...current,practice:true});
  assert.equal(rows.length,2);
  assert.equal(rows[0].games,3);
  assert.equal(rows[1].key,'yusei:classic');
  assert.deepEqual(rows[0].metrics,{first:1,firstWins:0,second:1,secondWins:1,ace:2,aceGames:2,opening:0,openingGames:2});
  assert.ok(schema.validStats({v:1,rows}));
  rows[0].metrics.ace=3;
  assert.ok(!schema.validStats({v:1,rows}));
  assert.ok(!schema.validReport({id:'bad',events:[],performance:{ace:'yes'}}));
  assert.ok(!schema.validReport({id:'bad',events:[{message:'x',canFusion:[1]}]}));
});
