(function (root) {
  'use strict';
  // 连锁与响应窗口。
  // 每次发动（魔法 / 陷阱 / 怪兽效果）都通过 chainRun 入连锁。最多 6 层。
  // 另外在这些时点给非回合玩家开放窗口：战斗阶段开始、攻击宣言、结束阶段、对方召唤。
  const E = (typeof module !== 'undefined' && module.exports) ? require('./engine.js') : root.YGOEngine;
  const D = E.Duel.prototype;
  const fxOf = (c) => (c && c.def.fx) || [];
  const MAX_CHAIN = 6;

  // 标准连锁：组连锁阶段双方轮流获得优先权（发动者的对手先），可以继续往上叠；
  // 连续两次放弃后组连锁结束，从最后一层往前依次结算（LIFO）。
  D.chainRun = async function (link) {
    link.negated = false;
    if (this.chainBuild) {                         // 正在组连锁：只入栈，稍后统一结算
      this.chainBuild.push(link);
      const n = this.chainBuild.length;
      this.log(`⛓ 连锁 ${n}：${this.P(link.p).name}「${link.name}」`);
      if (!this.sim) await this.fx({ type: 'phase', name: `连锁 ${n}` });
      return;
    }
    const stack = [link];
    this.chainBuild = stack; this.chain = stack;
    try {
      let q = this.opp(link.p), passes = 0;
      while (passes < 2 && stack.length < MAX_CHAIN && !this.over()) {
        const top = stack[stack.length - 1], before = stack.length;
        await this.gWindow(q, { event: 'chain', link: top });
        if (stack.length > before) { passes = 0; q = this.opp(stack[stack.length - 1].p); }
        else { passes++; q = this.opp(q); }
      }
    } finally { this.chainBuild = null; }
    if (stack.length > 1) this.log(`⛓ 组连锁结束，从连锁 ${stack.length} 开始结算`);
    const previous = this.resolvingChain;
    this.resolvingChain = true;
    try {
      while (stack.length) {
        const lk = stack.pop();
        if (!this.over()) {
          if (lk.negated) {
            this.log(`🚫「${lk.name}」的发动被无效`);
            if (lk.card && lk.negDestroy && this.zoneOf(lk.card)) await this.killBy(this.opp(lk.p), lk.card, '被无效并破坏');
          } else {
            await lk.resolve();
            if (lk.kind === 'spell' || lk.kind === 'trap') link.resolvedSpellTrap = true;
          }
        }
        if (lk.after) await lk.after();
        // 抽卡后还要丢弃的效果，必须等这一层完整结算再判定特殊胜利。
        if (!previous) this.checkHandWin();
      }
    } finally {
      this.resolvingChain = previous;
      this.chain = [];
    }
  };

  // ---------- 可以响应的选项 ----------
  D.gResponses = function (q, ctx) {
    const out = [];
    if (this.over()) return out;
    const pl = this.P(q);
    const ev = ctx.event;
    const lk = ctx.link;
    const turnOk = (c) => c.setTurn < this.turn;
    // 1) 无效发动
    if (ev === 'chain' && lk && lk.p !== q) {
      const neg = (c, zone) => {
        fxOf(c).forEach((f, i) => {
          if (f.t !== 'negate' || !f.kinds.includes(lk.kind)) return;
          if (zone === 'hand' && !f.hand) return;
          if (zone === 'field' && (f.hand || (c.used && c.used['n' + i]) || c.negTurn === this.turn)) return;
          if (!this.gCostOk(q, f.cost, c)) return;
          out.push({ type: 'negate', card: c, f, i, zone, label: `无效「${lk.name}」`, desc: `${{ hand: '从手牌', set: '陷阱', field: '怪兽效果' }[zone]}：无效那个发动${f.destroy ? '并破坏' : ''}` });
        });
      };
      for (const c of pl.st) if (c && !c.faceUp && c.def.kind === 'trap' && turnOk(c)) neg(c, 'set');
      for (const c of pl.hand) if (c.def.kind === 'monster') neg(c, 'hand');
      for (const c of this.faceUpMonsters(q)) neg(c, 'field');
    }
    // 2) 盖放的陷阱 / 速攻魔法（自由连锁）
    if (ev !== 'summon' || true) {
      for (const c of pl.st) {
        if (!c || c.faceUp || !c.def.pool || !turnOk(c)) continue;
        const isTrap = c.def.kind === 'trap', isQP = c.def.kind === 'spell' && c.def.sub === 'Quick-Play';
        if (!isTrap && !isQP) continue;
        const f = fxOf(c).find((x) => x.t === 'act');
        if (!f || f.cond === 'unknown') continue;
        if (f.when === 'attack' && ev !== 'attack') continue;
        if (f.when === 'summon' && ev !== 'summon') continue;
        if (!f.when && ev === 'summon') continue;
        if (!this.gConds(q, f.conds, c) || !this.gCostOk(q, f.cost, c) || !this.gCanActs(q, f.acts, c, ctx)) continue;
        out.push({ type: 'st', card: c, f, label: `发动「${c.def.name}」`, desc: this.gActsText(f.acts) });
      }
      // 自己回合可以从手牌发动速攻魔法连锁
      if (this.current === q && ev === 'chain') {
        for (const c of pl.hand) {
          if (c.def.kind !== 'spell' || c.def.sub !== 'Quick-Play' || !c.def.pool || this.freeZone(q, 'st') < 0) continue;
          const f = fxOf(c).find((x) => x.t === 'act');
          if (!f || f.cond === 'unknown' || f.when || !this.gConds(q, f.conds, c) || !this.gCostOk(q, f.cost, c) || !this.gCanActs(q, f.acts, c, ctx)) continue;
          out.push({ type: 'st', card: c, f, fromHand: true, label: `从手牌发动「${c.def.name}」`, desc: this.gActsText(f.acts) });
        }
      }
    }
    // 3) 怪兽的快速效果
    if (ev !== 'summon') {
      const scan = (c, zone) => {
        if (!c || !c.def.pool || c.negTurn === this.turn) return;
        fxOf(c).forEach((f, i) => {
          if (f.t !== 'trig' || f.on !== 'ignite' || !f.quick) return;
          const w = f.where || 'field';
          if (!(w === zone || (w === 'both' && zone !== 'field'))) return;
          if ((c.used && c.used['g' + i]) || (this.gOnce && this.gOnce[q + ':' + c.def.id + ':' + i] === this.turn)) return;
          if (!this.gConds(q, f.conds, c) || !this.gCanActs(q, f.acts, c, ctx) || !this.gCostOk(q, f.cost, c)) return;
          out.push({ type: 'quick', card: c, f, i, label: `「${c.def.name}」的快速效果`, desc: this.gActsText(f.acts) });
        });
      };
      for (const c of this.faceUpMonsters(q)) scan(c, 'field');
      for (const c of pl.hand) if (c.def.kind === 'monster') scan(c, 'hand');
      for (const c of pl.gy) if (c.def.kind === 'monster') scan(c, 'gy');
    }
    // 4) 对方攻击时从手牌发动的怪兽（栗子球之类）
    if (ev === 'attack' && ctx.attacker && this.controllerOf(ctx.attacker) !== q) {
      for (const c of pl.hand) {
        if (!c.def.pool) continue;
        const f = fxOf(c).find((x) => x.t === 'handAttack');
        if (!f || (f.direct && ctx.target) || !this.gCostOk(q, f.cost, c)) continue;
        if (f.acts.some((a) => a.a === 'selfSS') && this.freeZone(q) < 0) continue;
        out.push({ type: 'handAtk', card: c, f, label: `从手牌发动「${c.def.name}」`, desc: f.acts.map((a) => ({ selfSS: '特殊召唤这张卡', negateAtk: '无效那次攻击', endBattle: '结束战斗阶段', noDamage: '这次战斗不受伤害', killAttacker: '破坏攻击怪兽', draw: '抽卡' }[a.a] || a.a)).join('，') });
      }
    }
    return out;
  };

  // ---------- 打开窗口：询问 q 要不要响应 ----------
  D.gWindow = async function (q, ctx) {
    if (this.over()) return false;
    const opts = this.gResponses(q, ctx);
    if (!opts.length) return false;
    const what = ctx.event === 'chain' ? `${this.P(ctx.link.p).name} 发动「${ctx.link.name}」。要连锁发动吗？`
      : ctx.event === 'attack' ? `${ctx.attacker.def.name}（${this.atk(ctx.attacker)}）攻击宣言！要发动吗？`
      : ctx.event === 'battle' ? '对方进入战斗阶段。要发动卡吗？'
      : ctx.event === 'end' ? '对方回合即将结束。要发动卡吗？'
      : ctx.event === 'summon' ? `对方召唤了「${ctx.card.def.name}」。要发动吗？` : '要发动卡吗？';
    const v = await this.ask1(q, what, opts.map((o, i) => ({ label: `${o.label}：${o.desc}`, value: i, card: o.card, meta: o })), true, { kind: 'chainResp', ctx, opts });
    const o = opts[v];
    if (!o) return false;
    return (await this.gRespond(q, o, ctx)) !== false;
  };

  D.gRespond = async function (q, o, ctx) {
    const pl = this.P(q), c = o.card;
    if (!(await this.gPayCost(q, o.f.cost, c))) return false;
    if (o.type === 'negate') {
      const f = o.f;
      if (o.zone === 'set') { this.revealTrap(q, c); this.log(`📕 ${pl.name} 发动反击陷阱「${c.def.name}」`); this.changed(); await this.fx({ type: 'activate', card: c, p: q }); }
      else this.log(`✦ ${pl.name} 发动「${c.def.name}」的效果`);
      if (o.zone === 'field') c.used['n' + o.i] = true;
      await this.chainRun({ p: q, card: c, kind: o.zone === 'set' ? 'trap' : 'monster', name: c.def.name, acts: [{ a: 'negateLink' }],
        resolve: async () => { ctx.link.negated = true; ctx.link.negDestroy = f.destroy; await this.effectFx(c, `无效「${ctx.link.name}」的发动${f.destroy ? '并破坏' : ''}！`); },
        after: () => { if (o.zone === 'set' && this.zoneOf(c)) this.toGY(c); } });
      this.changed();
      return;
    }
    if (o.type === 'st') {
      const f = o.f;
      if (o.fromHand) { this.removeFrom(pl.hand, c); pl.st[this.freeZone(q, 'st')] = c; c.setTurn = -1; }
      const isTrap = c.def.kind === 'trap';
      if (isTrap) this.revealTrap(q, c);
      else {
        c.faceUp = true;
        pl.spellUsed = true;
        if (this.stats) this.stats[q].spells++;
      }
      this.log(`${isTrap ? '📕' : '📗'} ${pl.name} 发动${isTrap ? '陷阱' : '魔法'}「${c.def.name}」`);
      this.changed();
      await this.fx({ type: 'activate', card: c, p: q });
      await this.chainRun({ p: q, card: c, kind: isTrap ? 'trap' : 'spell', name: c.def.name, acts: f.acts, resolve: () => this.gDoActs(q, f.acts, c, ctx),
        after: () => { if (this.zoneOf(c) && !c.def.continuous) this.toGY(c); } });
      this.changed();
      return;
    }
    if (o.type === 'quick') {
      const f = o.f;
      c.used['g' + o.i] = true;
      this.gOnce = this.gOnce || {}; this.gOnce[q + ':' + c.def.id + ':' + o.i] = this.turn;
      this.log(`✦ ${pl.name} 发动「${c.def.name}」的快速效果`);
      await this.chainRun({ p: q, card: c, kind: 'monster', name: c.def.name, acts: f.acts,
        resolve: async () => { await this.effectFx(c, this.gActsText(f.acts)); await this.gDoActs(q, f.acts, c, ctx); } });
      this.changed();
      return;
    }
    if (o.type === 'handAtk') {
      const f = o.f;
      this.log(`✦ ${pl.name} 从手牌发动「${c.def.name}」`);
      await this.chainRun({ p: q, card: c, kind: 'monster', name: c.def.name, resolve: async () => {
        await this.effectFx(c, o.desc);
        for (const a of f.acts) {
          if (a.a === 'selfSS') { if (pl.hand.includes(c) && this.freeZone(q) >= 0) { this.removeFrom(pl.hand, c); this.place(q, c, a.def ? 'def' : 'atk', 'special'); await this.summonFx(c, 'special'); } }
          else if (a.a === 'negateAtk') ctx.res.negated = true;
          else if (a.a === 'endBattle') { ctx.res.negated = true; this.battleOver = true; }
          else if (a.a === 'noDamage') ctx.res.noDamage = true;
          else if (a.a === 'killAttacker') { if (this.zoneOf(ctx.attacker)) await this.kill(ctx.attacker, `被「${c.def.name}」破坏`); ctx.res.negated = true; }
          else if (a.a === 'draw') this.draw(q, a.n);
        }
      } });
      this.changed();
    }
  };
})(this);
