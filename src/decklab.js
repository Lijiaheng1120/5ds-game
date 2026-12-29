(function (root) {
  'use strict';
  const Cards = (typeof module !== 'undefined' && module.exports) ? require('./cards.js') : root.YGOCards;
  const { CARDS, DECKS } = Cards;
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

  function tunerFits(t, sc) {
    if (!t || !t.tuner) return false;
    if (sc.needTuner && t.id !== sc.needTuner) return false;
    if (sc.tunerName && t.en !== sc.tunerName) return false;
    if (sc.tunerArch && !(t.arch === sc.tunerArch || t.archetype === sc.tunerArch || (t.en || '').includes(sc.tunerArch))) return false;
    if (sc.tunerAttr && t.attr !== sc.tunerAttr) return false;
    return true;
  }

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
    const monsters = uniq(deck.main || []).map((id) => ({ card: CARDS[id], n: cnt[id] || 0 })).filter((x) => x.card && x.card.kind === 'monster' && x.card.mtype !== 'synchro');
    const tuners = monsters.filter((x) => x.card.tuner), non = monsters.filter((x) => !x.card.tuner);
    return (deck.extra || []).map((id) => {
      const sc = CARDS[id]; const routes = [];
      if (!sc || sc.mtype !== 'synchro') return { target: sc, routes, reachable: false };
      for (const tu of tuners.filter((x) => tunerFits(x.card, sc))) {
        const left = (sc.level || 0) - (tu.card.level || 0);
        if (left <= 0) continue;
        const combos = nonTunerCombos(non, 3, left, sc.minNonTuners || 1);
        for (const ns of combos) {
          const copyFloor = Math.min(tu.n, ...ns.map((c) => cnt[c.id] || 0));
          const special = canSpecial(tu.card) || ns.some(canSpecial);
          routes.push({ tuner: tu.card, nonTuners: ns, sum: sc.level, copies: copyFloor,
            quality: special ? '展开路线' : copyFloor >= 2 ? '稳定路线' : '理论路线' });
          if (routes.length >= 5) break;
        }
        if (routes.length >= 5) break;
      }
      return { target: sc, routes, reachable: routes.length > 0 };
    });
  }

  function analyze(deck) {
    const main = (deck.main || []).map((id) => CARDS[id]).filter(Boolean), extra = (deck.extra || []).map((id) => CARDS[id]).filter(Boolean);
    const monsters = main.filter((c) => c.kind === 'monster'), tuners = monsters.filter((c) => c.tuner);
    const spells = main.filter((c) => c.kind === 'spell'), traps = main.filter((c) => c.kind === 'trap');
    const high = monsters.filter((c) => (c.level || 0) >= 5 && !canSpecial(c));
    const engines = main.filter(isEngine), removals = main.filter(isRemoval), defenses = main.filter(isDefense);
    const routes = synchroRoutes(deck), reached = routes.filter((r) => r.reachable);
    const implN = main.concat(extra).filter(implemented).length, total = main.length + extra.length || 1;
    const over = Math.max(0, main.length - 30), under = Math.max(0, 20 - main.length);
    const sizePenalty = (over + under) * 3;
    const tunerRatio = monsters.length ? tuners.length / monsters.length : 0;
    const consistency = clamp(50 - sizePenalty + Math.min(24, engines.length * 3) + (tunerRatio >= .16 && tunerRatio <= .42 ? 18 : tuners.length ? 5 : -25) - high.length * 3, 0, 100);
    const combo = clamp(20 + reached.length * 12 + Math.min(20, engines.length * 2) + Math.min(15, tuners.length * 2), 0, 100);
    const avgAtk = monsters.length ? monsters.reduce((s, c) => s + (c.atk || 0), 0) / monsters.length : 0;
    const offense = clamp(20 + avgAtk / 45 + removals.length * 3 + extra.filter((c) => (c.atk || 0) >= 2500).length * 4, 0, 100);
    const defense = clamp(18 + defenses.length * 5 + traps.length * 2 + extra.filter((c) => (c.def || 0) >= 2200).length * 3, 0, 100);
    const removal = clamp(15 + removals.length * 7 + extra.filter(isRemoval).length * 5, 0, 100);
    const coverage = clamp(implN * 100 / total, 0, 100);
    const diagnostics = [];
    const diag = (text, severity) => diagnostics.push({ text, severity: severity || 'info' });
    if (main.length < 20 || main.length > 30) diag(`主卡组应为 20–30 张，目前 ${main.length} 张。`, 'error');
    else if (main.length > 24) diag(`主卡组 ${main.length} 张符合规则；精简到 20–22 张可提高核心卡抽取率。`, 'info');
    if (!tuners.length && extra.length) diag('没有调整怪兽，额外卡组的同调怪兽无法召唤。', 'error');
    else if (tunerRatio < .15) diag(`调整只有 ${tuners.length} 张，起手较难凑齐同调素材。`, 'warn');
    else if (tunerRatio > .45) diag(`调整占怪兽 ${Math.round(tunerRatio * 100)}%，容易缺少非调整素材。`, 'warn');
    if (high.length >= 4) diag(`${high.length} 张高星怪兽不能直接特殊召唤，存在卡手风险。`, 'warn');
    if (extra.length && !reached.length) diag('当前主卡组找不到任何可用的同调等级组合。', 'error');
    const bad = main.concat(extra).filter((c) => !implemented(c));
    if (bad.length) diag(`${bad.length} 张卡不是完整实现，实战效果可能缺失。`, 'warn');
    if (spells.length + traps.length < 5) diag('魔法陷阱少于 5 张，解场与防守手段偏少。', 'info');
    if (!diagnostics.length) diag('卡组结构完整，可以开始实战测试。', 'ok');
    const severityOrder = { error: 0, warn: 1, info: 2, ok: 3 };
    diagnostics.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
    const warnings = diagnostics.map((d) => d.text);
    return { deck, counts: { main: main.length, extra: extra.length, monsters: monsters.length, tuners: tuners.length, spells: spells.length, traps: traps.length,
      engines: engines.length, removals: removals.length, defenses: defenses.length, high: high.length },
      scores: { consistency, combo, offense, defense, removal, coverage }, routes, warnings, diagnostics, implemented: implN, total };
  }

  const SAFE = ['p55144522', 'p12580477', 'monster_reborn', 'mst', 'mirror_force', 'sakuretsu', 'defense_draw', 'starlight_road', 'threatening_roar', 'double_summon'];
  function poolFrequency(id) {
    let n = 0; for (const d of Object.values(DECKS)) n += d.main.filter((x) => x === id).length;
    return n;
  }
  function addCopies(out, id, n) { if (!CARDS[id]) return; while (n-- > 0 && out.length < 20 && out.filter((x) => x === id).length < 3) out.push(id); }
  function candidateScore(c) { return (!c.pool ? 80 : 0) + poolFrequency(c.id) * 8 + (canSpecial(c) ? 18 : 0) + (isEngine(c) ? 12 : 0) + (c.atk || 0) / 200; }

  function autoBuild(aceId) {
    const ace = CARDS[aceId];
    if (!ace || ace.mtype !== 'synchro') throw new Error('请选择同调怪兽作为王牌');
    const all = Object.values(CARDS).filter((c) => implemented(c));
    const themeDecks = Object.values(DECKS).filter((d) => d.ace === aceId || (d.extra || []).includes(aceId));
    const themeMain = new Set(themeDecks.flatMap((d) => d.main || []));
    const themeExtra = new Set(themeDecks.flatMap((d) => d.extra || []));
    const scoreCard = (c) => candidateScore(c) + (themeMain.has(c.id) ? 55 : 0);
    const tuners = all.filter((c) => c.kind === 'monster' && c.mtype !== 'synchro' && tunerFits(c, ace) && c.level > 0 && c.level < ace.level)
      .sort((a, b) => scoreCard(b) - scoreCard(a));
    const pairs = [];
    for (const t of tuners) {
      const ns = all.filter((c) => c.kind === 'monster' && c.mtype !== 'synchro' && !c.tuner && c.level === ace.level - t.level);
      for (const n of ns) {
        const brickPenalty = n.level >= 5 && !canSpecial(n) ? 120 : 0;
        pairs.push({ pair: [t, n], score: scoreCard(t) + scoreCard(n) - brickPenalty + (canSpecial(t) || canSpecial(n) ? 20 : 0) });
      }
    }
    pairs.sort((a, b) => b.score - a.score);
    const pair = pairs.length ? pairs[0].pair : null;
    if (!pair) throw new Error(`暂时找不到能稳定召唤 ${ace.name} 的完整实现素材`);
    const main = [];
    addCopies(main, pair[0].id, 3); addCopies(main, pair[1].id, 3);
    const tunerSupport = tuners.filter((c) => c.id !== pair[0].id).sort((a, b) => scoreCard(b) - scoreCard(a));
    if (tunerSupport[0]) addCopies(main, tunerSupport[0].id, 2);
    const supportMonsters = all.filter((c) => c.kind === 'monster' && c.mtype !== 'synchro' && !c.tuner && c.id !== pair[1].id && (c.level <= 4 || canSpecial(c)))
      .sort((a, b) => scoreCard(b) - scoreCard(a));
    for (const c of supportMonsters.slice(0, 4)) addCopies(main, c.id, 1);
    for (const id of SAFE) addCopies(main, id, id === 'p55144522' ? 2 : 1);
    for (const c of supportMonsters) { if (main.length >= 20) break; addCopies(main, c.id, 1); }
    main.length = Math.min(20, main.length);
    const syns = all.filter((c) => c.mtype === 'synchro').sort((a, b) => (a.id === aceId ? -1000 : 0) - (b.id === aceId ? -1000 : 0)
      || (themeExtra.has(b.id) ? 1 : 0) - (themeExtra.has(a.id) ? 1 : 0) || Math.abs(a.level - ace.level) - Math.abs(b.level - ace.level));
    const extra = [aceId];
    for (const c of syns) {
      if (extra.length >= 6) break;
      if (!extra.includes(c.id)) extra.push(c.id);
    }
    let result = { id: 'lab-' + Date.now(), name: `${ace.name}自动构筑`, skill: 'gather_stars', ace: aceId, main, extra };
    const reachable = synchroRoutes(result).filter((r) => r.reachable).map((r) => r.target.id);
    result.extra = [aceId].concat(result.extra.filter((id) => id !== aceId && reachable.includes(id))).slice(0, 6);
    return result;
  }

  function stabilize(deck) {
    const src = JSON.parse(JSON.stringify(deck));
    const ace = CARDS[src.ace] && CARDS[src.ace].mtype === 'synchro' ? src.ace : (src.extra || []).find((id) => CARDS[id] && CARDS[id].mtype === 'synchro');
    const base = ace ? autoBuild(ace) : null;
    src.main = (src.main || []).filter((id) => implemented(CARDS[id]));
    if (src.main.length > 20) {
      src.main.sort((a, b) => candidateScore(CARDS[b]) - candidateScore(CARDS[a])); src.main.length = 20;
    }
    if (base) for (const id of base.main) { if (src.main.length >= 20) break; addCopies(src.main, id, 1); }
    src.extra = (src.extra || []).filter((id) => implemented(CARDS[id])).slice(0, 6);
    if (ace && !src.extra.includes(ace)) src.extra.unshift(ace);
    src.id = 'lab-' + Date.now(); src.name = (src.name || '我的卡组').replace(/（稳定版）$/, '') + '（稳定版）';
    return src;
  }

  function poolModeAllows(c, mode) {
    const im = c && (c.impl || 'custom');
    if (mode === 'sandbox') return true;
    if (mode === 'experimental') return im !== 'none';
    return im === 'custom' || im === 'full';
  }

  const API = { analyze, synchroRoutes, autoBuild, stabilize, implemented, tunerFits, poolModeAllows };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.YGODeckLab = API;
})(this);
