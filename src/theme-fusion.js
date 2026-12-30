(function (root) {
  'use strict';
  const add = [37818794, 11901678, 90660762, 6172122, 24094653];
  const red = 'p74677422', dragoon = 'p37818794', skull = 'p11901678', meteor = 'p90660762';
  const poly = 'p24094653', ref = 'p6172122', dm = 'p46986414';
  const decks = {
    redEyesFusion: {
      name: '真红眼龙骑兵', ace: dragoon, skill: 'security', aliases: '真红眼龙骑士 真红眼德拉古恩 红爹 武藤游戏 城之内',
      plan: '先用真红眼结合从卡组送墓黑魔导与真红眼黑龙，融合召唤龙骑兵。缺结合时用真红眼洞悉检索。保留手牌用于无效效果，发动结合的回合不能再通常召唤或特召其他怪兽。',
      main: [red, red, red, dm, dm, 'p70781052', 'p64271667', 'p66574418', 'p66574418', 'p88264978',
        ref, ref, ref, poly, poly, 'p92353449', 'p92353449', 'p55144522', 'p55144522', 'p12580477', 'mirror_force', 'p44397496'],
      extra: [dragoon, dragoon, skull, meteor],
    },
  };
  function configure(C) {
    for (const [id, first] of [[dragoon, dm], [skull, 'p70781052'], [meteor, 'p64271667']]) {
      const c = C[id];
      Object.assign(c, { impl: 'custom', fusionMaterials: [first, red], cannotNormal: true, short: c.text, fx: [], notes: [] });
    }
    C[skull].nonEffect = C[meteor].nonEffect = true;
    C[dragoon].name = '超魔导龙骑士－真红眼龙骑兵';
    for (const id of [poly, ref]) {
      const text = id === ref ? '从手牌、卡组或场上选素材，融合召唤指定真红眼黑龙的融合怪兽。卡名视为真红眼黑龙。每回合只能发动 1 张，发动的回合不能以其他方式通常召唤或特殊召唤。' : '从手牌或场上选择素材，融合召唤 1 只融合怪兽。';
      Object.assign(C[id], { impl: 'custom', short: text, text, notes: [], fx: [{ t: 'act', acts: [{ a: 'fusion' }] }] });
    }
  }
  const cyberAliases = ['p23893227', 'p56364287', 'p29975188', 'p1142880', 'p26439287', 'p59281922'];
  function fitsFusion(c, rule, onField = false) {
    if (c.kind !== 'monster') return false;
    if (rule.dragonEffectOrRed) return c.id === red || (c.race === '龙' && c.mtype !== 'normal' && !c.nonEffect);
    if (rule.id && c.id !== rule.id && !(rule.id === 'p70095154' && onField && cyberAliases.includes(c.id))) return false;
    return ['race', 'attr', 'arch', 'mtype'].every(k => !rule[k] || c[k] === rule[k]);
  }
  const dark = 'p94820406', bond = 'p37630732';
  function options(d, p, spell, inspect) {
    const pl = d.P(p), fromDeck = spell === ref;
    if (pl.redFusionTurn === d.turn || (fromDeck && pl.lastSummonTurn === d.turn)) return [];
    const field = d.allMonsters(p);
    const source = (fromDeck ? pl.deck : []).concat(pl.hand, field).filter(x => x.def.kind === 'monster');
    const origin = x => pl.deck.includes(x) ? '卡组' : pl.hand.includes(x) ? '手牌' : '场上' + (pl.monsters.indexOf(x) + 1);
    const result = [], checked = new Set(), space = d.freeZone(p) >= 0;
    for (const sc of pl.extra) {
      const def = sc.def, ids = def.fusionMaterials;
      if (def.mtype !== 'fusion' || !ids || checked.has(sc.id)) continue;
      checked.add(sc.id);
      if (fromDeck && !ids.includes(red)) continue;
      if (spell === dark ? def.race !== '恶魔' : def.darkOnly) continue;
      if (spell === bond && def.race !== '机械') continue;
      let rules = def.fusionGroups || ids.map(id => ({ id }));
      if (sc.id === dragoon && !fromDeck) rules = [{ id: dm }, { dragonEffectOrRed: true }];
      const combos = [], seen = new Set();
      let matched = 0;
      function select(chosen) {
        if (inspect) matched = Math.max(matched, chosen.length);
        if (chosen.length === rules.length) {
          if (!space && !chosen.some(x => field.includes(x))) return;
          const key = chosen.map(x => x.id + origin(x)).sort().join(',');
          if (!seen.has(key)) { seen.add(key); combos.push(chosen); }
          return;
        }
        const copies = new Set();
        for (const x of source) {
          if (chosen.includes(x)) continue;
          const slot = x.id + origin(x);
          if (copies.has(slot)) continue;
          copies.add(slot);
          const rule = rules[chosen.length], onField = field.includes(x) && x.faceUp;
          if ((rule.id === red && x.asRedEyes && onField) || fitsFusion(x.def, rule, onField)) select([...chosen, x]);
        }
      }
      select([]);
      if (inspect) inspect(sc, rules, matched, combos.length);
      if (combos.length) result.push({ sc, combos, origin });
    }
    return result;
  }
  // 用结算时的同一套素材匹配规则解释当前窗口。只返回我方额外目标和所需卡名。
  function guide(d, p, card, cards) {
    const pl = d.P(p), spell = card.id;
    if (![poly, ref, dark, bond].includes(spell) || (!pl.hand.includes(card) && !pl.st.includes(card))) return null;
    const lines = [];
    let reason = '';
    if (d.phase !== 'main' || d.current !== p) reason = '需要在我方主要阶段发动。';
    else if (d.barrierActive('fusion')) reason = '次元障壁正在封锁融合召唤，请等到下一回合。';
    else if (pl.redFusionTurn === d.turn) reason = '这回合已使用真红眼结合，不能再进行其他融合召唤。';
    else if (spell === ref && pl.lastSummonTurn === d.turn)
      reason = '本回合已经召唤过怪兽。下回合请在通常召唤或特殊召唤前发动真红眼结合。';
    else if (pl.hand.includes(card) && d.freeZone(p, 'st') < 0) reason = '没有空的魔法陷阱区。';
    if (reason) return { reason, lines };
    const label = r => r.id ? cards[r.id].name : r.dragonEffectOrRed ? '真红眼黑龙或龙族效果怪兽'
      : ({ 'Ancient Gear': '古代机械怪兽', 'Destiny HERO': '命运英雄怪兽', Ojama: '扰乱怪兽' })[r.arch] || '暗属性效果怪兽';
    options(d, p, spell, (sc, rules, matched, count) => {
      const missing = rules[matched];
      const state = count ? '可召唤' : missing ? '还需要「' + label(missing) + '」'
        : '没有空位，需要用场上怪兽作素材';
      lines.push({ target: sc.def.name, materials: rules.map(label), state, ready: count > 0 });
    });
    if (!lines.length) reason = '额外卡组中没有能用这张魔法召唤的融合怪兽。';
    else if (!lines.some(x => x.ready)) reason = lines[0].state;
    const source = spell === ref ? '可从我方手牌、场上和卡组选素材。' : '可从我方手牌和场上选素材。';
    return { reason, lines, source };
  }
  async function resolve(d, p, spell) {
    const choices = options(d, p, spell);
    if (!choices.length || d.over()) return;
    const index = choices.length === 1 ? 0 : await d.ask1(p, '选择融合怪兽',
      choices.map(({ sc }, value) => ({ value, card: sc, label: sc.def.name + ' · ATK ' + sc.def.atk })), false, { kind: 'fusion', fusionSpell: spell });
    if (!choices[index]) return;
    const { sc, combos, origin } = choices[index];
    const i = combos.length === 1 ? 0 : await d.ask1(p, '选择「' + sc.def.name + '」的融合素材',
      combos.map((group, value) => ({ value, label: group.map(x => '【' + origin(x) + '】' + x.def.name).join(' ＋ ') })),
      false, { kind: 'fusionMaterials', fusionCard: sc, groups: combos });
    const mats = combos[i];
    if (!mats) return;
    await completeFusion(d, p, spell, sc, mats);
  }
  // 实战与 AI 的独立副本共用同一结算。sc 和 mats 均来自各自对局的合法融合选项。
  async function completeFusion(d, p, spell, sc, mats) {
    const pl = d.P(p);
    const normals = mats.filter(x => x.def.mtype === 'normal').length;
    let shuffle = false;
    for (const x of mats) {
      if (d.removeFrom(pl.deck, x)) shuffle = true;
      else d.removeFrom(pl.hand, x);
      d.toGY(x, '作为融合素材送墓');
    }
    if (shuffle) d.shuffle(pl.deck);
    d.removeFrom(pl.extra, sc);
    if (!d.place(p, sc, 'atk', 'fusion')) { pl.extra.push(sc); return; }
    if (d.stats && !d.sim) d.stats[p].fusions.push(sc.id);
    sc.fusionNormals = normals;
    if (pl.trainingTurn === d.turn && pl.trainingTarget === sc.id) {
      pl.trainingTarget = null;
      sc.tempAtk += 1000;
      d.log('融合特训使「' + sc.def.name + '」本回合攻击力上升 1000');
    }
    if (spell === ref) sc.asRedEyes = true;
    if (spell === dark) sc.darkShield = d.turn;
    if (spell === bond) {
      sc.atkMod += sc.def.atk;
      pl.bondDamage = (pl.bondDamage || 0) + sc.def.atk;
    }
    d.log(pl.name + ' 用「' + mats.map(x => x.def.name).join('」和「') + '」融合召唤「' + sc.def.name + '」');
    await d.summonFx(sc, 'fusion', mats);
    for (const x of mats) if (pl.gy.includes(x)) await d.gTrig(x, 'fusionMat', { summon: sc });
  }
  function install(Duel) {
    const D = Duel.prototype;
    const { gCanActs, gDoActs, gActsText, chainRun, beginTurn } = D;
    D.fusionOptions = function (p, spell) { return options(this, p, spell); };
    D.gCanActs = function (p, acts, src, ctx) {
      if (acts?.[0]?.a === 'fusion') return options(this, p, src.id).length > 0;
      return gCanActs.call(this, p, acts, src, ctx);
    };
    D.gActsText = function (acts) {
      return acts?.[0]?.a === 'fusion' ? '融合召唤' : gActsText.call(this, acts);
    };
    D.gDoActs = async function (p, acts, src, ctx) {
      if (acts?.[0]?.a === 'fusion') return resolve(this, p, src.id);
      return gDoActs.call(this, p, acts, src, ctx);
    };
    D.chainRun = async function (link) {
      if (link.card?.id !== ref || link.kind !== 'spell') return chainRun.call(this, link);
      const pl = this.P(link.p);
      // 结算时仍需检查素材。只有发动被无效时才解除本回合的召唤限制。
      const run = link.resolve;
      link.resolve = async () => {
        pl.redFusionTurn = null;
        try { await run(); } finally { pl.redFusionTurn = this.turn; }
      };
      pl.redFusionTurn = this.turn;
      const result = await chainRun.call(this, link);
      if (link.negated) pl.redFusionTurn = null;
      return result;
    };
    D.beginTurn = async function (first) {
      const pl = this.P(this.current);
      if (!first && pl.bondDamage && !this.over()) {
        const n = pl.bondDamage;
        pl.bondDamage = 0;
        await this.hurt(this.current, n, '力量焊接');
      }
      return beginTurn.call(this, first);
    };
  }
  const api = { add, decks, configure, install, fitsFusion, completeFusion, guide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ThemeFusion = api;
})(globalThis);
