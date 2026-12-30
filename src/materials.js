(function (root) {
  'use strict';
  // 决斗时传入实际等级，实验室用印刷等级。系列名兼容旧卡池的两种字段。
  const inSeries = (c, name) => !name || c.arch === name || c.archetype === name || (c.en || '').includes(name);
  function tunerFits(t, sc) {
    return (!sc.tunerIds || sc.tunerIds.includes(t.id)) && (!sc.needTuner || t.id === sc.needTuner) && (!sc.tunerName || t.en === sc.tunerName)
      && (!sc.tunerRace || t.race === sc.tunerRace) && inSeries(t, sc.tunerArch) && (!sc.tunerAttr || t.attr === sc.tunerAttr);
  }
  function nonTunerFits(c, sc) {
    return (!sc.nonTunerAttr || c.attr === sc.nonTunerAttr) && (!sc.nonTunerRace || c.race === sc.nonTunerRace)
      && (!c.onlySynchroArch || inSeries(sc, c.onlySynchroArch)) && (!sc.nonTunerNormal || c.mtype === 'normal') && inSeries(c, sc.nonTunerArch);
  }
  function level(c, sc, current = c.level) {
    return c.id === 'p71971554' && sc.id !== 'p2322421' ? Math.max(1, current - 2) : current;
  }
  function configure(cards) {
    const update = (id, patch) => { if (cards[id]) Object.assign(cards[id], patch); };
    for (const [id, effect] of Object.entries({
      p6142213: 'rocket', p24996659: 'wattProtection', p71971554: 'roadLevel', p8594079: 'jurracProtection',
    })) {
      if (cards[id]) update(id, { impl: 'custom', fx: [{ t: effect }], short: cards[id].text });
    }
    update('p13574687', { maxNonTuners: 1, fx: [{ t: 'trig', on: 'ignite', opt1: true,
      acts: [{ a: 'destroy', what: 'mon', side: 'any', faceUp: true, burnHalf: true }] }] });
    update('p2772236', { nonTunerRace: '雷', fx: [{ t: 'direct' }, { t: 'hitToDeck' }] });
    update('p2322421', { fx: [{ t: 'trig', on: 'ignite', opt1: true,
      acts: [{ a: 'deckSS', f: { kind: 'monster', lvMax: 2, races: ['战士', '机械'] } }] }] });
    update('p17548456', { nonTunerRace: '恐龙', fx: [{ t: 'trig', on: 'synchro',
      acts: [{ a: 'destroyAll', who: 'all', what: 'card' }, { a: 'revive', f: { tuner: true }, optional: true }] }] });
    update('p24943456', { nonTunerArch: 'T.G.' });
    update('p31632536', { nonTunerAttr: '火' });
    update('p8611007', { nonTunerAttr: '火' });
    update('p31385077', { nonTunerAttr: '暗' });
    update('p69514125', { nonTunerAttr: '光' });
  }
  const canSubstitute = (c, sc) => !!sc.tunerSubstitute && c.arch === sc.tunerSubstitute;
  const isScrap = (c) => c.arch === 'Scrap' || c.id === 'p45815891';
  // 废铁客迈拉限制的是整组素材，单独检查它和同调怪兽的等级不足以判断。
  const groupFits = (group, sc) => !group.some(c => c.id === 'p56746202') || (isScrap(sc) && group.every(isScrap));
  const api = { configure, tunerFits, nonTunerFits, level, canSubstitute, groupFits };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YGOMaterials = api;
})(this);
