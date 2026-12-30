(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const record = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const text = (v) => typeof v === 'string';
  const count = (v) => Number.isSafeInteger(v) && v >= 0;
  const bit = (v) => v === 0 || v === 1;
  const bool = (v) => typeof v === 'boolean';
  const optional = (value, check) => value == null || check(value);
  const list = (v, check) => Array.isArray(v) && v.every(check);
  const pair = (v, check) => list(v, check) && v.length === 2;
  const distinct = (items, field) => new Set(items.map((v) => v[field])).size === items.length;
  const token = (v) => text(v) && /^[\w-]+$/.test(v);
  const safe = (check) => (data) => {
    try { return !!check(data); } catch (_) { return false; }
  };

  // 存储层只在校验牌表和残局时读取对应的纯函数，加载时不依赖脚本顺序。
  function deck(d) {
    const report = node ? require('./report') : root.YGOReport;
    return record(d) && text(d.name) && text(d.skill) && report.playableDeck(d) && optional(d.lp, count)
      && optional(d.variant, v => ['classic', 'standard', 'competitive'].includes(v));
  }
  function validPuzzles(items) {
    const puzzle = node ? require('./puzzle') : root.YGOPuzzle;
    return list(items, (p) => record(p) && token(p.id) && bool(p.hard)
      && pair(p.players, (s) => record(s) && text(s.key) && deck(s.deck))
      && !puzzle.validate(p)) && distinct(items, 'id');
  }
  function validMetrics(m, games) {
    return record(m) && [m.first, m.firstWins, m.second, m.secondWins, m.ace, m.aceGames, m.opening, m.openingGames].every(count)
      && m.first + m.second <= games && m.firstWins <= m.first && m.secondWins <= m.second
      && m.ace <= m.aceGames && m.aceGames <= games && m.opening <= m.openingGames && m.openingGames <= games;
  }
  function validStats(data) {
    return record(data) && data.v === 1 && optional(data.last, text) && optional(data.imported, count)
      && list(data.rows, (r) => record(r) && text(r.key) && text(r.name)
        && [r.games, r.wins, r.turns, r.hard, r.hardWins].every(count)
        && r.wins <= r.games && r.hard <= r.games && r.hardWins <= r.hard && r.hardWins <= r.wins
        && r.wins - r.hardWins <= r.games - r.hard && optional(r.metrics, m => validMetrics(m, r.games)))
      && distinct(data.rows, 'key');
  }

  function player(p, side) {
    const slot = (c) => c === null || (record(c) && text(c.name) && optional(c.id, text)
      && !(side === 1 && c.faceUp === false && c.id != null)
      && optional(c.materials, n => c.id != null && count(n) && n <= 5)
      && [c.level, c.atk, c.def].every((n) => optional(n, Number.isFinite)));
    return record(p) && text(p.name) && Number.isFinite(p.lp) && [p.hand, p.deck, p.gy].every(count)
      && [p.extra, p.banished, p.speed, p.shield].every((n) => optional(n, count))
      && [p.st, p.monsters].every((zone) => list(zone, slot) && zone.length <= 5);
  }
  function event(e) {
    return record(e) && text(e.message) && optional(e.turn, count) && optional(e.actor, bit)
      && optional(e.type, token) && optional(e.phase, token) && optional(e.actorName, text)
      && optional(e.players, (players) => pair(players, player))
      && optional(e.canSynchro, (ids) => list(ids, text))
      && optional(e.canAdvanced, (ids) => list(ids, text))
      && optional(e.canFusion, (ids) => list(ids, text))
      && optional(e.choice, (c) => record(c) && ['action', 'response'].includes(c.kind)
        && bool(c.chosen) && optional(c.direct, Number.isFinite));
  }
  function frames(f, length, total) {
    if (!record(f) || f.v !== 1 || !Array.isArray(f.cards) || f.cards[0] !== null
      || !list(f.early, event) || !Array.isArray(f.rows)
      || f.rows.length !== length + f.early.length || (total != null && total !== f.rows.length)) return false;
    if (!f.cards.slice(1).every((c) => Array.isArray(c) && (c.length === 7 || (c.length === 8 && text(c[0]) && count(c[7]) && c[7] <= 5)) && optional(c[0], text)
      && bit(c[1]) && bit(c[2]) && bit(c[6]) && c.slice(3, 6).every((n) => optional(n, Number.isFinite)))) return false;
    // 每侧 9 个数值和 10 个卡位，卡位的值只能引用现有字典条目。
    return f.rows.every((row) => {
      if (row === null) return true;
      if (!Array.isArray(row) || row.length % 2 || row.length > 76) return false;
      let prev = -1;
      for (let i = 0; i < row.length; i += 2) {
        const k = row[i], value = row[i + 1];
        if (!count(k) || k >= 38 || k <= prev || !Number.isFinite(value)) return false;
        if (k % 19 >= 9) {
          if (!count(value) || value >= f.cards.length) return false;
          if (k >= 19 && value && !f.cards[value][2] && f.cards[value][0] != null) return false;
        }
        prev = k;
      }
      return true;
    });
  }
  function validReport(r) {
    return record(r) && token(r.id) && list(r.events, event)
      && [r.mine, r.opp, r.reason, r.storyId, r.mode, r.myDeckKey, r.oppKey].every((s) => optional(s, text))
      && [r.time, r.turns, r.totalEvents, r.oppLP, r.myLP].every((n) => optional(n, count))
      && optional(r.seed, Number.isSafeInteger) && optional(r.first, bit)
      && optional(r.performance, p => record(p) && optional(p.ace, bool) && optional(p.opening, bool))
      && [r.win, r.hard, r.riding, r.custom].every((v) => optional(v, bool))
      && optional(r.decks, (decks) => pair(decks, deck))
      && optional(r.insights, (items) => list(items, (x) => record(x) && text(x.title) && text(x.text)
        && optional(x.turn, count) && optional(x.level, token)))
      && optional(r.frames, (f) => frames(f, r.events.length, r.totalEvents));
  }
  const api = { validPuzzles: safe(validPuzzles), validStats: safe(validStats), validReport: safe(validReport) };
  if (node) module.exports = api; else root.YGOReviewSchema = api;
})(this);
