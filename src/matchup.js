// 预设强度使用同一组强化版对手。实战统计独立于 AI 评分，不回写牌表。
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const { CARDS, PLAY_DECKS } = node ? require('./cards') : root.YGOCards;
  const advanced = node ? require('./advanced') : root.YGOAdvanced;
  const opponents = { ...PLAY_DECKS, ...advanced.decks };
  const { Duel, RULES } = node ? require('./engine') : root.YGOEngine;
  const profiles = node ? (process.env.YGO_SKIP_RATINGS === '1' ? {} : require('./deck-profiles')) : root.DeckProfiles;
  const profile = (key, variant = 'standard') => Object.hasOwn(profiles, key) ? (Object.hasOwn(profiles[key], variant) ? profiles[key][variant] : profiles[key].standard) : null;
  const keyFor = (key, variant) => ['classic', 'competitive'].includes(variant) ? key + ':' + variant : key;
  const pct = (wins, games) => games ? Math.round(100 * wins / games) + '%' : '—';

  // 起手只计算第一步能直接通常召唤、融合或仪式。忽略检索、技能、后攻抽卡和对手场面。
  function canOpen(d, p) {
    const view = Object.create(d);
    Object.assign(view, { current: p, turn: 1, phase: 'main' });
    return d.P(p).hand.some(c => view.canNormalSummon(p, c) ||
      (c.id === 'tide_circle' && view.canActivateSpell(p, c) && view.ritualOptions(p).length > 0) ||
      (c.def.kind === 'spell' && c.def.fx?.some(f => f.acts?.some(a => a.a === 'fusion')) &&
        view.canActivateSpell(p, c) && view.fusionOptions(p, c.id).length > 0));
  }
  function sample(deck, seed, count = 100) {
    const d = new Duel({ decks: [deck, deck], seed });
    const pl = d.P(0), all = pl.deck.slice();
    let playable = 0;
    for (let i = 0; i < count; i++) {
      pl.deck = all.slice();
      d.shuffle(pl.deck);
      pl.hand = pl.deck.splice(0, RULES.HAND);
      if (canOpen(d, 0)) playable++;
    }
    return { playable, count, hand: pl.hand.map(c => c.id) };
  }
  function performance(deck, stats, opening) {
    const p = {};
    if (typeof opening === 'boolean') p.opening = opening;
    if (CARDS[deck.ace]?.kind === 'monster' && (deck.extra.includes(deck.ace) || deck.main.includes(deck.ace)))
      p.ace = !!stats.faceUpSummons?.includes(deck.ace);
    return p;
  }

  // 自组牌优先使用玩家自己的战绩。没有历史时，用重合卡位最多的预设作参考。
  function estimate(key, variant, mine, rows) {
    const own = profile(key, variant);
    if (own) return { rate: own.wins / own.games, reason: '按同组对手的模拟胜率匹配' };
    const history = rows?.find(r => r.key === key);
    if (history?.games >= 5)
      return { rate: (history.wins + 2) / (history.games + 4), reason: '参考自组卡组的 ' + history.games + ' 局战绩' };
    const counts = new Map();
    for (const id of mine.main.concat(mine.extra)) counts.set(id, (counts.get(id) || 0) + 1);
    let best = 0, ref;
    for (const [k, d] of Object.entries(opponents)) {
      const left = new Map(counts);
      let hits = 0;
      for (const id of d.main.concat(d.extra)) {
        if (left.get(id) > 0) { hits++; left.set(id, left.get(id) - 1); }
      }
      const overlap = hits / Math.max(mine.main.length + mine.extra.length, d.main.length + d.extra.length);
      if (overlap > best) { best = overlap; ref = k; }
    }
    const similar = best >= .45 && profile(ref);
    return similar ? { rate: similar.wins / similar.games, reason: '按相近预设「' + opponents[ref].name + '」估算' }
      : { rate: .5, reason: '自组战绩不足 5 局，先从中等对手开始' };
  }
  function suggest(key, mine, mineVariant, oppVariant, rows) {
    const { rate, reason } = estimate(key, mineVariant, mine, rows);
    // 固定配方随默认强化组推荐，明确选择经典或竞技时保留该版本的筛选。
    const pool = oppVariant === 'standard' ? opponents : PLAY_DECKS;
    return Object.keys(pool).filter(k => k !== key).map(k => {
      const r = profile(k, oppVariant);
      return { key: k, gap: Math.abs(rate - r.wins / r.games), reason };
    }).sort((a, b) => a.gap - b.gap).slice(0, 3);
  }
  const api = { profile, keyFor, pct, canOpen, sample, performance, suggest };
  if (node) module.exports = api; else root.Matchup = api;
})(globalThis);
