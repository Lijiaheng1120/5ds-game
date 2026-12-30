(function (root) {
  'use strict';
  const Cards = (typeof module !== 'undefined' && module.exports) ? require('./cards.js') : root.YGOCards;
  const { CARDS, PLAY_DECKS: DECKS, Materials, isExtra, fitsFusion } = Cards;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, Math.round(n)));
  const implemented = (c) => !!c && (!c.pool || c.impl === 'custom' || c.impl === 'full');
  const counts = (ids) => ids.reduce((m, id) => (m[id] = (m[id] || 0) + 1, m), {});
  const uniq = (ids) => [...new Set(ids)];
  const textHas = (c, re) => re.test((c.text || '') + ' ' + (c.short || ''));
  const acts = (c) => JSON.stringify(c.fx || []);
  const isRemoval = (c) => !!c && (c.destroys || textHas(c, /破坏|除外|返回手牌|弹回|无效/) || /destroy|banish|bounce|negate/.test(acts(c)));
  const isDefense = (c) => !!c && (c.kind === 'trap' || textHas(c, /伤害为 0|不会被.*破坏|无效.*攻击|回复|不能攻击/) || /protect|noDamage|heal|negateAttack/.test(acts(c)));
  const isEngine = (c) => !!c && (textHas(c, /抽 [123一二三] 张|加入手牌|检索|特殊召唤|从卡组/) || /draw|search|ssFrom|selfSS|revive/.test(acts(c)));
  const canSpecial = (c) => !!c && (textHas(c, /特殊召唤/) || /ssFrom|selfSS|revive/.test(acts(c)));

  // 实验室按效果有效、通常召唤登场的素材推演；实战还会检查效果无效与特殊召唤状态。
  const tunerFits = (t, sc) => !!t && sc?.mtype === 'synchro' && (t.tuner || Materials.canSubstitute(t, sc)) && Materials.tunerFits(t, sc) &&
    (t.id !== 'p55610595' || sc.arch === 'Blackwing');
  const partners = (t, list) => t.id === 'p61777313' ? list.filter((x) => x.card.arch === 'Nordic') : list;

  function nonTunerCombos(cards, maxN, target, minN) {
    const out = [], list = cards.filter((x) => x.card.level > 0);
    function walk(start, left, picked, use) {
      if (left === 0 && picked.length >= minN) { out.push(picked.slice()); return; }
      if (left <= 0 || picked.length >= maxN || out.length >= 12) return;
      for (let i = start; i < list.length; i++) {
        const x = list[i], used = use[x.card.id] || 0;
        if (used >= x.n || x.card.level > left) continue;
        use[x.card.id] = used + 1; picked.push(x.card);
        walk(i, left - x.card.level, picked, use);
        picked.pop(); use[x.card.id] = used;
      }
    }
    walk(0, target, [], {});
    return out;
  }

  function synchroRoutes(deck) {
    const cnt = counts(deck.main || []);
    const monsters = uniq(deck.main || []).map((id) => ({ card: CARDS[id], n: cnt[id] || 0 })).filter((x) => x.card?.kind === 'monster' && !isExtra(x.card));
    const non = monsters.filter((x) => !x.card.tuner);
    return (deck.extra || []).filter((id) => CARDS[id]?.mtype === 'synchro').map((id) => {
      const sc = CARDS[id]; const routes = [];
      const legal = non.filter((x) => Materials.nonTunerFits(x.card, sc));
      for (const tu of monsters.filter((x) => tunerFits(x.card, sc))) {
        const tunerLevel = Materials.level(tu.card, sc);
        const left = sc.level - tunerLevel;
        if (left <= 0) continue;
        // 当作调整的那一张不能同时充当非调整。同名的其他副本仍然可用。
        const rest = tu.card.tuner ? legal : legal.map((x) => x === tu ? { ...x, n: x.n - 1 } : x);
        const combos = nonTunerCombos(partners(tu.card, rest), sc.maxNonTuners || 4, left, sc.minNonTuners || 1);
        for (const ns of combos) {
          if (!Materials.groupFits([tu.card, ...ns], sc)) continue;
          const need = counts([tu.card, ...ns].map((c) => c.id));
          const copyFloor = Math.min(...Object.keys(need).map((id) => Math.floor(cnt[id] / need[id])));
          const special = canSpecial(tu.card) || ns.some(canSpecial);
          routes.push({ tuner: tu.card, tunerLevel, nonTuners: ns, sum: sc.level, copies: copyFloor,
            quality: special ? '展开路线' : copyFloor >= 2 ? '稳定路线' : '理论路线' });
          if (routes.length >= 5) break;
        }
        if (routes.length >= 5) break;
      }
      return { target: sc, routes, reachable: routes.length > 0 };
    });
  }

  // 逐个目标查验一组素材，同一张主卡不能在同一次融合里使用两次。
  function fusionRoutes(deck) {
    const main = (deck.main || []).filter((id) => CARDS[id] && !isExtra(CARDS[id]));
    const stock = counts(main), mainMonsters = main.map((id) => CARDS[id]).filter((c) => c.kind === 'monster');
    const poly = 'p24094653', redSpell = 'p6172122', red = 'p74677422';
    const dark = 'p94820406', bond = 'p37630732';
    const targets = (deck.extra || []).map((id) => CARDS[id]).filter((c) => c?.mtype === 'fusion');
    function route(target, previous = []) {
      const ids = target.fusionMaterials || [];
      const steps = previous.filter((r) => r.reachable && ids.includes(r.target.id));
      const monsters = mainMonsters.concat(steps.map((r) => r.target));
      const groups = target.fusionGroups || ids.map((id) =>
        target.id === 'p37818794' && id === red ? { dragonEffectOrRed: true } : { id });
      const useRed = groups.some((g) => g.id === red || (g.dragonEffectOrRed && (stock[red] || !stock[poly])));
      const spells = [poly, redSpell, bond, dark].filter((id) => {
        if (!stock[id] || !steps.every((r) => r.spells.some((s) => s.id !== id || stock[id] >= 2))) return false;
        if (id === dark) return target.race === '恶魔';
        return !target.darkOnly && (id === poly || (id === redSpell && useRed) || (id === bond && target.race === '机械'));
      }).map((id) => CARDS[id]);
      const choices = groups.map((g) => monsters.map((_, i) => i).filter((i) =>
        g.dragonEffectOrRed && (!stock[poly] || stock[red]) ? monsters[i].id === red : fitsFusion(monsters[i], g, true)));
      // 不同条件可能争用同一张卡。尝试为已占用的素材位重新分配其他副本。
      const used = new Map();
      function match(slot, seen) {
        for (const i of choices[slot]) {
          if (seen.has(i)) continue;
          seen.add(i);
          if (!used.has(i) || match(used.get(i), seen)) { used.set(i, slot); return true; }
        }
        return false;
      }
      const missing = [], materials = groups.map((g, i) => CARDS[g.id || ids[i]] || monsters[choices[i][0]]);
      for (let i = 0; i < groups.length; i++) if (!match(i, new Set())) missing.push(materials[i]);
      for (const [i, slot] of used) materials[slot] = monsters[i];
      return { target, materials, spells, missing, reachable: !!(materials.length && spells.length && !missing.length) };
    }
    // 闪耀光焰翼人等二段融合需先能召出指定的额外怪兽，并有余下的融合魔法。
    const first = targets.map((c) => route(c));
    return first.map((r) => r.missing.some(isExtra) ? route(r.target, first) : r);
  }

  // 按主卡实际张数检查等级组合。这里不假定技能、临时变星或对手场面。
  function advancedRoutes(deck) {
    const stock = counts(deck.main || []);
    const monsters = Object.keys(stock).map(id => CARDS[id]).filter(c => c?.kind === 'monster' && !isExtra(c));
    const out = [];
    if (stock.tide_archon || stock.tide_circle) {
      const target = CARDS.tide_archon;
      const source = monsters.map(card => ({ card, n: stock[card.id] - Number(card.id === target.id) }))
        .filter(x => x.n).sort((a,b) => Number(a.card === target) - Number(b.card === target));
      const combos = nonTunerCombos(source, target.level, target.level, 1);
      const missing = [];
      if (!stock.tide_archon) missing.push(target.name);
      if (!stock.tide_circle) missing.push(CARDS.tide_circle.name);
      if (!combos.length) missing.push('等级合计恰好 8 星的其他怪兽');
      out.push({ target, label: '潮汐之仪 · 合计 8 星', combos, missing, reachable: !missing.length });
    }
    for (const id of uniq(deck.extra || [])) {
      const target = CARDS[id];
      if (target?.mtype !== 'xyz') continue;
      const source = monsters.filter(c => c.level === target.rank).map(card => ({ card, n: stock[card.id] }));
      const combos = nonTunerCombos(source, target.xyzCount, target.rank * target.xyzCount, target.xyzCount);
      const label = `表侧 ${target.rank} 星怪兽 × ${target.xyzCount}`;
      out.push({ target, label, combos, reachable: !!combos.length, missing: combos.length ? [] : [label] });
    }
    return out;
  }

  function analyze(deck) {
    const main = (deck.main || []).map((id) => CARDS[id]).filter((c) => c && !isExtra(c));
    const extra = (deck.extra || []).map((id) => CARDS[id]).filter(isExtra);
    const monsters = main.filter((c) => c.kind === 'monster'), tuners = monsters.filter((c) => c.tuner);
    const spells = main.filter((c) => c.kind === 'spell'), traps = main.filter((c) => c.kind === 'trap');
    const high = monsters.filter((c) => (c.level || 0) >= 5 && !canSpecial(c));
    const engines = main.filter(isEngine), removals = main.filter(isRemoval), defenses = main.filter(isDefense);
    const routes = synchroRoutes(deck), reached = routes.filter((r) => r.reachable), fusions = fusionRoutes(deck);
    const readyFusions = fusions.filter((r) => r.reachable);
    const advanced = advancedRoutes(deck);
    const implN = main.concat(extra).filter(implemented).length, total = main.length + extra.length || 1;
    const over = Math.max(0, main.length - 30), under = Math.max(0, 20 - main.length);
    const sizePenalty = (over + under) * 3;
    const tunerRatio = monsters.length ? tuners.length / monsters.length : 0;
    const tunerScore = !routes.length ? 0 : tunerRatio >= .16 && tunerRatio <= .42 ? 18 : tuners.length ? 5 : -25;
    const consistency = clamp(50 - sizePenalty + Math.min(24, engines.length * 3) + tunerScore - high.length * 3, 0, 100);
    const combo = clamp(20 + (reached.length + readyFusions.length + advanced.filter(r => r.reachable).length) * 12 + Math.min(20, engines.length * 2) + Math.min(15, tuners.length * 2), 0, 100);
    const avgAtk = monsters.length ? monsters.reduce((s, c) => s + (c.atk || 0), 0) / monsters.length : 0;
    const offense = clamp(20 + avgAtk / 45 + removals.length * 3 + extra.filter((c) => (c.atk || 0) >= 2500).length * 4, 0, 100);
    const defense = clamp(18 + defenses.length * 5 + traps.length * 2 + extra.filter((c) => (c.def || 0) >= 2200).length * 3, 0, 100);
    const removal = clamp(15 + removals.length * 7 + extra.filter(isRemoval).length * 5, 0, 100);
    const coverage = clamp(implN * 100 / total, 0, 100);
    const diagnostics = [];
    const diag = (text, severity) => diagnostics.push({ text, severity: severity || 'info' });
    if (main.length !== (deck.main || []).length || extra.length !== (deck.extra || []).length) diag('请检查放置区域，同调、融合和超量怪兽放在额外卡组，仪式怪兽放在主卡组。', 'error');
    for (const r of advanced) if (!r.reachable) diag(`「${r.target.name}」缺少${r.missing.join('、')}。`, 'warn');
    if (main.length < 20 || main.length > 30) diag(`主卡组应为 20–30 张，目前 ${main.length} 张。`, 'error');
    else if (main.length > 24) diag(`主卡组 ${main.length} 张符合规则；精简到 20–22 张可提高核心卡抽取率。`, 'info');
    if (extra.length > 6) diag('额外卡组最多 6 张。', 'error');
    if (Object.values(counts((deck.main || []).concat(deck.extra || []))).some((n) => n > 3)) diag('同名卡最多 3 张。', 'error');
    if (!tuners.length && routes.length && !reached.length) diag('没有调整怪兽，额外卡组的同调怪兽无法召唤。', 'error');
    else if (routes.length && tuners.length && tunerRatio < .15) diag(`调整只有 ${tuners.length} 张，起手较难凑齐同调素材。`, 'warn');
    else if (routes.length && tunerRatio > .45) diag(`调整占怪兽 ${Math.round(tunerRatio * 100)}%，容易缺少非调整素材。`, 'warn');
    if (high.length >= 4) diag(`${high.length} 张高星怪兽不能直接特殊召唤，存在卡手风险。`, 'warn');
    if (routes.length && !reached.length) diag('当前主卡组找不到任何可用的同调等级组合。', 'error');
    for (const target of uniq(fusions.filter((r) => !r.reachable).map((r) => r.target))) {
      const route = fusions.find((r) => r.target === target);
      const need = route.missing.map((c) => c.name);
      if (!route.spells.length) need.push('可用的融合魔法');
      diag(`「${target.name}」缺少${need.join('、') || '融合素材'}。`, 'warn');
    }
    const bad = main.concat(extra).filter((c) => !implemented(c));
    if (bad.length) diag(`${bad.length} 张卡不是完整实现，实战效果可能缺失。`, 'warn');
    if (spells.length + traps.length < 5) diag('魔法陷阱少于 5 张，解场与防守手段偏少。', 'info');
    if (!diagnostics.length) diag('卡组结构完整，可以开始实战测试。', 'ok');
    const severityOrder = { error: 0, warn: 1, info: 2, ok: 3 };
    diagnostics.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
    const warnings = diagnostics.map((d) => d.text);
    return { deck, counts: { main: main.length, extra: extra.length, monsters: monsters.length, tuners: tuners.length, spells: spells.length, traps: traps.length,
      engines: engines.length, removals: removals.length, defenses: defenses.length, high: high.length, synchros: routes.length, fusions: fusions.length },
      scores: { consistency, combo, offense, defense, removal, coverage }, routes, fusionRoutes: fusions, advancedRoutes: advanced, warnings, diagnostics, implemented: implN, total };
  }

  const SAFE = ['p55144522', 'p12580477', 'monster_reborn', 'mst', 'mirror_force', 'sakuretsu', 'defense_draw', 'starlight_road', 'threatening_roar', 'double_summon'];
  function poolFrequency(id) {
    let n = 0; for (const d of Object.values(DECKS)) n += d.main.filter((x) => x === id).length;
    return n;
  }
  function addCopies(out, id, n) { if (!CARDS[id] || isExtra(CARDS[id])) return; while (n-- > 0 && out.length < 20 && out.filter((x) => x === id).length < 3) out.push(id); }
  function candidateScore(c) { return (!c.pool ? 80 : 0) + poolFrequency(c.id) * 8 + (canSpecial(c) ? 18 : 0) + (isEngine(c) ? 12 : 0) + (c.atk || 0) / 200; }

  // 先满足调整自身对其余素材的限制，再取每个等级的前两名。
  function shortList(eligible) {
    const byLevel = new Map();
    for (const x of eligible) {
      const list = byLevel.get(x.card.level) || [];
      if (list.length < 2) list.push(x);
      byLevel.set(x.card.level, list);
    }
    return [...byLevel.values()].flat();
  }
  function coreFor(ace, monsters, score) {
    const eligible = monsters.filter((c) => !c.tuner && Materials.nonTunerFits(c, ace)).map((card) => ({ card, n: 3 }));
    const candidates = shortList(eligible);
    let best = null, bestScore = -Infinity;
    for (const t of monsters.filter((c) => tunerFits(c, ace))) {
      const left = ace.level - Materials.level(t, ace);
      const legal = partners(t, eligible);
      const choices = legal === eligible ? candidates : shortList(legal);
      const combos = nonTunerCombos(choices, ace.maxNonTuners || 4, left, ace.minNonTuners || 1);
      for (const ns of combos) {
        if (!Materials.groupFits([t, ...ns], ace)) continue;
        const value = score(t) + ns.reduce((sum, c) => sum + score(c), 0) / ns.length - (ns.length - 1) * 65;
        if (value > bestScore) { bestScore = value; best = [t, ...ns]; }
      }
    }
    if (!best) throw new Error('找不到符合「' + ace.name + '」限制的可用素材');
    return best;
  }

  function reachableExtra(main, ids) {
    return synchroRoutes({ main, extra: uniq(ids).filter((id) => implemented(CARDS[id])) })
      .filter((r) => r.reachable).slice(0, 6).map((r) => r.target.id);
  }

  function autoBuild(aceId) {
    const ace = CARDS[aceId];
    if (!implemented(ace) || ace.mtype !== 'synchro') throw new Error('请选择可用的同调王牌');
    const themeDecks = Object.values(DECKS).filter((d) => d.ace === aceId || d.extra.includes(aceId));
    const themeMain = new Set(themeDecks.flatMap((d) => d.main));
    const themeExtra = new Set(themeDecks.flatMap((d) => d.extra));
    const all = Object.values(CARDS).filter((c) => implemented(c) && c.kind === 'monster');
    const monsters = all.filter((c) => !isExtra(c) && c.level > 0);
    const scores = new Map(monsters.map((c) => [c, candidateScore(c) + (themeMain.has(c.id) ? 55 : 0)
      - (c.level >= 5 && !canSpecial(c) ? 120 : 0)]));
    const score = (c) => scores.get(c);
    monsters.sort((a, b) => score(b) - score(a));
    const core = coreFor(ace, monsters, score);
    const main = [];
    for (const c of new Set(core)) addCopies(main, c.id, 3);
    const backup = monsters.find((c) => c !== core[0] && tunerFits(c, ace) && Materials.level(c, ace) < ace.level);
    if (backup) addCopies(main, backup.id, 2);
    const support = monsters.filter((c) => !c.tuner && !core.includes(c) && (c.level <= 4 || canSpecial(c)));
    for (const c of support.slice(0, 4)) addCopies(main, c.id, 1);
    for (const id of SAFE) if (implemented(CARDS[id])) addCopies(main, id, id === 'p55144522' ? 2 : 1);
    for (const c of support) { if (main.length === 20) break; addCopies(main, c.id, 1); }
    const syns = all.filter((c) => c.mtype === 'synchro').sort((a, b) => Number(themeExtra.has(b.id)) - Number(themeExtra.has(a.id))
      || Math.abs(a.level - ace.level) - Math.abs(b.level - ace.level));
    const extra = reachableExtra(main, [aceId, ...syns.map((c) => c.id)]);
    if (main.length !== 20 || extra[0] !== aceId) throw new Error('无法生成含有指定王牌的有效卡组');
    return { id: 'lab-' + Date.now(), name: ace.name + '自动构筑', skill: 'gather_stars', ace: aceId, main, extra };
  }

  // 对每种配方保留所需的最多同名张数，让不同目标可以共享素材。
  function keepRoutes(src, rest) {
    const extra = (src.extra || []).filter((id) => isExtra(CARDS[id]) && implemented(CARDS[id])).slice(0, 6);
    const deck = { main: rest, extra }, required = {};
    const reserve = (materials) => {
      for (const [id, n] of Object.entries(counts(materials.map((c) => c.id)))) required[id] = Math.max(required[id] || 0, n);
    };
    for (const r of advancedRoutes(deck)) {
      const materials = r.combos.find(g => g.includes(CARDS.star_frame) && g.includes(CARDS.star_relay)) || r.combos[0] || [];
      reserve(r.target.mtype === 'ritual' ? [r.target, CARDS.tide_circle, ...materials] : materials);
    }
    for (const r of fusionRoutes(deck)) {
      reserve([...r.materials, ...r.spells]);
      if (r.reachable && r.materials.some(isExtra)) reserve([r.spells[0], r.spells[0]]);
    }
    for (const { routes } of synchroRoutes(deck)) {
      if (routes.length) reserve([routes[0].tuner, ...routes[0].nonTuners]);
    }
    if (rest.includes(src.ace)) reserve([CARDS[src.ace]]);
    const main = [], others = [];
    for (const id of rest) {
      if (required[id] > 0) { main.push(id); required[id]--; }
      else others.push(id);
    }
    if (main.length > 20) throw new Error('保留现有素材需要超过 20 张，请手动精简。');
    others.sort((a, b) => Number(b in required) - Number(a in required) || candidateScore(CARDS[b]) - candidateScore(CARDS[a]));
    for (const id of others.concat(SAFE)) if (implemented(CARDS[id])) addCopies(main, id, 1);
    for (const id of SAFE) if (implemented(CARDS[id])) addCopies(main, id, 3);
    const ace = main.concat(extra).includes(src.ace) ? src.ace : extra[0];
    return { ...src, ace, main, extra, skill: src.skill || 'security' };
  }

  function stabilize(deck) {
    const src = JSON.parse(JSON.stringify(deck));
    src.id = 'lab-' + Date.now();
    src.name = (src.name || '我的卡组').replace(/（稳定版）$/, '') + '（稳定版）';
    const rest = (src.main || []).filter((id) => implemented(CARDS[id]) && !isExtra(CARDS[id]));
    if (src.extra?.some(id => ['fusion', 'xyz'].includes(CARDS[id]?.mtype)) || rest.includes('tide_archon') || rest.includes('tide_circle'))
      return keepRoutes(src, rest);
    const ace = [src.ace, ...(src.extra || [])].find((id) => implemented(CARDS[id]) && CARDS[id].mtype === 'synchro') || 'stardust';
    const base = autoBuild(ace);
    const route = synchroRoutes(base)[0].routes[0];
    // 保留原构筑中已有的材料，避免精简时删光指定调整或少留同名素材。
    const main = [route.tuner, ...route.nonTuners].map((c) => c.id);
    for (const id of main) {
      const i = rest.indexOf(id);
      if (i !== -1) rest.splice(i, 1);
    }
    rest.sort((a, b) => candidateScore(CARDS[b]) - candidateScore(CARDS[a]));
    for (const id of rest.concat(base.main)) addCopies(main, id, 1);
    const extra = reachableExtra(main, [ace, ...(src.extra || []), ...base.extra]);
    return { ...src, ace, main, extra, skill: src.skill || base.skill };
  }

  function poolModeAllows(c, mode) {
    const im = c && (c.impl || 'custom');
    if (mode === 'sandbox') return true;
    if (mode === 'experimental') return im !== 'none';
    return im === 'custom' || im === 'full';
  }

  const API = { analyze, synchroRoutes, fusionRoutes, advancedRoutes, autoBuild, stabilize, implemented, tunerFits, poolModeAllows };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.YGODeckLab = API;
})(this);
