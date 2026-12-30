(function (root) {
  'use strict';
  const add = [55063751];
  const id = 'p55063751', offer = 'g:kaiju:offer', self = 'g:kaiju:self';
  const isKaiju = c => c?.def.kind === 'monster' && c.def.arch === 'Kaiju';
  const controls = (d, p) => d.P(p).monsters.some(x => x?.faceUp && isKaiju(x));
  function configure(C) {
    const text = '可解放对方 1 只怪兽，将此卡从手牌以攻击表示特殊召唤到对方场上。对方有表侧坏兽时，可从手牌以攻击表示特殊召唤到己方。双方场上各限 1 只表侧坏兽。本作未实现坏兽指示物和消耗指示物的无效效果。';
    const short = '解放对方 1 只怪兽，从手牌特召到对方场上。对方有坏兽时可特召到己方。双方各限 1 只表侧坏兽，不含指示物效果。';
    Object.assign(C[id], { name: '海龟坏兽加美希尔', arch: 'Kaiju', batch: '2.3', impl: 'custom', text, short, notes: [], fx: [] });
  }
  const legalTurn = (d, p) => d.phase === 'main' && d.current === p && !d.over() && d.P(p).redFusionTurn !== d.turn;
  const canJoin = (d, p) => legalTurn(d, p) && !controls(d, p) && controls(d, d.opp(p)) && d.freeZone(p) >= 0;
  const installed = new WeakSet();
  function install(Duel) {
    const D = Duel.prototype;
    if (installed.has(D)) return;
    installed.add(D);
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map(k => [k, D[k]]));
    D.kaijuTributes = function (p) {
      const q = this.opp(p);
      if (!legalTurn(this, p) || controls(this, q)) return [];
      // 解放后原区域一定空出，不能因对方当前没有空位而拒绝。
      return this.allMonsters(q);
    };
    D.gIgnitions = function (p) {
      const result = base.gIgnitions.call(this, p);
      if (!legalTurn(this, p)) return result;
      for (const card of this.P(p).hand) if (card.id === id) {
        if (this.kaijuTributes(p).length) result.push({ card, key: offer, label: '解放对方怪兽',
          desc: '解放对方 1 只怪兽，把海龟坏兽以攻击表示特召到对方场上' });
        if (canJoin(this, p)) result.push({ card, key: self, label: '特殊召唤到己方',
          desc: '对方已有坏兽，从手牌以攻击表示特召海龟坏兽' });
      }
      return result;
    };

    // 召唤玩家与召唤后控制者可以不同。仅在本次登场时把召唤反应窗口交给对手。
    const summonBy = new WeakMap();
    D.gOnSummonTraps = function (p, c, how) {
      const actor = summonBy.get(c);
      return base.gOnSummonTraps.call(this, actor == null ? p : this.opp(actor), c, how);
    };
    D.gIgnite = async function (p, c, key) {
      if (key !== offer && key !== self) return base.gIgnite.call(this, p, c, key);
      const bad = { ok: false, err: '当前不能以此方式特殊召唤海龟坏兽' };
      const pl = this.P(p), side = key === offer ? this.opp(p) : p, receiver = this.P(side);
      if (c?.id !== id || !pl.hand.includes(c) || !legalTurn(this, p)) return bad;
      let released, wasFaceUp, slot;
      if (key === offer) {
        const list = this.kaijuTributes(p);
        if (!list.length) return bad;
        const options = list.map(x => x.faceUp
          ? { value: x.uid, card: x, label: x.def.name + ' · ATK ' + this.atk(x) }
          : { value: x.uid, label: '对方里侧怪兽 ' + (this.zoneOf(x).i + 1) + ' 号位' });
        const uid = await this.ask1(p, '海龟坏兽 · 解放对方 1 只怪兽', options, false, { kind: 'kaijuTribute', nonTarget: true });
        released = list.find(x => x.uid === uid);
        if (!released || !pl.hand.includes(c) || !this.kaijuTributes(p).includes(released)) return bad;
        wasFaceUp = released.faceUp;
        slot = this.zoneOf(released).i;
        // 和上级召唤一样，先占用腾出的区域，再处理送墓诱发。解放本身不开连锁。
        await this.fx({ type: 'destroy', card: released, style: 'tribute' });
        this.toGY(released, '作为海龟坏兽的召唤手续被解放');
      } else if (!canJoin(this, p)) return bad;
      const previous = receiver.lastSummonTurn;
      if (!this.place(side, c, 'atk', 'special', slot)) return bad;
      this.removeFrom(pl.hand, c);
      if (p !== side) {
        receiver.lastSummonTurn = previous;
        pl.lastSummonTurn = this.turn;
        if (this.stats && !this.sim) {
          this.stats[side].summoned.pop();
          this.stats[p].summoned.push(c.id);
        }
      }
      this.log(pl.name + ' 将「' + c.def.name + '」以攻击表示特殊召唤到' + (side === p ? '己方' : '对方') + '场上');
      summonBy.set(c, p);
      try { await this.summonFx(c, 'special'); } finally { summonBy.delete(c); }
      if (released?.def.pool && this.P(released.owner).gy.includes(released)) {
        released.lastCtl = side;
        await this.gTrig(released, 'died', { tribute: true, forSummon: true, wasFaceUp });
      }
      this.changed();
      return { ok: true };
    };

    // 其他召唤方式同样遵守每方限一只。里侧盖放不受表侧数量限制。
    D.canNormalSummon = function (p, c) {
      return !(isKaiju(c) && controls(this, p)) && base.canNormalSummon.call(this, p, c);
    };
    D.canSetMonster = function (p, c) {
      if (!isKaiju(c) || !controls(this, p)) return base.canSetMonster.call(this, p, c);
      const view = Object.create(this);
      view.canNormalSummon = base.canNormalSummon;
      return base.canSetMonster.call(view, p, c);
    };
    D.handActions = function (p, c) {
      const list = base.handActions.call(this, p, c);
      return isKaiju(c) && controls(this, p) ? list.filter(x => x.key !== 'summon') : list;
    };
    D.flipSummon = async function (p, uid) {
      if (controls(this, p) && this.allMonsters(p).some(x => x.uid === uid && isKaiju(x)))
        return { ok: false, err: '场上只能有 1 只表侧坏兽' };
      return base.flipSummon.call(this, p, uid);
    };
    const summons = new Set(['revive', 'handSS', 'deckSS', 'ssFrom', 'steal']);
    D.gTargets = function (p, a, src) {
      const list = base.gTargets.call(this, p, a, src);
      return list && summons.has(a.a) && controls(this, p) ? list.filter(x => !isKaiju(x)) : list;
    };
    D.spellTargetsOk = function (p, c) {
      if (c.id === 'monster_reborn' && controls(this, p) &&
          !this.players.some(side => side.gy.some(x => x.def.kind === 'monster' && !x.def.cannotSpecial && !isKaiju(x)))) return false;
      return base.spellTargetsOk.call(this, p, c);
    };
    D.choose = function (p, req) {
      if ((req.kind === 'reborn' || req.kind === 'revive') && controls(this, p)) {
        const options = req.options.filter(o => !isKaiju(o.card));
        if (!options.length) return Promise.resolve([]);
        req = { ...req, options };
      }
      return base.choose.call(this, p, req);
    };
    // 被攻击的里侧怪兽翻开或控制权发生改变时，保留原有的表侧坏兽。
    D.gCleanup = function () {
      for (const pl of this.players) {
        let kept = pl.monsters.find(x => x?.faceUp && x.uid === pl.kaijuUID && isKaiju(x));
        for (const x of pl.monsters) if (x?.faceUp && isKaiju(x)) {
          if (!kept) kept = x;
          else if (x !== kept) this.toGY(x, '因场上已有表侧坏兽送墓');
        }
        if (kept) pl.kaijuUID = kept.uid;
        else if (pl.kaijuUID != null) delete pl.kaijuUID;
      }
      return base.gCleanup.call(this);
    };
  }
  const api = { add, configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ThemeKaiju = api;
})(globalThis);
