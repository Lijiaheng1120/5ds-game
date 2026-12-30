(function (root) {
  'use strict';
  const { isExtra } = typeof module !== 'undefined' && module.exports ? require('./cards') : root.YGOCards;
  const { completeFusion } = typeof module !== 'undefined' && module.exports ? require('./theme-fusion') : root.ThemeFusion;
  const { searchBonus } = typeof module !== 'undefined' && module.exports ? require('./theme-gx-fusion') : root.ThemeGXFusion;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // 隐藏信息：AI 推演时看不到对手的手牌、里侧卡和卡组顺序
  const UNKNOWN_TRAP = { id: 'unknown', kind: 'trap', name: '?', text: '', short: '' };
  const UNKNOWN_CARD = { id: 'unknown_card', kind: 'unknown', name: '?', text: '', short: '' };
  const UNKNOWN_MON = { id: 'unknown_m', kind: 'monster', mtype: 'normal', name: '?', level: 4, atk: 1000, def: 1500, attr: '?', race: '?', text: '', short: '' };
  const ACE = { ccapac_apu: 1200, infernity_doom: 800, hundred_eyes: 500, brionac: 400, stardust: 900, red_dragon: 900, junk_archer: 500, junk_gardna: 300, mist_wurm: 400, goyo: 500, exploder: 500, thought_ruler: 400, nitro_warrior: 300, junk_warrior: 200, catastor: 300 };

  function cardValue(d, c) {
    if (!c) return 0;
    if (c.def.kind !== 'monster') return 900;
    return (isExtra(c.def) ? 1500 : 0) + c.def.atk + (c.def.tuner ? 400 : 0);
  }
  // 被封印部件只在自己的手牌中有特殊价值。检索缺件，留下唯一副本。
  function sealValue(pl, c) {
    if (!c?.def.seal || pl.hand.some((x) => x !== c && x.id === c.id)) return 0;
    return 5000 + (c.def.seal === 1 ? 1000 : 0);
  }
  function handCostPick(d, p, opts, n) {
    const pl = d.P(p), remaining = opts.slice(), selected = [];
    let routes = [];
    for (const spell of pl.hand) {
      if (!spell.def.fx?.some(f => f.t === 'act' && f.acts?.some(a => a.a === 'fusion'))) continue;
      for (const { combos } of d.fusionOptions(p, spell.id)) {
        for (const mats of combos) routes.push([spell, ...mats]);
      }
    }
    // 每弃一张就删除受影响的路线，不能把两张互为替代的素材一起丢掉。
    const cost = ({ card: c }) => cardValue(d, c)
      + (routes.length && routes.every(r => r.includes(c)) ? 3500 : 0)
      + (c.id === 'p14558127' ? 2100 : 0) - (c.id === 'quillbolt' ? 600 : 0)
      - (c.def.mtype === 'normal' && d.tributesNeeded(p, c) > d.allMonsters(p).length ? 750 : 0)
      + (pl.hand.some(x => x !== c && x.id === c.id && !selected.includes(x.uid)) ? -400 : c.def.seal ? 5000 : 0);
    while (remaining.length && selected.length < n) {
      remaining.sort((a, b) => cost(a) - cost(b));
      const pick = remaining.shift();
      selected.push(pick.value);
      routes = routes.filter(r => !r.includes(pick.card));
    }
    return selected;
  }
  // 对候选复活目标逐一试算同调路线。只在临时的场地区域中摆放候选，
  // 沿用对局的素材限制和临时等级，不触发召唤、洗牌或任何真实选择。
  function summonValue(d, p, card) {
    const pl = d.P(p), slot = d.freeZone(p);
    let value = cardValue(d, card);
    if (slot < 0 || !d.faceUpMonsters(p).length || card.def.kind !== 'monster') return value;
    const view = Object.create(d), candidate = { ...card, faceUp: true, pos: 'atk', controller: p };
    view.players = d.players.slice();
    view.players[p] = { ...pl, monsters: pl.monsters.slice() };
    view.players[p].monsters[slot] = candidate;
    for (const sc of pl.extra) {
      if (sc.def.mtype !== 'synchro') continue;
      if (view.synchroCombos(p, sc).some((set) => set.includes(candidate))) {
        value = Math.max(value, sc.def.atk + (ACE[sc.id] || 0) + 600);
      }
    }
    return value;
  }
  // 选素材时优先保留已有的高价值怪兽，并计入送墓带来的抽卡/展开。
  function materialCost(d, mats) {
    return mats.reduce((s, x) => s + monValue(d, x) - (x.id === 'tuningware' || x.def.fx?.some((f) => f.on === 'synMat') ? 850 : 0), 0);
  }
  function fusionMaterialIndex(d, p, sc, groups) {
    const pl = d.P(p);
    // 同名素材先用卡组，再用手牌。场上有攻击机会的怪兽及无效效果更值得留下。
    const loss = x => {
      if (pl.deck.includes(x)) return 0;
      if (pl.hand.includes(x)) return 600 + cardValue(d, x) * 0.15;
      return 600 + monVal(d, x, true) * (x.faceUp && x.pos === 'atk' ? 1 : 0.6);
    };
    let best = 0, min = Infinity, tie = '';
    groups.forEach((group, i) => {
      let cost = group.reduce((n, x) => n + loss(x), 0);
      if (sc.id === 'p37818794') cost -= 2400 * group.filter(x => x.def.mtype === 'normal').length;
      // 等价组合按卡号比较，避免把手牌或卡组的排列顺序当作强度。
      const key = group.map(x => x.id).sort().join('/');
      if (cost < min || (cost === min && key < tie)) { best = i; min = cost; tie = key; }
    });
    return best;
  }
  // 双击、贯通、留场素材和力量焊接反伤互有取舍。只在两条路线同时可用时试打。
  async function cyberValue(d, p, spell, id) {
    const view = hiddenClone(d, p, 5);
    const option = view.fusionOptions(p, spell).find(x => x.sc.id === id);
    if (!option) return -Infinity;
    const { sc, combos } = option;
    const mats = combos[fusionMaterialIndex(view, p, sc, combos)];
    await completeFusion(view, p, spell, sc, mats);
    view.resolvingChain = false;
    const swings = await AI.greedyBattle(view, p);
    const pl = view.P(p);
    // 能立刻获胜时，优先少打几次、被拦下一击也不会被反伤击败的路线。
    if (view.winner === p) return 1e6 - 1000 * swings - (pl.bondDamage >= pl.lp ? 5000 : 0);
    if (pl.bondDamage && !view.over()) await view.hurt(p, pl.bondDamage, '力量焊接');
    return score(view, p);
  }
  function directDamage(d, a) {
    const power = d.gHas(a, 'fixedDirect') ? a.def.atk : d.atk(a, { battleBonus: a.negTurn === d.turn ? 0 : a.def.directBonus });
    return d.gHas(a, 'doubleDirect') ? 2 * power : power;
  }
  function canStopSpell(d, p) {
    const o = d.opp(p);
    return d.faceUpMonsters(o).some(m => m.negTurn !== d.turn && m.def.fx?.some((f, i) =>
      (f.t === 'dragoonCounter' && !m.used.dragoonCounter && d.P(o).hand.length > 0) ||
      (f.t === 'negate' && !f.hand && f.kinds.includes('spell') && !m.used['n' + i] &&
        (!f.cost?.discard || d.P(o).hand.length >= f.cost.discard))));
  }
  function synchroPriority(d, p, sc) {
    const o = d.opp(p), n = d.allMonsters(o).length + d.P(o).st.filter(Boolean).length;
    let value = sc.def.atk;
    if (sc.def.synRule === 'trishula') value += 750 * (Number(n > 0) + Number(d.P(o).gy.length > 0) + Number(d.P(o).hand.length > 0));
    if (['junk', 'raikiri', 'vermillion', 'darkEnd'].includes(sc.def.synRule)) value += 650 * Math.min(2, n);
    if (sc.id === 'p84815190' || sc.id === 'stardust') value += 450;
    return value;
  }
  function subsetSums(levels) {
    let sums = new Set([0]);
    for (const l of levels) { const n = new Set(sums); for (const s of sums) n.add(s + l); sums = n; }
    sums.delete(0);
    return sums;
  }
  function synchroPotential(d, p, tuner) {
    const pl = d.P(p);
    const nonTuners = d.faceUpMonsters(p).filter((x) => !x.def.tuner).map((x) => d.level(x));
    if (tuner.id === 'junk_synchron') {
      const g = pl.gy.filter((x) => x.def.kind === 'monster' && !isExtra(x.def) && d.level(x) <= 2);
      if (g.length && d.allMonsters(p).length < 2) nonTuners.push(Math.max(...g.map((x) => d.level(x))));
    }
    if (tuner.id === 'red_resonator') {
      const h = pl.hand.filter((x) => x !== tuner && x.def.kind === 'monster' && !isExtra(x.def) && d.level(x) <= 4 && !x.def.tuner);
      if (h.length) nonTuners.push(Math.max(...h.map((x) => d.level(x))));
    }
    const sums = subsetSums(nonTuners);
    let best = 0;
    for (const sc of pl.extra) {
      if (sc.def.mtype !== 'synchro') continue;
      if (sc.def.needTuner && sc.def.needTuner !== tuner.id) continue;
      if (sums.has(d.level(sc) - d.level(tuner))) best = Math.max(best, sc.def.atk);
    }
    return best;
  }
  function monValue(d, c) { return d.atk(c) + (isExtra(c.def) ? 800 : 0); }
  function boss(d, c) {
    return c.faceUp && (d.effectImmune(c) || d.gHas(c, 'dragoonCounter') || d.gHas(c, 'negate'));
  }
  // 异次元战士和高能锤头龙可用战斗后的非破坏效果换掉强敌。战斗伤害先结算。
  function canTrade(d, p, a, t) {
    if (a.negTurn === d.turn || !['p7572887', 'p37043180', 'p2671330'].includes(a.id) || !t.faceUp) return false;
    const loss = (t.pos === 'atk' ? d.atk(t) : d.defv(t)) - d.atk(a);
    return loss < d.P(p).lp && (boss(d, t) || isExtra(t.def) || d.atk(t) >= 2400);
  }
  function searchValue(d, p, c) {
    const pl = d.P(p);
    let v = cardValue(d, c) + sealValue(pl, c) + searchBonus(d, p, c);
    if (c.id === 'tide_circle' || c.id === 'tide_archon') {
      if (pl.hand.concat(pl.st).some(x => x?.id === c.id)) v -= 5000;
      else v += 2000;
    }
    if (d.turn <= 2 && ['p77538567', 'p77414722'].includes(c.id) && !pl.hand.concat(pl.st).some(x => x?.id === c.id)) v += 900;
    if (c.id === 'p83326048' && !pl.hand.concat(pl.st).some(x => x?.id === c.id)) v += 1200;
    if (c.id === 'p14558127' && !pl.hand.some(x => x.id === c.id) &&
        (pl.hand.some(x => x.def.tuner) || (d.turn === 1 && d.faceUpMonsters(p).length))) v += 2350;
    if (d.turn > 1 && d.faceUpMonsters(d.opp(p)).some(t => canTrade(d, p, c, t))) v += 2100;
    return v;
  }
  function barrierType(d, p, ctx) {
    if (ctx?.link?.p === d.opp(p) && ctx.link.acts?.some(x => x.a === 'fusion')) return 'fusion';
    if (ctx?.link?.p === d.opp(p) && ctx.link.acts?.some(x => x.a === 'ritual')) return 'ritual';
    const threat = ctx?.link?.card || ctx?.card || ctx?.attacker;
    if (threat?.faceUp && (isExtra(threat.def) || threat.def.mtype === 'ritual') && d.controllerOf(threat) === d.opp(p)) return threat.def.mtype;
    const targets = d.faceUpMonsters(d.opp(p)).filter(m => isExtra(m.def) && m.negTurn !== d.turn);
    return targets.sort((a, b) => monVal(d, b, false) - monVal(d, a, false))[0]?.def.mtype;
  }
  function oppBestAtk(d, p) {
    const ms = d.faceUpMonsters(d.opp(p));
    return ms.length ? Math.max(...ms.map((x) => d.atk(x))) : 0;
  }

  // ---------- 局面评估 ----------
  function lpVal(lp) { return lp - Math.max(0, 1500 - lp) * 0.6; }
  function monVal(d, c, mine) {
    if (!c.faceUp && !mine) return 1100;
    const atk = d.atk(c), df = d.defv(c);
    let v = c.pos === 'atk' ? atk : df * 0.6 + atk * 0.4;
    if (isExtra(c.def)) v += 350;
    if (c.faceUp && c.negTurn !== d.turn) {
      if (d.gHas(c, 'negate')) v += 650;
      if (d.gHas(c, 'dragoonCounter')) v += 1700;
      if (d.gHas(c, 'noBattleDestroy')) v += 400;
      if (d.gHas(c, 'twice')) v += Math.floor(atk * 0.6);
    }
    v += ACE[c.id] || 0;
    if (c.def.tuner) v += 150;
    return v + 300;
  }
  function score(d, p) {
    if (d.over()) return d.winner === p ? 1e6 - d.turn : -1e6 + d.turn;
    const o = d.opp(p), me = d.P(p), op = d.P(o);
    let s = lpVal(me.lp) - lpVal(op.lp);
    const myMons = d.allMonsters(p), opMons = d.allMonsters(o);
    for (const m of myMons) s += monVal(d, m, true);
    for (const m of opMons) s -= monVal(d, m, false);
    const infDeck = (pl) => pl.deck.concat(pl.gy, pl.monsters.filter(Boolean)).filter((x) => x.def.archetype === 'infernity').length >= 6;
    s += me.hand.length * (infDeck(me) ? AI.W.handInf : AI.W.hand) - op.hand.length * AI.W.hand;
    if (me.hand.some((x) => x.def.seal)) s += 1800 * new Set(me.hand.filter((x) => x.def.seal).map((x) => x.id)).size;
    if (infDeck(me) && me.hand.length === 0) s += AI.W.zero;
    s += me.st.filter((x) => x && !x.faceUp).length * 420 - op.st.filter((x) => x && !x.faceUp).length * 420;
    // 模拟时对手手牌均为未知卡，无法主动演出需要连锁的场面。手里的反击陷阱必须先盖一回合。
    for (const x of me.st) if (x && !x.faceUp && (x.def.sub === 'Counter' || x.id === 'p83326048')) s += 520;
    if (me.hand.some(x => x.id === 'p14558127')) s += 1100;
    for (const r of d.pendingReturn) s += r.card.owner === p ? 2400 : -2400;
    for (const r of d.tempBanish) s += r.card.owner === p ? 1800 : -1800;
    // 对手下回合的威胁
    const oppAtk = opMons.filter((m) => m.faceUp).map((m) => d.atk(m)).sort((a, b) => b - a);
    const best = oppAtk[0] || 0;
    if (!myMons.length) {
      const pot = oppAtk.reduce((a, b) => a + b, 0) + (opMons.some((m) => !m.faceUp) ? 1000 : 0);
      s -= pot * 0.55;
      if (pot >= me.lp) s -= 6000;
    } else {
      for (const m of myMons) {
        if (!m.faceUp) continue;
        if (m.pos === 'atk' && d.atk(m) < best) s -= (best - d.atk(m)) * 0.6 + monVal(d, m, true) * 0.35;
        else if (m.pos === 'def' && d.defv(m) < best) s -= monVal(d, m, true) * 0.25;
      }
    }
    // 自己下回合的进攻潜力
    const myAtk = myMons.filter((m) => m.faceUp).map((m) => d.atk(m));
    if (!opMons.length && myAtk.length) {
      const pot = myAtk.reduce((a, b) => a + b, 0);
      s += Math.min(pot, op.lp) * 0.3;
      if (pot >= op.lp) s += 2500;
    }
    return s;
  }

  function hiddenClone(d, p, seed) {
    const c = d.clone(seed);
    const o = c.opp(p), op = c.P(o);
    // 只保留隐藏区张数。把手牌清空会误触永火并让手牌破坏看似毫无价值。
    const unknown = (x) => ({ uid: x.uid, owner: o, id: UNKNOWN_CARD.id, def: UNKNOWN_CARD, used: {}, faceUp: false });
    op.hand = op.hand.map(unknown);
    op.deck = op.deck.map(unknown);
    op.extra = op.extra.map(unknown);
    op.st = op.st.map((x) => (x && !x.faceUp ? Object.assign({}, x, { id: 'unknown', def: UNKNOWN_TRAP }) : x));
    op.monsters = op.monsters.map((x) => (x && !x.faceUp ? Object.assign({}, x, { id: 'unknown_m', def: UNKNOWN_MON }) : x));
    c.shuffle(c.P(p).deck); c.shuffle(op.deck);
    c.controllers = [AI, AI];
    return c;
  }

  const AI = {
    delay: 0,
    level: 'hard',
    lookahead: true,
    W: { hand: 600, handInf: 480, zero: 600 },

    async choose(d, p, req) {
      const opts = req.options || [];
      if (!opts.length) return [];
      if (req.kind === 'yesno' || req.kind === 'fader') return [true];
      if (req.kind === 'offering') {
        const choice = opts.find((x) => x.card?.id === 'p58604027') || opts.find((x) => x.card?.def.seal > 1);
        return [(choice || opts[0]).value];
      }
      if (req.kind === 'fusion') {
        const end = opts.find(x => x.card.id === 'p1546123'), twin = opts.find(x => x.card.id === 'p74157028');
        const value = ({ card }) => card.def.atk + (card.id === 'p37818794' ? 4000 : 0);
        const best = opts.slice().sort((a, b) => value(b) - value(a))[0];
        if (req.fusionSpell && end && twin && best === end) {
          const one = await cyberValue(d, p, req.fusionSpell, end.card.id);
          const two = await cyberValue(d, p, req.fusionSpell, twin.card.id);
          return [(one > two ? end : twin).value];
        }
        return [best.value];
      }
      if (req.kind === 'fusionMaterials' && req.groups) {
        return [opts[fusionMaterialIndex(d, p, req.fusionCard, req.groups)].value];
      }
      if (req.kind === 'ritualMaterials' || req.kind === 'xyzMaterials') {
        const cost = ({ value }) => req.groups[value].reduce((n, m) =>
          n + (d.zoneOf(m) ? 600 + d.atk(m) : 600) - (m.id === 'tide_pearl' && req.kind === 'ritualMaterials' ? 600 : 0), 0);
        return [opts.slice().sort((x, y) => cost(x) - cost(y))[0].value];
      }
      if (req.kind === 'xyz') {
        const attack = d.allMonsters(d.opp(p)).length || d.P(d.opp(p)).st.some(Boolean);
        return [(opts.find(o => o.card.id === (attack ? 'star_eclipse' : 'star_compass')) || opts[0]).value];
      }
      if (req.kind === 'fusionTraining') {
        // 只把两张候选临时移入自己的手牌，按实际融合入口检查场地、素材和魔法限制。
        const pl = d.P(p), view = Object.create(d);
        view.players = d.players.slice();
        const scores = opts.map(({ card, material, spell }) => {
          const hand = pl.hand.concat(material, spell);
          view.players[p] = { ...pl, hand, deck: pl.deck.filter(c => c !== material && c !== spell) };
          const ready = view.fusionOptions(p, spell.id).some(x => x.sc.id === card.id);
          const duplicate = pl.hand.some(x => x.id === material.id);
          return (ready ? 10000 : 0) + card.def.atk + (duplicate ? 0 : 500);
        });
        return [opts[scores.indexOf(Math.max(...scores))].value];
      }
      if ((req.kind === 'discard' || req.kind === 'discardN') && opts.every(x => d.P(p).hand.includes(x.card))) {
        const n = req.kind === 'discardN' ? req.max : req.min || 1;
        return handCostPick(d, p, opts, n);
      }
      if (req.kind === 'discardN') return opts.slice(0, req.max).map((o) => o.value);
      if (req.kind === 'chainResp') return AI.chainPick(d, p, req);
      if (req.kind === 'barrier') return [barrierType(d, p, req.ctx) || opts[0].value];
      if (req.kind === 'kaijuTribute') {
        const value = ({ card }) => card?.faceUp ? monValue(d, card) + (boss(d, card) ? 3000 : 0) : 0;
        return [opts.slice().sort((a, b) => value(b) - value(a))[0].value];
      }
      if (req.kind === 'summonTrap') {
        const trap = d.effectImmune(req.target) ? opts.find(o => o.card?.def.fx?.some(f => f.t === 'onSummon' && f.bounce)) : opts[0];
        return trap && (d.atk(req.target) >= 1500 || isExtra(req.target.def)) ? [trap.value] : [];
      }
      if (req.kind === 'equip') {
        const mine = opts.filter((o) => o.card && d.controllerOf(o.card) === p).sort((x, y) => d.atk(y.card) - d.atk(x.card));
        return [(mine[0] || opts[0]).value];
      }
      if (req.kind === 'search' || req.kind === 'revive') {
        const wc = opts.filter((o) => o.card);
        const scores = new Map(wc.map((x) => [x, req.kind === 'revive' ? summonValue(d, p, x.card) : searchValue(d, p, x.card)]));
        wc.sort((x, y) => scores.get(y) - scores.get(x));
        return wc.length ? wc.slice(0, req.max || 1).map((x) => x.value) : (req.optional ? [] : [opts[0].value]);
      }
      if (req.kind === 'attackTrap') {
        const a = req.attacker;
        const av = d.atk(a);
        const mine = d.allMonsters(p);
        const direct = !mine.length || d.gHas(a, 'direct') || (a.def.earthbound && a.negTurn !== d.turn);
        const lethal = direct && directDamage(d, a) >= d.P(p).lp;
        const threat = lethal || (!mine.length ? av >= 800 : av >= 1500 || mine.some((m) => m.faceUp && (m.pos === 'atk' ? d.atk(m) : d.defv(m)) < av));
        if (!threat) return [];
        const oppAtkCount = d.allMonsters(d.opp(p)).filter((m) => m.faceUp && m.pos === 'atk').length;
        const pref = d.effectImmune(a) ? ['threatening_roar', 'scrap_iron', 'defense_draw', 'mirror_force']
          : oppAtkCount >= 2 ? ['mirror_force', 'sakuretsu', 'threatening_roar', 'scrap_iron', 'defense_draw'] : ['sakuretsu', 'mirror_force', 'threatening_roar', 'scrap_iron', 'defense_draw'];
        for (const id of pref) {
          if (id === 'mirror_force' && d.effectImmune(a) && !d.faceUpMonsters(d.opp(p)).some(m => m.pos === 'atk' && !d.effectImmune(m))) continue;
          const o = opts.find((x) => x.card && x.card.id === id);
          if (o) return [o.value];
        }
        const g = opts.find((x) => x.card && x.card.def.pool);
        return g ? [g.value] : [];
      }
      const withCard = opts.filter((o) => o.card);
      if (req.kind === 'tribute' || req.kind === 'discard') {
        const cost = (x) => cardValue(d, x.card) + (req.kind === 'discard' ? sealValue(d.P(p), x.card) : 0)
          + (x.card.id === 'p14558127' ? 2100 : 0)
          - (x.card.id === 'quillbolt' ? 600 : 0);
        const sorted = withCard.slice().sort((x, y) => cost(x) - cost(y));
        return sorted.slice(0, req.min || 1).map((o) => o.value);
      }
      if (req.kind === 'mst') {
        const o = opts.find((x) => { const c = d.players.flatMap((pl) => pl.st).find((s) => s && s.uid === x.value); return c && c.owner !== p && !c.faceUp; })
          || opts.find((x) => { const c = d.players.flatMap((pl) => pl.st).find((s) => s && s.uid === x.value); return c && c.owner !== p; });
        return [(o || opts[0]).value];
      }
      if (req.kind === 'bounce') {
        const all = d.players.flatMap((pl) => pl.monsters.concat(pl.st)).filter(Boolean);
        const val = (uid) => { const c = all.find((x) => x.uid === uid); return c?.faceUp ? (c.def.kind === 'monster' ? cardValue(d, c) : 1000) : 1000; };
        return opts.map((o) => o.value).sort((a, b) => val(b) - val(a)).slice(0, req.max || 3);
      }
      if (req.kind === 'removal' || req.kind === 'gardna') {
        const all = d.players.flatMap((pl) => pl.monsters.concat(pl.st)).filter(Boolean);
        const val = (uid) => { const c = all.find((x) => x.uid === uid); if (!c) return 0;
          if (d.controllerOf(c) === p) return -1e5 + (c.def.kind === 'monster' ? -cardValue(d, c) : 0);
          if (!c.faceUp) return 1000;
          if (c.def.kind !== 'monster') return c.faceUp ? 700 : 1000;
          return req.kind === 'gardna' ? (c.pos === 'atk' ? d.atk(c) : -d.defv(c)) : cardValue(d, c); };
        const choices = opts.map((o) => o.value).sort((a, b) => val(b) - val(a));
        const want = Math.max(req.min || 0, choices.filter((uid) => val(uid) >= 0).length);
        return choices.slice(0, Math.min(req.max || 1, want));
      }
      if (withCard.length) {
        const best = withCard.slice().sort((x, y) => (d.level(y.card) * 1000 + (y.card.def.atk || 0)) - (d.level(x.card) * 1000 + (x.card.def.atk || 0)));
        if (req.kind === 'reborn') best.sort((x, y) => cardValue(d, y.card) - cardValue(d, x.card));
        return [best[0].value];
      }
      return [opts[0].value];
    },

    // ---------- 连锁 / 响应窗口 ----------
    linkThreat(d, p, lk) {
      if (!lk || lk.p === p) return 0;
      // 只用已公开的发动卡估值，不查看对方额外卡组或融合素材。
      if (lk.acts?.some(a => a.a === 'fusion')) return ['p6172122', 'p37630732'].includes(lk.card?.id) ? 3400 : 1900;
      if (lk.acts?.some(a => a.a === 'ritual')) return 2400;
      if (lk.acts?.some(a => a.a === 'darkRuler')) return d.faceUpMonsters(p).some(m => boss(d, m)) ? 2600 : 800;
      if (lk.acts?.some(a => a.a === 'barrier')) return 2100;
      const HARM = { destroy: 1000, destroyAll: 1600, bounce: 800, banish: 1000, steal: 1200, negateMon: 600, faceDown: 500, weaken: 400, halve: 500,
        burn: 500, flipPos: 300, negateLink: 1200, killAttacker: 1000, killAllAtk: 1600, killAllOpp: 1800 };
      const GAIN = { ssFrom: 600, deckSS: 600, revive: 700, handSS: 500, search: 400, salvage: 300, draw: 400, selfSS: 500, pumpAll: 400, pump: 300 };
      if (lk.acts && lk.acts.length) return lk.acts.reduce((s, a) => s + (a.a === 'draw' ? 450 * (a.n || 1) : (HARM[a.a] || GAIN[a.a] || 150)), 0);
      const C = { fissure: 1000, monster_reborn: 800, mst: 900, mirror_force: 1800, sakuretsu: 1000, threatening_roar: 700, starlight_road: 1500,
        rush_recklessly: 500, double_summon: 400, tuning: 300, into_the_void: 300, infernity_launcher: 500 };
      return C[lk.card && lk.card.id] || (lk.kind === 'monster' ? 600 : 300);
    },
    respValue(d, p, op, ctx) {
      const o = d.opp(p), ev = ctx.event;
      if (op.card?.id === 'p83326048') {
        const type = barrierType(d, p, ctx);
        if (!type || d.barrierActive(type)) return -1;
        if (ctx.link?.p === o && ctx.link.acts?.some(x => x.a === 'fusion' || x.a === 'ritual')) return 3800;
        if (ctx.link?.p === o && ctx.link.card?.def.mtype === type) return 1400;
        if (ev === 'summon' && ctx.card?.def.mtype === type && boss(d, ctx.card)) return 900;
        return ev === 'attack' && ctx.attacker?.def.mtype === type ? 500 : -1;
      }
      if (op.ash) {
        if (ctx.link?.p !== o) return -1;
        if (ctx.link.card?.id === 'p6172122') return 3600;
        return Math.max(250, AI.linkThreat(d, p, ctx.link) - 250);
      }
      if (op.type === 'negate') {
        let v = AI.linkThreat(d, p, ctx.link) - 300;
        // 让对方抽一张的反击陷阱应留给关键魔法，避免浪费在普通检索上。
        if (op.card?.id === 'p77538567') v -= 500;
        if (op.f.cost && op.f.cost.lp) v -= op.f.cost.lp / 3;
        if (op.f.cost && op.f.cost.halfLP) v -= d.P(p).lp / 4;
        if (op.f.cost && (op.f.cost.discard || op.f.cost.discardSelf)) v -= 200;
        return v;
      }
      if (op.type === 'handAtk') {
        const a = ctx.attacker, atk = ctx.target ? d.atk(a) : directDamage(d, a);
        if (!ctx.target) return atk >= 1200 || atk >= d.P(p).lp ? atk : -1;
        const tv = ctx.target.pos === 'atk' ? d.atk(ctx.target) : d.defv(ctx.target);
        return atk > tv ? cardValue(d, ctx.target) / 2 + (ctx.target.pos === 'atk' ? atk - tv : 0) : -1;
      }
      const acts = op.f.acts, card = op.card;
      if (!AI.actsGood(d, p, acts, card)) return -1;
      let v = 0;
      const oppHas = d.allMonsters(o).length > 0 || d.P(o).st.some(Boolean);
      for (const a of acts) {
        if (['destroy', 'bounce', 'banish', 'negateMon', 'faceDown', 'halve', 'weaken', 'steal', 'flipPos'].includes(a.a)) v += oppHas ? 700 : 0;
        else if (a.a === 'destroyAll') v += 1200;
        else if (['draw', 'search', 'salvage', 'heal', 'burn', 'millTop', 'mill'].includes(a.a)) v += ev === 'end' ? 400 : 0;
        else if (['ssFrom', 'deckSS', 'revive', 'handSS', 'selfSS'].includes(a.a)) v += ev === 'end' || ev === 'battle' ? 500 : 0;
        else if (a.a === 'pump' || a.a === 'pumpAll') v += ev === 'attack' && ctx.target && d.controllerOf(ctx.target) === p ? 500 : 0;
        else v += ev === 'end' ? 150 : 0;
      }
      // 打攻击的窗口里，破坏攻击怪兽最划算；被连锁威胁时「用掉总比被炸掉好」
      if (ev === 'attack' && v > 0) v += 300;
      if (ev === 'chain' && ctx.link && ctx.link.p === o && AI.linkThreat(d, p, ctx.link) >= 800 && card.def.kind !== 'monster') v += 200;
      return v - 100;
    },
    chainPick(d, p, req) {
      let best = null, bv = 0;
      req.opts.forEach((op, i) => { const v = AI.respValue(d, p, op, req.ctx); if (v > bv) { bv = v; best = i; } });
      return best == null ? [] : [best];
    },

    // 通用卡：判断发动是否划算（避免炸自己的场）
    actsGood(d, p, acts, src) {
      const o = d.opp(p);
      for (const a of acts) {
        if (a.a === 'destroyAll') {
          const mine = d.allMonsters(p).length + (a.what !== 'mon' ? d.P(p).st.filter((x) => x && x !== src).length : 0);
          const theirs = d.allMonsters(o).filter(m => !m.faceUp || !d.effectImmune(m)).length + (a.what !== 'mon' ? d.P(o).st.filter(Boolean).length : 0);
          if (a.who === 'opp' && !theirs) return false;
          if (a.who === 'all' && mine >= theirs) return false;
        }
        if ((a.a === 'destroy' || a.a === 'bounce' || a.a === 'weaken' || a.a === 'flipPos') && a.side !== 'me') {
          const t = d.gTargets(p, a, src) || [];
          if (!t.some((x) => d.controllerOf(x) === o)) return false;
        }
      }
      return true;
    },
    poolSpellGood(d, p, c) {
      if (c.id === 'p54693926') return d.faceUpMonsters(d.opp(p)).some(m => boss(d, m) || d.gHas(m, 'noBattleDestroy'));
      const f = (c.def.fx || []).find((x) => x.t === 'act');
      if (f) return AI.actsGood(d, p, f.acts, c);
      const e = (c.def.fx || []).find((x) => x.t === 'equip');
      if (e) return true;
      return (c.def.fx || []).some((x) => x.t === 'aura' && d.allMonsters(p).some((m) => m.faceUp && d.gMatch(m, x.f)) === (x.atk > 0));
    },
    poolIgniteGood(d, p, ig) {
      if (ig.card.id === 'p83326048') return false;
      if (ig.key === 'g:kaiju:self') return true;
      if (ig.key === 'g:kaiju:offer') return d.kaijuTributes(p).some(m => m.faceUp && (boss(d, m) || d.atk(m) > ig.card.def.atk));
      if (ig.key === 'g:handSS') return true;
      const c = ig.card;
      if (ig.key.startsWith('g:tuner:')) return true;
      if (ig.key === 'g:synchro') {
        const o = d.opp(p);
        if (c.def.synRule === 'strike') return d.allMonsters(p).every((m) => d.level(m) * 200 >= d.P(o).lp);
        if (['hot', 'scarlight'].includes(c.def.synRule)) return oppBestAtk(d, p) > 0 && d.faceUpMonsters(p).length <= d.faceUpMonsters(o).length + 1;
        if (c.def.synRule === 'vermillion') return d.allMonsters(o).length > 0 || d.P(o).st.some(Boolean);
        return true;
      }
      if (ig.key !== 'g:trap' && !ig.key.startsWith('g:ign:')) return false;
      if (ig.key === 'g:trap') { const f = c.def.fx.find((x) => x.t === 'act'); return AI.actsGood(d, p, f.acts, c); }
      const f = c.def.fx[+ig.key.slice(6)];
      if (f.cost && f.cost.tributeSelf && monValue(d, c) > 1500) return false;
      return AI.actsGood(d, p, f.acts, c);
    },

    async step(d, fn) { const r = await fn(); if (AI.delay && !d.sim) await wait(AI.delay); return r; },

    // ---------- 贪心策略（普通难度 / 推演用） ----------
    // 若已有不怕怪兽反制的突破手段，在抽卡或清场魔法前使用。双手段时优先解放，保留战斗伤害。
    openingAnswer(d, p) {
      const hand = d.P(p).hand;
      if (hand.some(c => c.id === 'p55063751')) {
        const ig = d.ignitions(p).find(x => x.key === 'g:kaiju:offer' && AI.poolIgniteGood(d, p, x));
        if (ig) return { t: 'hand', key: 'ig:' + ig.key, uid: ig.card.uid };
      }
      const ruler = hand.find(c => c.id === 'p54693926' && AI.poolSpellGood(d, p, c) && d.canActivateSpell(p, c));
      if (ruler) return { t: 'hand', key: 'activate', uid: ruler.uid };
      // 只试探场上尚未使用的公开无效效果。没有关键后手时，不白送一张抽卡魔法。
      if (canStopSpell(d, p)) {
        const ready = types => hand.find(c => c.def.kind === 'spell' && c.def.fx?.some(f =>
          f.t === 'act' && !f.cost && f.acts.some(a => types.includes(a.a))) && d.canActivateSpell(p, c) && AI.poolSpellGood(d, p, c));
        const bait = ready(['fusion', 'destroyAll']) && ready(['draw', 'search']);
        if (bait) return { t: 'hand', key: 'activate', uid: bait.uid, bait: true };
      }
    },
    async greedyMain(d, p) {
      const pl = d.P(p);
      for (let guard = 0; guard < 30 && !d.over() && d.phase === 'main'; guard++) {
        let acted = false;
        const hand = pl.hand.slice();
        const answer = AI.openingAnswer(d, p);
        if (answer) { await AI.step(d, () => AI.apply(d, p, answer)); continue; }
        if (d.canUseSkill(p)) {
          const hasTuner = hand.some((c) => c.def.tuner) || d.faceUpMonsters(p).some((c) => c.def.tuner);
          const ob0 = oppBestAtk(d, p);
          const kingsUseful = pl.skill === 'kings_presence' && d.allMonsters(p).length === 0
            && hand.some((c) => c.def.kind === 'monster' && d.level(c) >= 5 && c.def.atk >= ob0);
          const voidUseful = pl.skill === 'infernity_soul' && pl.hand.length <= 3 && pl.gy.some((x) => x.def.archetype === 'infernity' && x.def.kind === 'monster');
          if ((pl.skill === 'gather_stars' && !hasTuner) || kingsUseful || voidUseful || ['black_wind', 'rose_bloom', 'security', 'fusion_training', 'delta_accel', 'fleur_legacy', 'sun_moon', 'meklord_despair'].includes(pl.skill)) { await AI.step(d, () => d.useSkill(p)); continue; }
        }
        for (const c of hand) {
          if (c.def.kind !== 'spell' || !d.canActivateSpell(p, c)) continue;
          let go = false;
          if (c.id === 'tuning') go = !hand.some((x) => x.id === 'junk_synchron');
          if (c.id === 'fissure') go = d.faceUpMonsters(d.opp(p)).some(m => !d.effectImmune(m));
          if (c.id === 'into_the_void' || c.id === 'infernity_launcher') go = true;
          if (c.def.pool || c.def.original) go = AI.poolSpellGood(d, p, c);
          if (c.id === 'mst') go = d.P(d.opp(p)).st.some((x) => x && !x.faceUp);
          if (c.id === 'monster_reborn') go = [0, 1].some((i) => d.P(i).gy.some((x) => x.def.kind === 'monster' && x.def.atk >= 1800));
          if (c.id === 'double_summon') go = pl.summonsLeft === 0 && hand.some((x) => x.def.kind === 'monster' && !isExtra(x.def) && d.level(x) <= 4) && d.freeZone(p) >= 0;
          if (go) { await AI.step(d, () => d.activateSpell(p, c.uid)); acted = true; break; }
        }
        if (acted) continue;
        const igs = d.ignitions(p);
        const ig = igs.find((x) => ['quillbolt', 'gardna', 'archer', 'necro', 'mirage', 'doom', 'fire', 'dump'].includes(x.key))
          || igs.find((x) => x.key.startsWith('g:') && AI.poolIgniteGood(d, p, x))
          || igs.find((x) => x.key === 'brionac' && d.P(d.opp(p)).monsters.some((m) => m && m.faceUp && d.atk(m) >= 1800))
          || igs.find((x) => x.key === 'quickdraw' && hand.some((h) => h !== x.card && h.def.kind === 'monster' && (h.def.atk < 1500 || h.id === 'quillbolt')))
          || igs.find((x) => x.key === 'vice' && !hand.some((c) => d.canNormalSummon(p, c) && d.tributesNeeded(p, c) === 0 && c.def.atk >= 1800));
        if (ig) { await AI.step(d, () => d.ignite(p, ig.card.uid, ig.key)); continue; }
        if (d.xyzOptions(p).length) { await AI.step(d, () => d.xyzSummon(p)); continue; }
        let synPick = null;
        for (const o of d.synchroOptions(p).sort((x, y) => synchroPriority(d, p, y.sc) - synchroPriority(d, p, x.sc))) {
          const combo = o.combos.slice().sort((x, y) => materialCost(d, x) - materialCost(d, y))[0];
          if (o.sc.def.atk > Math.max(...combo.map((m) => d.atk(m))) || o.sc.id === 'junk_gardna') { synPick = { sc: o.sc, combo }; break; }
        }
        if (synPick) { await AI.step(d, () => d.synchroSummon(p, synPick.sc.uid, synPick.combo.map((m) => m.uid))); continue; }
        if (pl.summonsLeft > 0) {
          const cands = hand.filter((c) => !sealValue(pl, c) && d.canNormalSummon(p, c));
          let best = null, bestScore = -1;
          for (const c of cands) {
            const need = d.tributesNeeded(p, c);
            let sc = c.def.atk;
            if (need > 0) {
              const fodder = d.allMonsters(p).map((m) => cardValue(d, m)).sort((a, b) => a - b).slice(0, need).reduce((s, v) => s + v, 0);
              sc = c.def.atk - fodder;
              if (sc < 300) continue;
            }
            if (c.def.tuner) {
              const pot = synchroPotential(d, p, c);
              if (pot) sc = pot + 500;
              else if (c.id === 'p14558127') continue;
            }
            if (d.turn > 1 && d.faceUpMonsters(d.opp(p)).some(t => canTrade(d, p, c, t))) sc += 2700;
            if (c.id === 'chain_resonator' && d.faceUpMonsters(p).some((x) => x.def.mtype === 'synchro')) sc += 1500;
            if (c.id === 'star_frame' && pl.deck.some(x => x.id === 'star_relay')) sc += 1800;
            if (c.id === 'tide_oracle' && pl.deck.some(x => x.id === 'tide_archon' || x.id === 'tide_circle')) sc += 1800;
            if (sc > bestScore) { bestScore = sc; best = c; }
          }
          if (best) {
            const ob = oppBestAtk(d, p);
            const usefulFaceUp = (best.id === 'star_frame' && pl.deck.some(x => x.id === 'star_relay'))
              || (best.def.tuner && synchroPotential(d, p, best) > 0)
              || (d.turn > 1 && d.faceUpMonsters(d.opp(p)).some(t => canTrade(d, p, best, t)));
            const set = !usefulFaceUp && best.def.atk < ob && best.def.def >= best.def.atk && !pl.noTribute;
            await AI.step(d, () => d.normalSummon(p, best.uid, { set }));
            continue;
          }
        }
        const infMode = d.P(p).deck.concat(d.P(p).gy).some((x) => x.def.archetype === 'infernity');
        const trap = hand.find((c) => (c.def.kind === 'trap' || c.def.sub === 'Quick-Play' || (infMode && c.def.kind === 'spell' && !d.canActivateSpell(p, c))) && d.freeZone(p, 'st') >= 0);
        if (trap) { await AI.step(d, () => d.setSpellTrap(p, trap.uid)); continue; }
        const ob = oppBestAtk(d, p);
        const weak = d.faceUpMonsters(p).find((m) => m.pos === 'atk' && d.atk(m) < ob && !m.posChanged && m.summonTurn !== d.turn && d.defv(m) > d.atk(m));
        if (weak) { await AI.step(d, () => d.changePosition(p, weak.uid)); continue; }
        const strong = d.faceUpMonsters(p).find((m) => m.pos === 'def' && d.atk(m) > ob + 200 && !m.posChanged && m.summonTurn !== d.turn);
        if (strong) { await AI.step(d, () => d.changePosition(p, strong.uid)); continue; }
        const flip = d.allMonsters(p).find((m) => !m.faceUp && m.setTurn !== d.turn && !m.posChanged && d.atk(m) > ob);
        if (flip) { await AI.step(d, () => d.flipSummon(p, flip.uid)); continue; }
        break;
      }
    },

    pickTarget(d, p, a) {
      const o = d.opp(p);
      const legal = d.attackTargets(p, a);
      const opps = d.allMonsters(o).filter((m) => legal.includes(m.uid));
      if (!opps.length) return legal.includes('direct') ? 'direct' : null;
      const av = d.atk(a);
      const canDamage = d.P(o).rulerNoDamageTurn !== d.turn && !(d.noDmgTurn?.turn === d.turn && d.noDmgTurn.p === o);
      if (canDamage && legal.includes('direct') && directDamage(d, a) >= d.P(o).lp) return 'direct';
      let best = null, bestScore = 0;
      for (const t of opps) {
        let sc = 0;
        if (canDamage && t.faceUp && !d.gHas(t, 'noDmg') && (t.pos === 'atk' || a.presetPierce || (a.def.pierce && a.negTurn !== d.turn))) {
          const power = d.atk(a, { battleBonus: d.duelBonus(a, t, true) });
          const guard = t.pos === 'atk' ? d.atk(t, { battleBonus: d.duelBonus(t, a, false) }) : d.defv(t);
          if (Math.floor((power - guard) * (d.gHas(t, 'halfBattle') ? 0.5 : 1)) >= d.P(o).lp) return t.uid;
        }
        if (!t.faceUp) sc = av >= 1800 ? 500 : 0;
        else if (t.pos === 'atk') {
          const tv = d.atk(t);
          if (av > tv) sc = 1000 + tv + (av - tv);
          else if (av === tv && (cardValue(d, t) > cardValue(d, a) || d.gHas(a, 'noBattleDestroy'))) sc = 300;
        } else {
          const dv = d.defv(t);
          if (av > dv) sc = 800 + t.def.atk + (a.def.pierce ? av - dv : 0) + (a.id === 'red_dragon' ? 1500 : 0);
        }
        if (canTrade(d, p, a, t)) sc = 2500 + monValue(d, t);
        if (a.id === 'exploder' && t.faceUp && d.atk(t) <= av) sc = 3000 + d.atk(t);
        if (a.id === 'catastor' && t.faceUp && t.def.attr !== '暗') sc = 2500 + t.def.atk;
        if (t.faceUp && (t.id === 'infernity_guardian' || t.id === 'dark_resonator') && sc > 0 && t.pos === 'def') sc = 50;
        if (sc > bestScore) { bestScore = sc; best = t.uid; }
      }
      if (legal.includes('direct') && !best) return 'direct';
      if (legal.includes('direct') && a.def.earthbound && av >= 2000) return 'direct';
      return best;
    },

    async greedyBattle(d, p) {
      if (d.turn <= 1 || d.over()) return 0;
      let swings = 0;
      if (d.phase === 'main') await AI.step(d, () => d.enterBattle());
      for (let guard = 0; guard < 10 && !d.over(); guard++) {
        const attackers = d.allMonsters(p).filter((m) => d.canAttack(p, m)).sort((x, y) => d.atk(y) - d.atk(x));
        let did = false;
        for (const a of attackers) {
          let tgt = AI.pickTarget(d, p, a);
          if (tgt == null) {
            const rush = d.P(p).hand.find((c) => c.id === 'rush_recklessly' && d.canActivateSpell(p, c));
            if (rush && d.faceUpMonsters(d.opp(p)).some((t) => (t.pos === 'atk' ? d.atk(t) : d.defv(t)) < d.atk(a) + 700)) {
              await AI.step(d, () => d.activateSpell(p, rush.uid));
              tgt = AI.pickTarget(d, p, a);
            }
          }
          if (tgt == null || !d.canAttack(p, a)) continue;
          await AI.step(d, () => d.attack(p, a.uid, tgt));
          swings++;
          did = true;
          break;
        }
        if (!did) break;
      }
      return swings;
    },

    // ---------- 困难：逐步模拟推演 ----------
    mainActions(d, p) {
      const acts = [];
      const pl = d.P(p);
      const seen = new Set();
      for (const c of pl.hand) {
        // 同名手牌会产生等价分支。跳过未使用副本，给不同素材组合留出推演空间。
        const fresh = !Object.keys(c.used).length;
        if (fresh && seen.has(c.id)) continue;
        if (fresh) seen.add(c.id);
        for (const a of d.handActions(p, c)) {
          if (a.key === 'setST' && c.def.kind === 'spell' && c.def.sub !== 'Quick-Play' && !c.id.startsWith('into')) { if (!pl.deck.concat(pl.gy).some((x) => x.def.archetype === 'infernity')) continue; }
          if (a.key === 'setTribute') continue;
          acts.push({ t: 'hand', uid: c.uid, key: a.key });
        }
      }
      for (const ig of d.ignitions(p)) if (!pl.hand.includes(ig.card)) acts.push({ t: 'ig', uid: ig.card.uid, key: ig.key });
      for (const { sc, combos } of d.xyzOptions(p)) {
        for (const group of combos) acts.push({ t: 'xyz', uid: sc.uid, mats: group.map(m => m.uid) });
      }
      for (const o of d.synchroOptions(p)) {
        const combos = o.combos.sort((x, y) => materialCost(d, x) - materialCost(d, y));
        for (const combo of combos.slice(0, 6)) acts.push({ t: 'syn', uid: o.sc.uid, mats: combo.map((m) => m.uid) });
      }
      if (d.canUseSkill(p)) acts.push({ t: 'skill' });
      for (const m of d.allMonsters(p)) {
        if (m.faceUp && !m.posChanged && m.summonTurn !== d.turn && !m.attacks) acts.push({ t: 'pos', uid: m.uid });
        if (!m.faceUp && m.setTurn !== d.turn && !m.posChanged) acts.push({ t: 'flip', uid: m.uid });
      }
      for (const c of pl.st) if (c && c.def.kind === 'spell' && d.canActivateSpell(p, c)) acts.push({ t: 'hand', uid: c.uid, key: 'activate' });
      return acts;
    },
    async apply(d, p, a) {
      if (a.t === 'hand') {
        if (a.key === 'summon') return d.normalSummon(p, a.uid);
        if (a.key === 'set') return d.normalSummon(p, a.uid, { set: true });
        if (a.key === 'activate') return d.activateSpell(p, a.uid);
        if (a.key === 'setST') return d.setSpellTrap(p, a.uid);
        if (a.key.startsWith('ig:')) return d.ignite(p, a.uid, a.key.slice(3));
      }
      if (a.t === 'ig') return d.ignite(p, a.uid, a.key);
      if (a.t === 'syn') return d.synchroSummon(p, a.uid, a.mats);
      if (a.t === 'xyz') return d.xyzSummon(p, a.uid, a.mats);
      if (a.t === 'skill') return d.useSkill(p);
      if (a.t === 'pos') return d.changePosition(p, a.uid);
      if (a.t === 'flip') return d.flipSummon(p, a.uid);
      return { ok: false };
    },
    async rollout(d, p, action, seed) {
      const c = hiddenClone(d, p, seed);
      if (action) { const r = await AI.apply(c, p, action); if (!r || r.ok === false) return -Infinity; }
      if (action && action !== 'stop') await AI.greedyMain(c, p);
      if (!c.over()) await AI.greedyBattle(c, p);
      if (AI.lookahead && !c.over()) return AI.oppReply(c, p);
      return score(c, p);
    },
    // 模拟对手下一回合（只用对手场上可见的卡 + 抽到的 1 张未知卡），返回之后的局面分
    async oppReply(c, p) {
      const o = c.opp(p);
      const before = score(c, p);
      c.controllers = [AI, AI];
      await c.endTurn();
      if (c.over()) return score(c, p);
      if (c.current === o) {
        await AI.greedyMain(c, o);
        if (!c.over()) await AI.greedyBattle(c, o);
      }
      // 对手回合的结果可信度较低，和当前局面加权
      return before * 0.45 + score(c, p) * 0.55;
    },
    async evalAction(d, p, action) {
      // 两个随机种子取平均，减少抽卡类效果的运气成分
      const a = await AI.rollout(d, p, action, 7);
      if (a === -Infinity) return a;
      const b = await AI.rollout(d, p, action, 99);
      return (a + b) / 2;
    },

    async hardMain(d, p) {
      for (let step = 0; step < 14 && !d.over() && d.phase === 'main' && d.current === p; step++) {
        const stopVal = await AI.evalAction(d, p, null);
        let best = null, bestVal = stopVal + 1;
        const answer = AI.openingAnswer(d, p);
        const actions = AI.mainActions(d, p);
        if (answer?.bait) actions.sort((a, b) => Number(b.uid === answer.uid) - Number(a.uid === answer.uid));
        for (const a of actions) {
          if (answer && !answer.bait && a.key === 'activate' && a.uid !== answer.uid && d.faceUpMonsters(d.opp(p)).some(m => d.gHas(m, 'dragoonCounter'))) continue;
          const v = await AI.evalAction(d, p, a);
          if (v > bestVal) { bestVal = v; best = a; }
        }
        if (!best) {
          // 完整推演还会顺带执行其余手牌。即使那些动作不划算，也要把需要准备一回合的反制盖下。
          const pl = d.P(p);
          if (pl.skill === 'security' && d.canUseSkill(p) && pl.deck.some(c => c.id === 'p83326048') && d.freeZone(p, 'st') >= 0) {
            await AI.step(d, () => d.useSkill(p));
            continue;
          }
          const trap = d.P(p).hand.find(c => c.def.kind === 'trap' && (c.def.sub === 'Counter' || c.id === 'p83326048'));
          if (!trap || d.freeZone(p, 'st') < 0) break;
          best = { t: 'hand', uid: trap.uid, key: 'setST' };
        }
        await AI.step(d, () => AI.apply(d, p, best));
      }
    },

    async hardBattle(d, p) {
      if (d.turn <= 1 || d.over()) return;
      const opp = d.opp(p);
      // 没有可攻击的怪兽就不进战斗
      if (!d.allMonsters(p).some((m) => m.faceUp && m.pos === 'atk')) return;
      await AI.step(d, () => d.enterBattle());
      const evalAttack = async (a, tgt) => {
        const c = hiddenClone(d, p, 5);
        const r = await c.attack(p, a.uid, tgt);
        if (!r.ok) return -Infinity;
        if (c.winner === p) return score(c, p) + 5000;
        await AI.greedyBattle(c, p);
        if (AI.lookahead && !c.over()) return AI.oppReply(c, p);
        return score(c, p);
      };
      for (let guard = 0; guard < 8 && !d.over() && !d.battleOver; guard++) {
        const sets = d.P(opp).st.filter((x) => x && !x.faceUp).length;
        const stopC = hiddenClone(d, p, 5);
        let bestVal = (AI.lookahead ? await AI.oppReply(stopC, p) : score(stopC, p)) + 1, best = null;
        const rush = d.P(p).hand.find((c) => c.id === 'rush_recklessly' && d.canActivateSpell(p, c));
        for (const a of d.allMonsters(p).filter((m) => d.canAttack(p, m))) {
          for (const tgt of d.attackTargets(p, a)) {
            let v = await evalAttack(a, tgt);
            if (v === -Infinity) continue;
            // 对方有盖卡时，让价值低的怪兽先去试探
            if (sets) v -= sets * 0.12 * monVal(d, a, true);
            if (v > bestVal) { bestVal = v; best = { a, tgt }; }
          }
        }
        if (!best && rush) {
          const c = hiddenClone(d, p, 5);
          await c.activateSpell(p, rush.uid); await AI.greedyBattle(c, p);
          if (score(c, p) > bestVal + 200) { await AI.step(d, () => d.activateSpell(p, rush.uid)); continue; }
        }
        if (!best) break;
        await AI.step(d, () => d.attack(p, best.a.uid, best.tgt));
      }
    },

    async takeTurn(d, p, level) {
      const lv = level || AI.level;
      if (lv === 'hard') { await AI.hardMain(d, p); if (d.over()) return; await AI.hardBattle(d, p); }
      else { await AI.greedyMain(d, p); if (d.over()) return; await AI.greedyBattle(d, p); }
      if (d.over()) return;
      await AI.step(d, () => d.endTurn());
    },

    score, hiddenClone,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = AI; else root.YGOAI = AI;
})(this);
