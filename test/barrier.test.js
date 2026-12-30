'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { CARDS, DECKS, isExtra } = require('../src/cards');
const { Duel } = require('../src/engine');
const AI = require('../src/ai');
const { verifyZones } = require('./zones');

const trap = 'p83326048', dragoon = 'p37818794', red = 'p74677422', dm = 'p46986414';
const ref = 'p6172122', poly = 'p24094653', ash = 'p14558127', turtle = 'p55063751', ruler = 'p54693926';
const judgment = 'p41420027', twin = 'p74157028';
function game() {
  const deck = { ...DECKS.yusei,
    main: [trap, trap, trap, ref, red, dm, poly, ash, turtle, ruler, judgment, 'junk_synchron', 'speed_warrior',
      'monster_reborn', 'starlight_road', 'tuning', 'quillbolt', 'dark_resonator', 'mirror_force', 'mst'],
    extra: [dragoon, twin, 'stardust', 'junk_warrior', 'brionac', dragoon] };
  const choices = ['fusion', 'fusion'], responses = [null, null];
  const ctl = { choose(d, p, req) {
    if (req.kind === 'barrier') {
      assert.deepEqual(req.options.map((o) => o.value), ['fusion', 'synchro', 'ritual', 'xyz']);
      return choices[p] ? [choices[p]] : [];
    }
    if (req.kind === 'chainResp') {
      const opt = req.options.find((o) => o.card?.id === responses[p]);
      return opt ? [opt.value] : [];
    }
    if (req.kind === 'yesno') return [true];
    return req.optional ? [] : req.options.slice(0, req.min).map((o) => o.value);
  } };
  const d = new Duel({ decks: [deck, deck], controllers: [ctl, ctl], seed: 73, first: 0 });
  d.turn = 3; d.phase = 'main';
  const total = verifyZones(d);
  function take(p, id, area = 'hand') {
    const pl = d.P(p), src = isExtra(CARDS[id]) ? pl.extra : pl.deck;
    const c = src.find((x) => x.id === id);
    assert.ok(c && d.removeFrom(src, c), id);
    if (area === 'st') { pl.st[d.freeZone(p, 'st')] = c; c.setTurn = d.turn - 1; }
    else if (area === 'field' || area === 'set') {
      assert.ok(d.place(p, c, area === 'set' ? 'set' : 'atk', isExtra(c.def) ? c.def.mtype : 'normal'));
      pl.lastSummonTurn = c.setTurn = c.summonTurn = d.turn - 1;
    } else pl[area].push(c);
    return c;
  }
  async function activate(c) {
    const r = await d.ignite(c.owner, c.uid, 'g:trap');
    assert.ok(r.ok, r.err);
    assert.equal(verifyZones(d), total);
  }
  return { d, take, activate, total, choices, responses };
}

test('暂时除外的同调怪兽在次元障壁生效期间照常归还，不计为特召', async () => {
  const { d, take, activate, choices, total } = game();
  const sc = take(1, 'stardust', 'banished');
  d.tempBanish.push({ card: sc });
  choices[0] = 'synchro';
  await activate(take(0, trap, 'st'));
  assert.ok(d.barrierActive('synchro'));
  await d.endTurn();
  assert.ok(d.P(1).monsters.includes(sc));
  assert.ok(!sc.def.cannotSpecial);
  assert.ok(!d.stats[1].summoned.includes(sc.id));
  assert.equal(verifyZones(d), total);
});

test('次元障壁可在空场手动宣言，同名每方每回合一次，盖放当回合或未宣言不发动', async () => {
  const { d, take, activate, choices } = game();
  const a = take(0, trap, 'st'), b = take(0, trap, 'st'), other = take(1, trap, 'st');
  b.setTurn = d.turn;
  assert.equal((await d.ignite(0, b.uid, 'g:trap')).ok, false);
  assert.equal((await d.ignite(1, other.uid, 'g:trap')).ok, false);
  b.setTurn--;
  for (const value of [null, 'link']) {
    choices[0] = value;
    assert.equal((await d.ignite(0, a.uid, 'g:trap')).ok, false);
    assert.equal(a.faceUp, false);
    assert.ok(d.P(0).st.includes(a));
  }
  choices[0] = 'fusion';
  await activate(a);
  assert.ok(d.barrierActive('fusion') && !d.barrierActive('synchro'));
  assert.equal(d.stats[0].traps, 1);
  assert.ok(d.P(0).gy.includes(a));
  assert.equal((await d.ignite(0, b.uid, 'g:trap')).ok, false);
  assert.ok(!d.gResponses(0, { event: 'battle' }).some((o) => o.card === b));
  assert.ok(d.gResponses(1, { event: 'battle' }).some((o) => o.card === other));
  await d.endTurn();
  assert.ok(!d.barrierActive('fusion'));
  assert.ok(d.gResponses(0, { event: 'attack' }).some((o) => o.card === b));
});

