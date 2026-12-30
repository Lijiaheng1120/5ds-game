'use strict';
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const P = require('../src/progress');
const J = require('../src/journey');
const A = require('../src/archive');
const { CARDS } = require('../src/cards');
const { Duel } = require('../src/engine');
const { verifyZones } = require('./zones');
const AI = require('../src/ai');
const { playableDeck } = require('../src/report');
const success = { win: true, endLP: 4500, turns: 6, spells: 2, traps: 1, kills: 2,
  performance: { ace: true }, bestTurnDamage: 4000, fusions: ['a'], rituals: ['b'], synchros: ['c'] };
const state = () => P.get();
const advance = (id, result = success, elite = false) => J.settle(state(), { ticket: J.mapMatch(state(),id,elite).ticket, ...result });
beforeEach(() => P.reset());

test('世界地图分支独立，星星可分次补齐，通关与精英印章不重复结算', () => {
  const s = state();
  assert.deepEqual(J.summary(s), { next: 0, stars: 0, elite: 0, won: 0 });
  assert.equal(J.mapMatch(s,1),null);
  assert.equal(J.mapMatch(s,0,true),null);
  advance(0,{win:false});
  assert.equal(J.unlocked(s,1),false);
  const before = s.gems;
  advance(0,{win:true, spells:2});
  assert.equal(s.gems, before + 80);
  assert.equal(J.summary(s).stars, 2);
  assert.equal(J.summary(s).next,1);
  advance(0,{win:true,bestTurnDamage:3000});
  assert.equal(J.summary(s).stars,3);
  assert.equal(s.gems,before + 80);
  assert.equal(s.career.shards,70);
  assert.ok(J.unlocked(s,1) && J.unlocked(s,2) && !J.unlocked(s,3));
  advance(2);
  assert.equal(J.summary(s).next,3);
  advance(3);
  assert.equal(J.summary(s).next,4);
  assert.equal(J.mapMatch(s,1,true),null);
  assert.equal(J.mapMatch(s,0,true).oppLP,8000);
  advance(0,success,true);
  const gold = s.gems;
  advance(0,success,true);
  assert.equal(s.gems,gold);
  assert.equal(s.stats.mapElite,1);
  assert.ok(J.valid(s.journey));
  for (let id = 0; id < 12; id++) advance(id);
  for (let id = 0; id < 12; id++) advance(id, success, true);
  assert.deepEqual(J.summary(s), { won: 12, stars:36, elite:12, next:11 });
  assert.ok(P.achievements().find(a=>a.id==='stars').unlocked);
  P.save(); P.load();
  assert.deepEqual(J.summary(state()), J.summary(s));
});

test('远征三选一、补给、血量和牌序跨刷新保留，重复战报不能跳关或重发奖励', () => {
  const seed = 81176, key = J.starters(seed)[0];
  assert.ok(J.begin(state(),seed,key));
  assert.ok(!J.begin(state(),seed,key));
  let bonus = 0;
  for (let i=0;i<5;i++) {
    const match = J.runMatch(state());
    assert.equal(match.myLP, i===0 ? 8000 : i===2 ? 6100 : 3100);
    assert.ok(A.validDeck(match.mine,true));
    assert.equal(match.mine.main.length,J.deck(key).main.length + bonus);
    assert.equal(match.first, i%2);
    const res={win:true, ticket:match.ticket, endLP:2100};
    assert.ok(J.settle(state(),res));
    assert.equal(J.settle(state(),res),'');
    if(i===4) break;
    assert.equal(J.runMatch(state()),null);
    const opts = J.offers(state().journey.run);
    assert.equal(opts[0],'repair');
    P.save();P.load();
    assert.deepEqual(J.offers(state().journey.run),opts);
    assert.ok(!J.pick(state(),'invalid'));
    const id=i===1?'repair':opts[1]||'repair';
    assert.ok(J.pick(state(),id));
    if (id!=='repair') bonus++;
    assert.ok(!J.pick(state(),id));
    const next = J.runMatch(state());
    P.save();P.load();
    assert.deepEqual(J.runMatch(state()),next);
  }
  assert.equal(state().journey.run,null);
  assert.equal(P.stat('expeditions'),1);
  assert.equal(state().gems,540);
  assert.ok(J.begin(state(),seed,key));
  J.settle(state(),{ticket:J.runMatch(state()).ticket,win:false});
  assert.equal(state().journey.run,null);
  assert.equal(P.stat('expeditionBest'),5);
});
test('远征所有随机出发卡组与多轮加卡满足牌数、卡片上限和存档约束', () => {
  const keys = new Set();
  for (let seed=0;seed<60;seed++) {
    const choices=J.starters(seed);
    assert.equal(new Set(choices).size,3);
    for(const key of choices) {
      keys.add(key);
      const s={journey:J.fresh(), stats:{}};
      J.begin(s,seed,key);
      for (let i=0;i<4;i++) {
        J.settle(s,{win:true,endLP:3900,ticket:J.runMatch(s).ticket});
        const opts=J.offers(s.journey.run);
        assert.equal(opts.length,new Set(opts).size);
        assert.ok(opts.slice(1).every(id=>CARDS[id]));
        assert.ok(J.pick(s,opts.at(-1)));
        assert.ok(J.valid(s.journey));
        assert.ok(playableDeck(J.runDeck(s.journey.run)));
      }
    }
  }
  assert.equal(keys.size,9);
});

