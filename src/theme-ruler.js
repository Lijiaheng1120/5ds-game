(function (root) {
  'use strict';
  const add = [54693926];
  const id = 'p54693926';
  const isWave = (acts) => acts?.[0]?.a === 'darkRuler';
  function configure(C) {
    const card = C[id];
    if (!card) return;
    const short = '双方不能用怪兽效果直接连锁此卡。结算时，对方场上所有表侧怪兽的效果无效至回合结束。结算后本回合对方受到的伤害变为 0，仍须支付 LP 代价。';
    Object.assign(card, { batch: '2.3', impl: 'custom', text: short, short, notes: [],
      fx: [{ t: 'act', acts: [{ a: 'darkRuler' }] }] });
  }

  const installed = new WeakSet();
  function install(Duel) {
    const D = Duel.prototype;
    if (installed.has(D)) return;
    installed.add(D);
    const { gCanActs, gActsText, gDoActs, gResponses, hurt, damage } = D;
    D.gCanActs = function (p, acts, c, ctx) {
      if (!isWave(acts)) return gCanActs.call(this, p, acts, c, ctx);
      return this.faceUpMonsters(this.opp(p)).some((m) =>
        m.negTurn !== this.turn && !m.def.nonEffect && !this.gMatch(m, { normal: true }));
    };
    D.gActsText = function (acts) {
      return isWave(acts) ? '无效对方表侧怪兽效果，之后本回合对方不受伤害' : gActsText.call(this, acts);
    };
    D.gResponses = function (p, ctx) {
      const options = gResponses.call(this, p, ctx);
      // 只限制紧挨着结界波的连锁环节。魔陷接入后可以再用怪兽回应它。
      if (ctx.event !== 'chain' || ctx.link?.card?.id !== id) return options;
      return options.filter((o) => o.card.def.kind !== 'monster');
    };
    D.gDoActs = async function (p, acts, c, ctx) {
      if (!isWave(acts)) return gDoActs.call(this, p, acts, c, ctx);
      const q = this.opp(p), pl = this.P(q);
      for (const m of this.faceUpMonsters(q)) m.negTurn = this.turn;
      pl.rulerNoDamageTurn = this.turn;
      this.log('冥王结界波使' + pl.name + '场上表侧怪兽效果无效，之后本回合不受伤害');
      await this.effectFx(c, '对方表侧怪兽效果无效，对方受到的伤害变为 0');
    };
    // 伤害入口分同步和异步两种。均在动画、护盾和战绩统计前处理，不经过 LP 支付路径。
    D.hurt = async function (p, n, why) {
      if (this.P(p).rulerNoDamageTurn === this.turn) return 0;
      return hurt.call(this, p, n, why);
    };
    D.damage = function (p, n, ...args) {
      if (this.P(p).rulerNoDamageTurn === this.turn) return;
      return damage.call(this, p, n, ...args);
    };
  }
  const api = { add, decks: {}, configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThemeRuler = api;
})(globalThis);
