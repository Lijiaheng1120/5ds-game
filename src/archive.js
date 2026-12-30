(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const { CARDS, SKILLS, isExtra } = node ? require('./cards') : root.YGOCards;
  const schema = node ? require('./review-schema') : root.YGOReviewSchema;
  const journey = node ? require('./journey') : root.YGOJourney;
  const arena = node ? require('./arena') : root.YGOArena;
  const keys = ['ygo-progress-v1', 'ygo-decks', 'ygo-arena-v1', 'ygo-puzzles-v1', 'ygo-review-v1'];
  const plain = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const owns = (obj, k) => typeof k === 'string' && Object.hasOwn(obj, k);
  function validDeck(d, ready = false) {
    if (!plain(d) || !owns(SKILLS, d.skill) || !Array.isArray(d.main) || !Array.isArray(d.extra)
      || d.main.length < 20 || d.main.length > 30 || d.extra.length > 6) return false;
    const count = new Map();
    return d.main.concat(d.extra).every((id, i) => {
      if (!owns(CARDS, id)) return false;
      const c = CARDS[id];
      count.set(id, (count.get(id) || 0) + 1);
      return count.get(id) <= 3 && isExtra(c) === (i >= d.main.length)
        && (!ready || c.impl === 'custom' || c.impl === 'full');
    });
  }
  function cleanDeck(deck, ready = false) {
    if (!validDeck(deck, ready)) throw new Error('卡组数量、区域、技能或可用卡范围不符合要求');
    const name = typeof deck.name === 'string' ? deck.name.trim().slice(0, 60) : '';
    return { name: name || '分享卡组', skill: deck.skill, main: deck.main.slice(), extra: deck.extra.slice(),
      ace: [...deck.main, ...deck.extra].includes(deck.ace) ? deck.ace : deck.extra.at(-1) || deck.main[0] };
  }
  function safeTree(x, depth = 0) {
    if (depth > 32) return false;
    if (typeof x === 'string') return !x.includes('\u0000');
    if (typeof x === 'number') return Number.isFinite(x);
    if (!x || typeof x !== 'object') return true;
    return Object.entries(x).every(([k, v]) => !['__proto__', 'prototype', 'constructor'].includes(k) &&
      !/[<>"\u0000]/.test(k) && safeTree(v, depth + 1));
  }
  function validate(archive) {
    if (!plain(archive) || archive.format !== 'speed-duel/2' || !plain(archive.data)
      || Object.keys(archive.data).some((k) => !keys.includes(k)) || !safeTree(archive.data)) throw new Error('无法识别的存档格式或字段');
    const data = archive.data, s = data[keys[0]], decks = data[keys[1]];
    const counter = (n) => Number.isSafeInteger(n) && n >= 0;
    if (!plain(s) || !counter(s.gems) || !plain(s.stats) || !plain(s.coll) || !plain(s.story)
      || !Object.entries(s.coll).every(([id, n]) => owns(CARDS, id) && counter(n) && n <= 3)
      || !Array.isArray(s.replays) || s.replays.length > 8 || !s.replays.every(schema.validReport)
      || !Object.values(s.stats).every(counter) || !Array.isArray(s.history)
      || !s.history.every((r) => plain(r) && (!r.mine || typeof r.mine === 'string'))
      || ![s.story, s.tutorial, s.claimed].every((items) => plain(items) && Object.values(items).every((n) => counter(n) || typeof n === 'boolean'))) {
      throw new Error('存档缺少有效的进度、收藏或战报');
    }
    if (s.journey != null && !journey.valid(s.journey)) throw new Error('单机旅程或赛程进度损坏');
    if (s.career != null && (!plain(s.career) || !counter(s.career.xp) || !counter(s.career.shards))) throw new Error('生涯进度损坏');
    if (s.campaign != null && (!plain(s.campaign) || !plain(s.campaign.cleared))) throw new Error('支线进度损坏');
    if (!Array.isArray(decks) || new Set(decks.map((d) => d?.id)).size !== decks.length ||
        !decks.every((d) => validDeck(d) && typeof d.id === 'string' && /^[\w-]+$/.test(d.id)
          && !Object.hasOwn(Object.prototype, d.id) && typeof d.name === 'string')) throw new Error('存档中的卡组不合规');
    if (data[keys[2]] != null && !arena.validSave(data[keys[2]])) throw new Error('竞技场存档损坏');
    if (data[keys[3]] != null && !schema.validPuzzles(data[keys[3]])) throw new Error('残局存档损坏');
    if (data[keys[4]] != null && !schema.validStats(data[keys[4]])) throw new Error('胜率存档损坏');
    return { format: archive.format, data };
  }
  const api = { keys, validDeck, cleanDeck, validate };
  if (node) module.exports = api; else root.YGOArchive = api;
})(this);
