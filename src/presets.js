(function (root) {
  'use strict';
  // 在通用结算器之上处理预设卡的专有动作和时点。所有对局状态只存于 Duel、
  // 玩家或卡牌实例上，且跨时点只记录标量；AI 的局面副本不会回写真实对局。
  const E = (typeof module !== 'undefined' && module.exports) ? require('./engine.js') : root.YGOEngine;
  const D = E.Duel.prototype;
  const base = Object.fromEntries(Object.getOwnPropertyNames(D).map((key) => [key, D[key]]));
  const isBW = (c) => c.def.kind === 'monster' && c.def.arch === 'Blackwing';
  const isRose = (c) => c.def.kind === 'monster' && /Rose Dragon/.test(c.def.en || '');
  const alive = (d, c) => c && c.faceUp && c.negTurn !== d.turn && !!d.zoneOf(c);
  const field = (d, p) => d.allMonsters(p).concat(d.P(p).st.filter(Boolean));
  const face = (d, p, id) => d.faceUpMonsters(p).filter((m) => m.id === id && m.negTurn !== d.turn);
  const both = (d) => d.faceUpMonsters(0).concat(d.faceUpMonsters(1));
  const continuousTrap = (c) => c && c.faceUp && c.def.kind === 'trap' && c.def.sub === 'Continuous';
  const equip = (c) => c && c.def.kind === 'spell' && c.def.sub === 'Equip';
  const fieldSpells = (d) => d.players.flatMap((pl) => pl.st.filter((x) => x && x.def.sub === 'Field'));
  const selectable = (c) => c.def.kind === 'monster' && !c.def.cannotSpecial;
  const offered = (d, p, list) => list.map((c) => {
    const hidden = !c.faceUp && d.controllerOf(c) === d.opp(p);
    return { label: hidden ? '对方里侧卡' : c.def.name, value: c.uid, card: hidden ? undefined : c };
  });
  async function pick(d, p, prompt, list, kind, optional) {
    if (!list.length || d.over()) return null;
    const uid = await d.ask1(p, prompt, offered(d, p, list), !!optional, { kind: kind || 'removal' });
    return list.find((x) => x.uid === uid) || (optional ? null : list[0]);
  }
  async function search(d, p, src, test) {
    const pl = d.P(p), list = pl.deck.filter(test);
    const card = await pick(d, p, src.def.name + '：选择加入手牌的卡', list, 'search', true);
    if (!card || !d.removeFrom(pl.deck, card)) return;
    pl.hand.push(card); d.shuffle(pl.deck);
    d.log('🔍 ' + src.def.name + '：' + card.def.name + ' 加入手牌');
  }
  async function summon(d, p, card, from) {
    if (!card || !selectable(card) || d.freeZone(p) < 0 || !d.removeFrom(from, card)) return;
    if (from === d.P(p).deck) d.shuffle(from);
    d.place(p, card, 'atk', 'special');
    d.log('✨ ' + card.def.name + ' 特殊召唤');
    await d.summonFx(card, 'special');
  }
  async function revive(d, p, src, test) {
    if (d.freeZone(p) < 0) return;
    const gy = d.P(p).gy;
    const card = await pick(d, p, src.def.name + '：复活墓地怪兽', gy.filter((x) => selectable(x) && test(x)), 'revive', true);
    await summon(d, p, card, gy);
  }
  async function destroy(d, p, src, list) {
    const targets = list.filter((x) => x && d.zoneOf(x));
    if (!targets.length || await d.destroyNegated(p, src.def.name, src, targets.filter((x) => d.controllerOf(x) !== p).length)) return;
    for (const x of targets) if (!d.over()) await d.killBy(p, x, '被「' + src.def.name + '」破坏');
  }
  function vataMaterials(d, p, src) {
    const pl = d.P(p);
    if (!pl.extra.some((x) => x.id === 'p9012916')) return null;
    const options = pl.deck.filter((c) => isBW(c) && !c.def.tuner && c.def.level > 0);
    const sums = new Map([[0, []]]);
    for (const x of options) for (const [n, set] of [...sums]) {
      const v = n + x.def.level;
      if (v <= 8 && !sums.has(v)) sums.set(v, [...set, x]);
    }
    const pick = sums.get(8 - d.level(src));
    return pick && pick.length ? pick : null;
  }
  D.gHandSSOk = function (p, c, f) {
    if (this.freeZone(p) < 0) return false;
    const mine = this.faceUpMonsters(p);
    if (f.cond === 'gladius') return mine.length === 1 && isBW(mine[0]) && mine[0].id !== c.id;
    if (f.cond === 'roseTuner') return mine.some((x) => x.def.tuner && ['龙', '植物'].includes(x.def.race));
    if (f.cond === 'arch' && f.arch === 'Blackwing') return mine.some((x) => isBW(x) && x.id !== c.id);
    return base.gHandSSOk.call(this, p, c, f);
  };
  D.gCostOk = function (p, cost, c) {
    return cost && cost.continuousTrap ? this.P(p).st.some(continuousTrap) : base.gCostOk.call(this, p, cost, c);
  };
  D.gPayCost = async function (p, cost, c) {
    if (!cost || !cost.continuousTrap) return base.gPayCost.call(this, p, cost, c);
    const trap = await pick(this, p, '选择送墓的永续陷阱', this.P(p).st.filter(continuousTrap), 'discard');
    if (!trap) return false;
    this.toGY(trap, '作为魔术花盆的代价送墓');
    return true;
  };
  D.gActsText = function (acts) {
    return acts[0]?.a === 'preset' ? acts[0].label : base.gActsText.call(this, acts);
  };
  D.gCanActs = function (p, acts, src, ctx) {
    if (acts?.[0]?.a !== 'preset') return base.gCanActs.call(this, p, acts, src, ctx);
    const pl = this.P(p), o = this.opp(p), space = this.freeZone(p) >= 0;
    switch (acts[0].code) {
      case 'wind': return true;
      case 'axe': return src.axeRecover && pl.gy.includes(src);
      case 'gale': return !!this.faceUpMonsters(o).length;
      case 'oroshi': return !!both(this).length;
      case 'vata': return !!vataMaterials(this, p, src);
      case 'sirocco': return this.faceUpMonsters(p).some(isBW) && both(this).filter(isBW).length > 1;
      case 'nothung': return pl.burnTurn !== this.turn;
      case 'wedge': return this.faceUpMonsters(o).some((x) => x.wedge);
      case 'hawk': return space && pl.gy.some((x) => x.def.race === '鸟兽' && this.level(x) >= 5);
      case 'silver': return both(this).some((x) => x !== src && this.defv(x) < this.atk(src));
      case 'blackDragon': return src.feathers > 0 && this.faceUpMonsters(o).length > 0;
      case 'witch': return field(this, p).length === 1;
      case 'whiteRose': return space && [...pl.hand, ...pl.gy].some((x) => isRose(x) && x.id !== src.id);
      case 'fairy': return space && pl.hand.some((x) => selectable(x) && this.level(x) <= 4);
      case 'field': return fieldSpells(this).length > 0;
      case 'tool': return pl.deck.filter(equip).length >= 3;
      case 'gungnir': return !!pl.hand.length && !!field(this, o).length;
      case 'ruddy': return this.players.some((side) => side.gy.length);
      case 'orient': return this.faceUpMonsters(o).some((x) => x.def.mtype === 'synchro');
      case 'scrap': return !!field(this, p).length && !!field(this, o).length;
      default: return false;
    }
  };
  D.gDoActs = async function (p, acts, src, ctx) {
    if (acts[0]?.a !== 'preset') return base.gDoActs.call(this, p, acts, src, ctx);
    const pl = this.P(p), o = this.opp(p), opp = this.faceUpMonsters(o);
    const target = (list, kind) => pick(this, p, src.def.name + '：选择对象', list, kind);
    switch (acts[0].code) {
      case 'wind': this.log('🌪 黑旋风开始生效'); break;
      case 'axe':
        if (this.removeFrom(pl.gy, src)) { src.axeRecover = false; pl.deck.unshift(src); this.log('恶魔之斧回到卡组最上方'); }
        break;
      case 'gale': {
        const t = await target(opp);
        if (t) { t.atkMod -= Math.floor(this.atk(t) / 2); t.defMod -= Math.floor(this.defv(t) / 2); this.log(t.def.name + ' 攻守减半'); }
        break;
      }
      case 'oroshi': {
        const t = await target(both(this), 'gardna');
        if (t) { t.pos = t.pos === 'atk' ? 'def' : 'atk'; this.log(t.def.name + ' 改变表示形式'); }
        break;
      }
      case 'vata': {
        const mats = vataMaterials(this, p, src);
        if (!mats || !this.zoneOf(src)) break;
        this.toGY(src, '送墓');
        for (const x of mats) { this.removeFrom(pl.deck, x); pl.gy.push(x); this.log(x.def.name + ' 从卡组送墓'); }
        this.shuffle(pl.deck); pl.darkOnly = this.turn;
        await summon(this, p, pl.extra.find((x) => x.id === 'p9012916'), pl.extra);
        break;
      }
      case 'sirocco': {
        const t = await target(this.faceUpMonsters(p).filter(isBW), 'equip');
        if (!t) break;
        const n = both(this).filter((x) => x !== t && isBW(x)).reduce((s, x) => s + this.atk(x), 0);
        t.tempAtk += n; pl.siroccoTurn = this.turn; pl.siroccoTarget = t.uid;
        this.log(t.def.name + ' 攻击力 +' + n + '，本回合只能由它攻击');
        break;
      }
      case 'nothung': {
        pl.burnTurn = this.turn;
        await this.hurt(o, 800, src.def.name);
        const t = await target(opp);
        if (t) { t.atkMod -= 800; t.defMod -= 800; this.log(t.def.name + ' 攻守下降 800'); }
        break;
      }
      case 'wedge':
        for (const t of opp.filter((x) => x.wedge)) { t.wedge = false; t.zeroTurn = this.turn; this.log(t.def.name + ' 本回合攻守归零'); }
        break;
      case 'hawk': await revive(this, p, src, (x) => x.def.race === '鸟兽' && this.level(x) >= 5); break;
      case 'silver': {
        const list = both(this).filter((x) => x !== src && this.defv(x) < this.atk(src));
        const ids = await this.choose(p, { kind: 'bounce', prompt: '银风：选择最多 2 只怪兽', options: offered(this, p, list), min: 1, max: Math.min(list.length, 2) });
        pl.skipBattle = this.turn;
        await destroy(this, p, src, list.filter((x) => ids.includes(x.uid)).slice(0, 2));
        break;
      }
      case 'blackDragon': {
        const t = await target(opp);
        if (!t || !src.feathers) break;
        const n = Math.min(this.atk(t), src.feathers * 700);
        src.feathers = 0; t.atkMod -= n; this.log(t.def.name + ' 攻击力下降 ' + n);
        await this.hurt(o, n, src.def.name);
        break;
      }
      case 'witch': {
        if (!this.draw(p)) break;
        const c = pl.hand[pl.hand.length - 1];
        this.log('黑蔷薇之魔女公开了 ' + c.def.name);
        if (c.def.kind !== 'monster') { pl.hand.pop(); pl.gy.push(c); await this.kill(src, '被自身效果破坏'); }
        break;
      }
      case 'whiteRose': {
        const c = await target([...pl.hand, ...pl.gy].filter((x) => isRose(x) && x.id !== src.id), 'revive');
        await summon(this, p, c, pl.hand.includes(c) ? pl.hand : pl.gy);
        break;
      }
      case 'fairy': {
        const c = await target(pl.hand.filter((x) => selectable(x) && this.level(x) <= 4), 'revive');
        pl.skipBattle = this.turn;
        await summon(this, p, c, pl.hand);
        break;
      }
      case 'field': {
        const list = fieldSpells(this);
        await destroy(this, p, src, list);
        if (list.some((x) => !this.zoneOf(x))) {
          pl.lp += 1000; this.log('上古精灵龙：回复 1000 LP');
          await search(this, p, src, (x) => x.def.sub === 'Field' && !list.some((y) => x.id === y.id));
        }
        break;
      }
      case 'tool': {
        const list = pl.deck.filter(equip);
        if (list.length < 3) break;
        const ids = await this.choose(p, { kind: 'discardN', prompt: '选择 3 张装备魔法公开', options: offered(this, p, list), min: 3, max: 3 });
        const shown = list.filter((x) => ids.includes(x.uid)).slice(0, 3);
        if (shown.length !== 3) break;
        this.log('动力工具龙公开：' + shown.map((x) => x.def.name).join('、'));
        const card = shown[Math.floor(this.rand() * 3)];
        this.removeFrom(pl.deck, card); pl.hand.push(card); this.shuffle(pl.deck); this.log(card.def.name + ' 加入手牌');
        break;
      }
      case 'gungnir': {
        const max = Math.min(2, pl.hand.length, field(this, o).length);
        if (!max) break;
        const ids = await this.choose(p, { kind: 'discardN', prompt: '选择丢弃的手牌', options: offered(this, p, pl.hand), min: 1, max });
        const discard = pl.hand.filter((x) => ids.includes(x.uid)).slice(0, max);
        for (const x of discard) { this.removeFrom(pl.hand, x); pl.gy.push(x); }
        const n = discard.length;
        if (!n) break;
        const cards = field(this, o);
        const targets = await this.choose(p, { kind: 'bounce', prompt: '选择破坏的卡', options: offered(this, p, cards), min: n, max: n });
        await destroy(this, p, src, cards.filter((x) => targets.includes(x.uid)).slice(0, n));
        break;
      }
      case 'ruddy': {
        for (const side of this.players) side.banished.push(...side.gy.splice(0));
        this.log('红莲蔷薇龙：双方墓地全部除外');
        if (ctx?.materials?.some((x) => x.id === 'p73580471' || (x.def.mtype === 'synchro' && x.def.race === '植物')) &&
            await this.yesNo(p, '继续破坏场上其他卡？')) {
          await destroy(this, p, src, [...field(this, p), ...field(this, o)].filter((x) => x !== src));
        }
        break;
      }
      case 'orient': {
        const t = await target(opp.filter((x) => x.def.mtype === 'synchro'));
        if (!t) break;
        const z = this.zoneOf(t);
        this.P(z.p).monsters[z.i] = null; this.resetCard(t); this.P(t.owner).banished.push(t);
        this.log(t.def.name + ' 被东方龙除外');
        break;
      }
      case 'scrap': await destroy(this, p, src, [await target(field(this, p)), await target(field(this, o))]); break;
    }
  };

  // 召唤与持续限制
  D.gAfterSummon = async function (c, how) {
    const p = this.controllerOf(c);
    await base.gAfterSummon.call(this, c, how);
    if (p == null || this.over() || !this.zoneOf(c)) return;
    if (['normal', 'tribute'].includes(how) && isBW(c)) {
      for (const wind of this.P(p).st.filter((x) => x && x.faceUp && x.id === 'p91351370')) {
        await search(this, p, wind, (x) => isBW(x) && x.def.atk < this.atk(c));
      }
    }
    if (how === 'special' && this.level(c) > 0 && this.level(c) <= 4) {
      for (const side of this.players) {
        const wolf = side.hand.find((x) => x.id === 'p293542');
        if (wolf && this.freeZone(side.idx) >= 0 && await this.yesNo(side.idx, '4 星以下怪兽特召，特召手牌的 T.G.狼人？')) {
          await summon(this, side.idx, wolf, side.hand);
        }
      }
    }
  };
  const extraBW = (d, p, c) => c && isBW(c) && d.P(p).summonsLeft === 0 && d.P(p).extraBWTurn !== d.turn && face(d, p, 'p95040215').length;
  D.canNormalSummon = function (p, c) {
    if (!extraBW(this, p, c)) return base.canNormalSummon.call(this, p, c);
    const pl = this.P(p);
    pl.summonsLeft++;
    try { return base.canNormalSummon.call(this, p, c); } finally { pl.summonsLeft--; }
  };
  D.normalSummon = async function (p, uid, opt) {
    const pl = this.P(p);
    if (!extraBW(this, p, pl.hand.find((x) => x.uid === uid))) return base.normalSummon.call(this, p, uid, opt);
    if (opt?.set) return { ok: false, err: '额外召唤仅能表侧召唤黑羽' };
    pl.summonsLeft++;
    const result = await base.normalSummon.call(this, p, uid, opt);
    if (result.ok) pl.extraBWTurn = this.turn;
    else pl.summonsLeft--;
    return result;
  };
  D.handActions = function (p, c) {
    const actions = base.handActions.call(this, p, c);
    return extraBW(this, p, c) ? actions.filter((x) => x.key !== 'set' && x.key !== 'setTribute') : actions;
  };
  D.synchroCombos = function (p, sc) {
    if (this.P(p).darkOnly === this.turn && sc.def.attr !== '暗') return [];
    return base.synchroCombos.call(this, p, sc);
  };
  D.enterBattle = async function () {
    if (this.P(this.current).skipBattle === this.turn) return { ok: false, err: '效果限制，本回合不能进行战斗阶段' };
    return base.enterBattle.call(this);
  };
  D.canAttack = function (p, c) {
    const pl = this.P(p);
    return base.canAttack.call(this, p, c) && pl.skipBattle !== this.turn && (pl.siroccoTurn !== this.turn || pl.siroccoTarget === c.uid);
  };
  D.gAtkBonus = function (c, stat) {
    let n = base.gAtkBonus.call(this, c, stat);
    if (c.zeroTurn === this.turn) return stat === 'atk' ? -(c.def.atk + c.atkMod + c.tempAtk) : -(c.def.def + c.defMod);
    if (stat !== 'atk' || !c.faceUp) return n;
    if (c.def.race === '战士') n += 400 * face(this, this.controllerOf(c), 'p10375182').length;
    if (c.negTurn === this.turn) return n;
    if (c.id === 'p9012916') n -= 700 * (c.feathers || 0);
    if (c.id === 'p63364266') n += 300 * both(this).filter((x) => x !== c && x.def.race === '战士' && x.def.attr === '地' && x.def.mtype === 'synchro').length;
    if (c.def.arch === 'Meklord') n += (c.id === 'p75733063' ? 200 : 100) * both(this).filter((x) => x !== c && x.def.arch === 'Meklord').length;
    return n;
  };
  D.resetCard = function (c) {
    base.resetCard.call(this, c);
    c.wedge = c.baronneUsed = c.halfDamage = c.presetPierce = false;
    c.feathers = 0;
    c.zeroTurn = c.tgTurn = c.intiTurn = -1;
  };
  D.gCleanup = function () {
    for (const pl of this.players) for (const x of pl.st) {
      if (x?.id === 'p40619825' && x.equipTo && !this.zoneOf(x.equipTo)) x.axeRecover = true;
    }
    base.gCleanup.call(this);
  };
  // 只在当前连锁实际结算期间记录破坏来源，供保安球与酷利斯判定。
  D.chainRun = async function (link) {
    const resolve = link.resolve;
    link.resolve = async () => {
      const before = this.presetSource;
      this.presetSource = { kind: link.kind, p: link.p };
      try { await resolve(); } finally { this.presetSource = before; }
    };
    return base.chainRun.call(this, link);
  };
  D.gResponses = function (p, ctx) {
    return base.gResponses.call(this, p, ctx).filter((x) => x.card.id !== 'p84815190' ||
      (x.type !== 'negate' || (!x.card.baronneUsed && this.P(p).baronneTurn !== this.turn)));
  };
  D.gRespond = async function (p, choice, ctx) {
    if (choice.type === 'negate' && choice.card.id === 'p84815190') {
      choice.card.baronneUsed = true;
      this.P(p).baronneTurn = this.turn;
    }
    return base.gRespond.call(this, p, choice, ctx);
  };
  D.destroyNegated = async function (actor, name, src, count) {
    const p = this.opp(actor), pl = this.P(p);
    const rose = face(this, p, 'p40139997')[0];
    if (!rose || !(await this.yesNo(p, '解放红莲蔷薇龙，无效「' + name + '」？'))) return base.destroyNegated.call(this, actor, name, src, count);
    await this.kill(rose, '解放自身', 'tribute');
    this.log('红莲蔷薇龙无效了「' + name + '」');
    const list = [...pl.extra, ...pl.gy].filter((x) => x.id === 'p73580471' && (!pl.extra.includes(x) || pl.darkOnly !== this.turn));
    const card = await pick(this, p, '特召黑蔷薇龙？', list, 'revive', true);
    await summon(this, p, card, pl.extra.includes(card) ? pl.extra : pl.gy);
    return true;
  };
  D.kill = async function (c, why, style) {
    if (!c || !this.zoneOf(c) || style === 'tribute' || /解放/.test(why)) return base.kill.call(this, c, why, style);
    const p = this.controllerOf(c), pl = this.P(p), set = !c.faceUp;
    const battle = /战斗|同归于尽/.test(why);
    const magic = !battle && ['spell', 'trap'].includes(this.presetSource?.kind);
    if (alive(this, c) && c.id === 'p81105204' && !c.used.kris && magic) {
      c.used.kris = true; this.log('酷利斯免受本次魔法、陷阱破坏'); return;
    }
    if (alive(this, c) && c.id === 'p2403771') {
      const target = await pick(this, p, '将装备魔法送墓代替破坏？', pl.st.filter((x) => equip(x) && x.equipTo === c), 'discard', true);
      if (target) { this.toGY(target, '代替动力工具龙破坏'); if (target.id === 'p40619825') target.axeRecover = true; return; }
    }
    await base.kill.call(this, c, why, style);
    if (!this.P(c.owner).gy.includes(c) || this.over()) return;
    switch (c.id) {
      case 'p40619825': c.axeRecover = true; break;
      case 'p26533075': {
        if (!set || !magic || this.presetSource.p === p) break;
        const t = await pick(this, p, '保安球：破坏场上 1 只怪兽', this.players.flatMap((side) => side.monsters.filter(Boolean)));
        await destroy(this, p, c, [t]);
        break;
      }
      case 'p1315120': case 'p293542': case 'p36687247': c.tgTurn = this.turn; break;
      case 'p24943456': if (this.draw(c.owner)) this.log('T.G.力量角斗士：抽 1 张卡'); break;
      case 'p42280216': await search(this, c.owner, c, (x) => x.id === 'p78552773' || x.id === 'p78275321'); break;
      case 'p66818682': await revive(this, c.owner, c, (x) => x.id === 'p39823987'); break;
      case 'p39823987': c.intiTurn = this.turn + 1; break;
      case 'p76774528':
        if (battle || this.presetSource?.p === this.opp(p)) await revive(this, c.owner, c, (x) => x.def.arch === 'Scrap' && x.def.mtype !== 'synchro');
        break;
    }
  };
  D.gWindow = async function (p, ctx) {
    const ok = await base.gWindow.call(this, p, ctx);
    if (ctx.event === 'end') for (const side of this.players) for (const c of side.gy.slice()) {
      if (c.tgTurn !== this.turn) continue;
      c.tgTurn = -1;
      await search(this, side.idx, c, (x) => x.def.kind === 'monster' && x.def.arch === 'T.G.' && x.id !== c.id);
    }
    return ok;
  };
  D.gStandby = async function (p) {
    await base.gStandby.call(this, p);
    for (const side of this.players) {
      for (const c of side.gy.slice()) if (c.intiTurn === this.turn) {
        c.intiTurn = -1;
        await revive(this, side.idx, c, (x) => x.id === 'p66818682');
      }
      for (const c of face(this, side.idx, 'p84815190')) {
        const list = side.gy.filter((x) => selectable(x) && this.level(x) > 0 && this.level(x) <= 9);
        const t = await pick(this, side.idx, '鲜花之女男爵：回到额外卡组并复活墓地的怪兽？', list, 'revive', true);
        if (t) { await this.gBounce(c); await summon(this, side.idx, t, side.gy); }
      }
    }
  };

  // 战斗宣言、伤害计算与战斗后的处理
  D.attackTargets = function (p, c) {
    const targets = base.attackTargets.call(this, p, c);
    if (!targets.length) return targets;
    const o = this.opp(p), defenders = this.allMonsters(o);
    const knights = face(this, o, 'p2986553'), captains = face(this, o, 'p2460565');
    return targets.filter((uid) => {
      const t = defenders.find((x) => x.uid === uid);
      if (!t || !t.faceUp) return true;
      if (t.def.race === '植物' && knights.length) return false;
      if (t.def.race === '战士' && captains.some((x) => x !== t)) return false;
      return !(t.id === 'p10375182' && t.negTurn !== this.turn && defenders.length > 1);
    });
  };
  D.battleIndestructible = function (c, vs) {
    const p = this.controllerOf(c);
    if (isBW(c) && p !== null && this.current !== p && !this.gHas(c, 'noBattleDestroy')) {
      const silver = face(this, p, 'p33236860').find((m) => !m.used.silver);
      if (silver) { silver.used.silver = true; this.log('孤高之银风保护了' + c.def.name); return true; }
    }
    return base.battleIndestructible.call(this, c, vs);
  };
  D.hurt = async function (p, n, why) {
    const battle = /^(战斗|反弹|贯通)$| 直接攻击$/.test(why);
    if (battle && this.halfDamageTo === p) n = Math.floor(n / 2);
    if (!battle && n > 0 && !this.over()) {
      const dragon = face(this, p, 'p9012916')[0];
      if (dragon) {
        dragon.feathers = (dragon.feathers || 0) + 1;
        this.log('黑翼龙代替效果伤害，黑羽指示物 ×' + dragon.feathers);
        return;
      }
    }
    return base.hurt.call(this, p, n, why);
  };
  D.attack = async function (p, uid, targetUid) {
    const a = this.allMonsters(p).find((x) => x.uid === uid), o = this.opp(p);
    if (!a || !this.attackTargets(p, a).includes(targetUid ?? 'direct')) return base.attack.call(this, p, uid, targetUid);
    let t = this.allMonsters(o).find((x) => x.uid === targetUid);
    if (alive(this, t) && t.id === 'p81983656' && !t.used.redirect) {
      const next = await pick(this, o, '把攻击转移给其他黑羽？', this.faceUpMonsters(o).filter((x) => x !== t && isBW(x) && this.attackTargets(p, a).includes(x.uid)), 'equip', true);
      if (next) { t.used.redirect = true; t = next; targetUid = t.uid; }
    }
    if (alive(this, t) && t.id === 'p66818682') {
      const n = Math.floor(this.atk(a) / 2);
      this.P(o).lp += n; this.log('月影龙回复 ' + n + ' LP');
    }
    if (t?.pos === 'def' && a.def.arch === 'Meklord') {
      const ally = face(this, p, 'p39648965').find((x) => x !== a && !x.used.wisel);
      if (ally && await this.yesNo(p, '机皇兵神智一型：赋予本次攻击贯通效果？')) { ally.used.wisel = a.presetPierce = true; }
    }
    this.halfDamageTo = a.halfDamage ? o : t?.halfDamage ? p : null;
    try { return await base.attack.call(this, p, uid, targetUid); }
    finally { a.presetPierce = false; this.halfDamageTo = null; }
  };
  D.resolveBattle = async function (p, a, t, res) {
    const n = a.negTurn === this.turn ? 0 : a.id === 'p36687247' ? 400 : a.id === 'p76913983' && t.pos === 'def' ? 500 : 0;
    a.tempAtk += n;
    try { return await base.resolveBattle.call(this, p, a, t, res); }
    finally { if (this.zoneOf(a)) a.tempAtk -= n; }
  };
  D.gAfterBattle = async function (p, a, t, info) {
    await base.gAfterBattle.call(this, p, a, t, info);
    if (!t || this.over()) return;
    for (const [c, other, dead] of [[a, t, info.aDestroyed], [t, a, info.tDestroyed]]) {
      if (c.id === 'p59797187' && this.zoneOf(other)) {
        other.faceUp = false; other.pos = 'def'; other.setTurn = this.turn;
        this.log('滚滚球：战斗对手变为里侧守备表示');
      }
      if (dead && c.id === 'p39823987' && this.zoneOf(other)) {
        const n = Math.floor(this.atk(other) / 2);
        await destroy(this, c.owner, c, [other]);
        if (!this.zoneOf(other)) await this.hurt(this.opp(c.owner), n, c.def.name);
      }
    }
    if (!alive(this, a) || this.over()) return;
    if (a.id === 'p69031175' && this.zoneOf(t) && await this.yesNo(p, '给战斗对手放置楔指示物？')) {
      t.wedge = true; this.log('装甲之翼放置了楔指示物');
    }
    if (info.tDestroyed && ['p63364266', 'p98637386'].includes(a.id) && this.P(t.owner).gy.includes(t) &&
        this.freeZone(p) >= 0 && selectable(t) && !a.used.capture && await this.yesNo(p, a.def.name + '：特召被破坏的怪兽？')) {
      a.used.capture = a.id === 'p98637386';
      await summon(this, p, t, this.P(t.owner).gy);
      if (this.zoneOf(t)) {
        if (a.id === 'p63364266') t.atkMod -= Math.floor(this.atk(t) / 2);
        else t.halfDamage = true;
      }
    }
  };
})(this);
