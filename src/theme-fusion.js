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
  function options(d, p, spell) {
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
      function select(chosen) {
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
      if (combos.length) result.push({ sc, combos, origin });
    }
    return result;
  }
  async function resolve(d, p, spell) {
    const pl = d.P(p);
    const choices = options(d, p, spell);
    if (!choices.length || d.over()) return;
    const index = choices.length === 1 ? 0 : await d.ask1(p, '选择融合怪兽',
      choices.map(({ sc }, value) => ({ value, card: sc, label: sc.def.name + ' · ATK ' + sc.def.atk })), false, { kind: 'fusion' });
    if (!choices[index]) return;
    const { sc, combos, origin } = choices[index];
    const i = combos.length === 1 ? 0 : await d.ask1(p, '选择「' + sc.def.name + '」的融合素材',
      combos.map((group, value) => ({ value, label: group.map(x => '【' + origin(x) + '】' + x.def.name).join(' ＋ ') })),
      false, { kind: 'fusionMaterials' });
    const mats = combos[i];
    if (!mats) return;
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
    await d.summonFx(sc, 'fusion');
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
  const api = { add, decks, configure, install, fitsFusion };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ThemeFusion = api;
})(globalThis);
