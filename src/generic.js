(function (root) {
  'use strict';
  // 通用效果模板：执行 tools/build_pool.py 从官方效果文本解析出的 fx。
  // 具备 fx 的卡池卡和原创教学卡共用模板。早期手写卡仍由 engine.js 按 id 处理。
  const E = (typeof module !== 'undefined' && module.exports) ? require('./engine.js') : root.YGOEngine;
  const D = E.Duel.prototype;
  const { isExtra } = typeof module !== 'undefined' && module.exports ? require('./cards') : root.YGOCards;

  const fxOf = (c) => (c && c.def.fx) || [];
  D.gHas = function (c, t) { return !!c && c.faceUp !== false && c.negTurn !== this.turn && fxOf(c).some((f) => f.t === t); };

  // ---------- 过滤条件 ----------
  D.gMatch = function (c, f) {
    if (!f) return true;
    const d = c.def;
    if (f.ids && !f.ids.includes(c.id)) return false;
    if (f.kind && d.kind !== f.kind) return false;
    if (!f.kind && f.lvMax != null && d.kind !== 'monster') return false;
    if (d.kind === 'monster') {
      if (d.mtype === 'xyz' && (f.lvMax != null || f.lvMin != null)) return false;
      if (f.lvMax != null && (d.level || 0) > f.lvMax) return false;
      if (f.lvMin != null && (d.level || 0) < f.lvMin) return false;
      if (f.atkMax != null && d.atk > f.atkMax) return false;
      if (f.defMax != null && d.def > f.defMax) return false;
      if (f.attr && d.attr !== f.attr) return false;
      if (f.race && d.race !== f.race) return false;
      if (f.races && !f.races.includes(d.race)) return false;
      if (f.tuner && !d.tuner) return false;
      if (f.normal && d.mtype !== 'normal') return false;
    } else if (f.attr || f.race || f.lvMax != null || f.tuner) return false;
    if (f.arch && !(d.arch === f.arch || d.en === f.arch || (d.en && d.en.includes(f.arch)))) return false;
    return true;
  };
  const isMainMon = (c) => c.def.kind === 'monster' && !c.def.cannotSpecial && !isExtra(c.def);

  // ---------- 攻守修正：装备 / 光环 / 回合内 ----------
  D.gAtkBonus = function (c, stat) {
    let v = 0;
    const key = stat === 'def' ? 'def' : 'atk';
    for (const pl of this.players) for (const s of pl.st) {
      if (!s || !s.faceUp || !s.def.fx) continue;
      for (const f of s.def.fx) {
        if (f.t === 'equip' && s.equipTo === c) v += f[key] || 0;
        if (f.t === 'aura' && c.faceUp && this.gMatch(c, f.f) && (!f.mine || this.controllerOf(c) === pl.idx)) v += f[key] || 0;
      }
    }
    return v;
  };
  // 装备卡失去装备对象就送墓
  D.gCleanup = function () {
    for (const pl of this.players) for (let i = 0; i < pl.st.length; i++) {
      const s = pl.st[i];
      if (s && s.equipTo && !this.zoneOf(s.equipTo)) { pl.st[i] = null; s.equipTo = null; this.resetCard(s); this.P(s.owner).gy.push(s); this.log(`🪦 ${s.def.name} 失去装备对象，送去墓地`); }
    }
  };

  // ---------- 召唤相关 ----------
  D.gNoTribute = function (p, c) {
    for (const f of fxOf(c)) if (f.t === 'noTrib' && (f.cond === 'any' || (this.allMonsters(p).length === 0 && (f.cond !== 'oppOnly' || this.allMonsters(this.opp(p)).length > 0)))) return f;
    return null;
  };
  D.gConds = function (p, conds, c) {
    for (const k of conds || []) {
      const mine = this.allMonsters(p), opp = this.allMonsters(this.opp(p));
      if (k.c === 'empty' && mine.filter((m) => m !== c).length) return false;
      if (k.c === 'noCards' && (mine.filter((m) => m !== c).length || this.P(p).st.some(Boolean))) return false;
      if (k.c === 'oppHas' && !opp.length) return false;
      if (k.c === 'oppMore' && opp.length <= mine.length) return false;
      if (k.c === 'lpLow' && this.P(p).lp >= this.P(this.opp(p)).lp) return false;
      if (k.c === 'noHand' && this.P(p).hand.filter((x) => x !== c).length) return false;
      if (k.c === 'have' && !this.faceUpMonsters(p).some((m) => m !== c && this.gMatch(m, k.f))) return false;
    }
    return true;
  };
  D.gHandSSOk = function (p, c, f) {
    if (this.freeZone(p) < 0) return false;
    if (f.cond === 'conds') return this.gConds(p, f.conds, c);
    const mine = this.allMonsters(p), opp = this.allMonsters(this.opp(p));
    if (f.cond === 'empty') return mine.length === 0;
    if (f.cond === 'oppOnly') return mine.length === 0 && opp.length > 0;
    if (f.cond === 'tuner') return this.faceUpMonsters(p).some((m) => m.def.tuner);
    if (f.cond === 'arch') return this.faceUpMonsters(p).some((m) => m !== c && this.gMatch(m, { arch: f.arch }));
    return false;
  };

  D.gAfterSummon = async function (c, how) {
    if (this.over() || !this.zoneOf(c)) return;
    const p = this.controllerOf(c);
    if (how === 'set') return;
    if (c.faceUp) {
      if (how === 'normal' || how === 'tribute') await this.gTrig(c, 'summon');
      else await this.gTrig(c, 'ss');
      if (this.zoneOf(c)) await this.gTrig(c, 'summonAny');
    }
    if (this.zoneOf(c) && c.faceUp) await this.gOnSummonTraps(this.opp(p), c, how);
  };

  // 对方召唤时的陷阱（落穴类）
  D.gOnSummonTraps = async function (o, c, how) {
    const op = this.P(o);
    const normal = how === 'normal' || how === 'tribute';
    const traps = op.st.filter((x) => x && !x.faceUp && x.def.kind === 'trap' && x.setTurn < this.turn && fxOf(x).some((f) => f.t === 'onSummon'
      && (normal ? /Normal|Flip/.test(f.how) : /Special/.test(f.how)) && this.atk(c) >= (f.atkMin || 0)));
    if (!traps.length) { if (this.zoneOf(c)) await this.gWindow(o, { event: 'summon', card: c }); return; }
    const v = await this.ask1(o, `对方召唤了「${c.def.name}」（ATK ${this.atk(c)}）。要发动陷阱吗？`,
      traps.map((x) => ({ label: `发动「${x.def.name}」`, value: x.uid, card: x })), true, { kind: 'summonTrap', target: c });
    const trap = traps.find((x) => x.uid === v);
    if (!trap) return;
    const f = fxOf(trap).find((x) => x.t === 'onSummon');
    this.revealTrap(o, trap);
    this.log(`📕 ${op.name} 发动陷阱「${trap.def.name}」`);
    this.changed();
    await this.fx({ type: 'activate', card: trap, p: o });
    await this.chainRun({ p: o, card: trap, kind: 'trap', name: trap.def.name, acts: [{ a: 'destroy' }], resolve: async () => {
      if (!this.zoneOf(c)) return;
      if (f.bounce) await this.gBounce(c);
      else if (!(await this.destroyNegated(o, trap.def.name, trap, 1))) await this.kill(c, `被「${trap.def.name}」破坏`);
    }, after: () => { if (this.zoneOf(trap)) this.toGY(trap); } });
  };

  // ---------- 诱发效果 ----------
  D.gTrig = async function (c, on, ctx) {
    if ((!c.def.pool && !c.def.original) || this.over() || c.negTurn === this.turn) return false;
    const owner = this.controllerOf(c) != null ? this.controllerOf(c) : c.owner;
    let did = false;
    for (const [i, f] of fxOf(c).entries()) {
      if (f.t !== 'trig' || (f.on !== on && f.alsoOn !== on)) continue;
      if (on === 'died' && f.cause && (ctx?.tribute || (f.cause === 'effect' && ctx?.battle))) continue;
      const k = 'g' + i;
      if (f.opt1 && c.used && c.used[k]) continue;
      const nameKey = owner + ':' + c.def.id + ':' + i;
      if (f.oncePerName && this.gOnce?.[nameKey] === this.turn) continue;
      if (!this.gCanActs(owner, f.acts, c, ctx)) continue;
      if (!this.gConds(owner, f.conds, c) || !this.gCostOk(owner, f.cost, c)) continue;
      if (f.opt && !(await this.yesNo(owner, `「${c.def.name}」的效果：${this.gActsText(f.acts)}。发动吗？`, { kind: 'yesno' }))) continue;
      if (!(await this.gPayCost(owner, f.cost, c))) continue;
      if (f.opt1) c.used[k] = true;
      if (f.oncePerName) { this.gOnce = this.gOnce || {}; this.gOnce[nameKey] = this.turn; }
      const resolve = async () => {
        await this.effectFx(c, this.gActsText(f.acts));
        await this.gDoActs(owner, f.acts, c, ctx);
      };
      // 独立的诱发效果也给对方响应机会。已有连锁支付代价或结算时不插入新的响应窗口。
      if (this.chainBuild || this.resolvingChain) await resolve();
      else await this.chainRun({ p: owner, card: c, name: c.def.name, kind: c.def.kind, acts: f.acts, resolve });
      did = true;
      if (this.over()) return did;
    }
    return did;
  };

  D.gStandby = async function (p) {
    for (const c of this.faceUpMonsters(p)) await this.gTrig(c, 'standby');
  };

  // ---------- 起动效果 ----------
  D.gIgnitions = function (p) {
    const out = [];
    if (this.current !== p || this.phase !== 'main' || this.over()) return out;
    const pl = this.P(p);
    for (const c of pl.hand) {
      if ((!c.def.pool && !c.def.original) || c.def.kind !== 'monster') continue;
      for (const f of fxOf(c)) if (f.t === 'handSS' && this.gHandSSOk(p, c, f) && !(c.def.en && this.ssOnce && this.ssOnce[p + c.def.en]))
        out.push({ card: c, key: 'g:handSS', label: '特殊召唤', desc: c.def.notes.find((n) => n.includes('手牌特召')) || '满足条件，从手牌特殊召唤' });
    }
    const scan = (c, zone) => {
      if (!c || (!c.def.pool && !c.def.original) || c.negTurn === this.turn) return;
      fxOf(c).forEach((f, i) => {
        if (f.t !== 'trig' || f.on !== 'ignite') return;
        const w = f.where || 'field';
        if (!(w === zone || (w === 'both' && zone !== 'field'))) return;
        if ((c.used && c.used['g' + i]) || (!f.perCopy && this.gOnce && this.gOnce[p + ':' + c.def.id + ':' + i] === this.turn)) return;
        if (!this.gConds(p, f.conds, c) || !this.gCostOk(p, f.cost, c)) return;
        const ctx = f.cost?.tribute1 || f.cost?.tributeSelf || f.cost?.sendSelf ? { releasesZone: true } : undefined;
        if (!this.gCanActs(p, f.acts, c, ctx)) return;
        const lbl = zone === 'hand' ? '从手牌发动效果' : zone === 'gy' ? '从墓地发动效果' : '发动效果';
        out.push({ card: c, key: 'g:ign:' + i, label: f.cost?.detach ? '取除 1 个素材' : lbl, desc: this.gActsText(f.acts) });
      });
    };
    for (const c of this.faceUpMonsters(p)) scan(c, 'field');
    for (const c of pl.hand) if (c.def.kind === 'monster') scan(c, 'hand');
    for (const c of pl.gy) scan(c, 'gy');
    for (const c of pl.st) {
      if (c?.faceUp && c.def.fieldIgnition) scan(c, 'field');
      if (!c || c.faceUp || c.def.kind !== 'trap' || !c.def.pool || c.setTurn >= this.turn) continue;
      const f = fxOf(c).find((x) => x.t === 'act');
      if (f && !f.when && f.cond !== 'unknown' && this.gConds(p, f.conds, c) && this.gCanActs(p, f.acts, c) && this.gCostOk(p, f.cost, c)) out.push({ card: c, key: 'g:trap', label: '发动陷阱', desc: this.gActsText(f.acts) });
    }
    return out;
  };

  D.gIgnite = async function (p, c, key) {
    const pl = this.P(p);
    if (key === 'g:handSS') {
      this.ssOnce = this.ssOnce || {};
      if (c.def.en) this.ssOnce[p + c.def.en] = true;
      this.removeFrom(pl.hand, c); this.place(p, c, 'atk', 'special');
      this.log(`✨ ${pl.name} 从手牌特殊召唤 ${c.def.name}`);
      await this.summonFx(c, 'special');
      return { ok: true };
    }
    if (key.startsWith('g:ign:')) {
      const i = +key.slice(6), f = fxOf(c)[i];
      if (!(await this.gPayCost(p, f.cost, c))) return { ok: false, err: '无法支付发动代价' };
      c.used['g' + i] = true;
      if (!f.perCopy) { this.gOnce = this.gOnce || {}; this.gOnce[p + ':' + c.def.id + ':' + i] = this.turn; }
      this.log(`✦ ${pl.name} 发动「${c.def.name}」的效果`);
      await this.chainRun({ p, card: c, kind: c.def.kind, name: c.def.name, acts: f.acts, resolve: async () => { await this.effectFx(c, this.gActsText(f.acts)); await this.gDoActs(p, f.acts, c); } });
      this.changed();
      return { ok: true };
    }
    if (key === 'g:trap') {
      const f = fxOf(c).find((x) => x.t === 'act');
      if (!(await this.gPayCost(p, f.cost, c))) return { ok: false, err: '无法支付发动代价' };
      this.revealTrap(p, c);
      this.log(`📕 ${pl.name} 发动陷阱「${c.def.name}」`);
      this.changed();
      await this.fx({ type: 'activate', card: c, p });
      await this.chainRun({ p, card: c, kind: 'trap', name: c.def.name, acts: f.acts, resolve: () => this.gDoActs(p, f.acts, c),
        after: () => { if (this.zoneOf(c) && !c.def.continuous) this.toGY(c); } });
      this.changed();
      return { ok: true };
    }
    return { ok: false, err: '未知效果' };
  };

  // ---------- 魔法 ----------
  D.gCanSpell = function (p, c) {
    const f = fxOf(c);
    if (!f.length) return false;
    const quick = c.def.sub === 'Quick-Play';
    if (!(this.phase === 'main' || (quick && this.phase === 'battle'))) return false;
    const pl = this.P(p);
    if (c.def.continuous && pl.st.includes(c) && c.faceUp) return false;
    for (const x of f) {
      if (x.t === 'equip') return this.gEquipTargets(p, x).length > 0;
      if (x.t === 'aura') return true;
      if (x.t === 'act') return !x.when && x.cond !== 'unknown' && this.gConds(p, x.conds, c) && this.gCostOk(p, x.cost, c) && this.gCanActs(p, x.acts, c);
    }
    return false;
  };
  D.gEquipTargets = function (p, f) {
    const side = f.atk < 0 ? this.opp(p) : p;
    return this.faceUpMonsters(side).filter((m) => this.gMatch(m, f.f && Object.keys(f.f).length ? Object.assign({}, f.f, { kind: undefined }) : null));
  };
  D.gResolveSpell = async function (p, c) {
    for (const f of fxOf(c)) {
      if (f.t === 'equip') {
        const ts = this.gEquipTargets(p, f);
        const v = await this.ask1(p, `${c.def.name}：选择装备对象`, ts.map((m) => ({ label: `${m.def.name}（${this.atk(m)}）`, value: m.uid, card: m })), false, { kind: f.atk < 0 ? 'removal' : 'equip' });
        const t = ts.find((m) => m.uid === v) || ts[0];
        if (t) { c.equipTo = t; this.log(`🗡 ${c.def.name} 装备给 ${t.def.name}（攻击力 ${f.atk > 0 ? '+' : ''}${f.atk}）`); await this.fx({ type: 'buff', card: t, n: f.atk }); }
        return;
      }
      if (f.t === 'aura') { this.log(`🌐 ${c.def.name} 的效果在场上持续生效`); return; }
      if (f.t === 'act') { await this.gDoActs(p, f.acts, c); return; }
    }
  };

  // ---------- 攻击宣言时的陷阱 ----------
  D.gTrapAttack = async function (o, p, trap, a, res) {
    const f = fxOf(trap).find((x) => x.t === 'onAttack');
    for (const x of f.acts) {
      if (this.over()) return;
      if (x.a === 'killAttacker') { if (this.zoneOf(a)) await this.kill(a, `被「${trap.def.name}」破坏`); res.negated = true; }
      else if (x.a === 'killAllAtk') { for (const m of this.allMonsters(p)) if (m.faceUp && m.pos === 'atk') await this.kill(m, `被「${trap.def.name}」破坏`); res.negated = true; }
      else if (x.a === 'killAllOpp') { for (const m of this.allMonsters(p)) await this.kill(m, `被「${trap.def.name}」破坏`); res.negated = true; }
      else if (x.a === 'negate') res.negated = true;
      else if (x.a === 'endBattle') { res.negated = true; this.battleOver = true; }
      else if (x.a === 'burnAttacker') await this.hurt(p, this.atk(a), trap.def.name);
      else if (x.a === 'noDamage') { res.noDamage = true; this.noDmgTurn = { p: o, turn: this.turn }; }
      else if (x.a === 'protect') this.protectTurn = { p: o, turn: this.turn };
      else if (x.a === 'posAttacker') { if (this.zoneOf(a)) { a.pos = a.pos === 'atk' ? 'def' : 'atk'; this.log(`${a.def.name} 变为${a.pos === 'atk' ? '攻击' : '守备'}表示`); } res.negated = true; }
      else await this.gDoActs(o, [x], trap);
    }
  };

  // ---------- 战斗后 ----------
  D.gAfterBattle = async function (p, a, t, info) {
    const o = this.opp(p);
    if (this.over()) return;
    if (t && this.gHas(a, 'rocket')) await this.hurt(o, Math.floor(info.targetAtk / 2), a.def.name);
    if (this.over()) return;
    if (this.gHas(a, 'roadLevel')) {
      a.used.roadBonus = (a.used.roadBonus || 0) + 1;
      this.log(a.def.name + ' 的等级本回合上升至 ' + this.level(a));
    }
    if (!t && info.dealt > 0 && this.gHas(a, 'hitToDeck') && this.P(o).hand.length) {
      const op = this.P(o);
      op.deck.unshift(op.hand.splice(Math.floor(this.rand() * op.hand.length), 1)[0]);
      this.log(a.def.name + ' 将对方随机 1 张手牌放回卡组顶');
    }
    if (info.dealt > 0 && this.zoneOf(a)) await this.gTrig(a, 'hit', { dealt: info.dealt, opponent: t });
    if (t && info.tDestroyed && this.zoneOf(a)) await this.gTrig(a, 'battleKill', { killed: t, killedAtk: info.tAtk });
    if (t && info.tDestroyed) await this.gTrig(t, 'battleDied');
    if (info.aDestroyed) await this.gTrig(a, 'battleDied');
    if (this.zoneOf(a) && this.gHas(a, 'defAfter') && a.pos === 'atk') { a.pos = 'def'; this.log(`${a.def.name} 变为守备表示`); }
    void o;
  };

  // ---------- 动作 ----------
  const ACT_CN = {
    draw: (a) => `抽 ${a.n} 张卡`, burn: (a) => `给予对方 ${a.n} 点伤害`, heal: (a) => `回复 ${a.n} LP`,
    destroyAll: (a) => ({ mon: '破坏全部怪兽', atk: '破坏全部攻击表示怪兽', card: '破坏场上全部卡', st: '破坏全部魔法陷阱' }[a.what] + (a.who === 'opp' ? '（对方场上）' : '')),
    destroy: (a) => `破坏${a.side === 'opp' ? '对方' : '场上'} ${a.n || 1} 张${a.what === 'mon' ? '怪兽' : a.what === 'st' ? '魔法陷阱' : '卡'}`,
    revive: () => '从墓地特殊召唤怪兽', deckSS: () => '从卡组特殊召唤怪兽', handSS: () => '从手牌特殊召唤怪兽', search: () => '从卡组检索 1 张卡',
    salvage: () => '从墓地把 1 张卡加入手牌', mill: () => '从卡组把 1 张卡送去墓地', bounce: () => '把对方 1 只怪兽返回手牌',
    pump: (a) => `1 只怪兽攻击力 +${a.n}`, weaken: (a) => `对方 1 只怪兽攻击力 -${a.n}`, flipPos: () => '改变对方怪兽的表示形式',
    burnKilled: () => '给予对方被破坏怪兽攻击力的伤害', selfPump: (a) => `自身攻击力 +${a.n}`, weakenAll: (a) => `对方全部怪兽攻击力 -${a.n}`,
    negateMon: () => '无效对方 1 只怪兽的效果直到回合结束', banish: () => '把对方 1 张卡除外', halve: () => '对方 1 只怪兽攻击力减半', steal: () => '夺取对方 1 只怪兽的控制权直到回合结束',
    ssFrom: (a) => `从${a.locs.map((l) => ({ hand: '手牌', deck: '卡组', gy: '墓地' }[l])).join('/')}特殊召唤怪兽`, selfSS: () => '特殊召唤这张卡',
    selfLevel: (a) => `这张卡等级${a.n > 0 ? '+' : ''}${a.n}`, selfLevelSet: (a) => `这张卡变成 ${a.n} 星`, selfTuner: () => '这张卡本回合当作调整',
    selfSalvage: () => '把这张卡加入手牌',
    selfDiscard: (a) => `丢弃 ${a.n} 张手牌`,
    millTop: (a) => `卡组最上方 ${a.n} 张送去墓地`, selfBurn: (a) => `自己受到 ${a.n} 点伤害`, selfFaceDown: () => '这张卡变成里侧守备表示',
    pumpAll: (a) => `己方全部怪兽攻击力 +${a.n}`, faceDown: () => '把 1 只怪兽变成里侧守备表示', selfRevive: () => '从墓地特殊召唤这张卡', oppDiscard: () => '对方随机丢弃 1 张手牌',
  };
  D.gActsText = function (acts) { return acts.map((a) => (ACT_CN[a.a] ? ACT_CN[a.a](a) : a.a)).join('，'); };

  // 发动前的判定和实际支付共用候选过滤，不能把任意手牌充当指定卡。
  const costCards = (duel, cards, src, filter) => cards.filter((x) => x && x !== src && duel.gMatch(x, filter));
  const tributeCards = (duel, p, src, cost) => costCards(duel, cost.faceUp ? duel.faceUpMonsters(p) : duel.P(p).monsters, cost.allowSelf ? null : src, cost.f);
  D.gCostOk = function (p, cost, c) {
    if (!cost) return true;
    const pl = this.P(p);
    if (cost.lp && pl.lp <= cost.lp) return false;
    if (cost.detach && !(c.overlay?.length >= cost.detach)) return false;
    if (cost.discard && costCards(this, pl.hand, c, cost.f).length < cost.discard) return false;
    if ((cost.tributeSelf || cost.sendSelf) && this.controllerOf(c) !== p) return false;
    if (cost.tribute1 && !tributeCards(this, p, c, cost).length) return false;
    if (cost.halfLP && pl.lp <= 1) return false;
    if (cost.banishSelf && !pl.gy.includes(c)) return false;
    if (cost.discardSelf && !pl.hand.includes(c)) return false;
    if (cost.banishGY && !costCards(this, pl.gy, c, cost.banishGY).length) return false;
    return true;
  };
  D.gPayCost = async function (p, cost, c) {
    if (!cost) return true;
    if (!this.gCostOk(p, cost, c)) return false;
    const pl = this.P(p);
    let discard = [], tribute;
    if (cost.discard) {
      const hs = costCards(this, pl.hand, c, cost.f);
      const uids = await this.choose(p, { kind: 'discard', prompt: `选择丢弃的 ${cost.discard} 张手牌（发动代价）`,
        min: cost.discard, max: cost.discard, options: hs.map((x) => ({ label: x.def.name, value: x.uid, card: x })) });
      discard = hs.filter((x) => uids.includes(x.uid));
      if (discard.length !== cost.discard) return false;
    }
    if (cost.tribute1) {
      const ms = tributeCards(this, p, c, cost);
      const v = await this.ask1(p, '选择解放的怪兽（发动代价）', ms.map((x) => ({ label: x.def.name, value: x.uid, card: x })), false, { kind: 'tribute' });
      tribute = ms.find((x) => x.uid === v);
      if (!tribute) return false;
    }
    if (cost.detach && !(await this.detach(p, c, cost.detach))) return false;
    for (const t of discard) { this.removeFrom(pl.hand, t); pl.gy.push(t); }
    if (cost.lp) { pl.lp -= cost.lp; this.log(`${pl.name} 支付 ${cost.lp} LP`); }
    if (tribute) await this.kill(tribute, '被解放', 'tribute');
    if (cost.halfLP) { const n = Math.floor(pl.lp / 2); pl.lp -= n; this.log(`${pl.name} 支付 ${n} LP（一半）`); }
    if (cost.oppDraw) { this.draw(this.opp(p), cost.oppDraw); this.log(`${this.P(this.opp(p)).name} 抽 ${cost.oppDraw} 张卡`); }
    if (cost.banishSelf && pl.gy.includes(c)) { this.removeFrom(pl.gy, c); pl.banished.push(c); this.log(`${c.def.name} 从墓地除外`); }
    if (cost.sendSelf && this.zoneOf(c)) this.toGY(c, '送去墓地');
    if (cost.discardSelf && pl.hand.includes(c)) { this.removeFrom(pl.hand, c); pl.gy.push(c); this.log(`丢弃 ${c.def.name}`); }
    if (cost.banishGY) { const [x] = costCards(this, pl.gy, c, cost.banishGY); this.removeFrom(pl.gy, x); pl.banished.push(x); this.log(`${x.def.name} 从墓地除外`); }
    if (cost.tributeSelf && this.zoneOf(c)) await this.kill(c, '被解放', 'tribute');
    return true;
  };

  D.gTargets = function (p, a, src) {
    const o = this.opp(p), pl = this.P(p), op = this.P(o);
    const field = (side, what) => {
      const ps = side === 'opp' ? [op] : side === 'me' ? [pl] : [pl, op];
      let out = [];
      for (const x of ps) {
        if (what !== 'st') out = out.concat(x.monsters.filter(Boolean));
        if (what !== 'mon') out = out.concat(x.st.filter((s) => s && s !== src));
      }
      return out;
    };
    switch (a.a) {
      case 'destroy': return field(a.side === 'opp' ? 'opp' : 'any', a.what).filter((x) => (!a.faceUp || x.faceUp) && (!a.faceDown || !x.faceUp)
        && (!a.pos || (x.def.kind === 'monster' && x.pos === a.pos)) && (!a.f || !Object.keys(a.f).length || (x.faceUp && this.gMatch(x, a.f))));
      case 'revive': return (a.any ? pl.gy.concat(op.gy) : pl.gy).filter((x) => isMainMon(x) && this.gMatch(x, Object.assign({ kind: 'monster' }, a.f)));
      case 'deckSS': return pl.deck.filter((x) => isMainMon(x) && this.gMatch(x, Object.assign({ kind: 'monster' }, a.f)));
      case 'handSS': return pl.hand.filter((x) => x !== src && isMainMon(x) && this.gMatch(x, Object.assign({ kind: 'monster' }, a.f)));
      case 'search': return (a.gy ? pl.deck.concat(pl.gy) : pl.deck).filter((x) => x !== src && this.gMatch(x, a.f) && !isExtra(x.def));
      case 'salvage': return pl.gy.filter((x) => x !== src && this.gMatch(x, a.f) && !isExtra(x.def));
      case 'bounce': if (a.what && a.what !== 'mon') return field('opp', a.what); return this.allMonsters(o);
      case 'mill': return pl.deck.filter((x) => this.gMatch(x, a.f));
      case 'bounce': case 'weaken': return this.faceUpMonsters(o).length ? this.allMonsters(o).filter((m) => a.a !== 'weaken' || m.faceUp) : [];
      case 'pump': return a.side === 'me' ? this.faceUpMonsters(p) : this.faceUpMonsters(p).concat(this.faceUpMonsters(o));
      case 'flipPos': return this.faceUpMonsters(o);
      case 'faceDown': return this.faceUpMonsters(o).concat(this.faceUpMonsters(p));
      case 'banish': return field('opp', a.what || 'card');
      case 'halve': return this.faceUpMonsters(o);
      case 'negateMon': return this.faceUpMonsters(o).filter((m) => m.def.mtype !== 'normal' && m.negTurn !== this.turn);
      case 'steal': return this.freeZone(p) >= 0 ? this.faceUpMonsters(o) : [];
      case 'ssFrom': {
        let srcs = [];
        for (const l of a.locs) srcs = srcs.concat(l === 'hand' ? pl.hand : l === 'deck' ? pl.deck : pl.gy);
        return srcs.filter((x) => x !== src && isMainMon(x) && this.gMatch(x, a.f));
      }
      default: return null;
    }
  };

  D.gCanActs = function (p, acts, src, ctx) {
    if (!acts || !acts.length) return false;
    const pl = this.P(p), o = this.opp(p);
    let any = false;
    for (const a of acts) {
      let ok;
      switch (a.a) {
        case 'draw': ok = pl.deck.length >= a.n; break;
        case 'burn': case 'heal': case 'oppDiscard': ok = a.a !== 'oppDiscard' || this.P(o).hand.length > 0; break;
        case 'destroyAll': ok = (a.what === 'st' ? this.players.some((x, i) => (a.who !== 'opp' || i === o) && x.st.some((s) => s && s !== src))
          : this.players.some((x, i) => (a.who !== 'opp' || i === o) && x.monsters.some(Boolean))); break;
        case 'revive': case 'deckSS': case 'handSS': ok = this.freeZone(p) >= 0 && this.gTargets(p, a, src).length > 0; break;
        case 'selfRevive': ok = this.freeZone(p) >= 0 && pl.gy.includes(src); break;
        case 'selfSS': ok = this.freeZone(p) >= 0 && (pl.hand.includes(src) || pl.gy.includes(src)); break;
        case 'ssFrom': ok = (ctx?.releasesZone || this.freeZone(p) >= 0) && this.gTargets(p, a, src).length > 0; break;
        case 'millTop': ok = pl.deck.length > a.n; break;
        case 'selfLevel': case 'selfLevelSet': case 'selfTuner': ok = !!this.zoneOf(src) && src.faceUp; break;
        case 'selfSalvage': ok = pl.gy.includes(src); break;
        case 'selfBurn': case 'selfDiscard': ok = true; break;
        case 'selfFaceDown': ok = !!this.zoneOf(src) && src.faceUp && src.summonTurn !== this.turn; break;
        case 'selfPump': ok = !!this.zoneOf(src); break;
        case 'burnKilled': ok = !!(ctx && ctx.killedAtk); break;
        case 'weakenAll': ok = this.faceUpMonsters(o).length > 0; break;
        case 'pumpAll': ok = this.faceUpMonsters(p).length > 0; break;
        default: { const t = this.gTargets(p, a, src); ok = t ? t.length > 0 : false; }
      }
      if (ok) any = true;
    }
    return any;
  };

  D.gBounce = async function (x) {
    const z = this.zoneOf(x); if (!z) return;
    await this.fx({ type: 'destroy', card: x, style: 'tribute' });
    this.P(z.p)[z.area][z.i] = null;
    this.resetCard(x);
    if (isExtra(x.def)) { x.faceUp = true; this.P(x.owner).extra.push(x); } else this.P(x.owner).hand.push(x);
    this.log(`↩️ ${x.def.name} 返回${isExtra(x.def) ? '额外卡组' : '手牌'}`);
  };

  D.gDoActs = async function (p, acts, src, ctx) {
    const pl = this.P(p), o = this.opp(p), op = this.P(o);
    const pick1 = async (prompt, cands, kind, optional) => {
      if (!cands.length) return null;
      const v = await this.ask1(p, prompt, cands.map((x) => ({ label: x.faceUp === false && this.controllerOf(x) === o ? '里侧卡' : x.def.name, value: x.uid, card: x.faceUp === false && this.controllerOf(x) === o ? undefined : x })), !!optional, { kind });
      return cands.find((x) => x.uid === v) || (optional ? null : cands[0]);
    };
    for (const a of acts) {
      if (this.over()) return;
      const t0 = this.gTargets(p, a, src);
      switch (a.a) {
        case 'draw': this.draw(p, a.n); this.log(`🃏 ${pl.name} 抽 ${a.n} 张卡`); break;
        case 'burn': await this.hurt(o, a.n, src.def.name); break;
        case 'heal': pl.lp += a.n; this.log(`💚 ${pl.name} 回复 ${a.n} LP → ${pl.lp}`); await this.fx({ type: 'heal', p, n: a.n }); break;
        case 'oppDiscard': if (op.hand.length) { const x = op.hand[Math.floor(this.rand() * op.hand.length)]; this.removeFrom(op.hand, x); op.gy.push(x); this.log(`🗑 ${op.name} 丢弃了 ${x.def.name}`); } break;
        case 'destroyAll': {
          const sides = a.who === 'opp' ? [op] : [pl, op];
          let list = [];
          for (const s of sides) {
            if (a.what !== 'st') list = list.concat(s.monsters.filter((m) => m && (a.what !== 'atk' || (m.faceUp && m.pos === 'atk'))));
            if (a.what === 'st' || a.what === 'card') list = list.concat(s.st.filter((x) => x && x !== src));
          }
          if (!list.length) break;
          if (await this.destroyNegated(p, src.def.name, src.def.kind !== 'monster' ? src : null, list.filter((x) => this.controllerOf(x) === o).length)) return;
          for (const x of list) await this.kill(x, `被「${src.def.name}」破坏`);
          break;
        }
        case 'destroy': {
          let cand = t0.filter((x) => x !== src || a.burnHalf);
          for (let k = 0; k < (a.n || 1) && cand.length; k++) {
            const x = await pick1(`${src.def.name}：选择破坏的卡`, cand, 'removal', k > 0);
            if (!x) break;
            if (this.controllerOf(x) === o && k === 0 && await this.destroyNegated(p, src.def.name, src.def.kind !== 'monster' ? src : null, 1)) return;
            if (!x.faceUp && x.def.kind !== 'monster') this.log(`里侧卡是「${x.def.name}」`);
            const controller = this.controllerOf(x), damage = a.burnHalf ? Math.floor(this.atk(x) / 2) : 0;
            await this.kill(x, `被「${src.def.name}」破坏`);
            if (damage && !this.zoneOf(x)) await this.hurt(controller, damage, src.def.name);
            cand = cand.filter((y) => y !== x && this.zoneOf(y));
          }
          break;
        }
        case 'revive': case 'deckSS': case 'handSS': {
          if (this.freeZone(p) < 0) break;
          if (!t0.length) break;
          const x = await pick1(`${src.def.name}：选择特殊召唤的怪兽`, t0, 'revive', !!a.optional);
          if (!x) break;
          const from = a.a === 'revive' ? this.P(x.owner).gy : a.a === 'deckSS' ? pl.deck : pl.hand;
          if (!this.removeFrom(from, x)) break;
          if (a.a === 'deckSS') this.shuffle(pl.deck);
          this.place(p, x, a.def ? 'def' : 'atk', 'special');
          this.log(`✨ ${x.def.name} 特殊召唤`);
          await this.summonFx(x, 'special');
          break;
        }
        case 'selfRevive': if (pl.gy.includes(src) && this.freeZone(p) >= 0) { this.removeFrom(pl.gy, src); this.place(p, src, 'atk', 'special'); this.log(`✨ ${src.def.name} 从墓地特殊召唤`); await this.summonFx(src, 'special'); } break;
        case 'search': case 'salvage': {
          const seen = new Set();
          // 同名卡在卡组和墓地时保留两种来源，避免取回墓地卡后留下同一个 UID。
          const uniq = t0.filter((x) => {
            const key = (pl.gy.includes(x) ? 'gy:' : 'deck:') + x.id;
            return !seen.has(key) && seen.add(key);
          });
          const v = await this.ask1(p, `${src.def.name}：选择加入手牌的卡`, uniq.map((x) => ({
            label: (a.gy ? (pl.gy.includes(x) ? '墓地 · ' : '卡组 · ') : '') + x.def.name, value: x.uid, card: x,
          })), false, { kind: 'search' });
          const x = uniq.find((x) => x.uid === v) || uniq[0];
          if (!x) break;
          const from = pl.gy.includes(x) ? pl.gy : pl.deck;
          if (!this.removeFrom(from, x)) break;
          pl.hand.push(x);
          if (from === pl.deck) this.shuffle(pl.deck);
          this.log(`🔍 ${x.def.name} 加入手牌`);
          break;
        }
        case 'mill': { const x = await pick1(`${src.def.name}：选择送去墓地的卡`, t0, 'search'); if (x) { this.removeFrom(pl.deck, x); pl.gy.push(x); this.log(`${x.def.name} 送去墓地`); } break; }
        case 'bounce': { const x = await pick1(`${src.def.name}：选择返回手牌的${a.what && a.what !== 'mon' ? '卡' : '怪兽'}`, t0, 'removal'); if (x) await this.gBounce(x); break; }
        case 'pump': { const x = await pick1(`${src.def.name}：选择攻击力上升的怪兽`, t0, 'equip'); if (x) { x.tempAtk += a.n; this.log(`${x.def.name} 攻击力 +${a.n}`); await this.fx({ type: 'buff', card: x, n: a.n }); } break; }
        case 'weaken': { const x = await pick1(`${src.def.name}：选择攻击力下降的怪兽`, t0, 'removal'); if (x) { x.tempAtk -= a.n; this.log(`${x.def.name} 攻击力 -${a.n}`); } break; }
        case 'weakenAll': for (const m of this.faceUpMonsters(o)) m.tempAtk -= a.n; this.log(`对方全部怪兽攻击力 -${a.n}`); break;
        case 'pumpAll': for (const m of this.faceUpMonsters(p)) m.tempAtk += a.n; this.log(`己方全部怪兽攻击力 +${a.n}`); break;
        case 'selfPump': if (this.zoneOf(src)) { if (a.temp) src.tempAtk += a.n; else src.atkMod += a.n; this.log(`${src.def.name} 攻击力 +${a.n}`); await this.fx({ type: 'buff', card: src, n: a.n }); } break;
        case 'flipPos': {
          const list = a.all ? t0 : [await pick1(`${src.def.name}：选择改变表示形式的怪兽`, t0, 'gardna')].filter(Boolean);
          for (const m of list) { m.pos = m.pos === 'atk' ? 'def' : 'atk'; this.log(`${m.def.name} 变为${m.pos === 'atk' ? '攻击' : '守备'}表示`); }
          break;
        }
        case 'burnKilled': if (ctx && ctx.killedAtk) await this.hurt(o, ctx.killedAtk, src.def.name); break;
        case 'banish': { const x = await pick1(`${src.def.name}：选择除外的卡`, t0, 'removal'); if (x) { await this.fx({ type: 'destroy', card: x, style: 'tribute' }); const z = this.zoneOf(x); if (z) this.P(z.p)[z.area][z.i] = null; this.resetCard(x); this.P(x.owner).banished.push(x); this.log(`🚫 ${x.def.name} 被除外`); } break; }
        case 'negateMon': { const x = await pick1(`${src.def.name}：选择无效效果的怪兽`, t0, 'removal'); if (x) { x.negTurn = this.turn; this.log(`🔇 ${x.def.name} 的效果本回合无效`); } break; }
        case 'halve': { const x = await pick1(`${src.def.name}：选择攻击力减半的怪兽`, t0, 'removal'); if (x) { const h = Math.floor(this.atk(x) / 2); x.tempAtk -= h; this.log(`${x.def.name} 攻击力减半 → ${this.atk(x)}`); } break; }
        case 'steal': {
          const x = await pick1(`${src.def.name}：选择夺取的怪兽`, t0, 'removal');
          if (x && this.freeZone(p) >= 0) { const z = this.zoneOf(x); this.P(z.p).monsters[z.i] = null; const k = this.freeZone(p); pl.monsters[k] = x; x.controller = p; x.attacks = 0; this.tempSteal = (this.tempSteal || []).concat([{ card: x, from: o }]); this.log(`🫳 ${pl.name} 夺取了 ${x.def.name} 的控制权`); }
          break;
        }
        case 'ssFrom': {
          if (this.freeZone(p) < 0) break;
          const x = await pick1(`${src.def.name}：选择特殊召唤的怪兽`, t0, 'revive');
          if (!x) break;
          const from = [pl.hand, pl.deck, pl.gy].find((arr) => arr.includes(x));
          if (!from || !this.removeFrom(from, x)) break;
          if (from === pl.deck) this.shuffle(pl.deck);
          this.place(p, x, a.def ? 'def' : 'atk', 'special');
          this.log(`✨ ${x.def.name} 特殊召唤`);
          await this.summonFx(x, 'special');
          break;
        }
        case 'selfSS': {
          if (this.freeZone(p) < 0) break;
          if (!this.removeFrom(pl.hand, src) && !this.removeFrom(pl.gy, src)) break;
          this.place(p, src, a.def ? 'def' : 'atk', 'special');
          if (a.banishLeave) src.banishLeave = true;
          this.log(`✨ ${src.def.name} 特殊召唤`);
          await this.summonFx(src, 'special');
          break;
        }
        case 'selfLevel': if (this.zoneOf(src)) { src.lvSet = Math.max(1, this.level(src) + a.n); this.log(`${src.def.name} 变成 ${src.lvSet} 星`); } break;
        case 'selfLevelSet': if (this.zoneOf(src)) { src.lvSet = a.n; this.log(`${src.def.name} 变成 ${a.n} 星`); } break;
        case 'selfTuner': if (this.zoneOf(src)) { src.tunerTurn = this.turn; this.log(`${src.def.name} 本回合当作调整`); } break;
        case 'selfSalvage': if (this.removeFrom(pl.gy, src)) { pl.hand.push(src); this.log(`${src.def.name} 回到手牌`); } break;
        case 'millTop': for (let k = 0; k < a.n && pl.deck.length; k++) pl.gy.push(pl.deck.shift()); this.log(`卡组最上方 ${a.n} 张送去墓地`); break;
        case 'selfBurn': await this.hurt(p, a.n, src.def.name); break;
        case 'selfDiscard': for (let k = 0; k < a.n && pl.hand.length; k++) { const v = await this.ask1(p, `${src.def.name}：选择丢弃的手牌`, pl.hand.map((x) => ({ label: x.def.name, value: x.uid, card: x })), false, { kind: 'discard' }); const x = pl.hand.find((y) => y.uid === v) || pl.hand[0]; this.removeFrom(pl.hand, x); pl.gy.push(x); this.log(`🗑 丢弃 ${x.def.name}`); } break;
        case 'selfFaceDown': if (this.zoneOf(src)) { src.faceUp = false; src.pos = 'def'; src.setTurn = this.turn; src.posChanged = true; this.log(`${src.def.name} 变成里侧守备表示`); } break;
        case 'faceDown': { const x = await pick1(`${src.def.name}：选择变成里侧守备的怪兽`, t0, 'removal'); if (x) { x.faceUp = false; x.pos = 'def'; x.setTurn = this.turn; this.log(`🌙 ${x.def.name} 变成里侧守备表示`); } break; }
        default: break;
      }
      this.changed();
    }
  };
})(this);