test('AI 连锁真红眼结合后只让融合空结算，不耗素材，保留发动方召唤限制', async () => {
  const { d, take, total } = game();
  const c = take(1, trap, 'st'), spell = take(0, ref), normal = take(0, 'speed_warrior');
  d.controllers[1] = AI;
  const n = d.P(0).deck.length;
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.ok(d.barrierActive('fusion'));
  assert.equal(d.P(0).redFusionTurn, d.turn);
  assert.equal(d.P(0).deck.length, n);
  assert.equal(d.P(0).extra.length, 6);
  assert.ok(d.P(0).gy.includes(spell) && d.P(1).gy.includes(c));
  assert.equal(d.canNormalSummon(0, normal), false);
  assert.equal(d.canSetMonster(0, normal), true);
  assert.equal(verifyZones(d), total);
});

test('双方融合均受限，同调仍可用，翻开时也无效，推演与实战分别跨回合恢复', async () => {
  const { d, take, activate } = game();
  const own = take(0, dragoon, 'field'), faceDown = take(0, twin, 'set');
  const opp = take(1, twin, 'field'), syn = take(1, 'brionac', 'field');
  take(0, 'junk_synchron', 'field'); take(0, 'speed_warrior', 'field');
  const spell = take(0, poly);
  take(0, red); take(0, dm);
  const offered = take(1, ref);
  assert.ok(d.canActivateSpell(0, spell));
  assert.ok(d.fusionOptions(1, ref).length);
  await activate(take(0, trap, 'st'));
  assert.equal(d.canActivateSpell(0, spell), false);
  assert.deepEqual(d.fusionOptions(1, ref), []);
  assert.equal(own.negTurn, d.turn);
  assert.equal(opp.negTurn, d.turn);
  assert.ok(!d.gHas(opp, 'twice'));
  assert.notEqual(syn.negTurn, d.turn);
  assert.ok(d.synchroOptions(0).length);
  assert.ok((await d.flipSummon(0, faceDown.uid)).ok);
  assert.equal(faceDown.negTurn, d.turn);
  const sim = d.clone(9);
  await sim.endTurn();
  assert.ok(!sim.barrierActive('fusion'));
  assert.ok(d.barrierActive('fusion'));
  assert.ok(own.def.cannotSpecial && !CARDS[dragoon].cannotSpecial);
  await d.endTurn();
  assert.equal(own.def, CARDS[dragoon]);
  assert.ok(d.gHas(opp, 'twice'));
  assert.ok(d.canActivateSpell(1, offered));
});

test('同调封锁阻止双方同调和星尘龙回场，不妨碍普通融合，也不丢失实体卡', async () => {
  const { d, take, activate, choices, total } = game();
  for (const p of [0, 1]) {
    take(p, 'junk_synchron', 'field'); take(p, 'speed_warrior', 'field');
    assert.ok(d.synchroCombos(p, d.P(p).extra.find((x) => x.id === 'junk_warrior')).length);
  }
  const route = d.synchroOptions(0).find((o) => o.sc.id === 'junk_warrior');
  const star = take(0, 'stardust', 'gy');
  d.pendingReturn.push({ card: star });
  choices[0] = 'synchro';
  await activate(take(0, trap, 'st'));
  for (const p of [0, 1]) assert.deepEqual(d.synchroCombos(p, d.P(p).extra.find((x) => x.id === 'junk_warrior')), []);
  assert.equal((await d.synchroSummon(0, route.sc.uid, route.combos[0].map((x) => x.uid))).ok, false);
  assert.equal(d.allMonsters(0).length, 2);
  const spell = take(0, poly);
  take(0, red); take(0, dm);
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.ok(d.faceUpMonsters(0).some((x) => x.id === dragoon));
  await d.endTurn();
  assert.ok(d.P(0).gy.includes(star));
  assert.ok(d.synchroOptions(1).length);
  assert.equal(verifyZones(d), total);
});

test('墓地特召在发动前与连锁中均受限，死者苏生仍可选其他合法怪兽', async () => {
  const { d, take, total, responses } = game();
  const spell = take(0, 'monster_reborn'), f = take(1, dragoon, 'gy');
  take(1, trap, 'st'); responses[1] = trap;
  assert.ok(d.canActivateSpell(0, spell));
  assert.ok((await d.activateSpell(0, spell.uid)).ok);
  assert.ok(d.P(1).gy.includes(f));
  assert.equal(d.place(0, f, 'atk', 'special'), false);
  // 旧效果若先取出实体再尝试特召，必须复原到原主人的墓地。
  assert.ok(d.removeFrom(d.P(1).gy, f));
  assert.equal(d.place(0, f, 'atk', 'special'), false);
  assert.ok(d.P(1).gy.includes(f));
  const other = take(1, 'monster_reborn');
  assert.equal(d.spellTargetsOk(1, other), false);
  take(0, 'speed_warrior', 'gy');
  assert.equal(d.spellTargetsOk(1, other), true);
  assert.equal(verifyZones(d), total);
});

