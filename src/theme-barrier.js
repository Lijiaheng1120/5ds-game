(function (root) {
  'use strict';
  const add = [83326048], id = 'p83326048';
  const options = [{ label: '融合', value: 'fusion' }, { label: '同调', value: 'synchro' },
    { label: '仪式', value: 'ritual' }, { label: '超量', value: 'xyz' }];
  const flags = { fusion: 'barrierFusionTurn', synchro: 'barrierSynchroTurn', ritual: 'barrierRitualTurn', xyz: 'barrierXyzTurn' };
  const anyBarrier = d => d.barrierFusionTurn === d.turn || d.barrierSynchroTurn === d.turn ||
    d.barrierRitualTurn === d.turn || d.barrierXyzTurn === d.turn;
  const installed = new WeakSet();
  function configure(C) {
    const card = C[id];
    if (!card) return;
    const text = '宣言融合、同调、仪式或超量。直到回合结束，双方都不能特殊召唤宣言种类的怪兽，场上该种类的怪兽效果无效。同名卡每回合只能发动 1 张。';
    Object.assign(card, { name: '次元障壁', batch: '2.3', impl: 'custom', text, short: text, notes: [],
      fx: [{ t: 'act', acts: [{ a: 'barrier' }] }] });
  }

  const canUse = (d, p, c, ctx) => !d.over() && d.P(p).barrierUsedTurn !== d.turn &&
    c?.id === id && !c.faceUp && c.setTurn < d.turn && d.P(p).st.includes(c) &&
    !(ctx?.event === 'chain' && ctx.link?.card?.def?.sub === 'Counter');

  // 旧的复活、夺取和从额外卡组特召的效果依赖 cannotSpecial 选目标。
  // 只替换本局卡片实例的定义，模拟局面可独立恢复，基础卡池始终不变。
  function visit(d, fn) {
    for (const pl of d.players) for (const area of ['monsters', 'extra', 'gy', 'banished', 'hand', 'deck']) {
      for (const c of pl[area]) if (c) {
        fn(c);
        if (c.overlay) c.overlay.forEach(fn);
      }
    }
  }
  function lock(d, type) {
    d[flags[type]] = d.turn;
    visit(d, (c) => {
      if (c.def.mtype !== type) return;
      if (!c.def.cannotSpecial) {
        c.barrierOriginal = c.def;
        c.def = { ...c.def, cannotSpecial: true };
      }
      if (c.faceUp && d.zoneOf(c)?.area === 'monsters') c.negTurn = d.turn;
    });
    // 星尘龙在结束阶段从墓地特召的预约本回合失效。
    d.pendingReturn = d.pendingReturn.filter((r) => r.card.def.mtype !== type);
  }

  async function activate(d, p, c, ctx) {
    if (!canUse(d, p, c, ctx)) return false;
    const type = await d.ask1(p, '次元障壁 · 宣言一个怪兽种类', options, false, { kind: 'barrier', ctx });
    const option = options.find((x) => x.value === type);
    if (!option || !canUse(d, p, c, ctx)) return false;
    const pl = d.P(p);
    pl.barrierUsedTurn = d.turn;
    d.revealTrap(p, c);
    d.log(`📕 ${pl.name} 发动陷阱「次元障壁」，宣言${option.label}`);
    d.changed();
    await d.fx({ type: 'activate', card: c, p });
    await d.chainRun({ p, card: c, kind: 'trap', name: c.def.name, acts: [{ a: 'barrier', type }],
      resolve: async () => {
        lock(d, type);
        const msg = `本回合双方不能特殊召唤${option.label}怪兽，场上${option.label}怪兽的效果无效`;
        d.log(msg);
        await d.effectFx(c, msg);
      },
      after: () => { if (d.zoneOf(c)) d.toGY(c); },
    });
    d.changed();
    return true;
  }

  function install(Duel) {
    const D = Duel.prototype;
    if (installed.has(D)) return;
    installed.add(D);
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map((k) => [k, D[k]]));
    D.barrierActive = function (type) {
      return Object.hasOwn(flags, type) && this[flags[type]] === this.turn;
    };
    D.gCanActs = function (p, acts, c, ctx) {
      if (acts?.[0]?.a === 'barrier') return canUse(this, p, c, ctx);
      if (acts?.[0]?.a === 'fusion' && this.barrierActive('fusion')) return false;
      return base.gCanActs.call(this, p, acts, c, ctx);
    };
    D.gActsText = function (acts) {
      return acts?.[0]?.a === 'barrier' ? '本回合封锁融合、同调、仪式或超量' : base.gActsText.call(this, acts);
    };
    D.gResponses = function (p, ctx) {
      const out = base.gResponses.call(this, p, ctx);
      // 通用响应窗口仅在召唤时排除自由连锁陷阱，补上这一时点。
      if (ctx.event === 'summon') for (const c of this.P(p).st) if (c?.id === id && canUse(this, p, c, ctx)) {
        const f = c.def.fx[0];
        out.push({ type: 'st', card: c, f, label: '发动「次元障壁」', desc: this.gActsText(f.acts) });
      }
      return out;
    };
    D.gRespond = function (p, option, ctx) {
      if (option?.card?.id === id) return activate(this, p, option.card, ctx);
      return base.gRespond.call(this, p, option, ctx);
    };
    D.gIgnite = async function (p, c, key) {
      if (c?.id !== id) return base.gIgnite.call(this, p, c, key);
      return key === 'g:trap' && this.current === p && this.phase === 'main' && await activate(this, p, c)
        ? { ok: true } : { ok: false, err: '当前不能发动次元障壁' };
    };
    D.fusionOptions = function (p, spell) {
      return this.barrierActive('fusion') ? [] : base.fusionOptions.call(this, p, spell);
    };
    D.gDoActs = async function (p, acts, c, ctx) {
      // 发动没有被无效，仍要经过真红眼结合自己的结算及本回合召唤限制。
      if (acts?.[0]?.a === 'fusion' && this.barrierActive('fusion')) {
        this.log('次元障壁生效，无法融合召唤');
        return;
      }
      return base.gDoActs.call(this, p, acts, c, ctx);
    };
    D.synchroCombos = function (p, sc) {
      return this.barrierActive('synchro') ? [] : base.synchroCombos.call(this, p, sc);
    };
    D.chainRun = function (link) {
      const c = link.card;
      if (link.kind === 'monster' && flags[c?.def?.mtype] && this.zoneOf(c)?.area === 'monsters') {
        const resolve = link.resolve;
        link.resolve = async () => {
          if (c.faceUp && this.zoneOf(c)?.area === 'monsters' && this.barrierActive(c.def.mtype)) {
            this.log(`次元障壁使「${c.def.name}」的场上效果无效`);
            return;
          }
          return resolve.call(link);
        };
      }
      return base.chainRun.call(this, link);
    };
    D.changed = function () {
      if (anyBarrier(this)) {
        for (const pl of this.players) for (const c of pl.monsters) {
          if (c?.faceUp && this.barrierActive(c.def.mtype)) c.negTurn = this.turn;
        }
      }
      return base.changed.call(this);
    };
    // 旧效果可能先移出原区域再尝试放置，失败时仅归还尚未进入其他区域的卡片。
    const origins = new WeakMap();
    D.removeFrom = function (area, c) {
      if (c && this.barrierActive(c.def?.mtype) && area.includes(c)) {
        origins.set(c, { area, index: area.indexOf(c), turn: this.turn });
      }
      return base.removeFrom.call(this, area, c);
    };
    D.place = function (p, c, pos, kind, zone) {
      if (this.barrierActive(c?.def?.mtype) && ['special', 'fusion', 'synchro', 'ritual', 'xyz'].includes(kind)) {
        const origin = origins.get(c);
        if (origin?.turn === this.turn && !this.zoneOf(c) && !this.players.some(pl =>
          [pl.extra, pl.gy, pl.banished, pl.hand, pl.deck].some(area => area.includes(c)))) {
          origin.area.splice(origin.index, 0, c);
        }
        origins.delete(c);
        return false;
      }
      return base.place.call(this, p, c, pos, kind, zone);
    };
    D.beginTurn = function (first) {
      if (anyBarrier(this)) {
        visit(this, (c) => {
          if (c.barrierOriginal) { c.def = c.barrierOriginal; delete c.barrierOriginal; }
        });
      }
      return base.beginTurn.call(this, first);
    };
  }
  const api = { add, decks: {}, configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThemeBarrier = api;
})(globalThis);
