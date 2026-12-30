(function (root) {
  'use strict';
  const add = [69884162, 37412656, 33846209, 63035430, 37694547, 44052074, 74117290, 33017655, 79126789, 78004197];
  const stratos = 'p40044918', solid = 'p45195443', bubble = 'p79979666', alius = 'p69884162';
  const blast = 'p37412656', spark = 'p33846209', sky = 'p63035430';
  const golem = 'p83104731', reactor = 'p44874522', wyvern = 'p17663375', frame = 'p1278431', soldier = 'p56094445';
  const town = 'p37694547', catapult = 'p44052074';
  const grapha = 'p34230233', snoww = 'p60228941', beiige = 'p33731070', gren = 'p51232472';
  const goldd = 'p78004197', broww = 'p79126789', dealings = 'p74117290', gates = 'p33017655';
  const pot = 'p55144522', turtle = 'p55063751', ash = 'p14558127', barrier = 'p83326048';
  const decks = {
    elementalHero: {
      name: '元素英雄', ace: stratos, skill: 'security', extra: [],
      plan: '先用大气人（天空侠）检索次新宇侠，固态人可带另一位英雄登场。让次新宇侠支付二重电光的代价，再用英雄炸裂回收。摩天楼适合以小打大。',
      main: [stratos, stratos, stratos, alius, alius, alius, bubble, solid, solid, 'p7572887', 'p7572887',
        spark, blast, 'p213326', sky, 'p8949584', 'p40619825', 'p32807846',
        pot, pot, pot, barrier, turtle, 'monster_reborn'],
    },
    ancientGear: {
      name: '古代机械', ace: golem, skill: 'kings_presence', extra: [],
      plan: '空场先开齿轮镇，再用弹射器破坏它，让两次特殊召唤接力。巨人可以靠弹射器或技能登场，热核反应机龙攻击后还能破坏魔陷。',
      main: [golem, golem, golem, reactor, reactor, reactor, wyvern, wyvern, wyvern, soldier, frame, frame,
        town, town, catapult, catapult, catapult, 'mst', 'monster_reborn', pot, pot, turtle, turtle, barrier],
    },
    darkWorld: {
      name: '暗黑界', ace: grapha, skill: 'kings_presence', extra: [],
      plan: '用暗黑界的交易丢弃棕布劳补牌，或丢弃龙神破坏对方的卡。暗黑界之门让恶魔族变强，还能继续弃牌。把场上另一只暗黑界怪兽收回手牌，让龙神从墓地登场。',
      main: [grapha, grapha, goldd, goldd, broww, broww, broww, snoww, snoww, beiige, beiige, gren, ash,
        dealings, dealings, dealings, gates, gates, pot, pot, turtle, 'p79571449', 'p79571449', 'p77414722'],
    },
  };
  const acts = (gx, label, a = 'search') => [{ a, gx, label, what: 'card' }];
  const act = (gx, text, type, cost) => ({ t: 'act', acts: acts(gx, text, type), cost });
  const trigger = (on, gx, text, type, fields) => ({ t: 'trig', on, opt: true, acts: acts(gx, text, type), ...fields });
  const ignite = (gx, text, where, type, cost) => trigger('ignite', gx, text, type, { where, cost, perCopy: true });
  function configure(C) {
    function set(id, text, fx = [{ t: 'gxPassive' }], flags = {}) {
      const c = C[id];
      if (!c) return;
      Object.assign(c, { text, short: text, impl: 'custom', notes: [], fx, pool: true }, flags);
      delete c.trigger;
    }
    set(stratos, '通常或特殊召唤时可以检索 1 只英雄，或按己方其他表侧英雄数量破坏最多等量的场上魔陷。',
      [trigger('summonAny', 'stratos', '检索英雄，或按其他英雄数量破坏魔陷')]);
    set(solid, '通常召唤时可以从手牌特殊召唤 1 只 4 星以下英雄。',
      [trigger('summon', 'solid', '从手牌特殊召唤低星英雄', 'handSS')]);
    set(bubble, '手牌只剩此卡时可以特殊召唤。登场时，若手牌为空且己方场上没有其他卡，可以抽 2 张。',
      [ignite('bubble', '从手牌特殊召唤', 'hand', 'selfSS'), trigger('summonAny', 'refill', '抽 2 张', 'draw', { alsoOn: 'flipSummon' })]);
    set(alius, '本作保留二重怪兽的通常怪兽形态。表侧在场或在墓地时视为通常怪兽，可以解放发动二重电光。');
    set(blast, '把自己墓地 1 只元素英雄通常怪兽加入手牌。若对方有攻击力不超过它的表侧怪兽，破坏其中 1 只。',
      [act('blast', '回收元素英雄，再破坏对方怪兽', 'salvage')]);
    set(spark, '解放自己场上 1 只表侧次新宇侠，破坏场上 1 张其他卡。成功后抽 1 张。',
      [act('spark', '解放表侧次新宇侠，破坏 1 张卡并抽牌', 'destroy', { tribute1: true, faceUp: true, f: { gxAlius: true } })]);
    set(sky, '双方的元素英雄攻击比自己攻击力高的怪兽时，该次伤害计算中攻击力上升 1000。使用魔陷区。',
      [act('sky', '展开摩天楼')], { continuous: true });

    set(town, '双方上级召唤古代机械怪兽时可少解放 1 只。此卡被破坏送墓时，可从手牌、卡组或墓地特殊召唤 1 只可特召的古代机械怪兽。使用魔陷区。',
      [act('town', '减少古代机械的解放数量')], { continuous: true });
    set(catapult, '同名每回合 1 次。己方没有怪兽时，破坏己方另 1 张表侧卡，成功后无视召唤条件从卡组特殊召唤 1 只古代机械怪兽。',
      [act('catapult', '破坏己方表侧卡，从卡组特殊召唤古代机械', 'deckSS', { gx: 'catapult' })]);
    set(golem, '不能特殊召唤，弹射器可无视此条件。攻击宣言时封锁对方魔陷响应。攻击守备怪兽时造成贯通伤害。',
      [{ t: 'pierce' }], { cannotSpecial: true, pierce: true });
    set(soldier, '攻击宣言时封锁对方魔陷响应。');
    set(reactor, '攻击宣言时封锁对方怪兽和魔陷响应。完成攻击后，可以破坏场上 1 张魔陷。');
    set(wyvern, '通常或特殊召唤时，可以从卡组检索 1 张其他名称的古代机械卡，同名每回合 1 次。攻击宣言时封锁对方怪兽响应。',
      [trigger('summonAny', 'wyvern', '检索其他古代机械卡', 'search', { oncePerName: true })]);
    set(frame, '同名每回合 1 次。丢弃 1 张手牌，检索古代机械齿轮巨人。攻击宣言时封锁对方魔陷响应。',
      [{ ...ignite('frame', '丢弃手牌，检索巨人', 'field', 'search', { discard: 1 }), perCopy: false }]);

    set(grapha, '被效果丢弃送墓时，破坏对方场上 1 张卡。可让己方场上 1 只其他名称的表侧暗黑界怪兽回手，特殊召唤墓地的此卡。',
      [ignite('grapha', '让另一只暗黑界怪兽回手并复活龙神', 'gy', 'selfRevive', { gx: 'grapha' })]);
    set(snoww, '被效果丢弃送墓时，从卡组检索 1 张暗黑界卡。');
    set(beiige, '被效果丢弃送墓时，从墓地特殊召唤。');
    set(gren, '被效果丢弃送墓时，破坏场上 1 张魔陷。');
    set(goldd, '被效果丢弃送墓时，从墓地特殊召唤。若是对方的效果，还可以破坏对方场上最多 2 张卡。');
    set(broww, '被效果丢弃送墓时抽 1 张，若是对方的效果改为抽 2 张。');
    set(dealings, '双方各抽 1 张，之后各自选择 1 张手牌丢弃。', [act('dealings', '双方抽牌后各丢弃 1 张', 'draw')]);
    set(gates, '双方场上表侧恶魔族攻守各上升 300。每回合 1 次，除外自己墓地 1 只恶魔族，丢弃 1 只恶魔族手牌并抽 1 张。使用魔陷区。',
      [act('gates', '展开暗黑界之门'), ignite('gateDraw', '除外墓地恶魔族，丢弃恶魔族并抽 1 张', 'st', 'draw', { gx: 'gateDraw' }),
        { t: 'aura', atk: 300, def: 300, mine: false, f: { race: '恶魔', kind: 'monster' } }], { continuous: true });
  }
  const mon = (x) => x.def.kind === 'monster';
  const hero = (x) => mon(x) && /\bHERO\b/.test(x.def.en || '');
  const elemental = (x) => mon(x) && x.def.arch === 'Elemental HERO';
  const vanilla = (x) => elemental(x) && (x.id === alius || x.def.mtype === 'normal');
  const low = (x) => hero(x) && x.def.level <= 4 && !x.def.cannotSpecial;
  const machine = (x) => x.def.arch === 'Ancient Gear';
  const gear = (x) => machine(x) && mon(x);
  const world = (x) => x.def.arch === 'Dark World';
  const fiend = (x) => x.def.race === '恶魔';
  const has = (pl, id) => pl.st.some((x) => x?.faceUp && x.id === id);
  const allBack = (d) => d.players.flatMap((pl) => pl.st.filter(Boolean));
  const all = (d, p) => [...d.allMonsters(p), ...d.P(p).st.filter(Boolean)];
  const refresh = (d, p) => d.faceUpMonsters(p).filter((x) => world(x) && x.id !== grapha);
  const faceCost = (pl, src) => pl.st.filter((x) => x?.faceUp && x !== src);
  const discardTriggers = [grapha, snoww, goldd, beiige, broww, gren];

  async function select(d, p, list, prompt, kind, max = 1, optional = false) {
    if (!list.length || d.over()) return [];
    const options = list.map((x) => {
      const z = d.zoneOf(x), hidden = z && z.p !== p && !x.faceUp;
      const where = z ? (z.p === p ? '己方' : '对方') + (z.area === 'st' ? '后场' : '怪兽') + (z.i + 1) + ' · ' : '';
      return { label: where + (hidden ? '里侧卡' : x.def.name), value: x.uid, card: hidden ? undefined : x };
    });
    const chosen = await d.choose(p, { kind, prompt, min: optional ? 0 : 1, max: Math.min(max, list.length), options, optional });
    return list.filter((x) => chosen.includes(x.uid)).slice(0, max);
  }
  const pick = async (d, p, cards, label, kind = 'search', optional = false) =>
    (await select(d, p, cards, label, kind, 1, optional))[0];
  async function search(d, p, predicate) {
    const pl = d.P(p), x = await pick(d, p, pl.deck.filter(predicate), '选择加入手牌的卡');
    if (!x || !d.removeFrom(pl.deck, x)) return;
    d.shuffle(pl.deck); pl.hand.push(x); d.log(x.def.name + ' 加入手牌');
  }
  async function summon(d, p, x, ignore = false) {
    if (!x || d.freeZone(p) < 0 || d.over() || x.def.cannotSpecial && !ignore) return false;
    const pl = d.P(p);
    if (d.removeFrom(pl.deck, x)) d.shuffle(pl.deck);
    else if (!d.removeFrom(pl.hand, x) && !d.removeFrom(pl.gy, x)) return false;
    d.place(p, x, 'atk', 'special'); d.log('✨ ' + x.def.name + ' 特殊召唤');
    await d.summonFx(x, 'special'); return true;
  }
  async function destroy(d, p, src, list) {
    const targets = list.filter((x) => x && d.zoneOf(x));
    if (!targets.length || await d.destroyNegated(p, src.def.name, src, targets.filter((x) => d.controllerOf(x) !== p).length)) return false;
    let done = false;
    for (const x of targets) if (!d.over() && d.zoneOf(x)) {
      await d.kill(x, '被「' + src.def.name + '」破坏');
      if (!d.zoneOf(x)) done = true;
    }
    return done;
  }
  function draw(d, p, n) {
    if (!d.over() && d.draw(p, n)) d.log(d.P(p).name + ' 抽 ' + n + ' 张卡');
  }
  function can(d, p, c, key) {
    const pl = d.P(p), space = d.freeZone(p) >= 0;
    switch (key) {
      case 'stratos': return pl.deck.some(hero) || d.faceUpMonsters(p).some((x) => x !== c && hero(x)) && allBack(d).length;
      case 'solid': return space && pl.hand.some(low);
      case 'bubble': return space && pl.hand.length === 1 && pl.hand[0] === c;
      case 'refill': return !pl.hand.length && !pl.st.some(Boolean) && d.allMonsters(p).length === 1 && pl.deck.length >= 2;
      case 'sky': case 'town': case 'gates': return !has(pl, c.id);
      case 'blast': return pl.gy.some(vanilla);
      case 'spark': return all(d, d.opp(p)).length + all(d, p).filter((x) => x !== c).length >= 2 && pl.deck.length;
      case 'frame': return pl.deck.some((x) => x.id === golem);
      case 'wyvern': return pl.deck.some((x) => x.id !== wyvern && machine(x));
      case 'catapult': return pl.gxLaunch !== d.turn && !d.allMonsters(p).length && faceCost(pl, c).length && pl.deck.some(gear);
      case 'dealings': return d.players.every((x) => x.deck.length);
      case 'grapha': return pl.gy.includes(c) && refresh(d, p).length;
      case 'gateDraw': return pl.deck.length && pl.gy.some(fiend) && pl.hand.some(fiend);
      default: return false;
    }
  }
  // 只对效果丢弃发出通知。支付代价、手牌上限弃牌和直接送墓均不发动暗黑界。
  async function discarded(d, x, actor, resolving) {
    const p = x.owner, pl = d.P(p), q = d.opp(p);
    if (d.over() || !pl.gy.includes(x) || !discardTriggers.includes(x.id)) return;
    d.log('暗黑界 · ' + x.def.name + ' 被效果丢弃');
    if (x.id === broww) draw(d, p, actor === p ? 1 : 2);
    if (x.id === snoww) await search(d, p, world);
    if ([grapha, gren].includes(x.id)) {
      // 弃牌触发在效果结算后处理，不可选仍临时占用后场的通常魔陷。
      const candidates = (x.id === gren ? allBack(d) : all(d, q))
        .filter((t) => t !== resolving || mon(t) || t.def.continuous);
      const t = await pick(d, p, candidates, '暗黑界 · 选择要破坏的卡', 'removal');
      if (t) await destroy(d, p, x, [t]);
    }
    if ([beiige, goldd].includes(x.id) && await summon(d, p, x) && x.id === goldd && actor !== p) {
      await destroy(d, p, x, await select(d, p, all(d, q), '选择最多 2 张对方场上的卡破坏', 'removal', 2, true));
    }
  }
  async function drop(d, p, list) {
    const pl = d.P(p);
    if (d.controllers[p]?.takeTurn && list.some((x) => discardTriggers.includes(x.id))) {
      list = list.filter((x) => discardTriggers.includes(x.id));
    }
    const x = await pick(d, p, list, '选择因效果丢弃的手牌', 'discard');
    if (!x || !d.removeFrom(pl.hand, x)) return;
    pl.gy.push(x); d.log(pl.name + ' 丢弃「' + x.def.name + '」'); return x;
  }
  async function resolve(d, p, c, key) {
    const pl = d.P(p), q = d.opp(p);
    switch (key) {
      case 'stratos': {
        const n = d.faceUpMonsters(p).filter((x) => x !== c && hero(x)).length;
        const back = allBack(d);
        if (n && back.length && (!pl.deck.some(hero) || await d.yesNo(p, '大气人 · 破坏最多 ' + n + ' 张魔陷？选择否可改为检索英雄。'))) {
          const list = await select(d, p, back, '选择破坏的魔陷', 'removal', n, true);
          if (list.length) return destroy(d, p, c, list);
        }
        return search(d, p, hero);
      }
      case 'solid': return summon(d, p, await pick(d, p, pl.hand.filter(low), '选择登场的英雄', 'revive'));
      case 'bubble': if (can(d, p, c, key)) await summon(d, p, c); break;
      case 'refill': if (can(d, p, c, key)) draw(d, p, 2); break;
      case 'blast': {
        const x = await pick(d, p, pl.gy.filter(vanilla), '回收元素英雄通常怪兽');
        if (!x || !d.removeFrom(pl.gy, x)) return;
        pl.hand.push(x);
        const list = d.faceUpMonsters(q).filter((t) => d.atk(t) <= x.def.atk);
        const victim = await pick(d, p, list, '破坏攻击力不超过 ' + x.def.atk + ' 的怪兽', 'removal');
        if (victim) await destroy(d, p, c, [victim]);
        break;
      }
      case 'spark': {
        const list = [...all(d, q), ...all(d, p).filter((x) => x !== c)];
        const victim = await pick(d, p, list, '二重电光 · 破坏 1 张卡', 'removal');
        if (victim && await destroy(d, p, c, [victim])) draw(d, p, 1);
        break;
      }
      case 'frame': return search(d, p, (x) => x.id === golem);
      case 'wyvern': return search(d, p, (x) => x.id !== wyvern && machine(x));
      case 'catapult': {
        const target = await pick(d, p, faceCost(pl, c), '弹射器 · 破坏己方表侧卡', 'discard');
        if (target && await destroy(d, p, c, [target]) && d.freeZone(p) >= 0) {
          await summon(d, p, await pick(d, p, pl.deck.filter(gear), '无视召唤条件从卡组特殊召唤', 'revive'), true);
        }
        break;
      }
      case 'grapha': return summon(d, p, c);
      case 'gateDraw': {
        if (!d.zoneOf(c) || !c.faceUp) return;
        const x = await drop(d, p, pl.hand.filter(fiend));
        if (x) { draw(d, p, 1); await discarded(d, x, p); }
        break;
      }
      case 'dealings': {
        draw(d, p, 1); draw(d, q, 1);
        if (d.over()) return;
        const a = await drop(d, p, pl.hand), b = await drop(d, q, d.P(q).hand);
        if (a) await discarded(d, a, p, c);
        if (b) await discarded(d, b, p, c);
        break;
      }
      default: d.log(c.def.name + ' 开始持续生效');
    }
  }
  const installed = new WeakSet();

  function install(Duel) {
    const D = Duel.prototype;
    if (installed.has(D)) return;
    installed.add(D);
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map((key) => [key, D[key]]));
    D.gMatch = function (c, filter) {
      if (filter?.gxAlius) return c.id === alius;
      if (filter?.normal && c.id === alius && (c.faceUp || this.P(c.owner).gy.includes(c))) {
        return base.gMatch.call(this, c, { ...filter, normal: false });
      }
      return base.gMatch.call(this, c, filter);
    };
    D.gActsText = function (actions) {
      return actions?.[0]?.gx ? actions[0].label : base.gActsText.call(this, actions);
    };
    D.gCanActs = function (p, actions, c, ctx) {
      const key = actions?.[0]?.gx;
      return key ? !!can(this, p, c, key) : base.gCanActs.call(this, p, actions, c, ctx);
    };
    D.gCanSpell = function (p, c) {
      if (c.id === spark && this.P(p).st.includes(c) && c.setTurn >= this.turn) return false;
      return base.gCanSpell.call(this, p, c);
    };
    D.gPayCost = async function (p, cost, c) {
      const key = cost?.gx;
      if (!key) return base.gPayCost.call(this, p, cost, c);
      if (!can(this, p, c, key)) return false;
      const pl = this.P(p);
      if (key === 'catapult') pl.gxLaunch = this.turn;
      if (key === 'grapha') {
        const x = await pick(this, p, refresh(this, p), '让 1 只暗黑界怪兽回手', 'discard');
        if (!x) return false;
        await this.gBounce(x);
      }
      if (key === 'gateDraw') {
        const x = await pick(this, p, pl.gy.filter(fiend), '从墓地除外恶魔族', 'discard');
        if (!x || !this.removeFrom(pl.gy, x)) return false;
        pl.banished.push(x);
      }
      return true;
    };
    D.gDoActs = async function (p, actions, c, ctx) {
      const key = actions?.[0]?.gx;
      if (key) return resolve(this, p, c, key);
      const seesDiscard = ['p16435215', 'p16255442'].includes(c?.id) ||
        actions?.some((a) => a.a === 'selfDiscard' || a.a === 'oppDiscard');
      if (!seesDiscard) return base.gDoActs.call(this, p, actions, c, ctx);
      const hands = this.players.flatMap((pl) => pl.hand.filter((x) => discardTriggers.includes(x.id)));
      const result = await base.gDoActs.call(this, p, actions, c, ctx);
      for (const x of hands) if (this.P(x.owner).gy.includes(x)) await discarded(this, x, p, c);
      return result;
    };
    D.gIgnitions = function (p) {
      const list = base.gIgnitions.call(this, p);
      if (p === this.current && this.phase === 'main' && !this.over()) {
        for (const c of this.P(p).st) if (c?.id === gates && c.faceUp && !c.used.g1 && can(this, p, c, 'gateDraw')) {
          list.push({ key: 'g:ign:1', card: c, label: '发动暗黑界之门', desc: c.def.fx[1].acts[0].label });
        }
      }
      return list;
    };
    D.duelBonus = function (c, vs, attacking) {
      const up = attacking && elemental(c) && this.players.some((pl) => has(pl, sky)) && this.atk(c) < this.atk(vs);
      return base.duelBonus.call(this, c, vs, attacking) + (up ? 1000 : 0);
    };
    D.tributesNeeded = function (p, c) {
      const n = base.tributesNeeded.call(this, p, c);
      return n && gear(c) && this.players.some((pl) => has(pl, town)) ? n - 1 : n;
    };
    D.kill = async function (c, why, style) {
      const destroyed = c?.id === town && this.zoneOf(c) && style !== 'tribute';
      const result = await base.kill.call(this, c, why, style);
      if (!destroyed || this.over() || !this.P(c.owner).gy.includes(c) || this.freeZone(c.owner) < 0) return result;
      const pl = this.P(c.owner);
      const list = [...pl.deck, ...pl.hand, ...pl.gy].filter((x) => gear(x) && !x.def.cannotSpecial);
      await summon(this, c.owner, await pick(this, c.owner, list, '齿轮镇 · 选择古代机械怪兽特殊召唤？', 'revive', true));
      return result;
    };
    const blocksST = (d, a) => a && a.negTurn !== d.turn && [golem, soldier, frame, reactor, 'p12652643'].includes(a.id);
    D.attackTrapPick = async function (p, a, res) {
      return blocksST(this, a) ? res : base.attackTrapPick.call(this, p, a, res);
    };
    D.gResponses = function (p, ctx) {
      const list = base.gResponses.call(this, p, ctx), a = ctx.attacker;
      if (ctx.event !== 'attack' || !a || a.negTurn === this.turn) return list;
      return list.filter((o) => mon(o.card) ? ![wyvern, reactor].includes(a.id) : !blocksST(this, a));
    };
    D.gAfterBattle = async function (p, a, t, info) {
      await base.gAfterBattle.call(this, p, a, t, info);
      if (a.id !== reactor || this.over() || a.negTurn === this.turn || !this.zoneOf(a)) return;
      const x = await pick(this, p, allBack(this), '热核反应机龙 · 破坏 1 张魔陷？', 'removal', true);
      if (x) await destroy(this, p, a, [x]);
    };
  }
  const api = { add, configure, install, decks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThemeGX = api;
})(globalThis);
