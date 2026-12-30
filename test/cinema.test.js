'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { settings, cinematic, summonType } = require('../src/battle-cinema');
const { design } = require('../src/battle-3d');
const { PLAYER_DECKS, CARDS } = require('../src/cards');

test('演出选项只接受合法值，缺失或损坏的设置默认为静音', () => {
  assert.deepEqual(settings({mode:'max',sound:'true',volume:NaN,steady:1}),settings());
  assert.deepEqual(settings(null),{mode:'full',sound:false,volume:40,steady:false});
  assert.equal(settings({volume:400}).volume,100);
  assert.equal(settings({volume:-20}).volume,0);
});
test('精简、关键、完整模式区分预览、普通战斗、直接攻击和大型召唤', () => {
  const base={attacker:CARDS.speed_warrior,target:CARDS.junk_synchron};
  assert.ok(cinematic(base,'full'));
  assert.ok(!cinematic(base,'key'));
  assert.ok(cinematic({...base,target:null},'key'));
  assert.ok(cinematic({...base,attacker:CARDS.stardust},'key'));
  assert.ok(!cinematic({...base,summon:'normal'},'full'));
  assert.ok(!cinematic({...base,target:null},'compact'));
  assert.ok(cinematic({...base,preview:true},'compact'));
  for(const mtype of ['synchro','fusion','xyz','ritual']){
    const attacker={mtype,level:4};
    assert.equal(summonType(attacker),mtype);
    assert.ok(cinematic({attacker,summon:mtype},'key'));
  }
});
test('不同主题的王牌使用独立攻击轨迹',()=>{
  const names=['blueEyes','redEyes','darkMagician','cyberEnd','yusei','aki'];
  const patterns=names.map(key=>design(CARDS[PLAYER_DECKS[key].ace]).pattern);
  assert.deepEqual(patterns,['frost','fire','arcane','pulse','star','petal']);
});
