(function (root) {
  'use strict';
  const add = [27657173, 88264978, 96561011, 52684508, 85651167];
  const decks = {
    redEyes: {
      name: '真红眼黑龙', ace: 'p74677422', skill: 'security',
      plan: '用传说的黑石从卡组呼唤真红眼黑龙。真红眼洞悉把黑龙送墓，检索灵魂或铠旋复活它。黑钢龙装备加攻，暗铁龙再从手牌或墓地拉出龙族。',
      main: [
        'p74677422', 'p74677422', 'p66574418', 'p66574418', 'p55144522',
        'p27657173', 'p27657173', 'p88264978', 'p88264978', 'p96561011',
        'p85651167', 'p53485634', 'p67300516', 'p93969023', 'mirror_force', 'p15310033',
        'p92353449', 'p55144522', 'p39387565', 'p44397496',
        'p52684508', 'p32566831', 'monster_reborn', 'p12580477',
      ],
      extra: ['catastor', 'magical_android', 'stardust', 'red_dragon', 'thought_ruler', 'p84815190'],
    },
  };
  const dragon = 'p74677422', stone = 'p66574418', meteor = 'p27657173';
  const metal = 'p88264978', dark = 'p96561011', steel = 'p93969023', knight = 'p85651167';
  const retro = 'p53485634', wyvern = 'p67300516';
  const insight = 'p92353449', cards = 'p32566831', blast = 'p52684508', banner = 'p39387565';

  // 沿用标准起动、连锁、陷阱和 AI 接口。独立的 red 字段只分派本系列的结算。
  const effect = (a, red, label) => [{ a, red, label }];
  const ignite = (red, label, where = 'field', cost = red) =>
    ({ t: 'trig', on: 'ignite', where, perCopy: ['knight', 'equip', 'dark'].includes(red),
      acts: effect('redAction', red, label), cost: cost ? { red: cost } : null });
  const action = (a, red, label) => ({ t: 'act', acts: effect(a, red, label), cost: { red } });

  function configure(C) {
    const set = (id, text, fx = [], extra = {}) => {
      if (C[id]) Object.assign(C[id], { impl: 'custom', text, short: text, fx, notes: [] }, extra);
    };
    set(stone, '解放自身，从卡组特召 1 只 7 星以下真红眼。或把墓地 1 只 7 星以下真红眼洗回卡组，将墓地的黑石加入手牌。同名每回合限用其中 1 项。',
      [ignite('stone', '解放自身，从卡组特召真红眼'), ignite('recover', '回收墓地的传说的黑石', 'gy')]);
    set(meteor, '把手牌或卡组中 1 只 5 星以上通常怪兽送墓，从手牌特召自身，等级变为 7 星。同名每回合 1 次。',
      [ignite('meteor', '送墓高星通常怪兽，特召为 7 星', 'hand')]);
    set(metal, '除外己方 1 只表侧龙族，从手牌特召自身。主要阶段可从手牌或墓地特召 1 只其他卡名的龙族怪兽。各同名每回合 1 次。此卡也称「真红眼暗钢龙」。',
      [ignite('metal', '除外 1 只龙族，特殊召唤暗铁龙', 'hand'), ignite('rally', '从手牌或墓地特召龙族')]);
    set(dark, '不能通常召唤或盖放。只能解放己方 1 只表侧真红眼黑龙，从手牌特召。自己墓地每有 1 只龙族怪兽，攻击力上升 300。',
      [ignite('dark', '解放真红眼黑龙，特殊召唤暗龙', 'hand')], { cannotSpecial: true });
    set(steel, '从手牌或怪兽区装备给己方表侧真红眼，使其攻击力上升 600。此卡从场上送墓时，可从卡组检索 1 张真红眼卡。',
      [{ t: 'equip', atk: 600 }, ignite('equip', '装备给真红眼，攻击力 +600', 'hand', null),
        ignite('equip', '装备给真红眼，攻击力 +600', 'field', null)]);
    set(knight, '装备黑钢龙时，可破坏该装备和对方 1 张魔法或陷阱。也可把自己的 1 张装备送墓，复活 1 只 7 星以下真红眼。各每回合 1 次。',
      [ignite('knight', '送墓自身的装备，复活真红眼')]);
    set(retro, '己方表侧 7 星以下真红眼被对方战斗或效果破坏送墓时，可从手牌守备特召自身，再复活那只怪兽，保持其原表示形式。');
    set(wyvern, '自己未通常召唤或盖放怪兽的结束阶段，可除外墓地的此卡，复活墓地 1 只真红眼怪兽。');
    set(insight, '把手牌或卡组中 1 只真红眼怪兽送墓，从卡组检索 1 张其他卡名的真红眼魔法或陷阱。同名每回合 1 次。',
      [action('search', 'insight', '送墓真红眼，检索系列魔法或陷阱')]);
    set(cards, '将手牌 1 只 7 星真红眼送墓，抽 2 张。之后可再从卡组送墓 1 只 7 星真红眼。同名每回合 1 次。',
      [action('draw', 'cards', '送墓 7 星真红眼并抽 2 张')]);
    set(blast, '己方有表侧真红眼黑龙时，给予对方等同其原本攻击力的伤害。本回合己方真红眼黑龙不能攻击。同名每回合 1 次。',
      [action('burn', 'blast', '真红眼黑龙本回合不能攻击，造成 2400 伤害')]);
    set(banner, '己方有表侧真红眼怪兽时，可复活墓地 1 只通常怪兽。此卡被对方效果破坏送墓时，可复活 1 只真红眼怪兽。各同名每回合 1 次。',
      [action('revive', 'banner', '真红眼在场时复活通常怪兽')], { continuous: true });
  }

  // 原始 arch 也包括配套支援（例如黑钢龙和黑石），检索和召唤须按名字判定。
  const redName = c => c.asRedEyes || /\bRed-Eyes\b/.test(c.def.en || '');
  const redMonster = c => c.def.kind === 'monster' && redName(c);
  const dragonType = c => c.def.kind === 'monster' && c.def.race === '龙';
  const small = c => redMonster(c) && c.def.level <= 7;
  const seven = c => redMonster(c) && c.def.level === 7;
  const normal = c => c.def.mtype === 'normal';
  const eligible = c => c.def.kind === 'monster' && !c.def.cannotSpecial;
  const searchTarget = c => c.def.kind !== 'monster' && c.id !== insight && redName(c);
  const inPlay = (d, p, c) => c.faceUp && c.negTurn !== d.turn && d.controllerOf(c) === p;
  const equipment = (d, p, c) => d.P(p).st.filter(x => x?.faceUp && x.equipTo === c);
  const key = (p, code) => 'red:' + p + ':' + (code === 'recover' ? 'stone' : code);
  const ready = (d, p, code) => d.gOnce?.[key(p, code)] !== d.turn;
  function mark(d, p, code) {
    d.gOnce ||= {};
    d.gOnce[key(p, code)] = d.turn;
  }

  async function pick(d, p, prompt, list, kind, optional = false) {
    if (!list.length || d.over()) return null;
    const options = list.map(card => {
      const z = d.zoneOf(card);
      if (z && z.p !== p && !card.faceUp) return { value: card.uid, label: '对方盖卡 ' + (z.i + 1) };
      const pl = d.P(p), zone = pl.deck.includes(card) ? '卡组' : pl.gy.includes(card) ? '墓地' : pl.hand.includes(card) ? '手牌' : '';
      return { card, value: card.uid, label: (zone ? '【' + zone + '】' : '') + card.def.name };
    });
    const v = await d.ask1(p, prompt, options, optional, { kind });
    return list.find(x => x.uid === v) || (optional ? null : list[0]);
  }
  function send(d, p, c) {
    const pl = d.P(p);
    if (!d.removeFrom(pl.hand, c)) {
      if (!d.removeFrom(pl.deck, c)) return false;
      d.shuffle(pl.deck);
    }
    d.toGY(c, '送去墓地');
    return true;
  }
  async function search(d, p, src, test, optional) {
    const pl = d.P(p);
    const c = await pick(d, p, src.def.name + '：选择加入手牌的卡', pl.deck.filter(test), 'search', optional);
    if (c && d.removeFrom(pl.deck, c)) {
      pl.hand.push(c); d.shuffle(pl.deck); d.log('🔍 ' + src.def.name + '：' + c.def.name + ' 加入手牌');
    }
  }
  async function summon(d, p, c, pos = 'atk', source = null) {
    if (!c || d.over() || d.freeZone(p) < 0 || (!eligible(c) && source !== 'dark')) return;
    const pl = d.P(p), from = [pl.hand, pl.gy, pl.deck].find(list => list.includes(c));
    if (!from || !d.removeFrom(from, c)) return;
    if (from === pl.deck) d.shuffle(from);
    d.place(p, c, pos, 'special');
    if (source === 'meteor') c.lvSet = 7;
    d.log('✨ 特殊召唤「' + c.def.name + '」');
    await d.summonFx(c, 'special');
  }
  async function recruit(d, p, src, list, optional = false) {
    if (d.freeZone(p) < 0) return;
    const t = await pick(d, p, src.def.name + '：选择特殊召唤的怪兽', list.filter(eligible), 'revive', optional);
    await summon(d, p, t);
  }
  function payment(d, p, c, code) {
    const pl = d.P(p);
    switch (code) {
      case 'stone': return inPlay(d, p, c) ? [c] : [];
      case 'recover': return pl.gy.filter(small);
      case 'meteor': return pl.deck.concat(pl.hand).filter(x => normal(x) && x.def.level >= 5);
      case 'metal': return d.faceUpMonsters(p).filter(dragonType);
      case 'dark': return d.faceUpMonsters(p).filter(x => x.id === dragon || x.asRedEyes);
      case 'knight': return equipment(d, p, c);
      case 'insight': return pl.deck.concat(pl.hand).filter(redMonster);
      case 'cards': return pl.hand.filter(seven);
      default: return [c];
    }
  }
  async function pay(d, p, c, code) {
    const list = payment(d, p, c, code);
    if (!list.length) return false;
    const pl = d.P(p);
    const costs = { meteor: '送墓 1 只高星通常怪兽', metal: '除外 1 只龙族', dark: '解放真红眼黑龙',
      knight: '送墓 1 张装备', insight: '送墓 1 只真红眼怪兽', cards: '送墓 1 只 7 星真红眼' };
    const t = costs[code] ? await pick(d, p, c.def.name + '：' + costs[code], list, 'discard') : list[0];
    if (!t) return false;
    if (code === 'stone' || code === 'dark') d.toGY(t, '被解放');
    else if (code === 'metal') {
      const z = d.zoneOf(t);
      if (!z || z.p !== p) return false;
      pl.monsters[z.i] = null; d.resetCard(t); t.banishLeave = false;
      d.P(t.owner).banished.push(t); d.log('🚫 除外「' + t.def.name + '」');
    } else if (code === 'knight') d.toGY(t, '作为复活代价送墓');
    else if (['insight', 'meteor', 'cards'].includes(code) && !send(d, p, t)) return false;
    if (!['knight', 'dark'].includes(code)) mark(d, p, code);
    return true;
  }

  function can(d, p, c, code) {
    const pl = d.P(p), room = d.freeZone(p) >= 0;
    switch (code) {
      case 'stone': return pl.deck.some(x => small(x) && eligible(x));
      case 'recover': return pl.gy.includes(c) && pl.gy.some(small);
      case 'meteor': return room && pl.hand.includes(c);
      case 'dark': case 'metal': return pl.hand.includes(c);
      case 'rally': return room && pl.hand.concat(pl.gy).some(x => x.id !== metal && dragonType(x) && eligible(x));
      case 'equip': return d.freeZone(p, 'st') >= 0 && d.faceUpMonsters(p).some(redMonster);
      case 'knight': return room && pl.gy.some(x => small(x) && eligible(x));
      case 'insight': return pl.deck.some(searchTarget);
      case 'cards': return pl.deck.length >= 2;
      case 'blast': return d.faceUpMonsters(p).some(x => x.id === dragon || x.asRedEyes);
      case 'banner': return room && d.faceUpMonsters(p).some(redMonster) && pl.gy.some(x => normal(x) && eligible(x));
      default: return false;
    }
  }

  async function equip(d, p, c) {
    const pl = d.P(p), slot = d.freeZone(p, 'st');
    if (slot < 0 || (!pl.hand.includes(c) && !inPlay(d, p, c))) return;
    const t = await pick(d, p, '黑钢龙：选择装备对象', d.faceUpMonsters(p).filter(redMonster), 'equip');
    if (!t) return;
    if (!d.removeFrom(pl.hand, c)) {
      const z = d.zoneOf(c); if (!z || z.area !== 'monsters') return;
      pl.monsters[z.i] = null;
    }
    pl.st[slot] = c; c.equipTo = t; c.faceUp = true; c.setTurn = d.turn;
    d.log('🛡 黑钢龙装备给' + t.def.name + '，攻击力上升 600');
    if (t.id !== knight || !inPlay(d, p, t) || t.used.redBreak) return;
    const target = await pick(d, p, '铁骑士：破坏新装备和对方 1 张魔法或陷阱？',
      d.P(d.opp(p)).st.filter(Boolean), 'removal', true);
    if (target) {
      t.used.redBreak = true;
      if (!await d.destroyNegated(p, t.def.name, t, 1)) {
        await d.kill(c, '被铁骑士破坏');
        if (d.zoneOf(target)) await d.kill(target, '被铁骑士破坏');
      }
    }
  }
  async function resolve(d, p, c, code) {
    const pl = d.P(p);
    switch (code) {
      case 'stone': return recruit(d, p, c, pl.deck.filter(small));
      case 'recover': {
        if (!pl.gy.includes(c)) return;
        const x = await pick(d, p, '黑石：把 1 只真红眼洗回卡组', pl.gy.filter(small), 'search');
        if (x && d.removeFrom(pl.gy, x)) {
          if (x.def.mtype === 'synchro' || x.def.mtype === 'fusion') { x.faceUp = true; pl.extra.push(x); }
          else { pl.deck.push(x); d.shuffle(pl.deck); }
          d.removeFrom(pl.gy, c); pl.hand.push(c); d.log('传说的黑石返回手牌');
        }
        break;
      }
      case 'meteor': case 'dark': case 'metal':
        if (pl.hand.includes(c)) await summon(d, p, c, 'atk', code);
        break;
      case 'rally': return recruit(d, p, c, pl.hand.concat(pl.gy).filter(x => x.id !== metal && dragonType(x)));
      case 'equip': return equip(d, p, c);
      case 'knight': return recruit(d, p, c, pl.gy.filter(small));
      case 'insight': return search(d, p, c, searchTarget, false);
      case 'cards': {
        if (!d.draw(p, 2)) break;
        d.log('红玉的宝牌：抽 2 张卡');
        const t = await pick(d, p, '再从卡组送墓 1 只 7 星真红眼？', pl.deck.filter(seven), 'discard', true);
        if (t) send(d, p, t);
        break;
      }
      case 'blast': {
        const x = d.faceUpMonsters(p).find(m => m.id === dragon || m.asRedEyes);
        if (x) { pl.blackFlame = d.turn; await d.hurt(d.opp(p), x.def.atk, c.def.name); }
        break;
      }
      case 'banner':
        if (inPlay(d, p, c) && d.faceUpMonsters(p).some(redMonster)) await recruit(d, p, c, pl.gy.filter(normal));
        break;
    }
  }

  // toGY 和装备清理是同步入口。等当前结算结束后询问检索，AI 副本只复制布尔标记。
  function cleanupSteel(d) {
    for (const pl of d.players) for (const c of pl.st) {
      if (c?.id === steel && c.equipTo && !d.zoneOf(c.equipTo)) d.toGY(c, '失去装备对象');
    }
  }
  async function metalSearch(d) {
    if (d.over() || d.chainBuild || d.resolvingChain) return;
    cleanupSteel(d);
    for (const pl of d.players) for (const c of pl.gy.slice()) {
      if (!c.redSearch || !pl.gy.includes(c)) continue;
      c.redSearch = false;
      await search(d, pl.idx, c, redName, true);
    }
  }
  function activeBanner(d, p) {
    if (!ready(d, p, 'banner')) return [];
    return d.P(p).st.filter(c => c?.id === banner && inPlay(d, p, c) && can(d, p, c, 'banner'));
  }
  function install(Duel) {
    const D = Duel.prototype;
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map(key => [key, D[key]]));
    D.gMatch = function (c, f) {
      if (f?.arch === 'Red-Eyes' && !redName(c)) return false;
      return base.gMatch.call(this, c, f);
    };
    D.gActsText = function (acts) {
      return acts?.[0]?.red ? acts[0].label : base.gActsText.call(this, acts);
    };
    D.gCostOk = function (p, cost, c) {
      if (!cost?.red) return base.gCostOk.call(this, p, cost, c);
      return ready(this, p, cost.red) && payment(this, p, c, cost.red).length > 0;
    };
    D.gPayCost = async function (p, cost, c) {
      if (!cost?.red) return base.gPayCost.call(this, p, cost, c);
      return this.gCostOk(p, cost, c) && pay(this, p, c, cost.red);
    };
    D.gCanActs = function (p, acts, c, ctx) {
      if (!acts?.[0]?.red) return base.gCanActs.call(this, p, acts, c, ctx);
      return can(this, p, c, acts[0].red);
    };
    D.gDoActs = async function (p, acts, c, ctx) {
      if (!acts?.[0]?.red) return base.gDoActs.call(this, p, acts, c, ctx);
      if (!this.over()) await resolve(this, p, c, acts[0].red);
    };
    D.gIgnitions = function (p) {
      const result = base.gIgnitions.call(this, p);
      if (this.current === p && this.phase === 'main' && !this.over()) {
        for (const card of activeBanner(this, p))
          result.push({ card, key: 'g:trap', label: '铠旋：复活通常怪兽', desc: card.def.short });
      }
      return result;
    };
    D.gResponses = function (p, ctx) {
      const result = base.gResponses.call(this, p, ctx);
      if (!this.over()) for (const card of activeBanner(this, p)) {
        result.push({ type: 'st', card, f: card.def.fx[0], label: '铠旋：复活通常怪兽', desc: card.def.short });
      }
      return result;
    };
    D.canNormalSummon = function (p, c) {
      return c?.id !== dark && base.canNormalSummon.call(this, p, c);
    };
    D.normalSummon = async function (p, uid, opt) {
      const result = await base.normalSummon.call(this, p, uid, opt);
      if (result.ok) this.P(p).redNormal = this.turn;
      return result;
    };
    D.canAttack = function (p, c) {
      if ((c?.id === dragon || c?.asRedEyes) && this.P(p).blackFlame === this.turn) return false;
      return base.canAttack.call(this, p, c);
    };
    D.gAtkBonus = function (c, stat) {
      const n = base.gAtkBonus.call(this, c, stat);
      if (c.id !== dark || stat !== 'atk' || !c.faceUp || c.negTurn === this.turn || c.zeroTurn === this.turn) return n;
      const p = this.controllerOf(c);
      return p == null ? n : n + this.P(p).gy.filter(dragonType).length * 300;
    };
    D.toGY = function (c, why) {
      const fromField = c.id === steel && !!this.zoneOf(c);
      const result = base.toGY.call(this, c, why);
      if (fromField && this.P(c.owner).gy.includes(c)) c.redSearch = true;
      return result;
    };
    D.gCleanup = function () {
      cleanupSteel(this);
      return base.gCleanup.call(this);
    };
    D.chainRun = async function (link) {
      const result = await base.chainRun.call(this, link);
      await metalSearch(this);
      return result;
    };
    D.gTrig = async function (c, on, ctx) {
      const result = await base.gTrig.call(this, c, on, ctx);
      if (on === 'synMat' || on === 'synchro' || on === 'summonAny' || on === 'died') await metalSearch(this);
      return result;
    };
    D.kill = async function (c, why, style) {
      const p = c && this.controllerOf(c);
      if (p == null || style === 'tribute' || /解放/.test(why)) return base.kill.call(this, c, why, style);
      const pl = this.P(p), pos = c.pos;
      const battle = /战斗|同归于尽/.test(why);
      const enemy = (this.presetSource?.p ?? this.current) === this.opp(p);
      const rewind = c.faceUp && redMonster(c) && this.level(c) <= 7 && (battle || enemy) && pl.hand.find(x => x.id === retro);
      const result = await base.kill.call(this, c, why, style);
      if (this.over() || !pl.gy.includes(c)) return result;
      await metalSearch(this);
      if (rewind && pl.hand.includes(rewind) && this.freeZone(p) >= 0 && await this.yesNo(p, '真红眼溯刻龙：守备特召并复活被破坏的真红眼？')) {
        await summon(this, p, rewind, 'def');
        if (pl.gy.includes(c)) await summon(this, p, c, pos);
      }
      if (c.id === banner && enemy && !battle && ready(this, p, 'lastBanner') && this.freeZone(p) >= 0) {
        const t = await pick(this, p, '铠旋被对方破坏，复活真红眼？', pl.gy.filter(x => redMonster(x) && eligible(x)), 'revive', true);
        if (t) { mark(this, p, 'lastBanner'); await summon(this, p, t); }
      }
      return result;
    };
    D.gWindow = async function (q, ctx) {
      const result = await base.gWindow.call(this, q, ctx);
      if (ctx.event !== 'end' || this.over()) return result;
      await metalSearch(this);
      const p = this.current, pl = this.P(p);
      if (pl.redNormal === this.turn || pl.summonsLeft === 0) return result;
      for (const c of pl.gy.filter(x => x.id === wyvern)) {
        if (!pl.gy.includes(c) || this.freeZone(p) < 0 || this.over()) continue;
        const t = await pick(this, p, '除外真红眼飞龙，复活另 1 只真红眼？',
          pl.gy.filter(x => x !== c && redMonster(x) && eligible(x)), 'revive', true);
        if (t && this.removeFrom(pl.gy, c)) {
          pl.banished.push(c); this.log('🚫 除外真红眼飞龙');
          await summon(this, p, t);
        }
      }
      return result;
    };
  }

  const api = { add, decks, configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThemeRed = api;
})(globalThis);
