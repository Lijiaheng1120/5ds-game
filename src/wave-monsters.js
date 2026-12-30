(function (root) {
  'use strict';
  // 项目规则以本地卡号注册，保留 official 供图鉴对照。持续效果在读取时计算，
  // 不改动卡片定义或把按局状态放到共享对象中。
  const monster = (c) => c.def.kind === 'monster';
  const fish = (c) => ['水', '海龙', '鱼'].includes(c.def.race);
  const both = (d) => d.faceUpMonsters(0).concat(d.faceUpMonsters(1));
  const equipped = (d, c) => d.players.reduce((n, pl) => n + pl.st.filter((s) => s?.faceUp && s.equipTo === c).length, 0);
  const live = (d, c) => c.faceUp && c.negTurn !== d.turn && d.controllerOf(c) != null;
  const trigger = (on, acts, opt = {}) => ({ t: 'trig', on, acts: [].concat(acts), ...opt });
  const ignition = (act, opt) => trigger('ignite', act, opt);
  const action = (code, label) => ({ a: 'monsterAction', code, label });
  const draw = { a: 'draw', n: 1 };
  const burn = (n) => ({ a: 'burn', n });
  const heal = (n) => ({ a: 'heal', n });
  const once = { perCopy: true };
  const discard = { where: 'hand', cost: { discardSelf: true } };
  const noTribute = {
    16589042: (d, p) => d.P(p).hand.length === 1,
    32872833: (d, p) => d.faceUpMonsters(p).some((x) => d.level(x) === 8),
    18842395: (d, p) => d.allMonsters(d.opp(p)).length >= 2,
    32393580: (d, p) => d.faceUpMonsters(p).some((x) => x.def.attr === '水'),
  };
  const handSummon = {
    38007744: (d, p, o) => !d.allMonsters(p).length && !d.P(p).st.some(Boolean) && (d.allMonsters(o).length || d.P(o).st.some(Boolean)),
    8822710: (d, p, o) => d.allMonsters(o).length >= 2 && d.faceUpMonsters(o).some((m) => m.def.attr === '光'),
    24326617: (d, p, o) => d.P(o).st.filter(Boolean).length >= 2,
    6930746: (d, p, o) => d.faceUpMonsters(o).some((m) => d.atk(m) >= 2000),
    66362965: (d, p, o) => d.allMonsters(o).length - d.allMonsters(p).length >= 2,
    19680539: (d, p) => d.faceUpMonsters(p).some((m) => m.def.attr === '光' && m.def.mtype === 'normal'),
  };
  const auras = {
    67629977: ['光', '暗'], 7489323: ['地', '风'], 8201910: ['水', '火'],
    28470714: ['风', '地'], 68658728: ['火', '水'],
  };
  // [攻/守/攻守，动态增量]。原本数值为 ? 的卡在本地库里是 0。
  const scales = {
    30778711: ['atk', (d, p) => d.P(p).gy.filter(monster).length * 100],
    45871897: ['def', (d, p) => d.P(p).banished.filter((x) => x.def.race === '岩石').length * 700],
    51196174: ['atk', (d, p) => d.faceUpMonsters(p).reduce((s, x) => s + d.level(x), 0) * 300],
    23927545: ['atk', (d, p) => d.allMonsters(d.opp(p)).length * 100],
    54493213: ['both', (d) => d.players.reduce((s, pl) => s + pl.banished.filter(monster).length, 0) * 100],
    1434352: ['atk', (d, p) => d.P(p).gy.filter(monster).length * 300],
    50621530: ['atk', (d) => both(d).filter((x) => x.def.tuner || x.tunerTurn === d.turn).length * 500],
    36584821: ['both', (d, p) => d.P(p).banished.length * 400],
    42883273: ['atk', (d) => both(d).filter((x) => x.def.race === '植物').length * 100],
    52040216: ['both', (d) => both(d).filter((x) => x.def.harpieLady).length * 300],
    20394040: ['atk', (d, p) => d.faceUpMonsters(p).filter((x) => x.id === 'p40453765').length * 500],
    40453765: ['atk', (d, p) => d.faceUpMonsters(p).filter((x) => x.id === 'p20394040').length * 500],
    46700124: ['atk', (d) => both(d).filter((x) => x.def.race === '机械').length * 100],
    59563768: ['atk', (d, p) => d.faceUpMonsters(p).filter((x) => d.level(x) === 2).length * 400],
    46508640: ['atk', (d, p) => d.P(p).st.filter((x) => x?.faceUp && x.def.kind === 'spell' && x.def.sub === 'Continuous').length * 300],
    27408609: ['both', (d, p) => d.P(p).banished.length * 300],
    18891691: ['atk', (d, p, c) => both(d).filter((x) => x !== c && x.def.race === '机械').length * 500],
    47480070: ['atk', (d, p) => d.faceUpMonsters(p).filter((x) => x.def.arch === 'Amazoness').length * 100],
    38033121: ['atk', (d) => d.players.reduce((s, pl) => s + pl.gy.filter((x) => ['Dark Magician', 'Magician of Black Chaos'].includes(x.def.en)).length, 0) * 300],
    51838385: ['atk', (d, p) => d.handZero(p) && !d.P(p).st.some(Boolean) ? 1500 : 0],
    8078366: ['atk', (d, p, c) => d.faceUpMonsters(p).some((x) => x !== c && fish(x)) ? 800 : 0],
    46657337: ['both', (d, p) => d.P(p).hand.length * 300],
    70083723: ['atk', (d, p) => d.P(p).gy.filter((x) => x.def.arch === 'Naturia' && monster(x)).length * 200],
    9817927: ['atk', (d, p) => d.allMonsters(d.opp(p)).length * 500],
    29330706: ['atk', (d, p, c) => equipped(d, c) * 500],
    21340051: ['atk', (d, p) => d.allMonsters(d.opp(p)).length ? -1000 : 0],
    12953226: ['atk', (d, p) => -200 * d.allMonsters(d.opp(p)).length],
    42364374: ['both', (d, p, c, stat) => d.faceUpMonsters(p).some((x) => x !== c && x.def.race === '昆虫') ? 0 : 1000 - c.def[stat]],
  };
  const damageStep = {
    7019529: (vs, attacking) => attacking && vs.def.attr === '风' ? 1000 : 0,
    34257001: (_, attacking) => attacking ? 1200 : 0, 43791861: (_, attacking) => attacking ? 300 : 0,
    64751286: (vs) => vs.def.attr === '光' ? 1000 : 0,
    57482479: (vs) => vs.def.attr === '暗' ? 500 : 0,
    25771826: (vs) => vs.def.attr === '光' ? 200 : 0,
    52265835: (vs) => vs.def.attr === '光' ? 700 : 0,
    44729197: (_, attacking) => attacking ? 500 : -500,
    52319752: (_, attacking) => attacking ? 400 : -400,
  };
  function configure(C) {
    function card(pid, fx = [], extra = {}) {
      const c = C['p' + pid];
      if (!c || !['none', 'partial'].includes(c.impl)) return;
      const text = extra.text || c.official.replace(/^①：/, '').replace(/\n/g, ' ');
      Object.assign(c, { impl: 'custom', text, short: text, notes: [text], fx, pierce: false }, extra);
    }
    for (const group of [noTribute, scales, damageStep, auras]) for (const id of Object.keys(group)) card(id);
    const passive = (ids, t) => ids.forEach((id) => card(id, [{ t }]));
    passive([5901497, 12472242, 58861941, 21347810, 2792265, 59290628], 'direct');
    passive([26082229, 52571838, 53693416], 'safeSummon');
    passive([64892035], 'summonDelay');
    passive([3810071], 'noDmg');
    passive([50823978], 'doubleDirect');
    passive([64145892], 'halfBattle');
    passive([31812496], 'doubleCounter');
    passive([82035781], 'twice');
    passive([53890795, 38670435, 20939559], 'pastDefense');
    passive([49375719], 'pastStronger');
    passive([99050989], 'past1600');
    passive([28859794, 62476815, 20700531, 52077741, 23421244, 15951532, 9637706], 'protection');
    passive([52222372, 42463414, 45425051, 13220032], 'monsterAura');
    passive([61679541, 4041838, 61132951, 36629203, 22371016], 'beforeDamage');
    card(21417692, [], { attackCost: 1000 });
    card(11460577, [], { directBonus: 500 });
    if (C.p34257001) C.p34257001.directBonus = 1200;
    if (C.p9817927) C.p9817927.pierce = true;
    if (C.p52040216) C.p52040216.text = C.p52040216.short = '场上每有 1 只表侧「神鹰女郎」，自身攻击力和守备力上升 300。';
    for (const pid of [21340051, 12953226]) if (C['p' + pid]) C['p' + pid].fx = [trigger('summon', action('selfDestroy', '破坏自身'))];

    for (const [id, doubleFor] of Object.entries({
      25163248: { race: '机械' }, 23087070: { race: '植物' }, 15090429: { attr: '风' },
      17444133: { attr: '光' }, 41089128: { attr: '火' }, 44436472: { attr: '暗' },
    })) card(id, [], { doubleFor });
    for (const pid of Object.keys(handSummon)) card(pid, [ignition({ a: 'selfSS', def: +pid === 19680539 }, { where: 'hand', perCopy: true })]);
    card(14778250, [ignition({ a: 'selfSS' }, { where: 'hand', cost: { discard: 1 }, ...once })]);
    card(1586457, [ignition({ a: 'selfSS' }, { where: 'hand', cost: { discard: 1, f: { kind: 'monster', race: '机械' } }, ...once })]);
    card(93187568, [ignition({ a: 'selfSS' }, { where: 'hand', cost: { banishGY: { kind: 'spell' } }, ...once }), { t: 'direct' }, { t: 'noDmg' }]);
    card(93882364, [ignition({ a: 'ssFrom', locs: ['hand'], f: { arch: 'Genex' } }, { cost: { tributeSelf: true } })]);
    card(36262024, [ignition({ a: 'ssFrom', locs: ['hand'], f: { arch: 'Red-Eyes Black Dragon' } }, { cost: { sendSelf: true } })]);
    card(50032342, [ignition(draw, { cost: { discard: 1, f: { kind: 'monster', arch: 'Ice Barrier' } }, ...once })]);
    card(26701483, [ignition(action('banishGY', '除外对方墓地 1 张卡'), once)]);
    card(24508238, [ignition(action('banishGY', '除外对方墓地 1 张卡'), discard)], { text: '自己主要阶段，从手牌丢弃这张卡，除外对方墓地 1 张卡。' });
    card(31786629, [ignition(action('thunder', '检索最多 2 张雷龙'), { ...discard, perCopy: true })]);
    card(16229315, [ignition(action('extraGY', '从额外卡组送墓 1 张'), { cost: { lp: 3000 } })],
      { text: '每回合 1 次，支付 3000 LP，把额外卡组 1 张卡送去墓地。' });
    card(37168514, [trigger('summon', action('rocks', '己方岩石族等级变成 3 星'), { opt: true })]);
    card(44717069, [ignition(action('stars', '己方全部海星等级上升 1 星'), once)]);
    card(23168060, [ignition(action('level3', '本回合变成 3 星'), once)]);
    for (const [id, n] of [[18235577, -1], [45620686, 1]]) card(id, [ignition(action('level', '本回合使 1 只怪兽等级' + (n > 0 ? '上升' : '下降') + ' 1 星'), { ...discard, perCopy: true })], { levelChange: n });
    card(65195959, [ignition(action('levelPair', '最多 2 只怪兽等级上升 1 星'), once)]);
    card(20193924, [ignition({ a: 'destroy', what: 'card', faceDown: true }, once)], { cannotSpecial: true });
    card(45159319, [ignition({ a: 'selfFaceDown' }, once)]);
    card(2694423, [ignition({ a: 'selfFaceDown' }, once), trigger('flipSummon', { a: 'destroy', what: 'mon', side: 'opp' })]);
    card(41628550, [trigger('summonAny', action('position', '改变自身表示形式'), { opt: true }), { t: 'noBattleDestroy' }]);
    card(53927679, [trigger('summonAny', burn(1000), { opt: true, cost: { sendSelf: true }, alsoOn: 'flipSummon' })]);
    card(81962318, [trigger('summonAny', { a: 'mill', f: { race: '龙', lvMax: 3 } }, { opt: true })]);
    card(19182751, [trigger('normalEnd', { a: 'search', f: { kind: 'monster', race: '机械', tuner: true } }, { opt: true })]);
    card(6285791, [trigger('myEnd', action('selfReturn', '自身返回手牌'))]);
    card(57579381, [trigger('graveStandby', heal(200))]);
    card(52090844, [trigger('standby', burn(600))]);
    card(53530069, [trigger('standby', heal(1000))]);
    card(46128076, [trigger('standby', action('crowd', '对方每有 1 只怪兽，造成 300 伤害'))]);
    card(54749427, [trigger('oppStandby', action('oppDraw', '对方抽 1 张'))]);
    card(16268841, [trigger('released', heal(2000))]);
    card(34659866, [trigger('synMat', draw)]);
    card(58685438, [trigger('synMat', action('millOpp', '对方卡组上方 2 张送墓'))]);
    card(16751086, [trigger('died', action('millOpp', '对方卡组上方 3 张送墓'), { cause: 'destroy' })]);
    card(56840658, [trigger('leftFaceUp', draw, { opt: true })]);
    card(26185991, [trigger('died', { a: 'handSS', f: { race: '昆虫' } }, { opt: true, alsoOn: 'synMat' })]);
    card(57116033, [trigger('died', action('shield', '本回合不受战斗伤害'), { cause: 'destroy' })],
      { text: '被破坏送墓后，本回合己方不受战斗伤害。本作从本次伤害计算起生效。' });
    card(25206027, [trigger('allyDestroyed', { a: 'selfSS' }, { opt: true })]);
    card(43513897, [trigger('summonAny', action('constellar', '己方星圣攻击力上升 500'))]);
    card(28563545, [trigger('summon', { a: 'destroy', what: 'mon', f: { race: '龙' } }, { alsoOn: 'flipSummon' })]);
    card(55758589, [trigger('summon', action('blowSet', '破坏对方全部盖卡'), { alsoOn: 'flipSummon' })]);
    card(41978142, [trigger('summon', action('bounceST', '全部魔法陷阱返回手牌'))]);
    card(17597059, [trigger('summonAny', action('bounceSet', '全部盖卡返回手牌'), { alsoOn: 'flipSummon' })]);
    card(2158562, [trigger('summon', action('blowSpells', '破坏全部表侧魔法'))]);
    card(38757297, [trigger('summon', action('shuffleHand', '对方手牌洗回卡组并重抽'), { opt: true })]);

    // 反转时与主动反转召唤时是两个不同的触发点。
    for (const [id, code, label] of [
      [50074522, 'machines', '破坏全部表侧机械族'], [10389794, 'zero', '破坏原本攻击力或守备力为 0 的表侧怪兽'],
      [51371017, 'backrow', '对方每张魔陷造成 500 伤害'], [69579761, 'handBurn', '对方每张手牌造成 400 伤害'],
      [33508719, 'jar', '双方丢弃全部手牌并各抽 5 张'], [90147755, 'topBurn', '除外卡组顶 3 张并造成 800 伤害'],
      [7089711, 'bounce', '场上 1 只怪兽返回手牌'], [28357177, 'bounce3', '场上最多 3 只怪兽返回手牌'],
      [50122883, 'switch', '改变 1 只表侧怪兽的表示形式'], [65878864, 'break2', '破坏场上 2 只怪兽'],
    ]) card(id, [trigger('flip', action(code, label), { opt: id === 28357177 })]);
    for (const id of [13215230, 58268433]) card(id, [trigger('toDefense', { a: 'destroy', what: 'mon', side: 'opp' })],
      { text: '自己主要阶段主动从攻击表示改为守备表示时，破坏对方场上 1 只怪兽。' });
    for (const id of [12624008, 13846680, 50957346, 59235795]) card(id, [trigger('battleDied', action('element', '破坏不同属性的全部表侧怪兽'))]);
    card(12694768, [trigger('battleDied', [burn(500), { a: 'selfBurn', n: 500 }])]);
    card(10189126, [trigger('hit', draw)]);
    card(15150365, [trigger('hit', { a: 'oppDiscard' })]);
    card(6214884, [trigger('hit', { a: 'selfDiscard', n: 1 }, { opt: true })]);
    card(19012345, [trigger('hit', action('grow', '等级上升 1 星'))]);
    card(1371589, [trigger('hit', action('drain', '回复与战斗伤害等量的 LP'))]);
    card(43580269, [trigger('battleKill', action('gain', '自身攻击力上升 700'))]);
    for (const id of [68280530, 49771608]) card(id, [trigger('battleKill', action('feast', '按被战斗破坏的怪兽回复 LP'))]);
    card(51534754, [trigger('afterClash', action('ferry', '破坏战斗对手'))]);
    for (const id of [13945283, 54878498, 2671330, 45711266]) card(id, [trigger('afterClash', action('repel', '战斗对手返回手牌'))]);
    for (const id of [56921677, 21887179, 45688586, 57281778]) card(id, [trigger('afterClash', action('breakRival', '伤害计算后破坏战斗对手'))]);
    for (const id of [37043180, 7572887]) card(id, [trigger('afterClash', action('exilePair', '除外双方战斗怪兽'), { opt: id === 7572887 })]);
    card(69526976, [trigger('standby', action('grow', '等级上升 1 星'))]);
    card(68543408, [{ t: 'battleShield1' }, trigger('stardust', { a: 'selfRevive' }, { opt: true })]);
    card(50164989, [trigger('plantTuner', { a: 'selfRevive' }, { opt: true })]);
    card(34796454, [trigger('releasedEnd', { a: 'selfRevive' }, { opt: true })]);
    card(64379261, [trigger('rockSummon', { a: 'selfSS' }, { opt: true })]);
    card(26046205, [trigger('targeted', draw)]);
    card(63737050, [trigger('oppSpecial', action('forceExtra', '对方从额外卡组选 1 张送墓'))]);
    card(32679370, [trigger('ss', action('siblings', '从卡组特殊召唤同名卡'), { opt: true })]);
    card(22873798, [trigger('battleDied', action('siblings', '从卡组特殊召唤同名卡'), { opt: true })]);
    card(46384403, [trigger('died', action('siblings', '从卡组特殊召唤同名卡'), { opt: true, cause: 'effect' })]);
    card(52824910, [trigger('died', action('bounce', '场上 1 只怪兽返回手牌'), { cause: 'destroy' })]);
  }

  function install(Duel) {
    const D = Duel.prototype;
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map((k) => [k, D[k]]));
    D.gAtkBonus = function (c, stat) {
      let total = base.gAtkBonus.call(this, c, stat);
      if (!c.faceUp || !monster(c)) return total;
      const p = this.controllerOf(c), scale = scales[c.def.pid];
      if (p == null) return total;
      if (c.negTurn !== this.turn && scale && (scale[0] === stat || scale[0] === 'both')) total += scale[1](this, p, c, stat);
      // 全场光环也会作用于对手。自身效果无效的怪兽依然可以获得其他卡的加成。
      for (const side of this.players) for (const m of side.monsters) {
        if (!m?.faceUp || m.negTurn === this.turn) continue;
        const aura = auras[m.def.pid];
        if (aura && stat === 'atk') total += c.def.attr === aura[0] ? 500 : c.def.attr === aura[1] ? -400 : 0;
        if (side.idx !== p) continue;
        if (m.id === 'p45425051' && m.pos === 'def' && c.def.race === '植物') total += 500;
        if (stat !== 'atk') continue;
        if (m.id === 'p52222372' && c.def.arch === 'Genex') total += 400;
        if (m.id === 'p42463414' && fish(c)) total += 400;
        if (m.id === 'p13220032' && c.def.attr === '光') total += equipped(this, m) * 300;
      }
      return total;
    };
    D.effectImmune = function (c) {
      const p = this.controllerOf(c);
      if (c.def.sub === 'Equip' && c.faceUp && p != null && this.faceUpMonsters(p).some((x) => x.id === 'p29330706' && x.negTurn !== this.turn)) return true;
      return base.effectImmune.call(this, c);
    };
    D.gNoTribute = function (p, c) {
      if (noTribute[c.def.pid]?.(this, p)) return { t: 'noTrib' };
      return base.gNoTribute.call(this, p, c);
    };
    D.canAttack = function (p, c) {
      if (!base.canAttack.call(this, p, c)) return false;
      if (c.negTurn === this.turn) return true;
      if (c.def.attackCost && this.P(p).lp <= c.def.attackCost) return false;
      return !(this.gHas(c, 'summonDelay') && c.summonKind === 'normal' && c.summonTurn === this.turn);
    };
    D.attackTargets = function (p, c) {
      const opts = base.attackTargets.call(this, p, c);
      if (!opts.length || opts.includes('direct') || c.negTurn === this.turn) return opts;
      const enemies = this.allMonsters(this.opp(p));
      if ((this.gHas(c, 'pastDefense') && enemies.every((x) => x.pos === 'def')) ||
          (this.gHas(c, 'pastStronger') && enemies.some((x) => x.faceUp && this.atk(x) > this.atk(c))) ||
          (this.gHas(c, 'past1600') && enemies.some((x) => x.faceUp && this.atk(x) >= 1600))) opts.push('direct');
      return opts;
    };
    D.duelBonus = function (c, vs, attacking) {
      if (c.negTurn === this.turn) return 0;
      return damageStep[c.def.pid]?.(vs, attacking) || 0;
    };
    D.battleIndestructible = function (c, vs) {
      const p = this.controllerOf(c);
      if (c.def.arch === 'Amazoness' && p != null && this.faceUpMonsters(p).some((x) => x.id === 'p15951532' && x.negTurn !== this.turn)) return true;
      if (live(this, c)) {
        switch (c.id) {
          case 'p28859794': case 'p62476815': {
            const max = c.id === 'p28859794' ? 2 : c.pos === 'def' ? 1 : 0;
            if ((c.used.guard || 0) < max) {
              c.used.guard = (c.used.guard || 0) + 1;
              this.log(c.def.name + ' 防止战斗破坏 ' + c.used.guard + '/' + max);
              return true;
            }
            break;
          }
          case 'p20700531': case 'p52077741': case 'p70083723':
            if (this.atk(vs) + this.duelBonus(vs, c, this.current !== p) >= (c.id === 'p70083723' ? 2000 : 1900)) return true;
            break;
          case 'p23421244': if (this.handZero(p) && c.pos === 'atk') return true; break;
          case 'p69526976': if (this.level(vs) > 0 && this.level(vs) <= this.level(c)) return true; break;
          case 'p52824910': if (this.atk(vs) === this.atk(c)) return true; break;
        }
      }
      return base.battleIndestructible.call(this, c, vs);
    };
    D.hurt = async function (p, n, why) {
      if (n > 0 && !/^(战斗|贯通|反弹)$| 直接攻击$/.test(why) && this.faceUpMonsters(p).some((m) => m.id === 'p9637706' && m.negTurn !== this.turn)) {
        this.log('死亡袋熊使效果伤害变为 0');
        return 0;
      }
      return base.hurt.call(this, p, n, why);
    };
    D.beforeMonsterDamage = async function (a, t, wasDef) {
      for (const [src, other] of [[a, t], [t, a]]) {
        if (!this.gHas(src, 'beforeDamage')) continue;
        const light = other.def.attr === '光' && ['p36629203', 'p22371016'].includes(src.id);
        const defense = src === a && wasDef && ['p61679541', 'p4041838', 'p61132951'].includes(src.id);
        if (!light && !defense) continue;
        const p = this.controllerOf(src);
        if (src.id === 'p61132951' && !await this.yesNo(p, '伤害计算前破坏守备怪兽？')) continue;
        if (src.id === 'p22371016') {
          await this.effectFx(src, '除外对战的光属性怪兽');
          banish(this, other);
        } else await destroy(this, p, src, [other]);
        if (!this.zoneOf(other) || !this.zoneOf(src) || this.over()) return true;
      }
      return false;
    };
    D.attackTrapWindow = async function (p, a, t) {
      if (t?.faceUp && t.pos === 'atk' && t.id === 'p26046205') await this.gTrig(t, 'targeted');
      return base.attackTrapWindow.call(this, p, a, t);
    };
    D.gAfterBattle = async function (p, a, t, info) {
      await base.gAfterBattle.call(this, p, a, t, info);
      if (this.over() || !t) return;
      if (info.counter && this.zoneOf(t)) await this.gTrig(t, 'hit', { dealt: info.counter, opponent: a });
      if (info.aDestroyed && this.zoneOf(t)) await this.gTrig(t, 'battleKill', { killed: a, killedAtk: a.def.atk });
      for (const [c, other, dead, neg] of [[a, t, info.aDestroyed, info.negA], [t, a, info.tDestroyed, info.negT]]) {
        if (this.over() || neg || (!dead && !this.zoneOf(c))) continue;
        if (c.def.fx?.some((f) => f.on === 'afterClash')) await this.gTrig(c, 'afterClash', { other, dead, attacking: c === a });
      }
    };
    D.kill = async function (c, why, style) {
      const p = c && monster(c) ? this.controllerOf(c) : null;
      const out = await base.kill.call(this, c, why, style);
      if (p != null && style !== 'tribute' && !why?.includes('解放') && this.P(c.owner).gy.includes(c)) {
        for (const x of this.P(p).hand.slice()) if (x.id === 'p25206027') await this.gTrig(x, 'allyDestroyed');
      }
      return out;
    };
    D.gAfterSummon = async function (c, how) {
      const p = this.controllerOf(c);
      await base.gAfterSummon.call(this, c, how);
      if (p == null || this.over() || !this.zoneOf(c) || !c.faceUp) return;
      if (how === 'normal' || how === 'tribute') {
        if (c.def.tuner && c.def.race === '植物') for (const m of this.P(p).gy.slice()) {
          if (m.id === 'p50164989') await this.gTrig(m, 'plantTuner');
        }
        if (c.def.race === '岩石') for (const m of this.P(p).hand.slice()) {
          if (m.id === 'p64379261') await this.gTrig(m, 'rockSummon');
        }
      }
      if (how === 'special' || how === 'xyz' || how === 'ritual') await onSpecial(this, p);
    };
    D.gTrig = async function (c, on, ctx) {
      const ok = await base.gTrig.call(this, c, on, ctx);
      if (this.over()) return ok;
      if (on === 'synchro') {
        const p = this.controllerOf(c) ?? c.owner;
        if (c.id === 'stardust') for (const m of this.P(p).gy.slice()) {
          if (m.id === 'p68543408') await this.gTrig(m, 'stardust');
        }
        await onSpecial(this, p);
      }
      if (on === 'died' && ctx?.forSummon) {
        if (c.id === 'p16268841') await this.gTrig(c, 'released');
        if (c.id === 'p34796454') c.used.released = true;
      }
      if (c.id === 'p56840658' && (on === 'synMat' || (on === 'died' && ctx?.wasFaceUp))) await this.gTrig(c, 'leftFaceUp');
      return ok;
    };
    D.gStandby = async function (p) {
      await base.gStandby.call(this, p);
      for (const c of this.P(p).gy.slice()) if (c.id === 'p57579381') await this.gTrig(c, 'graveStandby');
      for (const c of this.faceUpMonsters(this.opp(p))) if (c.id === 'p54749427' && c.pos === 'def') await this.gTrig(c, 'oppStandby');
    };
    D.gWindow = async function (p, ctx) {
      const out = await base.gWindow.call(this, p, ctx);
      if (ctx.event === 'end' && !this.over()) {
        for (const c of this.faceUpMonsters(this.current)) {
          if (c.id === 'p6285791') await this.gTrig(c, 'myEnd');
          if (c.id === 'p19182751' && c.summonTurn === this.turn && c.summonKind === 'normal') await this.gTrig(c, 'normalEnd');
        }
        for (const c of this.P(this.current).gy.slice()) if (c.id === 'p34796454' && c.used.released) await this.gTrig(c, 'releasedEnd');
      }
      return out;
    };
    D.gActsText = function (acts) {
      return acts[0]?.a === 'monsterAction' ? acts[0].label : base.gActsText.call(this, acts);
    };
    D.gCanActs = function (p, acts, src, ctx) {
      if (src?.id === 'p53530069' && src.pos !== 'atk') return false;
      if (acts?.[0]?.a === 'selfSS' && handSummon[src.def.pid] && !handSummon[src.def.pid](this, p, this.opp(p))) return false;
      if (acts?.[0]?.a === 'monsterAction') return possible(this, p, src, acts[0].code, ctx);
      return base.gCanActs.call(this, p, acts, src, ctx);
    };
    D.gDoActs = async function (p, acts, src, ctx) {
      if (acts?.[0]?.a !== 'monsterAction') return base.gDoActs.call(this, p, acts, src, ctx);
      return resolve(this, p, src, acts[0].code, ctx);
    };
  }

  async function onSpecial(d, p) {
    for (const c of d.faceUpMonsters(d.opp(p))) if (c.id === 'p63737050') await d.gTrig(c, 'oppSpecial');
  }
  function banish(d, c) {
    const z = d.zoneOf(c), pl = d.P(c.owner);
    if (z) d.P(z.p)[z.area][z.i] = null;
    else if (!d.removeFrom(pl.gy, c)) return;
    d.resetCard(c);
    pl.banished.push(c);
    d.log(c.def.name + ' 被除外');
  }
  async function destroy(d, p, src, cards) {
    if (!cards.length || await d.destroyNegated(p, src.def.name, null, cards.filter((c) => d.controllerOf(c) !== p).length)) return;
    for (const c of cards) if (d.zoneOf(c) && !d.over()) await d.kill(c, '被「' + src.def.name + '」破坏');
  }
  const targets = {
    machines: (d) => both(d).filter((c) => c.def.race === '机械'),
    zero: (d) => both(d).filter((c) => !c.def.atk || !c.def.def),
    element: (d, p, src) => both(d).filter((c) => c.def.attr !== src.def.attr),
    blowSet: (d, p) => d.P(d.opp(p)).st.concat(d.allMonsters(d.opp(p))).filter((c) => c && !c.faceUp),
    blowSpells: (d) => d.players.flatMap((side) => side.st.filter((c) => c?.faceUp && c.def.kind === 'spell')),
    bounceST: (d) => d.players.flatMap((side) => side.st.filter(Boolean)),
    bounceSet: (d) => d.players.flatMap((side) => side.st.concat(side.monsters).filter((c) => c && !c.faceUp)),
    thunder: (d, p, src) => d.P(p).deck.filter((c) => c.id === src.id),
    banishGY: (d, p) => d.P(d.opp(p)).gy,
    extraGY: (d, p) => d.P(p).extra,
    forceExtra: (d, p) => d.P(d.opp(p)).extra,
    level: (d, p, src) => both(d).filter((m) => d.level(m) > 0 && d.level(m) + src.def.levelChange > 0 && d.level(m) + src.def.levelChange <= 12),
    levelPair: (d) => both(d).filter((m) => d.level(m) > 0 && d.level(m) < 12),
    switch: (d) => both(d),
  };
  const field = (d) => d.allMonsters(0).concat(d.allMonsters(1));
  function possible(d, p, src, code, ctx) {
    const o = d.opp(p);
    switch (code) {
      case 'break2': return field(d).length >= 2;
      case 'bounce': case 'bounce3': return field(d).length > 0;
      case 'topBurn': return d.P(p).deck.length >= 3;
      case 'siblings': return d.freeZone(p) >= 0 && targets.thunder(d, p, src).length > 0;
      case 'handBurn': return d.P(o).hand.length > 0;
      case 'crowd': return d.allMonsters(o).length > 0;
      case 'backrow': return d.P(o).st.some(Boolean);
      case 'blowSpells': return src.tributeSummoned && targets.blowSpells(d).length > 0;
      case 'drain': return !!ctx?.opponent;
      case 'feast': return !!ctx?.killed;
      case 'repel': return !!ctx?.other && d.zoneOf(ctx.other) && (!ctx.attacking || src.id === 'p2671330');
      case 'ferry': return !!ctx?.dead && !!d.zoneOf(ctx.other);
      case 'exilePair': return !!ctx?.other;
      case 'breakRival':
        if (!ctx?.other || !d.zoneOf(ctx.other)) return false;
        if (src.id === 'p21887179') return ['恶魔', '不死'].includes(ctx.other.def.race);
        if (src.id === 'p57281778') return ['战士', '魔法师'].includes(ctx.other.def.race);
        if (src.id === 'p45688586') return ctx.attacking && ctx.other.def.attr === '暗';
        return true;
      default: return !targets[code] || targets[code](d, p, src).length > 0;
    }
  }
  async function pick(d, p, src, list, min = 1, max = 1, kind = 'removal') {
    if (list.length < min) return [];
    const options = list.map((x) => {
      const hidden = !x.faceUp && d.controllerOf(x) === d.opp(p);
      return { value: x.uid, label: hidden ? '对方里侧卡' : x.def.name, card: hidden ? undefined : x };
    });
    const ids = await d.choose(p, { prompt: src.def.name + ' · 选择目标', options, min, max: Math.min(max, list.length), kind });
    const chosen = list.filter((c) => ids.includes(c.uid)).slice(0, max);
    return chosen.length < min ? [] : chosen;
  }
  async function resolve(d, p, src, code, ctx) {
    const pl = d.P(p), o = d.opp(p), op = d.P(o);
    const list = targets[code]?.(d, p, src) || [];
    switch (code) {
      case 'machines': case 'zero': case 'element': case 'blowSet': case 'blowSpells':
        return destroy(d, p, src, list);
      case 'break2': return destroy(d, p, src, await pick(d, p, src, field(d), 2, 2));
      case 'breakRival': case 'ferry': return destroy(d, p, src, [ctx.other]);
      case 'selfDestroy': return destroy(d, p, src, [src]);
      case 'selfReturn': return d.gBounce(src);
      case 'bounceST': case 'bounceSet':
        for (const x of list) if (d.zoneOf(x)) await d.gBounce(x);
        break;
      case 'bounce': case 'bounce3':
        for (const x of await pick(d, p, src, field(d), 1, code === 'bounce' ? 1 : 3)) await d.gBounce(x);
        break;
      case 'switch': case 'position': {
        const x = code === 'position' ? src : (await pick(d, p, src, list))[0];
        if (x && d.zoneOf(x)) x.pos = x.pos === 'def' ? 'atk' : 'def';
        break;
      }
      case 'shield': d.noDmgTurn = { p, turn: d.turn }; break;
      case 'gain': if (d.zoneOf(src)) src.atkMod += 700; break;
      case 'repel': {
        const n = d.level(ctx.other) * 100;
        await d.gBounce(ctx.other);
        if (src.id === 'p45711266' && d.zoneOf(src)) src.defMod += n;
        break;
      }
      case 'exilePair': banish(d, ctx.other); banish(d, src); break;
      case 'drain': return d.gDoActs(p, [heal(ctx.dealt)], src);
      case 'feast': return d.gDoActs(p, [heal(src.id === 'p68280530' ? ctx.killed.def.def : ctx.killed.def.level * 300)], src);
      case 'backrow': return d.hurt(o, op.st.filter(Boolean).length * 500, src.def.name);
      case 'crowd': return d.hurt(o, d.allMonsters(o).length * 300, src.def.name);
      case 'handBurn': return d.hurt(o, op.hand.length * 400, src.def.name);
      case 'topBurn':
        if (pl.deck.length >= 3) { pl.banished.push(...pl.deck.splice(0, 3)); await d.hurt(o, 800, src.def.name); }
        break;
      case 'jar':
        for (const side of d.players) side.gy.push(...side.hand.splice(0));
        d.draw(p, 5);
        if (!d.over()) d.draw(o, 5);
        break;
      case 'oppDraw': d.draw(o); break;
      case 'shuffleHand': {
        const n = op.hand.length;
        op.deck.push(...op.hand.splice(0)); d.shuffle(op.deck);
        if (n) d.draw(o, n);
        break;
      }
      case 'millOpp': op.gy.push(...op.deck.splice(0, src.id === 'p58685438' ? 2 : 3)); break;
      case 'thunder':
        for (const c of await pick(d, p, src, list, 1, 2, 'search')) if (d.removeFrom(pl.deck, c)) pl.hand.push(c);
        d.shuffle(pl.deck);
        break;
      case 'siblings': {
        const candidates = targets.thunder(d, p, src);
        const spaces = pl.monsters.filter((c) => !c).length;
        if (!spaces) break;
        const chosen = await pick(d, p, src, candidates, 1, spaces, 'revive');
        for (const c of chosen) {
          if (d.freeZone(p) < 0 || !d.removeFrom(pl.deck, c)) continue;
          d.place(p, c, 'atk', 'special');
        }
        d.shuffle(pl.deck);
        for (const c of chosen) if (d.zoneOf(c) && !d.over()) await d.summonFx(c, 'special');
        break;
      }
      case 'banishGY': {
        const [c] = await pick(d, p, src, list);
        if (c) banish(d, c);
        break;
      }
      case 'forceExtra': case 'extraGY': {
        const q = code === 'forceExtra' ? o : p;
        const [c] = await pick(d, q, src, list, 1, 1, 'discard');
        if (c && d.removeFrom(d.P(q).extra, c)) d.toGY(c, '从额外卡组送墓');
        break;
      }
      case 'constellar': for (const c of d.faceUpMonsters(p)) if (c.def.arch === 'Constellar') c.atkMod += 500; break;
      case 'level3': if (d.zoneOf(src)) src.used.levelOverride = 3; break;
      case 'grow': if (d.zoneOf(src)) src.lvSet = Math.min(12, (src.lvSet || src.def.level) + 1); break;
      case 'rocks': for (const c of d.faceUpMonsters(p)) if (c.def.race === '岩石') c.lvSet = 3; break;
      case 'stars': for (const c of d.faceUpMonsters(p)) if (c.id === src.id && d.level(c) < 12) c.lvSet = (c.lvSet || c.def.level) + 1; break;
      case 'level': case 'levelPair':
        for (const c of await pick(d, p, src, list, 1, code === 'level' ? 1 : 2, 'equip')) {
          if (code === 'level') c.used.levelDelta = (c.used.levelDelta || 0) + src.def.levelChange;
          else c.lvSet = (c.lvSet || c.def.level) + 1;
        }
        break;
      default: throw new Error('未知怪兽动作 ' + code);
    }
  }
  const api = { configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WaveMonsters = api;
})(this);
