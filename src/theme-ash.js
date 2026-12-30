(function (root) {
  'use strict';
  const add = [14558127];
  const id = 'p14558127';
  function configure(C) {
    const card = C[id];
    if (!card) return;
    const short = '同名每回合 1 次。丢弃手牌中的此卡，使从卡组加入手牌（含抽卡）、特殊召唤怪兽或送墓的效果无效。不破坏卡，仍计发动。本作仅响应进入连锁并标明这些动作的效果（含真红眼结合），不能连锁反击陷阱。';
    Object.assign(card, { batch: '2.3', impl: 'custom', text: short, short, notes: [], tuner: true,
      fx: [{ t: 'ash', cost: { discardSelf: true } }] });
  }
  // 只读取当前这一环的效果。发动代价、技能、抽卡阶段和未开连锁的旧效果不在响应范围内。
  const legacy = new Set(['tuning', 'into_the_void', 'defense_draw', 'p6172122']);
  const extraDraw = new Set(['p16435215', 'p44424095', 'p58873391', 'p84125619']);
  const monsterCodes = new Set(['siblings', 'jar', 'millOpp', 'oppDraw', 'thunder', 'shuffleHand']);
  const dmCodes = new Set(['mill', 'epsilon', 'frame', 'valley', 'replace']);
  // 早期同调和调整模块以空 acts 入链。只补明确对应这些动作的效果。
  const untagged = new Set(['p47395382', 'p64880894', 'p90953320', 'p60992105',
    'p11069680', 'p25935625', 'p49080532', 'p91215724', 'p2752099', 'p61777313']);
  function fromDeck(action) {
    // 部分专属技能借用了 AI 的检索、抽卡标签，实际只设置后场或启动永续效果。
    if (action.gx) return ['stratos', 'frame', 'wyvern', 'refill', 'dealings', 'gateDraw', 'spark', 'catapult'].includes(action.gx);
    if (action.dm) return ['rod', 'apprentice', 'bond', 'circle', 'trade', 'draw', 'illusion', 'inheritance', 'navigation'].includes(action.dm);
    if (action.history === 'start') return false;
    if (extraDraw.has(action.waveSpell)) return true;
    switch (action.a) {
      case 'draw': case 'search': case 'deckSS': case 'mill': case 'millTop':
      case 'rest': case 'duplicate': case 'goblin': case 'blaze': case 'celfon': return true;
      case 'ssFrom': return action.blue === 'roar' || action.locs?.includes('deck');
      case 'redAction': return action.red === 'stone';
      case 'monsterAction': return monsterCodes.has(action.code);
      case 'dmEffect': return dmCodes.has(action.dmClassic);
      case 'preset': return ['vata', 'witch', 'tool'].includes(action.code);
      default: return false;
    }
  }
  function eligible(link) {
    const c = link?.card;
    if (!c || link.negated || link.ashNegated || c.def.sub === 'Counter' ||
        !['monster', 'spell', 'trap'].includes(link.kind)) return false;
    if (legacy.has(c.id)) return true;
    if (link.acts?.length) return link.acts.some(fromDeck);
    return untagged.has(c.id) || (c.id === 'p57108202' && c.pos === 'atk');
  }

  const installed = new WeakSet();
  function install(Duel) {
    const D = Duel.prototype;
    if (installed.has(D)) return;
    installed.add(D);
    const { gResponses, gRespond, chainRun } = D;
    D.chainRun = function (link) {
      if (eligible(link)) {
        const resolve = link.resolve;
        // 保留发动、支付和 after 清场流程。真红眼结合等卡仅在发动被无效时解除召唤限制。
        link.resolve = function () {
          if (!link.ashNegated) return resolve.call(link);
        };
      }
      return chainRun.call(this, link);
    };
    const canRespond = (d, p, ctx) => ctx.event === 'chain' && !d.over() &&
      d.P(p).ashUsedTurn !== d.turn && eligible(ctx.link);
    D.gResponses = function (p, ctx) {
      const out = gResponses.call(this, p, ctx);
      if (!canRespond(this, p, ctx)) return out;
      for (const card of this.P(p).hand) {
        if (card.id !== id) continue;
        const f = card.def.fx[0];
        if (this.gCostOk(p, f.cost, card)) out.push({ type: 'negate', ash: true, zone: 'hand', card, f,
          label: '灰流丽', desc: '丢弃自身，无效「' + ctx.link.name + '」的效果，不破坏' });
      }
      return out;
    };
    D.gRespond = async function (p, option, ctx) {
      if (!option.ash) return gRespond.call(this, p, option, ctx);
      const c = option.card, link = ctx.link, pl = this.P(p);
      if (c.id !== id || !canRespond(this, p, ctx) ||
          !(await this.gPayCost(p, c.def.fx[0].cost, c))) return false;
      pl.ashUsedTurn = this.turn;
      this.log('✦ ' + pl.name + ' 从手牌发动「' + c.def.name + '」');
      // 进入连锁前已经因代价送墓，发动地点仍是手牌。
      await this.chainRun({ p, card: c, kind: 'monster', name: c.def.name, fromGY: false,
        acts: [{ a: 'negateLink', ash: true }], resolve: async () => {
          if (link.negated) return;
          link.ashNegated = true;
          this.log('灰流丽使「' + link.name + '」的效果无效');
          await this.effectFx(c, '无效「' + link.name + '」的效果');
        } });
      this.changed();
    };
  }
  const api = { add, decks: {}, configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThemeAsh = api;
})(globalThis);
