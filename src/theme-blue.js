(function (root) {
  'use strict';
  const add = [38517737, 30576089, 48800175, 17725109];
  const white = 'p89631139', alternative = 'p38517737', jet = 'p30576089', spirit = 'p45467446';
  const sage = 'p8240199', ancients = 'p71039903', legend = 'p79814787';
  const silver = 'p40908371', azure = 'p59822133';
  const melody = 'p48800175', roar = 'p17725109', shrine = 'p41620959', burst = 'p17655904';
  const decks = {
    blueEyes: {
      name: '青眼白龙', ace: white, skill: 'gather_stars',
      plan: '旋律丢弃白石，检索青眼白龙和亚白龙。展示白龙特召亚白龙，破坏怪兽后与调整同调，精灵龙可换出苍眼银龙。',
      main: [
        white, white, white, alternative, alternative, alternative, spirit,
        sage, sage, ancients, ancients, legend,
        melody, melody, melody, roar, shrine, 'p6853254',
        'p55144522', 'p55144522', 'p55144522', 'p14558127', 'p55063751', 'p55063751',
      ],
      extra: [azure, azure, silver, silver, 'p66698383', 'p9348522'],
    },
  };
  // 通过统一的发动、支付和连锁入口运行，特殊的选卡与结算只在本模块处理。
  const act = (a, blue, label) => ({ a, blue, label });
  const trigger = (on, action, opts = {}) => ({ t: 'trig', on, acts: [action], ...opts });
  const spell = (action, cost) => ({ t: 'act', acts: [action], cost });
  function configure(C) {
    function define(id, text, fx, data) {
      Object.assign(C[id], { text, short: text, impl: 'custom', fx, notes: [] }, data);
    }
    define(alternative, '不能通常召唤或盖放。展示手牌的青眼白龙，从手牌特召自身，同名每回合 1 次。场上和墓地视为青眼白龙。每回合 1 次，可放弃本回合的攻击，破坏对方 1 只怪兽。', [
      { t: 'handSS', cond: 'revealWhite' },
      trigger('ignite', { a: 'destroy', what: 'mon', side: 'opp' }, { perCopy: true, cost: { blue: 'attack' } }),
    ], { cannotNormal: true, cannotSpecial: true, notes: ['手牌特召：展示手牌中的青眼白龙'] });
    define(jet, '保护己方其他卡免受对方效果破坏。己方场上或墓地有青眼白龙时，可在场上的卡被破坏后从手牌或墓地特召自身，也可在与怪兽战斗前将对方 1 张卡返回手牌。两项各同名每回合 1 次。', [
      trigger('blueDestroyed', act('selfSS', 'jet', '从手牌或墓地特殊召唤'), { opt: true, oncePerName: true }),
      trigger('blueBattle', { a: 'bounce', what: 'card' }, { opt: true, oncePerName: true }),
    ]);
    define(spirit, '视为青眼怪兽，手牌和墓地中视为通常怪兽。召唤或特召时可除外对方 1 张魔陷。对方有怪兽时，可解放自身从手牌特召青眼白龙，同名每回合 1 次。', [
      trigger('summonAny', { a: 'banish', what: 'st' }, { opt: true }),
      trigger('ignite', { a: 'ssFrom', locs: ['hand'], f: { arch: 'Blue-Eyes White Dragon' } },
        { cost: { tributeSelf: true }, conds: [{ c: 'oppHas' }], quick: true }),
    ]);
    define(sage, '通常召唤时，可检索 1 只不同名的光属性 1 星调整。同名每回合 1 次，可丢弃此卡，将己方 1 只表侧效果怪兽送墓，从卡组特召 1 只青眼怪兽。', [
      trigger('summon', { a: 'search', f: { attr: '光', lvMin: 1, lvMax: 1, tuner: true, except: sage } }, { opt: true }),
      trigger('ignite', act('deckSS', 'sage', '丢弃贤士并送墓己方效果怪兽，特召青眼'), { where: 'hand', cost: { discardSelf: true } }),
    ]);
    define(ancients, '送墓当回合的结束阶段，可从卡组特召 1 只青眼怪兽。也可除外墓地的此卡，回收墓地 1 只主卡组青眼怪兽到手牌，回收同名每回合 1 次。', [
      trigger('blueEnd', { a: 'deckSS', f: { blueDragon: true } }, { opt: true, opt1: true }),
      trigger('ignite', { a: 'salvage', f: { blueDragon: true } }, { where: 'gy', cost: { banishSelf: true } }),
    ]);
    define(legend, '送入墓地时，从卡组将 1 只青眼白龙加入手牌。', [
      trigger('blueSent', { a: 'search', f: { arch: 'Blue-Eyes White Dragon' } }),
    ]);
    define(silver, '调整＋至少 1 只非调整通常怪兽。特召后，己方当时表侧的龙族直到下回合结束免受效果破坏。每次自己准备阶段，可复活 1 只通常怪兽。', [
      trigger('ss', act('shield', 'silver', '保护己方龙族直到下回合结束')),
      trigger('standby', { a: 'revive', f: { normal: true } }, { opt: true, opt1: true }),
    ], { nonTunerNormal: true });
    define(azure, '调整＋至少 1 只非调整青眼怪兽。每回合 1 次，可无效对方在墓地发动的连锁效果。同调出场后可解放自身，从额外卡组守备特召 1 只不同名的光属性龙族同调，结束阶段将其破坏。', [
      { t: 'negate', kinds: ['monster', 'spell', 'trap'] },
      trigger('ignite', act('ssFrom', 'tag', '解放此卡，守备特召光属性龙族同调'), { cost: { tributeSelf: true }, quick: true }),
    ], { nonTunerArch: 'Blue-Eyes' });
    define(melody, '丢弃 1 张手牌，从卡组检索最多 2 只攻击力至少 3000、守备力不超过 2500 的龙族。', [
      spell(act('search', 'melody', '检索最多 2 只高攻龙族'), { discard: 1 }),
    ]);
    define(roar, '同名每回合 1 次，从卡组、墓地或除外区守备特召 1 只主卡组青眼怪兽。己方场上没有青眼白龙时，只能特召青眼白龙。此后本回合只能同调召唤龙族。', [
      spell(act('ssFrom', 'roar', '守备特召青眼怪兽'), { blue: 'roar' }),
    ]);
    define(shrine, '同名每回合 1 次，从卡组送墓 1 只龙族。如果送墓的是通常怪兽，可再从卡组送墓 1 只龙族。', [
      spell(act('mill', 'shrine', '将龙族从卡组送墓'), { blue: 'shrine' }),
    ]);
    define(burst, '己方有表侧青眼白龙时，破坏对方所有怪兽。发动的回合己方青眼白龙不能攻击。', [
      spell({ a: 'destroyAll', who: 'opp', what: 'mon' }, { blue: 'burst' }),
    ]);
  }
  const dragon = x => x.def.race === '龙' && x.def.kind === 'monster';
  const blue = x => dragon(x) && (x.id === spirit || x.def.en?.includes('Blue-Eyes'));
  const isWhite = x => x.id === white || x.id === alternative;
  const onField = (d, p) => d.faceUpMonsters(p).some(isWhite);
  const ready = (d, p) => onField(d, p) || d.P(p).gy.some(isWhite);
  const effects = (d, p) => d.faceUpMonsters(p).filter(c => c.def.mtype !== 'normal' && d.canTargetEffect(c, p));
  const tagTargets = pl => pl.extra.filter(x => dragon(x) && x.def.attr === '光' && x.def.mtype === 'synchro' && x.id !== azure && !x.def.cannotSpecial);
  function roarTargets(d, p) {
    const pl = d.P(p), any = onField(d, p);
    return pl.deck.concat(pl.gy, pl.banished).filter(c => blue(c) && !c.def.cannotSpecial && c.def.mtype !== 'synchro' &&
      (any || c.id === white || (c.id === alternative && pl.gy.includes(c))));
  }
  const melodyTargets = pl => pl.deck.filter(c => dragon(c) && c.def.atk >= 3000 && c.def.def <= 2500);
  function eligible(d, p, c, code) {
    const pl = d.P(p);
    switch (code) {
      case 'jet': return ready(d, p) && d.freeZone(p) >= 0 && (pl.gy.includes(c) || pl.hand.includes(c));
      case 'sage': return effects(d, p).length > 0 && pl.deck.some(x => blue(x) && !x.def.cannotSpecial);
      case 'silver': return !!d.zoneOf(c);
      case 'tag': return c.summonKind === 'synchro' && tagTargets(pl).length > 0;
      case 'melody': return melodyTargets(pl).length > 0;
      case 'roar': return d.freeZone(p) >= 0 && roarTargets(d, p).length > 0;
      case 'shrine': return pl.deck.some(dragon);
    }
  }
  async function pick(d, p, prompt, cards, kind, optional = false) {
    if (d.over() || !cards.length) return;
    const pl = d.P(p);
    const id = await d.ask1(p, prompt, cards.map(card => {
      const zone = pl.gy.includes(card) ? '墓地 · ' : pl.banished.includes(card) ? '除外 · ' : pl.deck.includes(card) ? '卡组 · ' : '';
      return { value: card.uid, label: zone + card.def.name, card };
    }), optional, { kind });
    return cards.find(x => x.uid === id);
  }
  async function summon(d, p, c, pos, expire = false) {
    if (!c || d.over() || d.freeZone(p) < 0 || c.def.cannotSpecial) return;
    const pl = d.P(p), from = [pl.deck, pl.hand, pl.gy, pl.extra, pl.banished].find(area => area.includes(c));
    if (!from || !d.removeFrom(from, c)) return;
    if (from === pl.deck) d.shuffle(from);
    d.place(p, c, pos, 'special');
    if (expire) c.used.blueExpire = true;
    d.log(pl.name + ' 特殊召唤「' + c.def.name + '」');
    await d.summonFx(c, 'special');
  }
  async function resolve(d, p, c, code) {
    const pl = d.P(p);
    switch (code) {
      case 'jet':
        if (pl.hand.includes(c) || pl.gy.includes(c)) await summon(d, p, c, 'atk');
        return;
      case 'sage': {
        const x = await pick(d, p, '贤士 · 送墓己方 1 只表侧效果怪兽', effects(d, p), 'tribute');
        if (!x || !d.zoneOf(x)) return;
        d.toGY(x, '由贤士送入墓地');
        if (d.P(x.owner).gy.includes(x)) await summon(d, p, await pick(d, p, '贤士 · 特召青眼怪兽',
          pl.deck.filter(t => blue(t) && !t.def.cannotSpecial), 'revive'), 'atk');
        return;
      }
      case 'silver':
        for (const x of d.faceUpMonsters(p).filter(dragon)) x.blueShield = d.turn + 1;
        return;
      case 'tag':
        await summon(d, p, await pick(d, p, '精灵龙 · 选择守备特召的同调怪兽', tagTargets(pl), 'revive'), 'def', true);
        return;
      case 'melody': {
        const list = melodyTargets(pl);
        if (!list.length) return;
        // 同攻击力时优先把一对能立即配合的龙交给默认选择器。
        const order = pl.hand.some(x => x.id === white) ? [alternative, white] : [white, alternative];
        const first = order.map(id => list.find(x => x.id === id)).filter(Boolean);
        const offers = first.concat(list.filter(x => !first.includes(x)));
        const ids = await d.choose(p, { kind: 'search', prompt: '龙之觉醒旋律 · 选择 1 至 2 只龙族', min: 1, max: Math.min(list.length, 2),
          options: offers.map(card => ({ label: card.def.name, value: card.uid, card })) });
        for (const t of offers.filter(x => ids.includes(x.uid)).slice(0, 2)) if (d.removeFrom(pl.deck, t)) {
          pl.hand.push(t); d.log('龙之觉醒旋律 · ' + t.def.name + ' 加入手牌');
        }
        d.shuffle(pl.deck);
        return;
      }
      case 'roar':
        pl.blueLock = d.turn;
        if (d.freeZone(p) >= 0) await summon(d, p, await pick(d, p, '青眼龙轰临 · 守备特召', roarTargets(d, p), 'revive'), 'def');
        return;
      case 'shrine':
        for (let i = 0; i < 2; i++) {
          const dragons = pl.deck.filter(dragon);
          const preferred = dragons.find(x => x.id === (i ? ancients : white));
          if (preferred) dragons.unshift(dragons.splice(dragons.indexOf(preferred), 1)[0]);
          const x = await pick(d, p, i ? '龙之灵庙 · 可再送墓 1 只龙族' : '龙之灵庙 · 选择送墓的龙族', dragons, 'discardN', !!i);
          if (!x || !d.removeFrom(pl.deck, x)) break;
          pl.gy.push(x); d.log('龙之灵庙 · ' + x.def.name + ' 送入墓地');
          if (!d.gMatch(x, { normal: true })) break;
        }
        d.shuffle(pl.deck);
    }
  }
  // 代价、堆墓、素材和战斗的送墓路径各不相同。按实例标记，等连锁结束再发动。
  async function stones(d) {
    if (d.resolvingChain || d.chainBuild || d.over()) return;
    for (const pl of d.players) for (const c of pl.gy) {
      if (c.blueSent != null || (c.id !== ancients && c.id !== legend)) continue;
      c.blueSent = d.turn;
      if (c.id === legend) await d.gTrig(c, 'blueSent');
    }
  }
  const installed = new WeakSet();
  function install(Duel) {
    const D = Duel.prototype;
    if (installed.has(D)) return;
    installed.add(D);
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map(key => [key, D[key]]));
    // 解放自身和从墓地除外自身都会改变所在区域，精灵龙只看支付代价前的发动地点。
    const origin = new WeakMap();
    async function activate(d, c, run) {
      const before = origin.get(c);
      origin.set(c, d.P(c.owner).gy.includes(c));
      try { return await run(); }
      finally {
        if (before === undefined) origin.delete(c);
        else origin.set(c, before);
      }
    }
    D.gHandSSOk = function (p, c, f) {
      return c.id === alternative ? this.freeZone(p) >= 0 && this.P(p).hand.some(x => x.id === white)
        : base.gHandSSOk.call(this, p, c, f);
    };
    D.gIgnite = async function (p, c, key) {
      if (key === 'g:handSS' && c.id === alternative) {
        this.log(this.P(p).name + ' 展示手牌中的青眼白龙');
        // 初次正规出场后才可被复活，不能修改同名卡共享的定义。
        c.blueOriginal = c.def;
        c.def = { ...c.def, cannotSpecial: false };
        this.blueSummoned = true;
      }
      return activate(this, c, () => base.gIgnite.call(this, p, c, key));
    };
    D.gCleanup = function () {
      base.gCleanup.call(this);
      if (this.blueSummoned) for (const side of this.players) for (const area of [side.hand, side.deck]) {
        for (const c of area) if (c.blueOriginal) { c.def = c.blueOriginal; delete c.blueOriginal; }
      }
    };
    D.gMatch = function (c, f) {
      if (f?.except === c.id || (f?.blueDragon && !blue(c))) return false;
      if (f?.arch === 'Blue-Eyes' && c.def.kind === 'monster' && !blue(c)) return false;
      if (f?.normal && c.id === spirit && (this.P(c.owner).hand.includes(c) || this.P(c.owner).gy.includes(c))) f = { ...f, normal: false };
      if (f?.arch === 'Blue-Eyes White Dragon' && c.id === alternative && (this.zoneOf(c) || this.P(c.owner).gy.includes(c))) f = { ...f, arch: undefined };
      return base.gMatch.call(this, c, f);
    };
    D.gActsText = function (acts) {
      return acts?.[0]?.blue ? acts[0].label : base.gActsText.call(this, acts);
    };
    D.gCanActs = function (p, acts, c, ctx) {
      const code = acts?.[0]?.blue;
      return code ? eligible(this, p, c, code) : base.gCanActs.call(this, p, acts, c, ctx);
    };
    D.gDoActs = async function (p, acts, c, ctx) {
      const code = acts?.[0]?.blue;
      return code ? resolve(this, p, c, code) : base.gDoActs.call(this, p, acts, c, ctx);
    };
    D.gCostOk = function (p, cost, c) {
      if (cost?.blue === 'attack') return !c.attacks;
      if (cost?.blue === 'burst') return onField(this, p);
      if (cost?.blue) return this.P(p)[cost.blue + 'Turn'] !== this.turn;
      return base.gCostOk.call(this, p, cost, c);
    };
    D.gPayCost = async function (p, cost, c) {
      if (!cost?.blue) return base.gPayCost.call(this, p, cost, c);
      if (!this.gCostOk(p, cost, c)) return false;
      if (cost.blue === 'attack') c.used.blueNoAttack = true;
      else this.P(p)[cost.blue + 'Turn'] = this.turn;
      return true;
    };
    D.canAttack = function (p, c) {
      return !c?.used?.blueNoAttack && !(c && this.P(p).burstTurn === this.turn && isWhite(c)) && base.canAttack.call(this, p, c);
    };
    D.synchroCombos = function (p, sc) {
      return this.P(p).blueLock === this.turn && !dragon(sc) ? [] : base.synchroCombos.call(this, p, sc);
    };
    D.gResponses = function (p, ctx) {
      const list = base.gResponses.call(this, p, ctx);
      if (ctx.event !== 'chain') return list;
      return list.filter(op => op.card.id !== azure || op.type !== 'negate' || ctx.link?.fromGY);
    };
    D.gRespond = async function (p, option, ctx) {
      return activate(this, option.card, () => base.gRespond.call(this, p, option, ctx));
    };
    D.chainRun = async function (link) {
      link.fromGY ??= origin.get(link.card) ?? this.P(link.p).gy.includes(link.card);
      const result = await base.chainRun.call(this, link);
      await stones(this);
      return result;
    };
    D.ignite = async function (p, uid, key) {
      const result = await base.ignite.call(this, p, uid, key);
      if (result.ok) await stones(this);
      return result;
    };
    D.gTrig = async function (c, on, ctx) {
      const result = await activate(this, c, () => base.gTrig.call(this, c, on, ctx));
      if (on === 'died' || on === 'synMat') await stones(this);
      return result;
    };
    D.removeFrom = function (area, c) {
      const removed = base.removeFrom.call(this, area, c);
      if (removed && c?.blueSent != null) delete c.blueSent;
      return removed;
    };
    D.resetCard = function (c) {
      delete c.blueShield;
      delete c.blueSent;
      return base.resetCard.call(this, c);
    };
    D.effectImmune = function (c) {
      return c.blueShield >= this.turn || base.effectImmune.call(this, c);
    };
    D.beginTurn = async function (first) {
      // 在实际换回合前处理，覆盖结束阶段手牌超限丢弃的白石。
      if (!first && this.phase === 'end' && !this.over()) {
        for (const side of this.players) for (const c of this.faceUpMonsters(side.idx)) {
          if (c.used.blueExpire) await this.kill(c, '青眼精灵龙的结束阶段效果破坏');
        }
        await stones(this);
        for (const side of this.players) for (const c of side.gy.slice()) {
          if (c.id === ancients && c.blueSent === this.turn && side.gy.includes(c)) await this.gTrig(c, 'blueEnd');
        }
      }
      return base.beginTurn.call(this, first);
    };
    D.kill = async function (c, why, style) {
      const zone = c && this.zoneOf(c);
      if (!zone || style === 'tribute' || why?.includes('解放')) return base.kill.call(this, c, why, style);
      if (!/战斗|同归于尽/.test(why) && this.presetSource?.p === this.opp(zone.p) &&
          this.faceUpMonsters(zone.p).some(x => x !== c && x.id === jet && x.negTurn !== this.turn)) {
        this.log('青眼喷气龙保护了「' + c.def.name + '」');
        return;
      }
      const result = await base.kill.call(this, c, why, style);
      if (!this.over() && !this.zoneOf(c)) for (const side of this.players) {
        const x = side.hand.find(t => t.id === jet) || side.gy.find(t => t !== c && t.id === jet);
        if (x) await this.gTrig(x, 'blueDestroyed');
      }
      return result;
    };
    D.resolveBattle = async function (p, a, t, res) {
      for (const c of [a, t]) if (c.id === jet && c.faceUp && ready(this, this.controllerOf(c))) {
        await this.gTrig(c, 'blueBattle');
        if (!this.zoneOf(a) || !this.zoneOf(t) || this.over()) return;
      }
      return base.resolveBattle.call(this, p, a, t, res);
    };
  }
  const api = { add, configure, install, decks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThemeBlue = api;
})(this);
