(function (root) {
  'use strict';
  const rivals = typeof module !== 'undefined' && module.exports ? require('./gx-rivals') : root.GXRivals;
  const { fitsFusion } = typeof module !== 'undefined' && module.exports ? require('./theme-fusion') : root.ThemeFusion;
  const add = [26902560, 37630732, 94820406, 35809262, 61204971, 25366484, 22160245, 21947653,
    74157028, 1546123, 12652643, 5368615, 36256625, 71218746, ...rivals.add];
  const x2 = id => [id, id], x3 = id => [id, id, id];
  const poly = 'p24094653', sage = 'p26902560', dark = 'p94820406', bond = 'p37630732';
  const pot = 'p55144522', barrier = 'p83326048', turtle = 'p55063751', bolt = 'p12580477';
  const avian = 'p21844576', burst = 'p58932615', clay = 'p84327329', spark = 'p20721928', stratos = 'p40044918';
  const wing = 'p35809262', giant = 'p61204971', shining = 'p25366484', evil = 'p22160245', lightning = 'p21947653';
  const cyber = 'p70095154', twin = 'p74157028', end = 'p1546123';
  const golem = 'p83104731', wyvern = 'p17663375', frame = 'p1278431', ultimate = 'p12652643';
  const gyro = 'p18325492', steam = 'p44729197', drill = 'p71218746', submarine = 'p99861526';
  const steamGyro = 'p5368615', jumbo = 'p36256625';
  const decks = {
    flameWingman: {
      pilot: '游城十代', name: '火焰翼人', aliases: '游城十代 十代 元素英雄 羽翼侠 爆热女郎 火焰翼侠 闪光火焰翼侠 Jaden Yuki',
      ace: wing, skill: 'fusion_training',
      plan: '用大气人找缺少的英雄。羽毛人和爆炎女郎融合成火焰翼人，战斗破坏对手怪兽后追加伤害。再用火焰翼人和闪光人融合成闪耀光焰翼人。',
      main: [...x2(avian), ...x2(burst), ...x2(clay), ...x2(spark), ...x2(stratos), ...x3(poly), sage,
        ...x3(pot), 'p213326', 'p63035430', turtle, turtle, barrier, ...x2('p14558127')],
      extra: [wing, wing, giant, giant, shining, shining],
    },
    evilHero: {
      pilot: '霸王十代', name: '霸王邪恶英雄', aliases: '霸王十代 游城十代 邪心英雄 暗黑融合 地狱翼魔 闪电巨人 Evil HERO',
      ace: evil, skill: 'fusion_training',
      plan: '同一组英雄可以走两条路线。有暗黑结合时用羽毛人和爆炎女郎出炼狱之翼，或用闪光人和黏土人出闪电魔像。只有普通融合时可出火焰翼人或雷霆巨人。',
      main: [...x2(avian), ...x2(burst), ...x2(clay), ...x2(spark), ...x2(stratos), ...x3(dark), poly,
        ...x3(pot), 'p213326', turtle, turtle, barrier, barrier, ...x2('p14558127')],
      extra: [evil, evil, lightning, lightning, wing, giant],
    },
    cyberEnd: {
      pilot: '丸藤亮', name: '电子终极龙', aliases: '丸藤亮 地狱凯撒 凯撒亮 电子龙 电子双生龙 力量结合 Zane Truesdale',
      ace: end, skill: 'security',
      plan: '电子龙核在场上算作电子龙。用机械复制术叫出两只本体，三体融合出电子终极龙，或两体融合出能攻击两次的电子双头龙。力量焊接能翻倍攻击，结束阶段要承受伤害。',
      main: [...x3(cyber), ...x3('p23893227'), ...x2('p56364287'), 'p29975188', 'p60600126',
        ...x3('p63995093'), ...x3(bond), poly, ...x3(pot), bolt, turtle, turtle, barrier],
      extra: [end, end, twin, twin, twin],
    },
    ultimateGear: {
      pilot: '库洛诺斯', name: '古代机械究极巨人', aliases: '库洛诺斯 克洛诺斯 教授 古代的机械究极巨人 Ancient Gear Crowler',
      ace: ultimate, skill: 'kings_presence',
      plan: '用古代机械飞龙检索巨人。巨人加另外两只古代机械融合，究极巨人攻击时封锁魔陷并贯通守备。力量焊接可以把攻击力提升到 8800。',
      main: [...x3(golem), ...x3(wyvern), ...x3(frame), ...x2('p56094445'), ...x2('p44874522'),
        ...x3(bond), ...x2(poly), ...x3(pot), bolt, turtle, 'p14558127'],
      extra: [ultimate, ultimate, ultimate],
    },
    vehicroid: {
      pilot: '丸藤翔', name: '超级交通机人', aliases: '丸藤翔 交通工具 机人 钻头机人 潜艇机人 Syrus Truesdale Vehicroid',
      ace: jumbo, skill: 'fusion_training',
      plan: '蒸汽火车机人和旋翼机人能做两体融合。手里有钻头机人和潜艇机人时，留住蒸汽火车机人，三体融合出能贯通守备的巨型尖钻机。',
      main: [...x3(steam), ...x2(gyro), ...x2(drill), ...x2(submarine), ...x2(poly), ...x3(bond),
        ...x3(pot), bolt, turtle, turtle, ...x2('p14558127'), barrier, barrier],
      extra: [jumbo, jumbo, steamGyro, steamGyro],
    },
    ...rivals.decks,
  };
  const gxTargets = new Set(Object.values(decks).flatMap((d) => d.extra));

  // 只评估当前额外卡组里的 GX 目标。检索不改变局面，也不读取对方或预测牌序。
  function searchBonus(d, p, c) {
    if (!c?.def || (c.owner != null && c.owner !== p)) return 0;
    const monster = c.def.kind === 'monster';
    if (!monster && ![poly, sage, dark, bond].includes(c.id)) return 0;
    const pl = d.P(p);
    if (pl.redFusionTurn === d.turn || !pl.extra.some((x) => gxTargets.has(x.id))) return 0;
    const field = pl.monsters.filter(Boolean);
    if (field.includes(c) || pl.hand.includes(c)) return 0;
    const cards = field.concat(pl.hand.filter((x) => x.def.kind === 'monster'));
    const space = field.length < pl.monsters.length;
    const spells = pl.hand.concat(pl.st.filter((x) => x && !x.faceUp));
    const seen = new Set();
    let bonus = 0;
    for (const sc of pl.extra) {
      if (!gxTargets.has(sc.id) || seen.has(sc.id)) continue;
      seen.add(sc.id);
      const def = sc.def;
      const rules = def.fusionGroups || def.fusionMaterials.map((id) => ({ id }));
      if (monster && !rules.some((r) => fitsFusion(c.def, r))) continue;
      const matches = (x) => def.darkOnly ? x.id === dark : x.id === poly ||
        (x.id === bond && def.race === '机械') || (x.id === sage && pl.deck.some((m) => m.id === poly));
      const ready = spells.some(matches);
      if (monster ? !ready && !pl.deck.some(matches) : ready || !matches(c)) continue;

      // 2–3 格素材按实体分配。电子龙别名限表侧场上，满场时必须消耗场上一只。
      const used = [];
      function complete(i, room) {
        if (i === rules.length) return room;
        for (let j = 0; j < cards.length; j++) {
          const x = cards[j], onField = j < field.length;
          if (used.includes(x) || !fitsFusion(x.def, rules[i], onField && x.faceUp)) continue;
          used.push(x);
          const ok = complete(i + 1, room || onField);
          used.pop();
          if (ok) return true;
        }
        return false;
      }
      if (!monster) {
        if (complete(0, space)) return 2600;
        continue;
      }
      if (cards.length + 1 < rules.length || complete(0, space)) continue;
      cards.push(c);
      const fills = complete(0, space);
      cards.pop();
      if (!fills) continue;
      if (ready) return 2600;
      bonus = 1400; // 素材已齐，但对应魔法还在己方卡组中。
    }
    return bonus;
  }

  function configure(C) {
    const set = (id, short, fx = [], more = {}) => Object.assign(C[id], { impl: 'custom', short, text: short, notes: [], fx }, more);
    const spell = (id, short, a) => set(id, short, [{ t: 'act', acts: [a] }]);
    const fusion = (id, ids, text, fx = [], more = {}) => {
      const names = ids.map(i => C[i].name).join('＋');
      set(id, names + '。' + text, fx, { fusionMaterials: ids, cannotNormal: true, ...more });
    };
    const hero = { cannotSpecial: true };
    const destroy = (cost = false) => [{ t: 'trig', on: 'ignite', perCopy: true, cost: cost ? { discard: 1 } : null,
      acts: [{ a: 'destroy', side: 'opp', what: 'mon', faceUp: cost, thunderGiant: cost }] }];
    const burn = '战斗破坏怪兽送墓时，给予对方该怪兽原本攻击力数值的伤害。';
    spell(sage, '从卡组把 1 张「融合」加入手牌。', { a: 'search', f: { ids: [poly] } });
    spell(bond, '用手牌、场上的素材融合召唤机械族，攻击力上升原本攻击力数值。结束阶段自己受到同等伤害。', { a: 'fusion' });
    spell(dark, '从手牌、场上融合召唤恶魔族，本回合对手不能以该怪兽为效果对象。', { a: 'fusion' });
    fusion(wing, [avian, burst], burn, [], hero);
    fusion(shining, [wing, spark], '墓地每有 1 只元素英雄，攻击力上升 300。' + burn, [], hero);
    fusion(giant, [spark, clay], '每回合 1 次，丢弃 1 张手牌，破坏对方 1 只原本攻击力低于此卡攻击力的表侧怪兽。', destroy(true), hero);
    fusion(evil, [avian, burst], '仅限暗黑结合。贯通守备，战斗破坏怪兽送墓时，给予对方原本攻守中较高数值的伤害。',
      [{ t: 'pierce' }], { ...hero, darkOnly: true, pierce: true });
    fusion(lightning, [spark, clay], '仅限暗黑结合。每回合 1 次，可破坏对方 1 只怪兽。', destroy(), { ...hero, darkOnly: true });
    fusion(twin, [cyber, cyber], '同一战斗阶段可攻击两次。', [{ t: 'twice' }]);
    fusion(end, [cyber, cyber, cyber], '攻击守备怪兽时造成贯通伤害。', [{ t: 'pierce' }], { pierce: true });
    set(ultimate, '古代机械齿轮巨人＋2 只古代机械。攻击时封锁对手魔陷并造成贯通伤害。被破坏后可无视条件复活墓地 1 只古代机械齿轮巨人。',
      [{ t: 'pierce' }], { fusionMaterials: [golem, wyvern, frame], fusionGroups: [{ id: golem }, { arch: 'Ancient Gear' }, { arch: 'Ancient Gear' }],
        cannotNormal: true, cannotSpecial: true, pierce: true });
    fusion(steamGyro, [gyro, steam], '无额外效果。', [], { nonEffect: true });
    fusion(jumbo, [steam, drill, submarine], '攻击守备怪兽时造成贯通伤害。', [{ t: 'pierce' }], { pierce: true });
    set(drill, '攻击守备表示的怪兽时，在伤害计算前破坏该怪兽。');
    set(submarine, '可以直接攻击。直接攻击造成的战斗伤害为原本攻击力数值，之后可转为守备。', [{ t: 'direct' }, { t: 'fixedDirect' }]);
    rivals.configure(C);
  }
  function install(Duel) {
    const D = Duel.prototype;
    // 融合特训只从本局实际卡组取卡。同名额外怪兽、重复素材不产生重复按钮。
    D.trainingOptions = function (p) {
      const pl = this.P(p), options = [], seen = new Set();
      for (const card of pl.extra) {
        if (!gxTargets.has(card.id) || card.def.fusionGroups || seen.has(card.id)) continue;
        seen.add(card.id);
        const spell = pl.deck.find(x => x.id === (card.def.darkOnly ? dark : poly));
        if (!spell) continue;
        for (const id of new Set(card.def.fusionMaterials)) {
          const material = pl.deck.find(x => x.id === id);
          if (material) options.push({ card, material, spell, value: options.length,
            label: material.def.name + ' ＋ ' + spell.def.name });
        }
      }
      return options;
    };
    const { gAfterBattle, gTargets, atk, resolveBattle, attack, kill } = D;
    D.gTargets = function (p, act, src) {
      const list = gTargets.call(this, p, act, src);
      return act.thunderGiant ? list.filter(x => x.def.atk < this.atk(src)) : list;
    };
    D.atk = function (c, opts) {
      const value = atk.call(this, c, opts);
      if (c.id !== shining || c.negTurn === this.turn) return value;
      return value + 300 * this.P(this.controllerOf(c) ?? c.owner).gy.filter(x => x.def.arch === 'Elemental HERO' && x.def.kind === 'monster').length;
    };
    D.gAfterBattle = async function (p, a, t, info) {
      await gAfterBattle.call(this, p, a, t, info);
      for (const [card, victim, side, destroyed, neg] of [[a, t, p, info.tDestroyed, info.negA], [t, a, this.opp(p), info.aDestroyed, info.negT]]) {
        if (!destroyed || neg || this.over() || ![wing, shining, evil].includes(card.id)) continue;
        const n = card.id === evil ? Math.max(victim.def.atk, victim.def.def) : victim.def.atk;
        await this.hurt(this.opp(side), n, card.def.name);
      }
    };
    D.resolveBattle = async function (p, a, t, res) {
      if (a.id === drill && t.pos === 'def' && a.negTurn !== this.turn) {
        await this.kill(t, '被钻头机人破坏');
        if (!this.zoneOf(t)) return;
      }
      return resolveBattle.call(this, p, a, t, res);
    };
    D.attack = async function (p, uid, target) {
      const result = await attack.call(this, p, uid, target);
      if (result.ok && target === 'direct' && !this.over()) {
        const c = this.faceUpMonsters(p).find(x => x.uid === uid && x.id === submarine && x.negTurn !== this.turn);
        if (c && await this.yesNo(p, '潜艇机人转为守备表示？')) { c.pos = 'def'; this.changed(); }
      }
      return result;
    };
    D.kill = async function (c, why, style) {
      const owner = c?.id === ultimate && style !== 'tribute' && this.zoneOf(c) ? c.owner : null;
      const result = await kill.call(this, c, why, style);
      if (owner != null && this.freeZone(owner) >= 0 && !this.over()) {
        const pl = this.P(owner), x = pl.gy.find(m => m.id === golem);
        if (x && pl.gy.includes(c) && await this.yesNo(owner, '复活古代机械齿轮巨人？')) {
          this.removeFrom(pl.gy, x); this.place(owner, x, 'atk', 'special'); await this.summonFx(x, 'special');
        }
      }
      return result;
    };
    rivals.install(Duel);
  }
  const api = { add, decks, configure, install, searchBonus };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ThemeGXFusion = api;
})(globalThis);