test('连锁已发动的龙骑兵场上效果后无效该效果，无法再次起动', async () => {
  const { d, take, responses, total } = game();
  const dragon = take(0, dragoon, 'field'), victim = take(1, 'speed_warrior', 'field');
  dragon.fusionNormals = 2;
  take(1, trap, 'st'); responses[1] = trap;
  const ig = d.ignitions(0).find((x) => x.card === dragon);
  assert.ok((await d.ignite(0, dragon.uid, ig.key)).ok);
  assert.ok(d.zoneOf(victim));
  assert.equal(d.P(1).lp, 8000);
  assert.equal(d.canTargetEffect(dragon, 1), true);
  assert.ok(!d.ignitions(0).some((x) => x.card === dragon));
  assert.equal(verifyZones(d), total);
});

test('次元障壁可被反击陷阱无效，不能连锁反击陷阱', async () => {
  const { d, take, activate, responses } = game();
  const a = take(0, trap, 'st'), negate = take(1, judgment, 'st');
  responses[1] = judgment;
  assert.ok(!d.gResponses(0, { event: 'chain', link: { p: 1, kind: 'trap', card: negate } }).some((o) => o.card === a));
  await activate(a);
  assert.ok(!d.barrierActive('fusion'));
  assert.ok(d.P(0).gy.includes(a) && d.P(1).gy.includes(negate));
});

test('灰流丽与障壁均能响应真红眼结合，障壁不妨碍海龟解放或冥王结界波', async () => {
  const { d, take, total, choices, responses } = game();
  const redSpell = take(0, ref), blossom = take(1, ash), a = take(1, trap, 'st');
  const opts = d.gResponses(1, { event: 'chain', link: { p: 0, kind: 'spell', card: redSpell, acts: redSpell.def.fx[0].acts } });
  assert.ok(opts.some((o) => o.card === blossom) && opts.some((o) => o.card === a));
  const dragon = take(1, dragoon, 'field'), syn = take(1, 'brionac', 'field');
  const wave = take(0, ruler), kaiju = take(0, turtle);
  choices[1] = 'synchro'; responses[1] = trap;
  assert.ok((await d.activateSpell(0, wave.uid)).ok);
  assert.ok(d.barrierActive('synchro'));
  assert.equal(dragon.negTurn, d.turn);
  assert.equal(syn.negTurn, d.turn);
  assert.equal(d.P(1).rulerNoDamageTurn, d.turn);
  assert.ok((await d.ignite(0, kaiju.uid, 'g:kaiju:offer')).ok);
  assert.ok(d.P(1).monsters.includes(kaiju) && d.P(1).gy.includes(dragon));
  assert.equal(verifyZones(d), total);
});

test('召唤响应可以发动障壁，双方分别宣言的封锁可同时存在', async () => {
  const { d, take, responses, choices, total } = game();
  const own = take(0, trap, 'st'), opp = take(1, trap, 'st');
  const normal = take(0, 'speed_warrior');
  choices[1] = 'synchro';
  responses[0] = responses[1] = trap;
  assert.equal(d.gResponses(1, { event: 'summon', card: normal }).filter(o => o.card === opp).length, 1);
  assert.ok((await d.normalSummon(0, normal.uid)).ok);
  assert.ok(d.barrierActive('fusion') && d.barrierActive('synchro'));
  assert.ok(d.P(0).gy.includes(own) && d.P(1).gy.includes(opp));
  assert.ok(d.P(0).monsters.includes(normal));
  await d.endTurn();
  assert.ok(!d.barrierActive('fusion') && !d.barrierActive('synchro'));
  for (const pl of d.players) for (const c of pl.extra) assert.equal(c.def, CARDS[c.id]);
  assert.equal(verifyZones(d), total);
});

test('星光大道能无效破坏，但同调封锁下星尘龙仍在额外卡组', async () => {
  const { d, take, activate, choices, total } = game();
  const road = take(0, 'starlight_road', 'st'), source = take(1, 'mst', 'st');
  source.faceUp = true;
  choices[0] = 'synchro';
  await activate(take(0, trap, 'st'));
  assert.ok(await d.destroyNegated(1, '破坏', source, 2));
  assert.ok(d.P(0).extra.some(x => x.id === 'stardust'));
  assert.ok(d.P(0).gy.includes(road) && d.P(1).gy.includes(source));
  assert.equal(d.allMonsters(0).length, 0);
  assert.equal(verifyZones(d), total);
});