test('周首领按本地周一轮换，限时失败不发奖，跨周旧赛程不可覆盖新记录', () => {
  const a = new Date(2026,11,27,23,59), b = new Date(2026,11,28);
  const s=state(), first=J.boss(s,a), next=J.boss(s,b);
  assert.equal(J.week(b)-J.week(a),1);
  assert.notEqual(first.oppKey,next.oppKey);
  assert.ok(first.expired({turn:17}) && !first.expired({turn:16}));
  const battle = (config,turns) => J.settle(s,{ticket:config.ticket,win:true,turns});
  battle(first,17);
  assert.equal(P.stat('bossWins'),0);
  battle(first,16);battle(first,16);
  assert.equal(P.stat('bossWins'),1);
  assert.ok(J.boss(s,a).cleared && !J.boss(s,b).cleared);
  battle(next,12);battle(first,1);
  assert.equal(P.stat('bossWins'),2);
  assert.equal(s.gems,900);
  assert.equal(s.career.shards,160);
});

test('单机联赛轮换座位、保护已达段位，熟练度和生涯里程碑只能领取一次', () => {
  let s=state();
  const match = win => {
    const c=J.league(s), played=s.journey.played;
    assert.equal(c.first,played%2);
    assert.ok(playableDeck(c.opp));
    const r={...success,myDeckKey:'tideRitual',win,ticket:c.ticket};
    const res=P.recordDuel(r);
    assert.match(res.journey,/单机联赛/);
    assert.equal(J.settle(s,{ticket:c.ticket,win}),'');
    assert.equal(s.journey.played,played+1);
    assert.ok(J.valid(s.journey));
  };
  match(true);match(true);match(false);match(false);
  assert.equal(s.journey.points,3);
  assert.equal(J.division(s),1);
  assert.match(J.claimMastery(s,'tideRitual'),/25/);
  assert.equal(J.claimMastery(s,'tideRitual'),'');
  for(let i=0;i<11;i++) match(true);
  assert.equal(J.division(s),5);
  assert.equal(s.journey.victories,13);
  assert.equal(s.journey.mastery.tideRitual.aces,15);
  assert.match(J.claimMastery(s,'tideRitual'),/125/);
  assert.equal(J.claimMastery(s,'yusei'),'');
  assert.equal(J.claim(s,0),'');
  assert.ok(J.claim(s,7));
  P.save(); P.load(); s=state();
  assert.equal(J.claim(s,7),'');
  assert.equal(s.journey.mastery.tideRitual.paid,3);
});

test('v2.4 存档保留原有进度，跨设备导入校验地图、远征及熟练度', () => {
  const old=structuredClone(state());
  delete old.journey; old.gems=700;
  const archive={format:'speed-duel/2', data:{'ygo-progress-v1':old, 'ygo-decks':[]}};
  assert.ok(A.validate(archive));
  P.storage.setItem('ygo-progress-v1',JSON.stringify(old)); P.load();
  assert.equal(state().gems,700);
  assert.deepEqual(state().journey,J.fresh());
  J.begin(state(),87,J.starters(87)[0]);
  old.journey=state().journey;
  assert.ok(A.validate(archive));
  for(const breakIt of [j=>j.flags[9]=7,j=>j.flags[0]=9,j=>j.points=200,
      j=>j.mastery.fake={},j=>j.run.hp=-1,j=>j.run.picks=['invalid'],j=>j.run.key='bad']) {
    const corrupt=structuredClone(archive);
    breakIt(corrupt.data['ygo-progress-v1'].journey);
    assert.throws(()=>A.validate(corrupt),/赛程/);
  }
});

test('普通及精英地图十二站实战可结束，双方所有卡牌实例保持唯一', async () => {
  const s=state();
  AI.delay=0;
  for (const t of J.stages) advance(t.id);
  for (const t of J.stages) for (const elite of [false,true]) {
    const c=J.mapMatch(s,t.id,elite);
    const mine=J.deck(t.id%2===0?'tideRitual':'starXyz');
    const d=new Duel({decks:[mine,c.opp],controllers:[AI,AI],seed:100+t.id,first:+elite,riding:c.riding,lp:[8000,c.oppLP]});
    const size=verifyZones(d,t.name);
    await d.start();
    for(let i=0;!d.over() && i<80;i++) {
      await AI.takeTurn(d,d.current,c.hard?'hard':'greedy');
      assert.equal(verifyZones(d,t.name),size);
    }
    assert.ok(d.over(),t.name);
  }
});

test('进阶卡组在实验室补强时保留仪式和超量路线，缺少素材会告知原因', () => {
  const Lab = require('../src/decklab'), { decks } = require('../src/advanced');
  for (const [key, d] of Object.entries(decks)) {
    const copy = structuredClone(d);
    for (const sample of [d,Lab.stabilize(d)]) {
      const routes = Lab.analyze(sample).advancedRoutes;
      assert.ok(A.validDeck(sample,true));
      assert.ok(routes.length > 0 && routes.every(r => r.reachable));
      assert.equal(sample.ace,d.ace);
      assert.deepEqual(sample.extra,d.extra);
    }
    assert.deepEqual(d,copy,key);
  }
  const missing = Lab.analyze({ main:['tide_circle','tide_archon','star_frame'], extra:['star_compass'] });
  assert.equal(missing.advancedRoutes.filter(r=>r.reachable).length,0);
  assert.ok(missing.warnings.some(t=>t.includes('恰好 8 星')));
  assert.ok(missing.warnings.some(t=>t.includes('4 星怪兽')));
});
