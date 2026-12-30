(function (root) {
  'use strict';
  const Cards = (typeof module !== 'undefined' && module.exports) ? require('./cards.js') : root.YGOCards;
  const { CARDS, SKILLS } = Cards;
  const ridingRules = () => typeof module !== 'undefined' && module.exports ? require('./riding.js') : root.YGORiding;

  // 起手按用户要求改为 5 张（Duel Links 原版为 4 张）；额外卡组按 Speed Duel 规则最多 6 张
  const RULES = { LP: 8000, HAND: 5, ZONES: 5, HAND_LIMIT: 6, EXTRA_MAX: 6 };

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  let UID = 1;
  function inst(id, owner) {
    const def = CARDS[id];
    if (!def) throw new Error('unknown card ' + id);
    return { uid: UID++, id, def, owner, faceUp: false, pos: 'atk', atkMod: 0, defMod: 0, tempAtk: 0,
      summonTurn: -1, summonKind: null, attacks: 0, posChanged: false, setTurn: -1, used: {} };
  }

  class Duel {
    constructor(opts) {
      this.rand = rng(opts.seed == null ? Date.now() : opts.seed);
      this.controllers = opts.controllers || [null, null];
      this.onChange = opts.onChange || function () {};
      this.onLog = opts.onLog || function () {};
      this.onFx = opts.onFx || null;
      this.shuffleDecks = opts.shuffle !== false;
      this.setup = typeof opts.setup === 'function' ? opts.setup : null;
      this.logs = [];
      this.turn = 0;
      this.current = opts.first == null ? 0 : opts.first;
      this.phase = 'setup';
      this.winner = null;
      this.endReason = '';
      this.pendingReturn = [];
      this.tempBanish = [];
      this.stats = [0, 1].map(() => ({ synchros: [], fusions: [], rituals: [], xyzs: [], summoned: [], kills: 0, traps: 0, spells: 0, dmg: {}, best: 0 }));
      this.battleOver = false;
      this.riding = opts.riding === true;
      this.players = opts.decks.map((d, i) => {
        if (d.main.length < 20 || d.main.length > 30) throw new Error('主卡组需 20-30 张');
        if (d.extra.length > RULES.EXTRA_MAX) throw new Error('额外卡组最多 ' + RULES.EXTRA_MAX + ' 张');
        const cnt = {};
        for (const id of d.main.concat(d.extra)) if ((cnt[id] = (cnt[id] || 0) + 1) > 3) throw new Error('同名卡最多 3 张：' + id);
        return {
          idx: i, name: d.name, lp: (opts.lp && opts.lp[i]) || RULES.LP, skill: d.skill, skillUsed: false,
          deck: d.main.map((id) => inst(id, i)), extra: d.extra.map((id) => { const c = inst(id, i); c.faceUp = true; return c; }),
          hand: [], gy: [], banished: [], monsters: Array(RULES.ZONES).fill(null), st: Array(RULES.ZONES).fill(null),
          summonsLeft: 1, spellUsed: false, noTribute: false,
        };
      });
      if (this.riding) ridingRules().init(this);
    }

    // ---------- 复制局面（AI 推演用，不触发动画 / 日志） ----------
    clone(seed) {
      const d = Object.create(Duel.prototype);
      Object.assign(d, this);
      const map = new Map();
      const cc = (c) => {
        if (!c) return c;
        if (!map.has(c)) {
          const n = { ...c, used: { ...c.used } };
          map.set(c, n);
          if (c.overlay) n.overlay = c.overlay.map(cc);
        }
        return map.get(c);
      };
      d.players = this.players.map((pl) => Object.assign({}, pl, {
        deck: pl.deck.map(cc), hand: pl.hand.map(cc), gy: pl.gy.map(cc), extra: pl.extra.map(cc), banished: pl.banished.map(cc),
        monsters: pl.monsters.map(cc), st: pl.st.map(cc) }));
      // 装备对象也可能在对方场上，等双方区域复制完成再重连。
      for (const [original, copy] of map) if (original.equipTo) copy.equipTo = map.get(original.equipTo) || null;
      d.pendingReturn = this.pendingReturn.map((r) => ({ card: cc(r.card) }));
      d.tempBanish = this.tempBanish.map((r) => ({ card: cc(r.card) }));
      d.tempSteal = (this.tempSteal || []).map((r) => ({ card: cc(r.card), from: r.from }));
      d.gOnce = Object.assign({}, this.gOnce || {});
      d.chain = []; d.chainBuild = null;
      d.laterFx = null; d.stats = null; d.ssOnce = Object.assign({}, this.ssOnce || {}); d.logs = []; d.onLog = function () {}; d.onChange = function () {}; d.onFx = null; d.sim = true;
      d.rand = rng(seed || 12345);
      return d;
    }

    // ---------- 基础工具 ----------
    log(msg) {
      if (this.sim) return;
      this.logs.push(msg); this.onLog(msg);
    }
    revealTrap(p, card) {
      card.faceUp = true;
      if (this.stats && !this.sim) this.stats[p].traps++;
    }
    opp(p) { return 1 - p; }
    P(p) { return this.players[p]; }
    over() { return this.winner !== null; }
    shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } }
    changed() {
      if (this.gCleanup) this.gCleanup();
      if (!this.resolvingChain && !this.chainBuild) this.checkHandWin();
      this.onChange(this);
    }
    // 动画/演出钩子：UI 可以 await 播放动画，测试中为空操作
    async fx(ev) { if (this.onFx && !this.over()) { try { await this.onFx(ev, this); } catch (e) { /* 演出失败不影响规则 */ } } }
    // 反制破坏可能嵌在另一方的连锁处理中，只覆盖本次破坏的统计归属。
    async killBy(p, c, why) {
      const before = this.killCredit;
      this.killCredit = { p, card: c };
      try { return await this.kill(c, why); } finally { this.killCredit = before; }
    }
    async kill(c, why, style) {
      if (!c || !this.zoneOf(c)) return;
      const battle = why && (why.includes('战斗') || why.includes('同归于尽'));
      const tribute = style === 'tribute' || (why && why.includes('解放'));
      if (!battle && !tribute && this.effectImmune(c)) {
        this.log(`🛡 ${c.def.name} 不会被效果破坏`);
        await this.effectFx(c, '不会被效果破坏！');
        return;
      }
      if (!battle && !tribute && !c.effectShieldUsed && this.gHas(c, 'effectShieldOnce')) {
        c.effectShieldUsed = true;
        this.log(`🛡 ${c.def.name} 免于首次效果破坏`);
        await this.effectFx(c, '免于首次效果破坏');
        return;
      }
      await this.fx({ type: 'destroy', card: c, style: style || (why && why.includes('解放') ? 'tribute' : 'destroy') });
      const ctl0 = this.controllerOf(c), wasFaceUp = c.faceUp;
      if (this.stats && !this.sim && ctl0 != null && c.def.kind === 'monster' && !tribute) {
        const source = this.killCredit?.card === c ? this.killCredit.p : this.dmDestroyer ?? this.presetSource?.p ?? this.current;
        const actor = battle ? this.opp(ctl0) : source;
        if (actor !== ctl0) this.stats[actor].kills++;
      }
      this.toGY(c, why);
      if (c.def.pool && c.def.kind === 'monster' && !this.over() && this.P(c.owner).gy.includes(c)) {
        c.lastCtl = ctl0;
        await this.gTrig(c, 'died', { tribute, battle, wasFaceUp });
      }
    }
    async hurt(p, n, why) {
      if (n <= 0 || this.over()) return 0;
      if (why && /战斗|贯通|反弹|直接攻击/.test(why) && this.noDmgTurn && this.noDmgTurn.turn === this.turn && this.noDmgTurn.p === p && this.phase === 'battle') return 0;
      if (this.riding) n = ridingRules().absorb(this, p, n);
      if (!n) return 0;
      const before = this.P(p).lp;
      await this.fx({ type: 'damage', p, n, from: this.P(p).lp, to: Math.max(0, this.P(p).lp - n) });
      this.damage(p, n, why, true);
      return before - this.P(p).lp;
    }
    async summonFx(c, how, materials) { this.changed(); await this.fx({ type: 'summon', card: c, how, materials }); if (this.gAfterSummon) await this.gAfterSummon(c, how); }
    async effectFx(c, text) { this.changed(); await this.fx({ type: 'effect', card: c, text }); }

    async choose(p, req) {
      const ctl = this.controllers[p];
      if (!ctl) return req.optional ? [] : req.options.slice(0, req.min || 1).map((o) => o.value);
      const r = await ctl.choose(this, p, req);
      return Array.isArray(r) ? r : (r == null ? [] : [r]);
    }
    async ask1(p, prompt, options, optional, ctx) {
      if (!options.length) return null;
      const r = await this.choose(p, Object.assign({ prompt, options, min: optional ? 0 : 1, max: 1, optional: !!optional }, ctx || {}));
      return r.length ? r[0] : null;
    }
    async yesNo(p, prompt, ctx) {
      const r = await this.ask1(p, prompt, [{ label: '发动', value: true }, { label: '不发动', value: false }], false, Object.assign({ kind: 'yesno' }, ctx || {}));
      return r === true;
    }

    level(c) { return c.def.mtype === 'xyz' ? 0 : (c.used?.levelOverride || c.lvSet || c.def.level || 0) + (c.used?.roadBonus || 0) + (c.used?.levelDelta || 0); }
    materialLevel(c, sc) { return Cards.Materials.level(c.def, sc.def, this.level(c)); }
    handZero(p) { return this.P(p).hand.length === 0; }
    isInf(c) { return c && c.def.archetype === 'infernity'; }
    effectImmune(c) {
      if (c.negTurn === this.turn) return false;
      const ctl = this.controllerOf(c);
      if (c.id === 'hundred_eyes' && c.faceUp) return true;
      if (c.id === 'infernity_guardian' && c.faceUp && ctl != null && this.handZero(ctl)) return true;
      if (c.def.pool && this.gHas(c, 'effImmune')) return true;
      return false;
    }
    // 效果对象只在选取时判定。素材、解放、战斗和不取对象的效果不走这里。
    canTargetEffect(c, p = this.presetSource?.p ?? this.current) {
      return c?.darkShield !== this.turn || !c.faceUp || !this.zoneOf(c) || p === this.controllerOf(c);
    }
    atk(c, ctx) {
      let base = c.def.atk;
      if (c.id === 'speed_warrior' && c.negTurn !== this.turn && c.summonKind === 'normal' && c.summonTurn === this.turn && this.phase === 'battle') base *= 2;
      if (c.noTribAtk != null) base = c.noTribAtk;
      let v = base + c.atkMod + c.tempAtk + (this.zoneOf(c) ? this.gAtkBonus(c, 'atk') : 0);
      if (ctx && ctx.battleBonus) v += ctx.battleBonus;
      return Math.max(0, v);
    }
    defv(c) { return Math.max(0, c.def.def + c.defMod + (this.zoneOf(c) ? this.gAtkBonus(c, 'def') : 0)); }
    zoneOf(c) {
      for (const pl of this.players) {
        let i = pl.monsters.indexOf(c); if (i >= 0) return { p: pl.idx, area: 'monsters', i };
        i = pl.st.indexOf(c); if (i >= 0) return { p: pl.idx, area: 'st', i };
      }
      return null;
    }
    faceUpMonsters(p) { return this.P(p).monsters.filter((c) => c && c.faceUp); }
    allMonsters(p) { return this.P(p).monsters.filter(Boolean); }
    freeZone(p, area) {
      if ((!area || area === 'monsters') && this.P(p).redFusionTurn === this.turn) return -1;
      return this.P(p)[area || 'monsters'].indexOf(null);
    }

    damage(p, n, why, shieldChecked = false) {
      if (n <= 0 || this.over()) return;
      if (this.riding && !shieldChecked) n = ridingRules().absorb(this, p, n);
      if (!n) return;
      const pl = this.P(p);
      pl.lp = Math.max(0, pl.lp - n);
      if (this.stats) { const st = this.stats[this.opp(p)]; st.dmg[this.turn] = (st.dmg[this.turn] || 0) + n; st.best = Math.max(st.best, st.dmg[this.turn]); }
      this.log(`💥 ${pl.name} 受到 ${n} 点伤害${why ? '（' + why + '）' : ''}，剩余 LP ${pl.lp}`);
      if (pl.lp <= 0) this.lose(p, 'LP 归零');
    }
    lose(p, reason) {
      if (this.over()) return;
      this.winner = this.opp(p);
      this.endReason = reason;
      this.phase = 'over';
      this.log(`🏁 ${this.P(p).name} ${reason}，${this.P(this.winner).name} 获胜！`);
    }

    checkHandWin() {
      if (this.over()) return;
      for (const pl of this.players) {
        if (pl.hand.length < 5 || !pl.hand.some((x) => x.def.seal === 1)) continue;
        if (pl.hand.reduce((mask, x) => mask | x.def.seal, 0) === 31) {
          this.winner = pl.idx;
          this.phase = 'over';
          this.endReason = '集齐被封印的艾克佐迪亚';
          this.log(`🏁 ${pl.name} ${this.endReason}的五个部件，决斗胜利！`);
          return;
        }
      }
    }
    draw(p, n) {
      const pl = this.P(p);
      for (let k = 0; k < (n || 1); k++) {
        if (!pl.deck.length) { this.lose(p, '卡组抽空'); return false; }
        const c = pl.deck.shift();
        pl.hand.push(c);
      }
      if (this.turn && !this.resolvingChain && !this.chainBuild) this.checkHandWin();
      return true;
    }

    // 场上卡离场 → 墓地
    toGY(c, why) {
      const z = this.zoneOf(c);
      if (z) this.P(z.p)[z.area][z.i] = null;
      const bl = c.banishLeave;
      this.resetCard(c);
      if (bl && z) { c.banishLeave = false; this.P(c.owner).banished.push(c); if (why) this.log(`🚫 ${c.def.name} 离场后除外`); return; }
      this.P(c.owner).gy.push(c);
      if (why) this.log(`🪦 ${c.def.name} ${why}`);
    }
    resetCard(c) {
      // 超量怪兽离场时，素材不随它返回额外或除外，也不视为被破坏。
      if (c.overlay) {
        const attached = c.overlay;
        delete c.overlay;
        for (const m of attached) this.toGY(m, '因超量怪兽离场送去墓地');
      }
      delete c.effectShieldUsed;
      c.tributeSummoned = false;
      c.fusionNormals = 0; c.asRedEyes = false; c.darkShield = null;
      c.faceUp = false; c.pos = 'atk'; c.atkMod = 0; c.defMod = 0; c.tempAtk = 0; c.attacks = 0;
      c.summonKind = null; c.summonTurn = -1; c.posChanged = false; c.used = {}; c.lvSet = 0; c.tunerTurn = -1; c.negTurn = -1; c.noTribAtk = null; c.equipTo = null; c.shield1 = false;
    }
    removeFrom(arr, c) { const i = arr.indexOf(c); if (i >= 0) arr.splice(i, 1); return i >= 0; }

    place(p, c, pos, kind, zone) {
      const pl = this.P(p);
      const set = pos === 'set' && pl.redFusionTurn === this.turn;
      if (set) pl.redFusionTurn = null;
      const z = zone != null && pl.monsters[zone] === null ? zone : this.freeZone(p);
      if (set) pl.redFusionTurn = this.turn;
      if (z < 0) return false;
      c.owner = c.owner == null ? p : c.owner;
      c.controller = p;
      if (pos !== 'set' && kind !== 'return') pl.lastSummonTurn = this.turn;
      pl.monsters[z] = c;
      c.pos = pos === 'set' ? 'def' : pos;
      c.faceUp = pos !== 'set';
      c.summonTurn = this.turn; c.summonKind = kind; c.attacks = 0; c.posChanged = false;
      if (kind !== 'return' && this.stats && !this.sim) this.stats[p].summoned.push(c.id);
      if (kind !== 'return' && pos !== 'set' && c.owner === p && this.stats && !this.sim)
        (this.stats[p].faceUpSummons ||= []).push(c.id);
      return true;
    }
    controllerOf(c) { const z = this.zoneOf(c); return z ? z.p : null; }

    // ---------- 回合流程 ----------
    async start() {
      if (this.shuffleDecks) for (const pl of this.players) this.shuffle(pl.deck);
      for (let i = 0; i < 2; i++) this.draw(i, RULES.HAND);
      if (this.setup) await this.setup(this);
      this.log(`⚔️ 速度决斗开始！${this.P(0).name} vs ${this.P(1).name}，${this.P(this.current).name} 先攻`);
      this.checkHandWin();
      if (this.over()) { this.changed(); return; }
      await this.beginTurn(true);
    }

    async beginTurn(first) {
      if (this.over()) return;
      this.turn += 1;
      if (!first) this.current = this.opp(this.current);
      const pl = this.P(this.current);
      pl.summonsLeft = 1; pl.spellUsed = false; pl.noTribute = false; pl.voidDiscard = false;
      this.battleOver = false;
      for (const c of pl.monsters) if (c) { c.attacks = 0; c.posChanged = false; }
      this.ssOnce = {};
      for (const side of this.players) {
        // 永续魔陷、手牌与墓地也可能有每回合一次的效果。
        for (const zone of [side.monsters, side.st, side.hand, side.gy]) {
          for (const c of zone) if (c) c.used = {};
        }
        for (const c of side.monsters) if (c) c.shield1 = false;
      }
      this.phase = 'draw';
      this.log(`—— 第 ${this.turn} 回合：${pl.name} ——`);
      if (this.riding) ridingRules().newTurn(this);
      this.changed();
      await this.fx({ type: 'turn', p: this.current });
      if (this.turn > 1) {
        if (!this.draw(this.current) || this.over()) { this.changed(); return; }
        this.log(`🃏 ${pl.name} 抽卡`);
        this.changed();
        await this.fx({ type: 'draw', p: this.current, card: pl.hand[pl.hand.length - 1] });
      } else this.log('先攻第一回合不抽卡');
      await this.gStandby(this.current);
      this.phase = 'main';
      this.changed();
      if (this.riding && this.controllers[this.current]?.takeTurn) await ridingRules().auto(this, this.current);
    }

    async enterBattle() {
      if (this.phase !== 'main' || this.over()) return { ok: false, err: '现在不能进入战斗阶段' };
      this.phase = 'battle';
      this.log('⚔️ 进入战斗阶段');
      this.changed();
      await this.fx({ type: 'phase', name: '战斗阶段' });
      this.changed();
      await this.gWindow(this.opp(this.current), { event: 'battle' });
      this.changed();
      return { ok: true };
    }

    async endTurn() {
      if (this.over()) return { ok: false };
      const p = this.current, pl = this.P(p);
      if (this.phase !== 'end') { this.phase = 'end'; await this.gWindow(this.opp(p), { event: 'end' }); if (this.over()) return { ok: false }; }
      this.phase = 'end';
      // 星尘龙回归
      const back = this.pendingReturn; this.pendingReturn = [];
      for (const r of back) {
        const owner = r.card.owner;
        if (this.P(owner).gy.includes(r.card) && this.freeZone(owner) >= 0) {
          this.removeFrom(this.P(owner).gy, r.card);
          this.place(owner, r.card, 'atk', 'special');
          this.log(`✨ ${r.card.def.name} 在结束阶段回到场上！`);
          await this.summonFx(r.card, 'special');
          await this.effectFx(r.card, '被自身效果解放的星尘龙，在结束阶段回到场上！');
        }
      }
      // 夺取的怪兽还回去
      const ts = this.tempSteal || []; this.tempSteal = [];
      for (const r of ts) {
        const z = this.zoneOf(r.card);
        if (!z) continue;
        this.P(z.p).monsters[z.i] = null;
        const k = this.freeZone(r.from);
        if (k >= 0) { this.P(r.from).monsters[k] = r.card; r.card.controller = r.from; this.log(`↩️ ${r.card.def.name} 回到原来的控制者场上`); }
        else this.toGY(r.card);
      }
      // 废品弓箭手除外的怪兽回归
      const tb = this.tempBanish; this.tempBanish = [];
      for (const r of tb) {
        const owner = r.card.owner;
        this.removeFrom(this.P(owner).banished, r.card);
        // 暂时除外后归还不是特殊召唤，不触发召唤窗口，也不受次元障壁限制。
        if (this.freeZone(owner) >= 0) { this.place(owner, r.card, 'atk', 'return'); this.log(`↩️ ${r.card.def.name} 从除外区回到场上`); }
        else { this.P(owner).gy.push(r.card); }
      }
      if (pl.voidDiscard && pl.hand.length) {
        this.log(`🕳 虚无之抽卡：${pl.name} 丢弃全部手牌（${pl.hand.length} 张）`);
        while (pl.hand.length) pl.gy.push(pl.hand.shift());
        pl.voidDiscard = false;
        this.changed();
      }
      // 手牌上限
      while (pl.hand.length > RULES.HAND_LIMIT) {
        const v = await this.ask1(p, `手牌超过 ${RULES.HAND_LIMIT} 张，选择 1 张丢弃`, pl.hand.map((c) => ({ label: c.def.name, value: c.uid, card: c })), false, { kind: 'discard' });
        const c = pl.hand.find((x) => x.uid === v) || pl.hand[pl.hand.length - 1];
        this.removeFrom(pl.hand, c); pl.gy.push(c);
        this.log(`🗑 ${pl.name} 丢弃 ${c.def.name}`);
      }
      for (const side of this.players) for (const c of side.monsters) if (c) c.tempAtk = 0;
      await this.beginTurn(false);
      return { ok: true };
    }

    // ---------- 召唤 ----------
    doubleTributes(p, c) {
      if (this.level(c) < 7) return [];
      return this.faceUpMonsters(p).filter((m) => m.negTurn !== this.turn && m.def.doubleFor && this.gMatch(c, m.def.doubleFor));
    }
    tributesNeeded(p, c) {
      const lv = this.level(c);
      if (this.P(p).noTribute) return 0;
      if (c.def.pool && lv >= 5 && this.gNoTribute(p, c)) return 0;
      return lv >= 7 && !this.doubleTributes(p, c).length ? 2 : lv >= 5 ? 1 : 0;
    }

    canSetMonster(p, c) {
      const pl = this.P(p);
      if (pl.redFusionTurn !== this.turn) return this.canNormalSummon(p, c);
      // 真红眼结合限制通常召唤和特召，仍可里侧盖放。
      pl.redFusionTurn = null;
      try { return this.canNormalSummon(p, c); } finally { pl.redFusionTurn = this.turn; }
    }
    canNormalSummon(p, c) {
      const pl = this.P(p);
      if (this.current !== p || this.phase !== 'main' || pl.redFusionTurn === this.turn || pl.summonsLeft <= 0) return false;
      if (c.def.kind !== 'monster' || Cards.isExtra(c.def) || c.def.cannotNormal) return false;
      if (c.def.earthbound && this.players.some((pl) => pl.monsters.some((m) => m && m.def.earthbound))) return false;
      const need = this.tributesNeeded(p, c);
      const have = this.allMonsters(p).length;
      if (need === 0) return this.freeZone(p) >= 0;
      return have >= need;
    }

    async normalSummon(p, handUid, opt) {
      opt = opt || {};
      const pl = this.P(p);
      const c = pl.hand.find((x) => x.uid === handUid);
      if (!c || !(opt.set ? this.canSetMonster(p, c) : this.canNormalSummon(p, c))) return { ok: false, err: '不能通常召唤' };
      let need = this.tributesNeeded(p, c);
      let tributes = opt.tributes;
      let released = [];
      const faceUpReleased = new Set();
      if (need > 0) {
        const doubles = this.doubleTributes(p, c);
        if (doubles.length && tributes?.length === 2) need = 2;
        const eligible = doubles.length && need === 1 ? doubles : this.allMonsters(p);
        if (!tributes) {
          tributes = await this.choose(p, { kind: 'tribute', prompt: `选择 ${need} 只解放的怪兽`, min: need, max: need,
            options: eligible.map((m) => ({ label: m.faceUp ? m.def.name : '里侧怪兽(' + m.def.name + ')', value: m.uid, card: m })) });
        }
        if (!tributes || tributes.length !== need || new Set(tributes).size !== need) return { ok: false, err: '解放数量不对' };
        released = tributes.map((uid) => eligible.find((x) => x.uid === uid));
        if (released.some((m) => !m)) return { ok: false, err: '解放目标无效' };
        // 先完成上级召唤，再开放送墓效果，避免解放素材抢占空位或把待召唤的卡提前特召。
        for (const m of released) {
          if (m.faceUp) faceUpReleased.add(m);
          await this.fx({ type: 'destroy', card: m, style: 'tribute' });
          this.toGY(m, '被解放');
        }
      }
      if (pl.noTribute && need === 0 && this.level(c) >= 5) pl.noTribute = false;
      const nt = need === 0 && c.def.pool && this.level(c) >= 5 && !pl.noTribute ? this.gNoTribute(p, c) : null;
      this.removeFrom(pl.hand, c);
      pl.summonsLeft -= 1;
      if (nt && nt.atk != null) c.noTribAtk = nt.atk;
      if (opt.set) {
        this.place(p, c, 'set', 'normal'); c.setTurn = this.turn;
        this.log(`🂠 ${pl.name} 盖放了 1 只怪兽`);
        await this.summonFx(c, 'set');
      } else {
        this.place(p, c, 'atk', 'normal');
        if (need > 0) c.tributeSummoned = true;
        this.log(`🌟 ${pl.name} 通常召唤 ${c.def.name}（${this.atk(c)}）`);
        await this.summonFx(c, need > 0 ? 'tribute' : 'normal');
        await this.onNormalSummon(p, c);
      }
      for (const m of released) if (m.def.pool && this.P(m.owner).gy.includes(m)) {
        m.lastCtl = p;
        await this.gTrig(m, 'died', { tribute: true, forSummon: true, wasFaceUp: faceUpReleased.has(m) });
      }
      this.changed();
      return { ok: true };
    }

    async onNormalSummon(p, c) {
      if (c.negTurn === this.turn) return;
      const pl = this.P(p);
      if (c.id === 'junk_synchron') {
        const cands = pl.gy.filter((x) => x.def.kind === 'monster' && !x.def.cannotSpecial && !Cards.isExtra(x.def) && this.level(x) <= 2);
        if (cands.length && this.freeZone(p) >= 0) {
          const v = await this.ask1(p, '废品同调士：从墓地特殊召唤 1 只 2 星以下怪兽（守备）', cands.map((x) => ({ label: x.def.name, value: x.uid, card: x })), true);
          const t = cands.find((x) => x.uid === v);
          if (t) { await this.effectFx(c, `召唤成功！从墓地把「${t.def.name}」守备表示特殊召唤。`); this.removeFrom(pl.gy, t); this.place(p, t, 'def', 'special'); this.log(`↩️ ${t.def.name} 从墓地守备表示特殊召唤`); await this.summonFx(t, 'special'); }
        }
      } else if (c.id === 'debris_dragon') {
        const cands = pl.gy.filter((x) => x.def.kind === 'monster' && !x.def.cannotSpecial && !Cards.isExtra(x.def) && x.def.atk <= 500);
        if (cands.length && this.freeZone(p) >= 0) {
          const v = await this.ask1(p, '碎片龙：从墓地特殊召唤 1 只攻击力 500 以下怪兽', cands.map((x) => ({ label: x.def.name, value: x.uid, card: x })), true);
          const t = cands.find((x) => x.uid === v);
          if (t) { await this.effectFx(c, `召唤成功！从墓地把「${t.def.name}」特殊召唤。`); this.removeFrom(pl.gy, t); this.place(p, t, 'atk', 'special'); this.log(`↩️ ${t.def.name} 从墓地特殊召唤`); await this.summonFx(t, 'special'); }
        }
      } else if (c.id === 'infernity_archfiend') {
        const cands = pl.deck.filter((x) => x.def.archetype === 'infernity' && x.id !== 'infernity_archfiend');
        if (this.handZero(p) && cands.length) {
          const seen = new Set(); const uniq = cands.filter((x) => !seen.has(x.id) && seen.add(x.id));
          const v = await this.ask1(p, '永火恶魔：从卡组把 1 张「永火」卡加入手牌', uniq.map((x) => ({ label: x.def.name, value: x.uid, card: x })), true, { kind: 'search' });
          const t = uniq.find((x) => x.uid === v);
          if (t) { await this.effectFx(c, `手牌为 0！从卡组把「${t.def.name}」加入手牌。`); this.removeFrom(pl.deck, t); pl.hand.push(t); this.shuffle(pl.deck); this.log(`🔍 ${t.def.name} 加入手牌`); }
        }
      } else if (c.id === 'infernity_necromancer') {
        c.pos = 'def'; this.log('永火死灵变为守备表示');
      } else if (c.id === 'red_sprinter') {
        const alone = this.allMonsters(p).length === 1;
        const cands = pl.hand.filter((x) => x.def.kind === 'monster' && !x.def.cannotSpecial && x.def.tuner && x.def.race === '恶魔' && this.level(x) <= 3);
        if (alone && cands.length && this.freeZone(p) >= 0) {
          const v = await this.ask1(p, '赤色疾行者：从手牌特殊召唤 1 只 3 星以下恶魔族调整', cands.map((x) => ({ label: x.def.name, value: x.uid, card: x })), true);
          const t = cands.find((x) => x.uid === v);
          if (t) { await this.effectFx(c, `自己场上没有其他怪兽！从手牌特殊召唤「${t.def.name}」。`); this.removeFrom(pl.hand, t); this.place(p, t, 'atk', 'special'); this.log(`🔥 ${t.def.name} 从手牌特殊召唤`); await this.summonFx(t, 'special'); }
        }
      } else if (c.id === 'red_resonator') {
        const cands = pl.hand.filter((x) => x.def.kind === 'monster' && !x.def.cannotSpecial && !Cards.isExtra(x.def) && this.level(x) <= 4);
        if (cands.length && this.freeZone(p) >= 0) {
          const v = await this.ask1(p, '红色共鸣者：从手牌特殊召唤 1 只 4 星以下怪兽', cands.map((x) => ({ label: x.def.name, value: x.uid, card: x })), true);
          const t = cands.find((x) => x.uid === v);
          if (t) { await this.effectFx(c, `共鸣！从手牌特殊召唤「${t.def.name}」。`); this.removeFrom(pl.hand, t); this.place(p, t, 'atk', 'special'); this.log(`🔴 ${t.def.name} 从手牌特殊召唤`); await this.summonFx(t, 'special'); await this.onNormalSummonLike(p, t); }
        }
      } else if (c.id === 'chain_resonator') {
        const hasSynchro = this.faceUpMonsters(p).some((x) => x.def.mtype === 'synchro');
        const cands = pl.deck.filter((x) => !x.def.cannotSpecial && x.def.archetype === 'resonator' && x.id !== 'chain_resonator');
        if (hasSynchro && cands.length && this.freeZone(p) >= 0) {
          const v = await this.ask1(p, '链共鸣者：从卡组特殊召唤 1 只共鸣者', cands.slice(0, 1).map((x) => ({ label: x.def.name, value: x.uid, card: x })), true);
          const t = cands.find((x) => x.uid === v);
          if (t) { await this.effectFx(c, `场上有同调怪兽！从卡组特殊召唤「${t.def.name}」。`); this.removeFrom(pl.deck, t); this.shuffle(pl.deck); this.place(p, t, 'atk', 'special'); this.log(`🔗 ${t.def.name} 从卡组特殊召唤`); await this.summonFx(t, 'special'); }
        }
      }
    }

    // 被特殊召唤时不发动通常召唤效果；这里保留钩子，方便以后扩展
    async onNormalSummonLike(p, c) { return c; }

    async flipSummon(p, uid) {
      const c = this.allMonsters(p).find((x) => x.uid === uid);
      if (!c || this.current !== p || this.phase !== 'main' || c.faceUp || c.setTurn === this.turn || c.posChanged) return { ok: false, err: '不能反转召唤' };
      c.faceUp = true; c.pos = 'atk'; c.posChanged = true;
      this.log(`🔄 ${this.P(p).name} 反转召唤 ${c.def.name}`);
      this.changed();
      await this.gTrig(c, 'flip');
      if (this.zoneOf(c)) await this.gTrig(c, 'flipSummon');
      if (this.zoneOf(c)) await this.gOnSummonTraps(this.opp(p), c, 'normal');
      return { ok: true };
    }

    async changePosition(p, uid) {
      const c = this.allMonsters(p).find((x) => x.uid === uid);
      if (!c || this.current !== p || this.phase !== 'main' || !c.faceUp || c.posChanged || c.summonTurn === this.turn || c.attacks > 0) return { ok: false, err: '不能改变表示形式' };
      c.pos = c.pos === 'atk' ? 'def' : 'atk'; c.posChanged = true;
      if (c.pos === 'def') await this.gTrig(c, 'toDefense');
      this.log(`↕️ ${c.def.name} 变为${c.pos === 'atk' ? '攻击' : '守备'}表示`);
      this.changed();
      return { ok: true };
    }

    canViceDragon(p, c) {
      return c.id === 'vice_dragon' && this.current === p && this.phase === 'main' && this.allMonsters(p).length === 0 && this.allMonsters(this.opp(p)).length > 0;
    }
    async specialFromHand(p, uid) {
      const pl = this.P(p);
      const c = pl.hand.find((x) => x.uid === uid);
      if (!c || !this.canViceDragon(p, c)) return { ok: false, err: '不能特殊召唤' };
      this.removeFrom(pl.hand, c);
      this.place(p, c, 'atk', 'special');
      c.atkMod = -Math.floor(c.def.atk / 2); c.defMod = -Math.floor(c.def.def / 2);
      this.log(`🐉 ${pl.name} 从手牌特殊召唤 ${c.def.name}（攻守减半 ${this.atk(c)}/${this.defv(c)}）`);
      await this.summonFx(c, 'special');
      await this.effectFx(c, `自己场上没有怪兽，从手牌特殊召唤！代价是攻守减半：${this.atk(c)} / ${this.defv(c)}。`);
      this.changed();
      return { ok: true };
    }

    canQuillbolt(p, c) {
      return c.id === 'quillbolt' && this.current === p && this.phase === 'main' && this.P(p).gy.includes(c)
        && this.freeZone(p) >= 0 && this.faceUpMonsters(p).some((x) => x.def.tuner);
    }
    async quillboltRevive(p, uid) {
      const pl = this.P(p);
      const c = pl.gy.find((x) => x.uid === uid);
      if (!c || !this.canQuillbolt(p, c)) return { ok: false, err: '条件不满足' };
      this.removeFrom(pl.gy, c);
      this.place(p, c, 'def', 'special');
      this.log(`🦔 刺猬从墓地守备表示特殊召唤`);
      await this.effectFx(c, '自己场上有调整，刺猬从墓地爬回来了！');
      await this.summonFx(c, 'special');
      this.changed();
      return { ok: true };
    }

    // ---------- 起动效果（手牌 / 场上 / 墓地） ----------
    ignitions(p) {
      const out = [];
      if (this.current !== p || this.phase !== 'main' || this.over()) return out;
      const pl = this.P(p), o = this.opp(p);
      for (const c of pl.hand) {
        if (c.id === 'quickdraw' && this.freeZone(p) >= 0 && pl.hand.some((x) => x !== c && x.def.kind === 'monster'))
          out.push({ card: c, key: 'quickdraw', label: '特殊召唤（丢弃 1 只怪兽）', desc: '把手牌 1 只其他怪兽送去墓地，特殊召唤这张卡' });
        if (this.canViceDragon(p, c)) out.push({ card: c, key: 'vice', label: '特殊召唤（攻守减半）', desc: '对方有怪兽而自己没有时可用' });
      }
      for (const c of pl.gy) if (this.canQuillbolt(p, c)) out.push({ card: c, key: 'quillbolt', label: '从墓地特殊召唤', desc: '自己场上有表侧调整' });
      if (this.handZero(p)) {
        const gyInf = (ex) => pl.gy.filter((x) => this.isInf(x) && x.def.kind === 'monster' && !Cards.isExtra(x.def) && x.id !== ex);
        for (const c of this.faceUpMonsters(p)) {
          if (c.negTurn === this.turn) continue;
          if (c.id === 'infernity_necromancer' && !c.used.necro && this.freeZone(p) >= 0 && gyInf('infernity_necromancer').length)
            out.push({ card: c, key: 'necro', label: '从墓地复活永火', desc: '每回合 1 次，手牌为 0 张时' });
          if (c.id === 'infernity_mirage' && gyInf('infernity_mirage').length)
            out.push({ card: c, key: 'mirage', label: '解放：复活最多 2 只永火', desc: '手牌为 0 张时' });
          if (c.id === 'infernity_doom' && !c.used.doom && !c.attacks && this.faceUpMonsters(o).some(x => this.canTargetEffect(x, p)))
            out.push({ card: c, key: 'doom', label: '破坏对方 1 只怪兽', desc: '手牌为 0：破坏并给予其攻击力一半的伤害，本回合不能攻击' });
        }
      }
      for (const c of pl.st) {
        if (!c || !c.faceUp || c.id !== 'infernity_launcher') continue;
        if (!c.used.dump && pl.hand.some((x) => this.isInf(x) && x.def.kind === 'monster'))
          out.push({ card: c, key: 'dump', label: '把手牌的永火怪兽送去墓地', desc: '每回合 1 次' });
        if (this.handZero(p) && this.freeZone(p) >= 0 && pl.gy.some((x) => this.isInf(x) && x.def.kind === 'monster' && !Cards.isExtra(x.def)))
          out.push({ card: c, key: 'fire', label: '发射！复活最多 2 只永火', desc: '手牌为 0：把这张卡送去墓地' });
      }
      for (const c of this.faceUpMonsters(p)) {
        if (c.negTurn === this.turn) continue;
        if (c.id === 'brionac' && !c.used.brionac && pl.hand.length && this.P(o).monsters.concat(this.P(o).st).some(x => x && this.canTargetEffect(x, p)))
          out.push({ card: c, key: 'brionac', label: '丢弃手牌，弹回对方的卡', desc: '每回合 1 次：丢几张弹几张' });
        if (c.id === 'junk_gardna' && !c.used.gardna && this.faceUpMonsters(o).some(x => this.canTargetEffect(x, p))) out.push({ card: c, key: 'gardna', label: '改变对方怪兽表示形式', desc: '每回合 1 次：攻击表示 ↔ 守备表示' });
        if (c.id === 'junk_archer' && !c.used.archer && c.attacks === 0 && this.allMonsters(o).some(x => this.canTargetEffect(x, p))) out.push({ card: c, key: 'archer', label: '除外对方 1 只怪兽', desc: '每回合 1 次：直到结束阶段' });
      }
      return out.concat(this.gIgnitions(p));
    }

    async ignite(p, uid, key) {
      const ig = this.ignitions(p).find((x) => x.card.uid === uid && x.key === key);
      if (!ig) return { ok: false, err: '现在不能发动' };
      if (key.startsWith('g:')) return this.gIgnite(p, ig.card, key);
      const c = ig.card, pl = this.P(p), o = this.opp(p);
      if (key === 'vice') return this.specialFromHand(p, uid);
      if (key === 'quillbolt') return this.quillboltRevive(p, uid);
      if (key === 'quickdraw') {
        const cands = pl.hand.filter((x) => x !== c && x.def.kind === 'monster');
        const v = await this.ask1(p, '速攻同调士：选择送去墓地的怪兽', cands.map((x) => ({ label: x.def.name, value: x.uid, card: x })), false, { kind: 'discard' });
        const d = cands.find((x) => x.uid === v) || cands[0];
        this.removeFrom(pl.hand, d); pl.gy.push(d);
        this.removeFrom(pl.hand, c); this.place(p, c, 'atk', 'special');
        this.log(`⚡ ${pl.name} 丢弃 ${d.def.name}，特殊召唤 速攻同调士`);
        await this.summonFx(c, 'special');
        await this.effectFx(c, `把「${d.def.name}」送去墓地，从手牌特殊召唤！`);
      } else if (key === 'dump') {
        const cands = pl.hand.filter((x) => this.isInf(x) && x.def.kind === 'monster');
        const v = await this.ask1(p, '永火发射器：选择送去墓地的永火怪兽', cands.map((x) => ({ label: x.def.name, value: x.uid, card: x })), false, { kind: 'discard' });
        const t = cands.find((x) => x.uid === v) || cands[0];
        c.used.dump = true;
        this.removeFrom(pl.hand, t); pl.gy.push(t);
        this.log(`🎯 永火发射器：${t.def.name} 送去墓地`);
        await this.effectFx(c, `装填！把「${t.def.name}」送去墓地。`);
      } else if (key === 'necro' || key === 'mirage' || key === 'fire') {
        const n = key === 'necro' ? 1 : 2;
        const ex = key === 'mirage' ? 'infernity_mirage' : key === 'necro' ? 'infernity_necromancer' : '';
        if (key === 'fire') { await this.effectFx(c, '手牌为 0！发射！从墓地唤回永火怪兽。'); this.toGY(c); }
        if (key === 'mirage') { await this.effectFx(c, '解放自身，从墓地唤回永火！'); await this.kill(c, '被解放', 'tribute'); }
        else c.used.necro = true;
        for (let k = 0; k < n && this.freeZone(p) >= 0; k++) {
          const cands = pl.gy.filter((x) => this.isInf(x) && x.def.kind === 'monster' && !Cards.isExtra(x.def) && x.id !== ex && x !== c);
          if (!cands.length) break;
          const v = await this.ask1(p, `${c.def.name}：从墓地特殊召唤「永火」怪兽`, cands.map((x) => ({ label: x.def.name, value: x.uid, card: x })), k > 0, { kind: 'revive' });
          const t = cands.find((x) => x.uid === v); if (!t) break;
          if (key === 'necro') await this.effectFx(c, `死灵之力！从墓地特殊召唤「${t.def.name}」。`);
          this.removeFrom(pl.gy, t); this.place(p, t, 'atk', 'special'); this.log(`🔥 ${t.def.name} 从墓地特殊召唤`);
          await this.summonFx(t, 'special');
        }
      } else if (key === 'doom') {
        const ms = this.faceUpMonsters(o).filter(x => this.canTargetEffect(x, p));
        const v = await this.ask1(p, '永火末日龙：选择破坏的对方怪兽', ms.map((x) => ({ label: `${x.def.name}（ATK ${this.atk(x)}）`, value: x.uid, card: x })), false, { kind: 'removal' });
        const t = ms.find((x) => x.uid === v) || ms[0];
        c.used.doom = true; c.attacks = 1;
        await this.effectFx(c, `末日之焰！破坏「${t.def.name}」，给予 ${Math.floor(this.atk(t) / 2)} 点伤害。`);
        if (!(await this.destroyNegated(p, '永火末日龙', null, 1))) {
          const dmg = Math.floor(this.atk(t) / 2);
          const before = this.zoneOf(t);
          await this.kill(t, '被永火末日龙破坏');
          if (before && !this.zoneOf(t)) await this.hurt(o, dmg, '永火末日龙');
        }
      } else if (key === 'brionac') {
        const opCards = this.P(o).monsters.concat(this.P(o).st).filter(x => x && this.canTargetEffect(x, p));
        const maxN = Math.min(pl.hand.length, opCards.length);
        const ds = await this.choose(p, { kind: 'discardN', prompt: `光枪龙：选择丢弃的手牌（最多 ${maxN} 张）`, min: 1, max: maxN,
          options: pl.hand.map((x) => ({ label: x.def.name, value: x.uid, card: x })) });
        const disc = pl.hand.filter((x) => ds.includes(x.uid)).slice(0, maxN);
        if (!disc.length) return { ok: false, err: '没有选择丢弃的卡' };
        c.used.brionac = true;
        for (const x of disc) { this.removeFrom(pl.hand, x); pl.gy.push(x); }
        const bs = await this.choose(p, { kind: 'bounce', prompt: `光枪龙：选择 ${disc.length} 张对方场上的卡返回手牌`, min: disc.length, max: disc.length,
          options: opCards.map((x) => ({ label: x.faceUp ? x.def.name : '里侧卡', value: x.uid, card: x.faceUp ? x : undefined })) });
        const picked = opCards.filter((x) => bs.includes(x.uid)).slice(0, disc.length);
        await this.effectFx(c, `丢弃 ${disc.length} 张手牌，冰之枪把对方 ${picked.length} 张卡打回手牌！`);
        for (const x of picked) {
          await this.fx({ type: 'destroy', card: x, style: 'tribute' });
          const z = this.zoneOf(x); if (z) this.P(z.p)[z.area][z.i] = null;
          this.resetCard(x);
          if (Cards.isExtra(x.def)) { x.faceUp = true; this.P(x.owner).extra.push(x); } else this.P(x.owner).hand.push(x);
          this.log(`❄️ ${x.def.name} 返回${Cards.isExtra(x.def) ? '额外卡组' : '手牌'}`);
        }
      } else if (key === 'gardna') {
        const ms = this.faceUpMonsters(o).filter(x => this.canTargetEffect(x, p));
        const v = await this.ask1(p, '废品护卫者：改变对方怪兽的表示形式', ms.map((x) => ({ label: `${x.def.name}（${x.pos === 'atk' ? '攻→守' : '守→攻'}）`, value: x.uid, card: x })), false, { kind: 'gardna' });
        const t = ms.find((x) => x.uid === v) || ms[0];
        c.used.gardna = true;
        await this.effectFx(c, `「${t.def.name}」变为${t.pos === 'atk' ? '守备' : '攻击'}表示！`);
        t.pos = t.pos === 'atk' ? 'def' : 'atk';
        this.log(`🛡 废品护卫者：${t.def.name} 变为${t.pos === 'atk' ? '攻击' : '守备'}表示`);
      } else if (key === 'archer') {
        const ms = this.allMonsters(o).filter(x => this.canTargetEffect(x, p));
        const v = await this.ask1(p, '废品弓箭手：选择除外的对方怪兽', ms.map((x) => ({ label: x.faceUp ? x.def.name : '里侧怪兽', value: x.uid, card: x.faceUp ? x : undefined })), false, { kind: 'removal' });
        const t = ms.find((x) => x.uid === v) || ms[0];
        c.used.archer = true;
        await this.effectFx(c, `废品箭矢！把「${t.faceUp ? t.def.name : '里侧怪兽'}」除外直到结束阶段。`);
        await this.fx({ type: 'destroy', card: t, style: 'tribute' });
        const z = this.zoneOf(t); if (z) this.P(z.p).monsters[z.i] = null;
        this.resetCard(t); this.P(t.owner).banished.push(t); this.tempBanish.push({ card: t });
        this.log(`🏹 ${t.def.name} 被除外，结束阶段回来`);
      }
      this.changed();
      return { ok: true };
    }

    // ---------- 同调召唤 ----------
    synchroCombos(p, sc) {
      if (sc.def.mtype !== 'synchro' || this.P(p).redFusionTurn === this.turn) return [];
      const mats = this.faceUpMonsters(p).filter(c => c.def.mtype !== 'xyz');
      const out = [];
      const n = mats.length;
      for (let mask = 1; mask < (1 << n); mask++) {
        const set = mats.filter((_, i) => mask & (1 << i));
        if (set.length < 2) continue;
        const tuners = set.filter((x) => x.def.tuner || x.tunerTurn === this.turn);
        if (!tuners.length && sc.def.tunerSubstitute) {
          const sub = set.find((x) => Cards.Materials.canSubstitute(x.def, sc.def));
          if (sub) tuners.push(sub);
        }
        if (tuners.length !== 1) continue;
        if (!Cards.Materials.tunerFits(tuners[0].def, sc.def)) continue;
        if (set.length - 1 < (sc.def.minNonTuners || 1) || set.length - 1 > (sc.def.maxNonTuners || 4)) continue;
        if (!set.every((x) => x === tuners[0] || Cards.Materials.nonTunerFits(x.def, sc.def))) continue;
        const sum = set.reduce((s, x) => s + this.materialLevel(x, sc), 0);
        if (sum === this.level(sc)) out.push(set);
      }
      return out;
    }
    synchroOptions(p) {
      if (this.current !== p || this.phase !== 'main') return [];
      return this.P(p).extra.map((sc) => ({ sc, combos: this.synchroCombos(p, sc) })).filter((o) => o.combos.length);
    }
    validMaterials(p, sc, uids) {
      return this.synchroCombos(p, sc).find((set) => set.length === uids.length && set.every((m) => uids.includes(m.uid))) || null;
    }

    async synchroSummon(p, extraUid, materialUids) {
      const pl = this.P(p);
      const sc = pl.extra.find((x) => x.uid === extraUid);
      if (!sc || this.current !== p || this.phase !== 'main') return { ok: false, err: '不能同调召唤' };
      let set;
      if (materialUids) set = this.validMaterials(p, sc, materialUids);
      else {
        const combos = this.synchroCombos(p, sc);
        if (combos.length === 1) set = combos[0];
        else if (combos.length > 1) {
          const v = await this.ask1(p, `选择 ${sc.def.name} 的同调素材`, combos.map((s, i) => ({ label: s.map((m) => `${m.def.name}★${this.level(m)}`).join(' + '), value: i })));
          set = combos[v == null ? 0 : v];
        }
      }
      if (!set) return { ok: false, err: `素材不满足：需要 1 只调整 + 非调整，等级合计 ${this.level(sc)}` };
      const zone = pl.monsters.indexOf(set[0]);
      this.log(`🌠 ${pl.name}：${set.map((m) => `${m.def.name}(★${this.level(m)})`).join(' + ')} 调和！`);
      this.changed();
      await this.fx({ type: 'synchro', card: sc, materials: set.slice(), p });
      for (const m of set) this.toGY(m);
      this.removeFrom(pl.extra, sc);
      const matsForTrig = set.slice();
      this.place(p, sc, 'atk', 'synchro', zone);
      if (this.riding) ridingRules().synchro(this, p);
      this.changed();
      await this.fx({ type: 'synchroLand', card: sc });
      this.afterSynchro = sc;
      if (this.stats) this.stats[p].synchros.push(sc.id);
      for (const m of set) if (m.id === 'tuningware') { this.draw(p); this.log('调和装置：抽 1 张卡'); await this.effectFx(m, '作为同调素材送去墓地，抽 1 张卡！'); }
      for (const m of set) if (m.id === 'nitro_synchron' && sc.id === 'nitro_warrior') { this.draw(p); this.log('氮气同调士：抽 1 张卡'); await this.effectFx(m, '成为氮气战士的同调素材，抽 1 张卡！'); }
      for (const m of set) if (m.id === 'flare_resonator') { sc.atkMod += 300; this.log(`火焰共鸣者：${sc.def.name} 攻击力 +300`); await this.effectFx(m, `用作同调素材！「${sc.def.name}」攻击力上升 300 → ${this.atk(sc)}`); }
      if (sc.id === 'mist_wurm') {
        const o = this.opp(p), op = this.P(o);
        const cards = op.monsters.concat(op.st).filter(x => x && this.canTargetEffect(x, p));
        if (cards.length) {
          const vs = await this.choose(p, { kind: 'bounce', prompt: '雾之壁蛇：选择最多 3 张对方场上的卡返回手牌', min: 0, max: 3, optional: true,
            options: cards.map((x) => ({ label: x.faceUp ? x.def.name : '里侧卡', value: x.uid, card: x.faceUp ? x : undefined })) });
          const picked = cards.filter((x) => vs.includes(x.uid)).slice(0, 3);
          if (picked.length) {
            await this.effectFx(sc, `迷雾翻涌！把对方场上 ${picked.length} 张卡返回手牌。`);
            for (const x of picked) {
              await this.fx({ type: 'destroy', card: x, style: 'tribute' });
              const z = this.zoneOf(x); if (z) this.P(z.p)[z.area][z.i] = null;
              this.resetCard(x);
              if (Cards.isExtra(x.def)) { x.faceUp = true; this.P(x.owner).extra.push(x); } else this.P(x.owner).hand.push(x);
              this.log(`🌫 ${x.def.name} 返回${Cards.isExtra(x.def) ? '额外卡组' : '手牌'}`);
            }
          }
        }
      }
      this.log(`✨ 同调召唤！${sc.def.name}（★${this.level(sc)} ATK ${this.atk(sc)}）`);
      if (sc.id === 'junk_warrior') {
        const bonus = this.faceUpMonsters(p).filter((x) => x !== sc && this.level(x) > 0 && this.level(x) <= 2).reduce((s, x) => s + this.atk(x), 0);
        if (bonus > 0) { sc.atkMod += bonus; this.log(`废品战士攻击力上升 ${bonus} → ${this.atk(sc)}`); await this.effectFx(sc, `吸收场上 2 星以下怪兽的力量！攻击力上升 ${bonus} → ${this.atk(sc)}`); }
      }
      this.changed();
      this.afterSynchro = null;
      for (const m of matsForTrig) if (m.def.pool && this.P(m.owner).gy.includes(m)) await this.gTrig(m, 'synMat', { synchro: sc });
      await this.gTrig(sc, 'synchro', { materials: matsForTrig });
      if (this.zoneOf(sc)) await this.gTrig(sc, 'ss');
      if (this.zoneOf(sc)) await this.gOnSummonTraps(this.opp(p), sc, 'special');
      return { ok: true, card: sc };
    }

    // ---------- 星尘龙：无效破坏 ----------
    async destroyNegated(actor, sourceName, sourceCard, count) {
      const defender = this.opp(actor), dp = this.P(defender);
      // 星光大道：会破坏自己 2 张以上的卡时
      const road = (count || 1) >= 2 && dp.st.find((x) => x && !x.faceUp && x.id === 'starlight_road' && x.setTurn < this.turn);
      if (road && await this.yesNo(defender, `${this.P(actor).name} 发动「${sourceName}」，会破坏你 ${count} 张卡。发动「星光大道」？`, { kind: 'yesno' })) {
        this.revealTrap(defender, road);
        this.log(`🌠 ${dp.name} 发动陷阱「星光大道」！无效「${sourceName}」`);
        await this.fx({ type: 'activate', card: road, p: defender });
        if (sourceCard && this.zoneOf(sourceCard)) await this.killBy(defender, sourceCard, '被破坏');
        if (this.zoneOf(road)) this.toGY(road);
        const sdx = dp.extra.find((x) => x.id === 'stardust');
        if (sdx && !sdx.def.cannotSpecial && this.freeZone(defender) >= 0) {
          await this.fx({ type: 'synchro', card: sdx, materials: [], p: defender });
          this.removeFrom(dp.extra, sdx); this.place(defender, sdx, 'atk', 'special');
          this.log('✨ 星光大道：从额外卡组特殊召唤 星尘龙！');
          await this.fx({ type: 'synchroLand', card: sdx });
        }
        this.changed();
        return true;
      }
      const sd = this.faceUpMonsters(defender).find((x) => x.id === 'stardust' && x.negTurn !== this.turn);
      if (!sd) return false;
      const use = await this.yesNo(defender, `${this.P(actor).name} 发动「${sourceName}」。解放星尘龙无效并破坏？`);
      if (!use) return false;
      this.log(`🌌 星尘龙：「胜利之光」！解放自身，无效「${sourceName}」`);
      await this.effectFx(sd, `胜利之光！解放自身，无效「${sourceName}」并破坏。结束阶段回到场上。`);
      await this.kill(sd, '解放自身', 'tribute');
      this.pendingReturn.push({ card: sd });
      if (sourceCard && (this.zoneOf(sourceCard) || this.P(actor).hand.includes(sourceCard))) {
        if (this.zoneOf(sourceCard)) await this.killBy(defender, sourceCard, '被破坏');
      }
      this.changed();
      return true;
    }

    // ---------- 魔法陷阱 ----------
    spellTargetsOk(p, c) {
      const pl = this.P(p), o = this.opp(p);
      switch (c.id) {
        case 'tuning': return pl.deck.some((x) => x.def.archetype === 'synchron');
        case 'double_summon': return true;
        case 'monster_reborn': return this.freeZone(p) >= 0 && this.players.some((s) => s.gy.some((x) => x.def.kind === 'monster' && !x.def.cannotSpecial));
        case 'fissure': return this.faceUpMonsters(o).length > 0;
        case 'rush_recklessly': return this.faceUpMonsters(p).some(x => this.canTargetEffect(x, p));
        case 'infernity_launcher': return true;
        case 'into_the_void': return pl.hand.filter((x) => x !== c).length >= 3 && pl.deck.length > 0;
        case 'mst': return this.P(o).st.some(Boolean) || pl.st.some((x) => x && x !== c && x.faceUp === false);
        default: return false;
      }
    }
    canActivateSpell(p, c) {
      if (c.def.kind !== 'spell' || this.current !== p) return false;
      if (c.def.pool || c.def.original) {
        if (this.P(p).hand.includes(c) && this.freeZone(p, 'st') < 0) return false;
        return this.gCanSpell(p, c);
      }
      const okPhase = this.phase === 'main' || (c.id === 'rush_recklessly' && this.phase === 'battle');
      if (!okPhase) return false;
      const fromHand = this.P(p).hand.includes(c);
      if (fromHand && this.freeZone(p, 'st') < 0) return false;
      if (c.def.continuous && !fromHand && c.faceUp) return false;
      return this.spellTargetsOk(p, c);
    }

    async activateSpell(p, uid) {
      const pl = this.P(p);
      const c = pl.hand.find((x) => x.uid === uid) || pl.st.find((x) => x && x.uid === uid);
      if (!c || !this.canActivateSpell(p, c)) return { ok: false, err: '现在不能发动' };
      const pf = (c.def.fx || []).find((x) => x.t === 'act');
      // 发动代价在连锁响应前支付，即使发动被无效也不返还。
      if (pf && pf.cost && !(await this.gPayCost(p, pf.cost, c))) return { ok: false, err: '无法支付发动代价' };
      if (pl.hand.includes(c)) { this.removeFrom(pl.hand, c); pl.st[this.freeZone(p, 'st')] = c; }
      c.faceUp = true;
      pl.spellUsed = true;
      if (this.stats) this.stats[p].spells++;
      this.log(`📗 ${pl.name} 发动魔法「${c.def.name}」`);
      this.changed();
      await this.fx({ type: 'activate', card: c, p });
      await this.chainRun({ p, card: c, kind: 'spell', name: c.def.name, acts: pf ? pf.acts : null, custom: !c.def.pool && !c.def.original, resolve: () => this.resolveSpell(p, c),
        after: () => { if (this.zoneOf(c) && !c.def.continuous) this.toGY(c); } });
      this.changed();
      return { ok: true };
    }

    async resolveSpell(p, c) {
      if (c.def.pool || c.def.original) return this.gResolveSpell(p, c);
      const pl = this.P(p), o = this.opp(p);
      if (c.id === 'tuning') {
        const cands = pl.deck.filter((x) => x.def.archetype === 'synchron');
        const t = cands[0];
        if (t) { this.removeFrom(pl.deck, t); pl.hand.push(t); this.shuffle(pl.deck); this.log(`🔍 ${t.def.name} 加入手牌`); }
        if (pl.deck.length) { const m = pl.deck.shift(); pl.gy.push(m); this.log(`卡组顶 ${m.def.name} 送去墓地`); }
      } else if (c.id === 'double_summon') {
        pl.summonsLeft += 1; this.log('这回合可以再通常召唤 1 次');
      } else if (c.id === 'monster_reborn') {
        const cands = [];
        for (const s of this.players) for (const x of s.gy) if (x.def.kind === 'monster' && !x.def.cannotSpecial) cands.push(x);
        const v = await this.ask1(p, '死者苏生：选择墓地的怪兽', cands.map((x) => ({ label: `${x.def.name}（${x.owner === p ? '己方' : '对方'}墓地，ATK ${x.def.atk}）`, value: x.uid, card: x })), false, { kind: 'reborn' });
        const t = cands.find((x) => x.uid === v);
        if (t && this.freeZone(p) >= 0) {
          this.removeFrom(this.P(t.owner).gy, t);
          this.place(p, t, 'atk', 'special');
          this.log(`⚱️ ${t.def.name} 复活！`);
          await this.summonFx(t, 'special');
        }
      } else if (c.id === 'fissure') {
        if (await this.destroyNegated(p, c.def.name, c, 1)) return;
        const ms = this.faceUpMonsters(o);
        if (!ms.length) return;
        const low = Math.min(...ms.map((x) => this.atk(x)));
        const lows = ms.filter((x) => this.atk(x) === low);
        let t = lows[0];
        if (lows.length > 1) { const v = await this.ask1(p, '地裂：选择攻击力最低的怪兽', lows.map((x) => ({ label: x.def.name, value: x.uid, card: x }))); t = lows.find((x) => x.uid === v) || t; }
        await this.kill(t, '被地裂破坏');
      } else if (c.id === 'into_the_void') {
        this.draw(p); pl.voidDiscard = true;
        this.log('🕳 抽 1 张，结束阶段丢弃全部手牌');
      } else if (c.id === 'mst') {
        const cands = this.P(o).st.filter(Boolean).concat(pl.st.filter((x) => x && x !== c));
        if (!cands.length) return;
        const v = await this.ask1(p, '旋风：选择破坏的魔法 / 陷阱卡', cands.map((x) => ({ label: `${x.owner === p ? '己方' : '对方'}${x.faceUp ? '「' + x.def.name + '」' : '里侧卡'}`, value: x.uid, card: x.faceUp ? x : undefined })), false, { kind: 'mst' });
        const t = cands.find((x) => x.uid === v) || cands[0];
        if (t.owner !== p && await this.destroyNegated(p, c.def.name, c, 1)) return;
        if (!t.faceUp) { this.log(`里侧卡是「${t.def.name}」`); }
        await this.kill(t, '被旋风破坏');
      } else if (c.id === 'rush_recklessly') {
        const ms = this.faceUpMonsters(p).filter(x => this.canTargetEffect(x, p));
        const v = await this.ask1(p, '猛进：选择自己的怪兽', ms.map((x) => ({ label: `${x.def.name}（${this.atk(x)}）`, value: x.uid, card: x })));
        const t = ms.find((x) => x.uid === v) || ms[0];
        if (!t) return;
        t.tempAtk += 700; this.log(`${t.def.name} 攻击力 +700 → ${this.atk(t)}`);
        await this.fx({ type: 'buff', card: t, n: 700 });
      }
    }

    async setSpellTrap(p, uid) {
      const pl = this.P(p);
      const c = pl.hand.find((x) => x.uid === uid);
      const z = this.freeZone(p, 'st');
      if (!c || c.def.kind === 'monster' || this.current !== p || this.phase !== 'main' || z < 0) return { ok: false, err: '不能盖放' };
      this.removeFrom(pl.hand, c);
      pl.st[z] = c; c.faceUp = false; c.setTurn = this.turn;
      this.log(`🂠 ${pl.name} 盖放了 1 张魔陷`);
      this.changed();
      return { ok: true };
    }

    // ---------- 技能 ----------
    canUseSkill(p) {
      const pl = this.P(p);
      if (pl.skillUsed || this.current !== p || this.phase !== 'main') return false;
      if (pl.skill === 'gather_stars') return pl.deck.some((x) => x.def.tuner);
      if (pl.skill === 'black_wind') return pl.deck.some((x) => x.def.kind === 'monster' && /Blackwing/.test(x.def.en || ''));
      if (pl.skill === 'delta_accel') return pl.deck.some((x) => x.def.tuner && /T.G./.test(x.def.en || ''));
      if (pl.skill === 'fleur_legacy') return pl.deck.some((x) => x.def.en === 'Fleur Synchron');
      if (pl.skill === 'sun_moon') return pl.deck.some((x) => ['Supay', 'Fire Ant Ascator'].includes(x.def.en));
      if (pl.skill === 'meklord_despair') return pl.deck.some((x) => /Meklord/.test(x.def.en || ''));
      if (pl.skill === 'rose_bloom') return pl.deck.some((x) => x.def.kind === 'monster' && x.def.race === '植物');
      if (pl.skill === 'security') return pl.deck.some((x) => x.def.kind === 'trap');
      if (pl.skill === 'fusion_training') return this.trainingOptions(p).length > 0;
      if (pl.skill === 'infernity_soul') return pl.hand.length >= 1 && pl.hand.length <= 3 && this.freeZone(p) >= 0
        && pl.gy.concat(pl.hand).some((x) => this.isInf(x) && x.def.kind === 'monster' && !Cards.isExtra(x.def));
      if (pl.skill === 'kings_presence') return pl.lp <= this.P(this.opp(p)).lp && pl.summonsLeft > 0
        && pl.hand.some((x) => x.def.kind === 'monster' && this.level(x) >= 5) && this.freeZone(p) >= 0;
      return false;
    }
    async useSkill(p) {
      const pl = this.P(p);
      if (!this.canUseSkill(p)) return { ok: false, err: '技能条件不满足' };
      pl.skillUsed = true;
      this.log(`🎴 ${pl.name} 发动技能「${SKILLS[pl.skill].name}」`);
      await this.fx({ type: 'skill', p, skill: SKILLS[pl.skill] });
      if (pl.skill === 'fusion_training') {
        const opts = this.trainingOptions(p);
        const v = await this.ask1(p, '融合特训 · 展示融合怪兽，选择要加入手牌的两张卡', opts, false, { kind: 'fusionTraining' });
        const { card, material, spell } = opts[v] || opts[0];
        pl.trainingTarget = card.id;
        pl.trainingTurn = this.turn;
        for (const c of [material, spell]) {
          this.removeFrom(pl.deck, c);
          pl.hand.push(c);
        }
        this.shuffle(pl.deck);
        this.log(`🔍 展示「${card.def.name}」，将「${material.def.name}」与「${spell.def.name}」加入手牌`);
      } else if (pl.skill === 'gather_stars') {
        const seen = new Set();
        const cands = pl.deck.filter((x) => x.def.tuner && !seen.has(x.id) && seen.add(x.id));
        const v = await this.ask1(p, '选择加入手牌的调整', cands.map((x) => ({ label: `${x.def.name} ★${x.def.level}`, value: x.uid, card: x })), false, { kind: 'search' });
        const t = cands.find((x) => x.uid === v) || cands[0];
        this.removeFrom(pl.deck, t); pl.hand.push(t); this.shuffle(pl.deck);
        this.log(`🔍 ${t.def.name} 加入手牌`);
      } else if (['delta_accel', 'fleur_legacy', 'sun_moon', 'meklord_despair'].includes(pl.skill)) {
        const test = pl.skill === 'delta_accel' ? (x) => x.def.tuner && /T.G./.test(x.def.en || '')
          : pl.skill === 'fleur_legacy' ? (x) => x.def.en === 'Fleur Synchron'
          : pl.skill === 'sun_moon' ? (x) => ['Supay', 'Fire Ant Ascator'].includes(x.def.en)
          : (x) => /Meklord/.test(x.def.en || '');
        const seen = new Set();
        const cands = pl.deck.filter((x) => test(x) && !seen.has(x.id) && seen.add(x.id));
        const v = await this.ask1(p, `${SKILLS[pl.skill].name}：选择加入手牌的怪兽`, cands.map((x) => ({ label: x.def.name, value: x.uid, card: x })), false, { kind: 'search' });
        const t = cands.find((x) => x.uid === v) || cands[0];
        this.removeFrom(pl.deck, t); pl.hand.push(t); this.shuffle(pl.deck); this.log(`🔍 ${t.def.name} 加入手牌`);
        if (pl.skill === 'fleur_legacy' || pl.skill === 'sun_moon') { pl.lp += 500; this.log(`💚 ${pl.name} 回复 500 LP`); }
      } else if (pl.skill === 'black_wind' || pl.skill === 'rose_bloom' || pl.skill === 'security') {
        const test = pl.skill === 'black_wind' ? (x) => x.def.kind === 'monster' && /Blackwing/.test(x.def.en || '')
          : pl.skill === 'rose_bloom' ? (x) => x.def.kind === 'monster' && x.def.race === '植物' : (x) => x.def.kind === 'trap';
        const seen = new Set();
        const cands = pl.deck.filter((x) => test(x) && !seen.has(x.id) && seen.add(x.id));
        const v = await this.ask1(p, `${SKILLS[pl.skill].name}：选择加入手牌的卡`, cands.map((x) => ({ label: x.def.name, value: x.uid, card: x })), false, { kind: 'search' });
        const t = cands.find((x) => x.uid === v) || cands[0];
        this.removeFrom(pl.deck, t); pl.hand.push(t); this.shuffle(pl.deck);
        this.log(`🔍 ${t.def.name} 加入手牌`);
        if (pl.skill === 'rose_bloom') { pl.lp += 500; this.log(`💚 ${pl.name} 回复 500 LP`); }
        if (pl.skill === 'black_wind' && this.freeZone(p) >= 0) {
          const hs = pl.hand.filter((x) => test(x) && !x.def.cannotSpecial);
          const w = await this.ask1(p, '黑旋风之翼：从手牌特殊召唤 1 只黑羽怪兽', hs.map((x) => ({ label: x.def.name, value: x.uid, card: x })), true, { kind: 'revive' });
          const u = hs.find((x) => x.uid === w);
          if (u) { this.removeFrom(pl.hand, u); this.place(p, u, 'atk', 'special'); this.log(`🪶 ${u.def.name} 特殊召唤`); await this.summonFx(u, 'special'); }
        }
      } else if (pl.skill === 'infernity_soul') {
        this.log(`🕳 ${pl.name} 把 ${pl.hand.length} 张手牌全部送去墓地`);
        while (pl.hand.length) pl.gy.push(pl.hand.shift());
        this.changed();
        for (let k = 0; k < 2 && this.freeZone(p) >= 0; k++) {
          const cands = pl.gy.filter((x) => this.isInf(x) && x.def.kind === 'monster' && !Cards.isExtra(x.def) && !x.def.earthbound);
          if (!cands.length) break;
          const v = await this.ask1(p, '虚无之力：从墓地特殊召唤永火怪兽', cands.map((x) => ({ label: x.def.name, value: x.uid, card: x })), k > 0, { kind: 'revive' });
          const t = cands.find((x) => x.uid === v); if (!t) break;
          this.removeFrom(pl.gy, t); this.place(p, t, 'atk', 'special'); this.log(`🔥 ${t.def.name} 从墓地特殊召唤`);
          await this.summonFx(t, 'special');
        }
      } else if (pl.skill === 'kings_presence') {
        pl.noTribute = true;
        this.log('这回合下一次 5 星以上怪兽的通常召唤不需要解放');
      }
      this.changed();
      return { ok: true };
    }

    // ---------- 战斗 ----------
    canAttack(p, c) {
      return this.current === p && this.phase === 'battle' && !this.battleOver && this.turn > 1 && c && c.faceUp && c.pos === 'atk'
        && c.attacks < (this.gHas(c, 'twice') ? 2 : 1) && this.P(p).monsters.includes(c);
    }
    attackTargets(p, c) {
      if (!this.canAttack(p, c)) return [];
      const all = this.allMonsters(this.opp(p));
      const opps = all.filter((m) => !(m.faceUp && m.negTurn !== this.turn && (m.def.earthbound || this.gHas(m, 'noTarget'))));
      const out = opps.map((m) => m.uid);
      if (!opps.length || (c.def.earthbound && c.negTurn !== this.turn) || this.gHas(c, 'direct')) out.push('direct');
      return out;
    }

    async attack(p, attackerUid, targetUid) {
      const o = this.opp(p);
      const a = this.allMonsters(p).find((x) => x.uid === attackerUid);
      if (!this.canAttack(p, a)) return { ok: false, err: '这只怪兽不能攻击' };
      const opps = this.allMonsters(o);
      const legal = this.attackTargets(p, a);
      let t = null;
      if (targetUid === 'direct' || targetUid == null) {
        if (!legal.includes('direct')) return { ok: false, err: '对方场上有怪兽，不能直接攻击' };
      } else {
        if (!legal.includes(targetUid)) return { ok: false, err: '不能选择这只怪兽作为攻击对象' };
        t = opps.find((x) => x.uid === targetUid);
        if (!t) return { ok: false, err: '目标无效' };
      }
      if (a.def.attackCost && a.negTurn !== this.turn) {
        this.P(p).lp -= a.def.attackCost;
        this.log(a.def.name + ' 支付 ' + a.def.attackCost + ' LP 发动攻击');
      }
      a.attacks += 1;
      if (t && a.def.attackBoost && a.negTurn !== this.turn && !a.used.attackBoost) {
        a.tempAtk += a.def.attackBoost;
        a.used.attackBoost = true;
      }
      this.log(`🗡 ${a.def.name}（${this.atk(a)}）攻击 ${t ? (t.faceUp ? t.def.name : '里侧怪兽') : '直接攻击'}`);
      this.changed();
      await this.fx({ type: 'declare', attacker: a, target: t, p });

      if (!t) {
        const op = this.P(o);
        const fader = op.hand.find((x) => x.id === 'battle_fader');
        if (fader && this.freeZone(o) >= 0) {
          const use = await this.yesNo(o, `${a.def.name} 直接攻击！从手牌特殊召唤「战斗消除者」结束战斗阶段？`, { kind: 'fader' });
          if (use) {
            this.removeFrom(op.hand, fader); this.place(o, fader, 'def', 'special');
            this.log(`🔕 ${op.name}：战斗消除者特殊召唤，战斗阶段结束！`);
            await this.summonFx(fader, 'special');
            await this.effectFx(fader, '对方直接攻击时从手牌特殊召唤，结束战斗阶段！');
            this.battleOver = true;
            this.changed();
            return { ok: true };
          }
        }
      }
      let res;
      if (a.id === 'infernity_beast' && a.negTurn !== this.turn && this.handZero(p)) {
        res = { negated: false, noDamage: false };
        if (this.P(o).st.some((x) => x && !x.faceUp)) { this.log('永火野兽：手牌为 0，对方不能发动陷阱'); await this.effectFx(a, '手牌为 0！这次攻击对方不能发动陷阱卡。'); }
      } else res = await this.attackTrapWindow(p, a, t);
      if (this.over()) return { ok: true };
      if (res.negated || !this.allMonsters(p).includes(a)) { this.changed(); return { ok: true }; }
      if (t && !this.allMonsters(o).includes(t)) { this.changed(); return { ok: true }; }

      if (!t) {
        await this.fx({ type: 'clash', attacker: a, target: null, p, av: this.atk(a), tv: this.P(o).lp, defending: false });
        const dd = res.noDamage ? 0 : this.gHas(a, 'fixedDirect') ? a.def.atk : this.atk(a, { battleBonus: a.negTurn === this.turn ? 0 : a.def.directBonus });
        const dealt = await this.hurt(o, this.gHas(a, 'doubleDirect') ? dd * 2 : dd, a.def.name + ' 直接攻击');
        if (!this.over()) await this.gAfterBattle(p, a, null, { dealt });
        this.changed();
        return { ok: true };
      }
      await this.resolveBattle(p, a, t, res);
      this.changed();
      return { ok: true };
    }

    async attackTrapWindow(p, a, t) {
      const o = this.opp(p);
      const res = { negated: false, noDamage: false };
      await this.attackTrapPick(p, a, res);
      if (!res.negated && this.zoneOf(a) && !this.over()) await this.gWindow(o, { event: 'attack', attacker: a, target: t || null, res });
      return res;
    }

    async attackTrapPick(p, a, res) {
      const o = this.opp(p), op = this.P(o);
      const traps = op.st.filter((x) => x && !x.faceUp && x.def.kind === 'trap' && x.def.trigger === 'attack' && x.setTurn < this.turn && this.trapReady(o, x));
      if (!traps.length) return res;
      const v = await this.ask1(o, `${a.def.name}（${this.atk(a)}）攻击宣言！要发动陷阱吗？`,
        traps.map((x) => ({ label: `发动「${x.def.name}」`, value: x.uid, card: x })), true, { kind: 'attackTrap', attacker: a });
      const trap = traps.find((x) => x.uid === v);
      if (!trap) return res;
      this.revealTrap(o, trap);
      this.log(`📕 ${op.name} 发动陷阱「${trap.def.name}」`);
      this.changed();
      await this.fx({ type: 'activate', card: trap, p: o });
      const tf = (trap.def.fx || []).find((x) => x.t === 'onAttack');
      await this.chainRun({ p: o, card: trap, kind: 'trap', name: trap.def.name, acts: tf ? tf.acts : null, custom: !trap.def.pool, resolve: () => this.attackTrapResolve(p, a, trap, res),
        after: () => { if (this.zoneOf(trap) && !(trap.id === 'scrap_iron' && !trap.faceUp)) this.toGY(trap); } });
      return res;
    }

    async attackTrapResolve(p, a, trap, res) {
      const o = this.opp(p), op = this.P(o);
      if (!this.zoneOf(a)) return;
      const cnt = trap.id === 'mirror_force' ? this.allMonsters(p).filter((m) => m.faceUp && m.pos === 'atk').length : 1;
      if (trap.def.destroys && await this.destroyNegated(o, trap.def.name, trap, cnt)) return;
      if (trap.def.pool) { await this.gTrapAttack(o, p, trap, a, res); return; }
      if (trap.id === 'infernity_break') {
        const g = op.gy.find((m) => this.isInf(m) && m.def.kind === 'monster');
        if (g) { this.removeFrom(op.gy, g); op.banished.push(g); this.log(`除外墓地的 ${g.def.name}`); }
      }
      if (trap.id === 'sakuretsu' || trap.id === 'infernity_barrier' || trap.id === 'infernity_break') {
        if (this.allMonsters(p).includes(a)) await this.kill(a, '被炸裂装甲破坏');
        res.negated = true;
      } else if (trap.id === 'mirror_force') {
        for (const m of this.allMonsters(p)) if (m.faceUp && m.pos === 'atk') await this.kill(m, '被反射镜力破坏');
        res.negated = true;
      } else if (trap.id === 'scrap_iron') {
        res.negated = true;
        this.log('攻击被无效，废铁稻草人再次盖放');
        trap.faceUp = false; trap.setTurn = this.turn;
        return;
      } else if (trap.id === 'threatening_roar') {
        res.negated = true; this.battleOver = true;
        this.log('威吓的咆哮：这回合不能再攻击');
      } else if (trap.id === 'defense_draw') {
        res.noDamage = true;
        this.draw(o);
        this.log(`${op.name} 这次战斗伤害为 0，抽 1 张卡`);
      }
    }

    trapReady(o, x) {
      if (x.id === 'infernity_barrier') return this.handZero(o) && this.faceUpMonsters(o).some((m) => this.isInf(m) && m.pos === 'atk');
      if (x.id === 'infernity_break') return this.handZero(o) && this.P(o).gy.some((m) => this.isInf(m) && m.def.kind === 'monster');
      return true;
    }

    battleIndestructible(c, vs) {
      const side = this.controllerOf(c);
      if (side === this.current && (this.gHas(c, 'rocket') ||
        (c.def.arch === 'Watt' && this.faceUpMonsters(side).some((m) => this.gHas(m, 'wattProtection'))))) return true;
      if (this.gHas(c, 'jurracProtection') && this.players.some((pl) =>
        this.faceUpMonsters(pl.idx).some((m) => m !== c && m.def.arch === 'Jurrac'))) return true;
      if (this.protectTurn && this.protectTurn.turn === this.turn && this.controllerOf(c) === this.protectTurn.p) return true;
      if (c.def.pool && this.gHas(c, 'noBattleDestroy')) { this.log(`${c.def.name} 不会被战斗破坏`); return true; }
      if (c.def.pool && this.gHas(c, 'battleShield1') && !c.shield1) { c.shield1 = true; this.log(`${c.def.name}：这次不会被战斗破坏`); return true; }
      if (c.id === 'infernity_guardian' && c.negTurn !== this.turn && this.controllerOf(c) != null && this.handZero(this.controllerOf(c))) {
        this.log('永火守护者：手牌为 0，不会被战斗破坏'); this.laterFx = { card: c, text: '手牌为 0！不会被战斗破坏。' }; return true;
      }
      const ctl = this.controllerOf(c);
      if (ctl != null) {
        const sw = this.P(ctl).gy.find((x) => x.id === 'shield_warrior');
        if (sw && !this.usedShield) {
          this.removeFrom(this.P(ctl).gy, sw); this.P(ctl).banished.push(sw); this.usedShield = true;
          this.log(`🛡 盾牌战士：从墓地除外，${c.def.name} 不会被战斗破坏`);
          this.laterFx = { card: sw, text: `从墓地除外，代替「${c.def.name}」承受战斗破坏！` };
          return true;
        }
      }
      // 怪兽自身的保护被无效，不影响上面的墓地盾牌战士等独立保护。
      if (c.negTurn === this.turn) return false;
      if (c.id === 'dark_resonator' && !c.used.res) { c.used.res = true; this.log('黑暗共鸣者：这次不会被战斗破坏'); this.laterFx = { card: c, text: '共鸣屏障！每回合 1 次，不会被战斗破坏。' }; return true; }
      if (c.id === 'sonic_chick' && this.atk(vs) >= 1900) { this.log('音速雏鸡：不会被攻击力 1900 以上的怪兽破坏'); this.laterFx = { card: c, text: '对手攻击力 1900 以上，音速雏鸡不会被战斗破坏！' }; return true; }
      return false;
    }

    async resolveBattle(p, a, t, res) {
      const o = this.opp(p);
      const wasDef = t.pos === 'def';
      if (!t.faceUp) { t.faceUp = true; this.log(`里侧怪兽翻开：${t.def.name}（${this.atk(t)}/${this.defv(t)}）`); this.changed(); await this.fx({ type: 'flip', card: t }); await this.gTrig(t, 'flip'); if (!this.zoneOf(t) || !this.zoneOf(a) || this.over()) return; }

      // 伤害计算前效果
      if (await this.beforeMonsterDamage(a, t, wasDef)) return;
      const negA = a.negTurn === this.turn, negT = t.negTurn === this.turn;
      if ((a.id === 'catastor' && !negA) || (t.id === 'catastor' && !negT)) {
        const victim = a.id === 'catastor' ? t : a;
        const actor = a.id === 'catastor' ? p : o;
        if (victim.def.attr !== '暗') await this.effectFx(a.id === 'catastor' ? a : t, `与非暗属性怪兽「${victim.def.name}」战斗，伤害计算前直接破坏！`);
        if (victim.def.attr !== '暗' && !(await this.destroyNegated(actor, '正义盟军·灾亡'))) {
          await this.killBy(actor, victim, '被灾亡破坏'); return;
        }
      }
      if (!negA && a.id === 'exploder' && this.atk(t) <= this.atk(a)) {
        const use = await this.yesNo(p, `爆炸翼龙：直接破坏 ${t.def.name} 并给予 ${this.atk(t)} 伤害？`);
        if (use && !(await this.destroyNegated(p, '爆炸翼龙'))) {
          const dmg = this.atk(t);
          await this.effectFx(a, `爆炸！不进行伤害计算，破坏「${t.def.name}」并给予 ${dmg} 点伤害！`);
          await this.kill(t, '被爆炸翼龙破坏');
          await this.hurt(o, dmg, '爆炸翼龙');
          return;
        }
      }
      let halved = 0;
      if (!negA && a.id === 'turbo_warrior' && t.def.mtype === 'synchro' && this.level(t) >= 6) {
        halved = Math.floor(this.atk(t) / 2); t.tempAtk -= halved; this.log(`涡轮战士：${t.def.name} 攻击力减半 → ${this.atk(t)}`); await this.effectFx(a, `涡轮冲击！「${t.def.name}」攻击力减半 → ${this.atk(t)}`);
      }
      let bonus = 0;
      if (!negA && a.id === 'nitro_warrior' && this.P(p).spellUsed && !a.used.nitro) { a.used.nitro = true; bonus = 1000; this.log('氮气战士：攻击力 +1000！'); await this.effectFx(a, '这回合发动过魔法！氮气全开，攻击力 +1000！'); }

      const av = this.atk(a, { battleBonus: bonus + this.duelBonus(a, t, true) });
      // 送墓会重置表侧状态，先按伤害计算时的效果决定是否免伤。
      const attackerSafe = this.gHas(a, 'noDmg');
      const targetSafe = res.noDamage || this.gHas(t, 'noDmg');
      const attackFactor = this.gHas(a, 'halfBattle') ? 0.5 : 1;
      const targetFactor = this.gHas(t, 'halfBattle') ? 0.5 : 1;
      const counterFactor = this.gHas(t, 'doubleCounter') ? 2 : 1;
      this.usedShield = false;
      const tWasDef = wasDef, tAtk = t.def.atk, targetAtk = this.atk(t);
      let dealt = 0, counter = 0;
      const tv = wasDef ? this.defv(t) : this.atk(t, { battleBonus: this.duelBonus(t, a, false) });
      await this.fx({ type: 'clash', attacker: a, target: t, p, av, tv, defending: wasDef });
      if (!wasDef) {
        if (av > tv) {
          if (!this.battleIndestructible(t, a)) await this.kill(t, '被战斗破坏');
          if (!targetSafe) dealt = await this.hurt(o, Math.floor((av - tv) * targetFactor), '战斗');
        } else if (av < tv) {
          if (!this.battleIndestructible(a, t)) await this.kill(a, '被战斗破坏');
          if (!attackerSafe) counter = await this.hurt(p, Math.floor((tv - av) * attackFactor * counterFactor), '战斗');
        } else if (av > 0) {
          if (!this.battleIndestructible(t, a)) await this.kill(t, '同归于尽');
          if (!this.battleIndestructible(a, t)) await this.kill(a, '同归于尽');
        }
      } else {
        const dv = tv;
        if (av > dv) {
          if (!this.battleIndestructible(t, a)) await this.kill(t, '被战斗破坏');
          const dwarf = this.handZero(p) && this.faceUpMonsters(p).some((m) => m.id === 'infernity_dwarf' && m.negTurn !== this.turn);
          if (((a.def.pierce && !negA) || a.presetPierce || dwarf) && !targetSafe) dealt = await this.hurt(o, Math.floor((av - dv) * targetFactor), '贯通');
        } else if (av < dv) {
          if (!attackerSafe) counter = await this.hurt(p, Math.floor((dv - av) * attackFactor * counterFactor), '反弹');
        }
      }
      if (this.laterFx) { const lf = this.laterFx; this.laterFx = null; await this.effectFx(lf.card, lf.text); }
      if (halved && this.zoneOf(t)) t.tempAtk += halved;
      if (this.over()) return;
      const tDestroyed = !this.zoneOf(t) && this.P(t.owner).gy.includes(t);
      const aDestroyed = !this.zoneOf(a) && this.P(a.owner).gy.includes(a);
      if (!negA && tDestroyed && this.allMonsters(p).includes(a)) {
        if (a.id === 'ccapac_apu' && tAtk > 0) { await this.effectFx(a, `地缚神之力！给予对方 ${tAtk} 点伤害。`); await this.hurt(o, tAtk, 'Ccapac Apu'); if (this.over()) return; }
        if (a.id === 'infernity_destroyer' && this.handZero(p)) { await this.effectFx(a, '手牌为 0！给予对方 1600 点伤害。'); await this.hurt(o, 1600, '永火毁灭者'); if (this.over()) return; }
      }
      for (const [side, dead] of [[o, tDestroyed ? t : null], [p, aDestroyed ? a : null]]) {
        if (!dead || !this.handZero(side) || this.freeZone(side) < 0) continue;
        const av2 = this.P(side).gy.find((x) => x.id === 'infernity_avenger' && x !== dead);
        if (av2 && await this.yesNo(side, `永火复仇者：从墓地特殊召唤，等级变为 ${this.level(dead)}？`)) {
          const lv = dead.def.level || 1;
          this.removeFrom(this.P(side).gy, av2); this.place(side, av2, 'def', 'special'); av2.lvSet = lv;
          this.log(`👻 永火复仇者复活，等级变为 ${lv}`);
          await this.summonFx(av2, 'special');
          await this.effectFx(av2, `复仇！从墓地特殊召唤，等级变为 ${lv}。`);
        }
      }
      if (!negA && tDestroyed && this.allMonsters(p).includes(a)) {
        if (a.id === 'goyo' && this.freeZone(p) >= 0 && t.def.mtype !== undefined && !t.def.cannotSpecial) {
          if (await this.yesNo(p, `五阳卫士：把「${t.def.name}」在自己场上特殊召唤？`)) {
            await this.effectFx(a, `捕获！把被战斗破坏的「${t.def.name}」在自己场上特殊召唤。`);
            this.removeFrom(this.P(t.owner).gy, t); this.place(p, t, 'def', 'special');
            this.log(`⛓ 五阳卫士捕获了 ${t.def.name}`);
            await this.summonFx(t, 'special');
          }
        }
        if (a.id === 'thought_ruler') {
          const n = tAtk;
          if (n > 0) { await this.effectFx(a, `吞噬意念！回复 ${n} 点 LP。`); this.P(p).lp += n; this.log(`💚 ${this.P(p).name} 回复 ${n} LP → ${this.P(p).lp}`); await this.fx({ type: 'heal', p, n }); }
        }
      }
      await this.gAfterBattle(p, a, t, { dealt, counter, tDestroyed, aDestroyed, tAtk, targetAtk, negA, negT });
      if (this.over()) return;
      if (!negA && a.id === 'red_dragon' && wasDef && this.allMonsters(p).includes(a)) {
        const defs = this.allMonsters(o).filter((x) => x.pos === 'def');
        if (defs.length && !(await this.destroyNegated(p, '红莲魔龙', null, defs.length))) {
          this.log('🔥 红莲魔龙：「深红地狱烈焰」！');
          await this.effectFx(a, '深红地狱烈焰！破坏对方场上全部守备表示怪兽！');
          for (const m of defs) await this.kill(m, '被红莲魔龙破坏');
        }
      }
    }

    // ---------- 合法行动列表（UI 与 AI 共用） ----------
    handActions(p, c) {
      const acts = [];
      if (this.current !== p || this.over()) return acts;
      if (c.def.kind === 'monster') {
        if (this.canSetMonster(p, c)) {
          const need = this.tributesNeeded(p, c);
          if (this.P(p).redFusionTurn !== this.turn) acts.push({ key: 'summon', label: need ? `解放 ${need} 只召唤` : '通常召唤' });
          if (need === 0) acts.push({ key: 'set', label: '盖放' });
          else acts.push({ key: 'setTribute', label: `解放 ${need} 只盖放` });
        }
        for (const ig of this.ignitions(p)) if (ig.card === c) acts.push({ key: 'ig:' + ig.key, label: ig.label, desc: ig.desc });
      } else {
        if (this.canActivateSpell(p, c)) acts.push({ key: 'activate', label: '发动' });
        if (this.phase === 'main' && this.freeZone(p, 'st') >= 0) acts.push({ key: 'setST', label: '盖放' });
      }
      return acts;
    }
  }

  const api = { Duel, RULES, rng };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    require('./generic.js');
    require('./chain.js');
    require('./presets.js');
    Cards.installWave(Duel);
  } else root.YGOEngine = api;
})(this);
