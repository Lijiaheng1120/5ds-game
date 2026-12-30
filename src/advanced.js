// 两套原创教学牌表。复用通用卡效、连锁和响应时机，卡片不占第三方卡库的编号。
(function (root) {
  'use strict';
  const repeat = (id, n = 3) => Array(n).fill(id);
  const decks = {
    tideRitual: {
      name: '潮汐仪式', skill: 'security', ace: 'tide_archon',
      plan: '用潮汐领航员找到缺少的仪式卡。发动潮汐之仪，解放手牌或场上的其他怪兽凑满 8 星。可用一只王冠鲸，或两只 4 星怪兽。优先解放能抽牌的潮汐珠贝。',
      main: [...repeat('tide_archon'), ...repeat('tide_circle'), ...repeat('tide_oracle'), ...repeat('tide_pearl'),
        ...repeat('tide_crown'), ...repeat('p55144522', 2), 'p12580477', 'mirror_force', 'defense_draw', 'mst'],
      extra: [],
    },
    starXyz: {
      name: '星轨超量', skill: 'security', ace: 'star_eclipse',
      plan: '通常召唤星轨架桥机，从卡组特召中继机。将两只表侧 4 星怪兽叠放成 4 阶超量怪兽，点它发动效果。蚀日炮破坏卡片，罗盘补充手牌。',
      main: [...repeat('star_frame'), ...repeat('star_relay'), ...repeat('star_path'), ...repeat('max_warrior'),
        'double_summon', 'double_summon', 'monster_reborn', ...repeat('p55144522', 2), 'mirror_force', 'defense_draw', 'mst', 'p12580477'],
      extra: [...repeat('star_eclipse'), ...repeat('star_compass')],
    },
  };
  function configure(cards) {
    const add = (id, name, text, data) => {
      cards[id] = { id, name, text, short: text, notes: [], impl: 'custom', batch: '2.8', original: true, fx: [], ...data };
    };
    const monster = (level, atk, def, race) => ({
      kind: 'monster', mtype: 'effect', tuner: false, level, atk, def, race, attr: '水', arch: '潮汐',
    });
    const machine = (atk, def) => ({ ...monster(4, atk, def, '机械'), attr: '光', arch: '星轨' });
    add('tide_circle', '潮汐之仪', '从手牌或自己场上解放等级合计恰好 8 星的怪兽，将手牌 1 只「潮汐领主」仪式召唤。',
      { kind: 'spell', sub: 'Ritual', fx: [{ t: 'act', acts: [{ a: 'ritual' }] }] });
    add('tide_archon', '潮汐领主', '仅可由「潮汐之仪」召唤。登场回复 1000 LP。贯通。免于首次效果破坏。',
      { ...monster(8, 3100, 2400, '海龙'), mtype: 'ritual', cannotNormal: true, cannotSpecial: true,
        pierce: true, fx: [{ t: 'pierce' }, { t: 'effectShieldOnce' }, { t: 'trig', on: 'ss', acts: [{ a: 'heal', n: 1000 }] }] });
    add('tide_oracle', '潮汐领航员', '通常召唤成功时，从卡组将 1 张「潮汐之仪」或「潮汐领主」加入手牌。',
      { ...monster(4, 1600, 1300, '魔法师'), fx: [{ t: 'trig', on: 'summon',
        acts: [{ a: 'search', f: { ids: ['tide_circle', 'tide_archon'] } }] }] });
    add('tide_pearl', '潮汐珠贝', '被「潮汐之仪」解放送去墓地时，自己抽 1 张卡。',
      { ...monster(4, 1400, 1800, '水'), fx: [{ t: 'trig', on: 'ritualMat', acts: [{ a: 'draw', n: 1 }] }] });
    add('tide_crown', '深潮王冠鲸', '每年潮汛，群鲸都追随它的王冠穿越深海，游回繁星映照的浅湾。',
      { ...monster(8, 2600, 2100, '鱼'), mtype: 'normal' });
    add('star_frame', '星轨架桥机', '通常召唤成功时，从卡组特殊召唤 1 只「星轨中继机」。',
      { ...machine(1500, 1500), fx: [{ t: 'trig', on: 'summon', acts: [{ a: 'deckSS', f: { ids: ['star_relay'] } }] }] });
    add('star_relay', '星轨中继机', '自己场上有表侧「星轨」怪兽时，可从手牌特殊召唤这张卡。',
      { ...machine(1600, 1600), fx: [{ t: 'handSS', cond: 'arch', arch: '星轨' }] });
    add('star_path', '星轨探路机', '自己场上没有怪兽时，可从手牌特殊召唤这张卡。',
      { ...machine(1700, 1100), fx: [{ t: 'handSS', cond: 'empty' }] });
    const xyz = (atk, def, act) => ({ ...machine(atk, def), mtype: 'xyz', level: 0, rank: 4, xyzCount: 2,
      fx: [{ t: 'trig', on: 'ignite', perCopy: true, cost: { detach: 1 }, acts: [act] }] });
    add('star_eclipse', '星轨蚀日炮', '4 星怪兽 × 2。每回合 1 次，取除 1 个超量素材，破坏对方场上 1 张卡。',
      xyz(2600, 2000, { a: 'destroy', what: 'card', side: 'opp' }));
    add('star_compass', '星轨罗盘', '4 星怪兽 × 2。每回合 1 次，取除 1 个超量素材，自己抽 1 张卡。',
      xyz(2300, 2700, { a: 'draw', n: 1 }));
  }

  const blocked = (d, p, type) => d.over() || d.current !== p || d.phase !== 'main' ||
    d.P(p).redFusionTurn === d.turn || d.barrierActive(type);
  const sameGroup = (group, uids) => Array.isArray(uids) && group.length === uids.length && group.every(m => uids.includes(m.uid));
  // 仪式计算等级之和，超量计算同等级的张数。每个实例只能投入一次。
  function combinations(cards, required, cost, valid) {
    const result = [];
    function visit(start, left, group) {
      if (!left) {
        if (valid(group)) result.push(group);
        return;
      }
      for (let i = start; i < cards.length; i++) {
        const n = cost(cards[i]);
        if (n > 0 && n <= left) visit(i + 1, left - n, group.concat(cards[i]));
      }
    }
    visit(0, required, []);
    return result;
  }
  function ritualOptions(p) {
    if (blocked(this, p, 'ritual')) return [];
    const pl = this.P(p), sc = pl.hand.find(c => c.id === 'tide_archon');
    if (!sc) return [];
    const source = pl.hand.concat(this.allMonsters(p)).filter(c => c !== sc && c.def.kind === 'monster' && c.def.mtype !== 'xyz');
    const space = this.freeZone(p) >= 0;
    const combos = combinations(source, sc.def.level, c => this.level(c), g => space || g.some(c => pl.monsters.includes(c)));
    return combos.length ? [{ sc, combos }] : [];
  }
  function xyzOptions(p) {
    if (blocked(this, p, 'xyz')) return [];
    const result = [], seen = new Set();
    for (const sc of this.P(p).extra) {
      if (sc.def.mtype !== 'xyz' || seen.has(sc.id)) continue;
      seen.add(sc.id);
      const choices = this.faceUpMonsters(p).filter(c =>
        !c.def.token && c.def.mtype !== 'xyz' && this.level(c) === sc.def.rank);
      const combos = combinations(choices, sc.def.xyzCount, () => 1, () => true);
      if (combos.length) result.push({ sc, combos });
    }
    return result;
  }
  async function selectMaterials(d, p, route, type) {
    const { sc, combos } = route, pl = d.P(p);
    if (type === 'ritual' && combos.length === 1) return combos[0];
    const describe = m => {
      const zone = pl.monsters.indexOf(m);
      const where = zone === -1 ? '手牌' : '场上' + (zone + 1);
      return `【${where}】${m.def.name}★${d.level(m)}`;
    };
    const options = combos.map((g, i) => ({ value: i, label: g.map(describe).join(' ＋ ') }));
    const verb = type === 'xyz' ? '叠放素材' : '解放素材';
    const i = await d.ask1(p, `「${sc.def.name}」选择${verb}`, options, type === 'xyz' && !!d.controllers[p],
      { kind: type + 'Materials', groups: combos });
    return combos[i];
  }
  async function resolveRitual(d, p) {
    const route = d.ritualOptions(p)[0];
    if (!route) { d.log('无法仪式召唤，素材保留'); return; }
    const { sc } = route, pl = d.P(p);
    const group = await selectMaterials(d, p, route, 'ritual');
    if (!group || d.over()) return;
    // 仪式解放发生在魔法结算时，不作为发动费用。手牌和场地都可供解放。
    for (const m of group) {
      d.removeFrom(pl.hand, m);
      d.toGY(m);
    }
    d.removeFrom(pl.hand, sc);
    d.place(p, sc, 'atk', 'ritual');
    if (d.stats && !d.sim) d.stats[p].rituals.push(sc.id);
    d.log(`${pl.name} 解放「${group.map(m => m.def.name).join('」「')}」，仪式召唤「${sc.def.name}」`);
    await d.summonFx(sc, 'ritual', group);
    for (const m of group) if (d.P(m.owner).gy.includes(m)) await d.gTrig(m, 'ritualMat', { summon: sc });
    d.changed();
  }
  async function xyzSummon(p, extraUid, materialUids) {
    const opts = this.xyzOptions(p), pl = this.P(p);
    if (!opts.length) return { ok: false, err: '需要符合阶级要求的表侧怪兽' };
    if (extraUid == null) {
      const choices = opts.map(({ sc }) => ({ value: sc.uid, card: sc, label: `${sc.def.name} · ${sc.def.rank} 阶 · ATK ${sc.def.atk}` }));
      extraUid = opts.length === 1 ? opts[0].sc.uid : await this.ask1(p, '选择超量怪兽', choices, !!this.controllers[p], { kind: 'xyz' });
      if (extraUid == null) return { ok: false };
    }
    const sc = pl.extra.find(c => c.uid === extraUid), route = opts.find(o => o.sc.id === sc?.id);
    if (!route) return { ok: false, err: '不能超量召唤这只怪兽' };
    const group = materialUids == null ? await selectMaterials(this, p, route, 'xyz')
      : route.combos.find(g => sameGroup(g, materialUids));
    if (!group) return materialUids == null ? { ok: false } : { ok: false, err: '超量素材不合要求' };
    if (this.over() || !pl.extra.includes(sc) || group.some(m => !pl.monsters.includes(m))) return { ok: false };
    const zone = pl.monsters.indexOf(group[0]);
    for (const m of group) {
      pl.monsters[pl.monsters.indexOf(m)] = null;
      this.resetCard(m);
      m.banishLeave = false;
    }
    this.removeFrom(pl.extra, sc);
    sc.overlay = group.slice();
    this.place(p, sc, 'atk', 'xyz', zone);
    if (this.stats && !this.sim) this.stats[p].xyzs.push(sc.id);
    this.log(`${pl.name} 将「${group.map(m => m.def.name).join('」「')}」叠放，超量召唤「${sc.def.name}」`);
    await this.summonFx(sc, 'xyz', group);
    return { ok: true };
  }
  // 取除是发动费用，即使效果被无效也不会退回。素材按原持有者分配送墓。
  async function detach(p, c, n) {
    if (this.controllerOf(c) !== p || !c.faceUp || !(c.overlay?.length >= n)) return false;
    const uids = c.overlay.length === n ? c.overlay.map(m => m.uid) :
      await this.choose(p, { kind: 'detach', prompt: `选择取除的 ${n} 个超量素材`, min: n, max: n,
        options: c.overlay.map(m => ({ value: m.uid, card: m, label: m.def.name })) });
    if (this.over() || !c.overlay || uids.length !== n) return false;
    const release = c.overlay.filter(m => uids.includes(m.uid));
    if (release.length !== n) return false;
    for (const m of release) {
      this.removeFrom(c.overlay, m);
      this.toGY(m, '作为超量素材被取除');
    }
    return true;
  }

  function install(Duel) {
    const D = Duel.prototype;
    const { gCanActs, gDoActs, gActsText } = D;
    D.xyzOptions = xyzOptions;
    D.xyzSummon = xyzSummon;
    D.ritualOptions = ritualOptions;
    D.detach = detach;
    D.gCanActs = function (p, acts, src, ctx) {
      if (acts?.[0]?.a === 'ritual') return !!this.ritualOptions(p).length;
      return gCanActs.call(this, p, acts, src, ctx);
    };
    D.gActsText = function (acts) {
      return acts?.[0]?.a === 'ritual' ? '仪式召唤潮汐领主' : gActsText.call(this, acts);
    };
    D.gDoActs = function (p, acts, src, ctx) {
      if (acts?.[0]?.a === 'ritual') return resolveRitual(this, p);
      return gDoActs.call(this, p, acts, src, ctx);
    };
  }
  const api = { decks, configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.YGOAdvanced = api;
})(globalThis);
