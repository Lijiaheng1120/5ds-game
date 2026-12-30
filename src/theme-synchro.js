(function (root) {
  'use strict';
  const { groupFits } = typeof module !== 'undefined' && module.exports ? require('./materials') : root.YGOMaterials;
  const add = [29981921, 72345736, 57774843, 58996430, 96235275];
  const shi = 'p29981921', united = 'p72345736', kage = 'p1498130', kageki = 'p2511717', kizan = 'p49721904', master = 'p83039729';
  const jd = 'p57774843', wolf = 'p58996430', jain = 'p96235275', lyla = 'p22624373', lumina = 'p95503687', ryko = 'p21502796';
  const solar = 'p691925', charge = 'p94886282', raiden = 'p77558536', michael = 'p4779823';
  const beast = 'p19139516', goblin = 'p83135907', chimera = 'p56746202', golem = 'p82012319', storm = 'p48445393';
  const scrapDragon = 'p76774528', twin = 'p50278554', yard = 'p1050684', archfiend = 'p45815891';
  const reborn = 'monster_reborn', bolt = 'p12580477', ash = 'p14558127', turtle = 'p55063751';
  const decks = {
    sixSamurai: {
      name: '六武众', ace: shi, skill: 'gather_stars',
      plan: '先发动凝聚力，再通常召唤景清带出影武者。两枚指示物换两张牌，接着同调紫炎，留下机山保护紫炎。',
      main: [kageki, kageki, kageki, kage, kage, kage, kizan, kizan, kizan, master, master,
        'p61737116', 'p54031490', 'p32807846', 'p32807846', united, united, reborn, bolt,
        'p7572887', ash, turtle, 'p55144522', 'p55144522'],
      extra: [shi, shi, 'catastor', 'brionac', 'goyo', 'p52687916'],
    },
    lightsworn: {
      name: '光道', ace: jd, skill: 'gather_stars',
      plan: '用光之援军和太阳能转换堆墓，沃尔夫从卡组送墓后登场。露米娜丝复活莱丁同调麦可尔，墓地凑齐四种光道后出裁决之龙。留意卡组余量。',
      main: [jd, jd, wolf, wolf, jain, ash, lumina, lumina, lyla, ryko,
        raiden, raiden, raiden, charge, solar, 'p67169062', reborn, bolt, turtle,
        'p79571449', 'p83326048', 'p77538567', jd, bolt],
      extra: [michael, michael, 'brionac', 'stardust', 'p84815190', scrapDragon],
    },
    scrap: {
      name: '废铁', ace: scrapDragon, skill: 'gather_stars',
      plan: '骤雨送墓客迈拉，破坏己方废铁调整来回收客迈拉。下回合通常召唤客迈拉复活调整，同调废铁龙，以己方废铁换掉对手关键卡。',
      main: [beast, beast, beast, goblin, goblin, chimera, chimera, chimera, golem, 'p14778250',
        'p70095154', yard, storm, 'p81439173', reborn, bolt, bolt, 'p55144522', 'p55144522',
        'p54693926', 'p54693926', 'p55144522', ash, 'p79571449'],
      extra: [scrapDragon, scrapDragon, archfiend, twin, 'stardust', 'thought_ruler'],
    },
  };
  const trig = (on, a, opts = {}) => ({ t: 'trig', on, acts: Array.isArray(a) ? a : [a], ...opts });
  const ignite = (a, cost) => trig('ignite', a, { cost, perCopy: true });
  const custom = (a, history, label, props) => ({ a, history, label, ...props });
  const act = (a, cost) => ({ t: 'act', acts: Array.isArray(a) ? a : [a], cost });
  const hand = { t: 'handSS', cond: 'history' };
  function configure(C) {
    function define(id, text, fx, props) {
      Object.assign(C[id], { text, short: text, impl: 'custom', notes: [], fx, ...props });
    }
    define(shi, '战士族调整＋至少 1 只非调整六武众。每回合 1 次，可无效对方发动的魔法或陷阱并破坏。自身将被破坏时，可改为破坏己方另 1 只六武众。', [
      { t: 'negate', kinds: ['spell', 'trap'], destroy: true },
    ], { tunerRace: '战士', nonTunerArch: 'Six Samurai' });
    define(kageki, '通常召唤时，可从手牌特召 1 只 4 星以下六武众。己方有不同名六武众时，攻击力上升 1500。', [
      trig('summon', { a: 'ssFrom', locs: ['hand'], f: { arch: 'Six Samurai', lvMax: 4 } }, { opt: true }),
    ]);
    define(kage, '己方其他表侧六武众将被对方的单体破坏效果破坏时，可改由此卡代替。', []);
    define(kizan, '有其他卡名的六武众时，可从手牌特召自身，同名每回合 1 次。己方另有至少 2 只六武众时，攻守上升 300。', [hand]);
    define(master, '己方有六武众但没有师范时，可从手牌特召自身，同名每回合 1 次。被对方效果破坏送墓时，可取回墓地 1 只其他六武众。', [
      hand, trig('masterDown', { a: 'salvage', f: { arch: 'Six Samurai', kind: 'monster' } }, { opt: true }),
    ]);
    define(united, '每次己方通常召唤、特殊召唤六武众，放置 1 枚指示物，最多 2 枚。可以把此卡送墓，按指示物数量抽卡。', [
      act(custom('draw', 'start', '开始累积武士道指示物')), ignite(custom('draw', 'cash', '送墓并按指示物数量抽卡'), { sendSelf: true }),
    ], { continuous: true, fieldIgnition: true });

    // 速度决斗主卡组只有 20 至 30 张，结束阶段的自动送墓量酌减。
    define(jd, '不能通常召唤或盖放。墓地有至少 4 种不同名光道怪兽时，同名每回合 1 次可从手牌特召。每回合 1 次，可支付 1000 LP 破坏场上所有其他卡。自己结束阶段送墓卡组顶 2 张。', [
      hand, ignite(custom('destroyAll', 'judgment', '支付 1000 LP 破坏所有其他卡', { what: 'card', who: 'all' }), { lp: 1000 }),
    ], { cannotNormal: true, cannotSpecial: true, lightEnd: 2 });
    define(wolf, '不能通常召唤或盖放。从卡组送入墓地时，特殊召唤自身。', [
      trig('lightMill', { a: 'selfSS' }),
    ], { cannotNormal: true });
    define(jain, '主动与怪兽战斗时攻击力上升 300。自己结束阶段送墓卡组顶 1 张。', [], { lightEnd: 1 });
    define(lumina, '每回合 1 次，可丢弃 1 张手牌，复活墓地 1 只 4 星以下的光道怪兽。自己结束阶段送墓卡组顶 2 张。', [
      ignite({ a: 'revive', f: { arch: 'Lightsworn', lvMax: 4 } }, { discard: 1 }),
    ], { lightEnd: 2 });
    define(lyla, '每回合 1 次，可把攻击表示的此卡改为守备，破坏对方 1 张魔陷。自己结束阶段送墓卡组顶 2 张。', [
      ignite({ a: 'destroy', side: 'opp', what: 'st' }),
    ], { lightEnd: 2 });
    define(ryko, '翻开时，可破坏对方 1 张卡，并将自己卡组顶 2 张送墓。', [
      trig('flip', { a: 'destroy', side: 'opp', what: 'card' }, { opt: true }), trig('flip', { a: 'millTop', n: 2 }),
    ]);
    define(raiden, '同名每回合 1 次，将卡组顶 2 张送墓。有光道怪兽时自身攻击力直到下回合结束上升 200。自己结束阶段送墓卡组顶 1 张。', [
      trig('ignite', custom('millTop', 'raiden', '送墓卡组顶 2 张，命中光道则攻击力上升 200', { n: 2 })),
    ], { lightEnd: 1 });
    define(michael, '调整＋至少 1 只非调整光属性怪兽。每回合 1 次，可支付 1000 LP 除外对方场上 1 张卡。被破坏送墓时可洗回墓地任意数量的其他光道怪兽，每只回复 300 LP。自己结束阶段送墓卡组顶 2 张。', [
      ignite({ a: 'banish', what: 'card' }, { lp: 1000 }),
      trig('michaelDown', custom('heal', 'recover', '洗回其他光道怪兽，每只回复 300 LP'), { opt: true }),
    ], { nonTunerAttr: '光', lightEnd: 2 });
    define(solar, '丢弃 1 只光道怪兽，抽 2 张，再把卡组顶 2 张送墓。', [
      act([{ a: 'draw', n: 2 }, { a: 'millTop', n: 2 }], { discard: 1, f: { arch: 'Lightsworn', kind: 'monster' } }),
    ]);

    for (const id of [beast, goblin]) {
      define(id, (id === goblin ? '不会被战斗破坏。' : '') + '守备表示受到攻击时，结束阶段破坏自身。被废铁卡效果破坏送墓时，可从墓地回收 1 只其他卡名的废铁怪兽。', [
        ...(id === goblin ? [{ t: 'noBattleDestroy' }] : []),
        trig('scrapDown', { a: 'salvage', f: { arch: 'Scrap', kind: 'monster', scrapExcept: id } }, { opt: true }),
      ]);
    }
    define(chimera, '通常召唤时，可复活墓地 1 只废铁调整。只能用于废铁同调，且其他素材也必须是废铁怪兽。', [
      trig('summon', { a: 'revive', f: { arch: 'Scrap', tuner: true } }, { opt: true }),
    ], { onlySynchroArch: 'Scrap' });
    define(storm, '选择己方 1 只表侧废铁怪兽，从卡组送墓 1 只废铁怪兽，抽 1 张，然后破坏所选怪兽。', [
      act(custom('mill', 'storm', '堆墓废铁、抽 1 张并破坏所选怪兽')),
    ]);
    define(twin, '废铁调整＋至少 1 只非调整怪兽。每回合 1 次，破坏己方 1 张卡，使对方场上 2 张卡返回手牌。被对方破坏送墓时，可复活 1 只非同调废铁怪兽。', [
      ignite(custom('bounce', 'twin', '破坏己方 1 张卡，弹回对方 2 张卡', { what: 'card' })),
      trig('twinDown', { a: 'revive', f: { arch: 'Scrap' } }, { opt: true }),
    ], { tunerArch: 'Scrap' });
  }
  const six = c => c.def.kind === 'monster' && c.def.en?.includes('Six Samurai');
  const light = c => c.def.kind === 'monster' && c.id !== jd && c.def.arch === 'Lightsworn';
  const scrap = c => c.def.kind === 'monster' && (c.def.arch === 'Scrap' || c.id === archfiend);
  const field = (d, p) => d.allMonsters(p).concat(d.P(p).st.filter(Boolean));
  function options(d, p, cards) {
    return cards.map(card => {
      const z = d.zoneOf(card);
      return z && z.p !== p && !card.faceUp
        ? { value: card.uid, label: '对方里侧' + (z.area === 'st' ? '魔陷' : '怪兽') + (z.i + 1) }
        : { value: card.uid, card, label: card.def.name };
    });
  }
  async function pick(d, p, title, cards, kind = 'tribute', optional = false) {
    if (!cards.length || d.over()) return;
    const uid = await d.ask1(p, title, options(d, p, cards), optional, { kind });
    return cards.find(c => c.uid === uid);
  }
  function mill(d, p, count) {
    const pl = d.P(p), cards = pl.deck.splice(0, count);
    pl.gy.push(...cards);
    if (cards.length) d.log(pl.name + ' 从卡组送墓 ' + cards.map(x => x.def.name).join('、'));
    return cards;
  }
  async function summonWolves(d, cards) {
    for (const x of cards) if (x.id === wolf && d.P(x.owner).gy.includes(x) && !d.over()) await d.gTrig(x, 'lightMill');
  }
  async function resolve(d, p, c, code) {
    const pl = d.P(p), o = d.opp(p);
    if (code === 'start') c.bushido = 0;
    if (code === 'cash' && c.bushido) {
      const n = c.bushido;
      c.bushido = 0;
      if (d.draw(p, n)) d.log('六武众的凝聚力抽 ' + n + ' 张');
    }
    if (code === 'judgment') {
      const targets = field(d, o).concat(field(d, p)).filter(x => x !== c);
      if (await d.destroyNegated(p, c.def.name, c, field(d, o).length)) return;
      for (const x of targets) if (d.zoneOf(x) && !d.over()) await d.kill(x, '被裁决之龙破坏');
    }
    if (code === 'raiden') {
      const cards = mill(d, p, 2);
      if (cards.some(light) && d.zoneOf(c)) c.raidenUntil = d.turn + 1;
    }
    if (code === 'recover') {
      const list = pl.gy.filter(x => x !== c && light(x));
      if (!list.length) return;
      const ids = await d.choose(p, { kind: 'search', min: 1, max: list.length,
        prompt: '麦可尔 · 选择洗回卡组的光道怪兽', options: options(d, p, list) });
      let count = 0;
      for (const x of list) if (ids.includes(x.uid) && d.removeFrom(pl.gy, x)) {
        if (x.def.mtype === 'synchro' || x.def.mtype === 'fusion') { x.faceUp = true; pl.extra.push(x); }
        else pl.deck.push(x);
        count++;
      }
      d.shuffle(pl.deck); pl.lp += 300 * count; d.log('麦可尔洗回 ' + count + ' 张，回复 ' + (300 * count) + ' LP');
    }
    if (code === 'storm') {
      const target = await pick(d, p, '废铁骤雨 · 选择破坏的废铁怪兽', d.faceUpMonsters(p).filter(scrap));
      const list = pl.deck.filter(scrap).sort((a, b) => Number(b.id === chimera) - Number(a.id === chimera));
      const sent = await pick(d, p, '废铁骤雨 · 从卡组送墓 1 只废铁怪兽', list, 'discardN');
      if (!target || !sent || !d.removeFrom(pl.deck, sent)) return;
      pl.gy.push(sent); d.shuffle(pl.deck);
      d.log('废铁骤雨将' + sent.def.name + '送墓，抽 1 张');
      if (d.draw(p)) await d.kill(target, '被废铁骤雨破坏');
    }
    if (code === 'twin') {
      const mine = await pick(d, p, '废铁双头龙 · 破坏己方 1 张卡', field(d, p));
      const list = field(d, o);
      if (!mine || list.length < 2) return;
      const ids = await d.choose(p, { kind: 'bounce', prompt: '选择返回手牌的 2 张卡', min: 2, max: 2, options: options(d, p, list) });
      const chosen = list.filter(x => ids.includes(x.uid));
      if (chosen.length !== 2) return;
      await d.kill(mine, '被废铁双头龙破坏');
      if (!d.zoneOf(mine)) for (const x of chosen) if (d.zoneOf(x)) await d.gBounce(x);
    }
  }
  const installed = new WeakSet();
  function install(Duel) {
    const D = Duel.prototype;
    if (installed.has(D)) return;
    installed.add(D);
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map(k => [k, D[k]]));
    D.gMatch = function (c, f) {
      if (f?.arch === 'Lightsworn' && c.id === jd) return false;
      if (f?.arch === 'Six Samurai' && c.def.kind === 'monster' && !six(c)) return false;
      if (f?.scrapExcept && f.scrapExcept === c.id) return false;
      return base.gMatch.call(this, c, f);
    };
    D.gHandSSOk = function (p, c, f) {
      if (c.id === jd) return this.freeZone(p) >= 0 && new Set(this.P(p).gy.filter(light).map(x => x.id)).size >= 4;
      if (c.id === kizan || c.id === master) {
        const allies = this.faceUpMonsters(p).filter(six);
        return this.freeZone(p) >= 0 && allies.some(x => x.id !== c.id) && (c.id !== master || !allies.some(x => x.id === master));
      }
      return base.gHandSSOk.call(this, p, c, f);
    };
    D.synchroCombos = function (p, sc) {
      return base.synchroCombos.call(this, p, sc).filter(group => groupFits(group.map(x => x.def), sc.def));
    };
    D.gAtkBonus = function (c, stat) {
      let n = base.gAtkBonus.call(this, c, stat);
      if (!c.faceUp || c.negTurn === this.turn) return n;
      if (c.id === kageki || c.id === kizan) {
        const p = this.controllerOf(c);
        if (p == null) return n;
        const allies = this.faceUpMonsters(p).filter(six);
        if (c.id === kageki && stat === 'atk' && allies.some(x => x.id !== c.id)) n += 1500;
        if (c.id === kizan && allies.length >= 3) n += 300;
      }
      if (c.id === raiden && stat === 'atk' && c.raidenUntil >= this.turn) n += 200;
      if (c.id === jain && stat === 'atk' && c.jainBattle) n += 300;
      return n;
    };
    D.resetCard = function (c) {
      if (c.id === raiden) delete c.raidenUntil;
      return base.resetCard.call(this, c);
    };
    D.gActsText = function (acts) {
      return acts?.[0]?.history ? acts[0].label : base.gActsText.call(this, acts);
    };
    D.gCanActs = function (p, acts, c, ctx) {
      const pl = this.P(p);
      if (c?.id === lyla && c.pos !== 'atk') return false;
      if (c?.id === solar && pl.deck.length < 4) return false;
      switch (acts?.[0]?.history) {
        case 'start': return true;
        case 'cash': return c.bushido > 0 && pl.deck.length >= c.bushido;
        case 'judgment': return field(this, p).some(x => x !== c) || field(this, this.opp(p)).length > 0;
        case 'raiden': return pl.deck.length >= 2;
        case 'recover': return pl.gy.some(x => x !== c && light(x));
        case 'twin': return field(this, this.opp(p)).length >= 2;
        case 'storm': return this.faceUpMonsters(p).some(scrap) && pl.deck.length >= 2 && pl.deck.some(scrap);
      }
      return base.gCanActs.call(this, p, acts, c, ctx);
    };
    D.gDoActs = async function (p, acts, c, ctx) {
      if (acts?.[0]?.history) return resolve(this, p, c, acts[0].history);
      if (c?.id === lyla) {
        if (!this.zoneOf(c) || c.pos !== 'atk') return;
        c.pos = 'def'; c.posChanged = true;
      }
      return base.gDoActs.call(this, p, acts, c, ctx);
    };
    D.gTrig = async function (c, on, ctx) {
      if ((on === 'summonAny' || on === 'synchro') && six(c) && this.zoneOf(c)) {
        for (const s of this.P(this.controllerOf(c)).st) if (s?.id === united && s.faceUp && s.bushido < 2) {
          s.bushido++; this.log('六武众的凝聚力 · 武士道指示物 ' + s.bushido + '/2');
        }
      }
      return base.gTrig.call(this, c, on, ctx);
    };
    // 光之援军在加入连锁之前支付堆墓代价。记录卡组的实例，确保丢手牌不会误触沃尔夫。
    const costWolves = new WeakMap();
    D.gPayCost = async function (p, cost, c) {
      const from = c?.id === charge ? this.P(p).deck.slice(0, 3).filter(x => x.id === wolf) : [];
      const ok = await base.gPayCost.call(this, p, cost, c);
      if (ok && from.length) costWolves.set(c, from);
      return ok;
    };
    D.chainRun = async function (link) {
      const run = link.resolve;
      link.resolve = async () => {
        const prev = this.historyLink;
        this.historyLink = link;
        try { await run(); } finally { this.historyLink = prev; }
      };
      if (this.chainBuild || this.resolvingChain) return base.chainRun.call(this, link);
      const candidates = this.players.flatMap(pl => pl.deck.filter(x => x.id === wolf));
      if (costWolves.has(link.card)) {
        candidates.push(...costWolves.get(link.card));
        costWolves.delete(link.card);
      }
      const result = await base.chainRun.call(this, link);
      await summonWolves(this, candidates);
      return result;
    };
    D.kill = async function (c, why, style) {
      const p = c && this.controllerOf(c);
      if (p == null || style === 'tribute' || /解放/.test(why)) return base.kill.call(this, c, why, style);
      const battle = /战斗|同归于尽/.test(why), link = this.historyLink;
      const enemy = (link?.p ?? this.current) !== p;
      if (six(c) && c.faceUp && !this.sixReplacing) {
        const allies = this.faceUpMonsters(p).filter(x => x !== c && six(x));
        const guard = c.id === shi && c.negTurn !== this.turn;
        const targeted = !battle && enemy && link?.acts?.some(a => a.a === 'destroy' && (a.n || 1) === 1);
        const possible = guard ? allies : targeted ? allies.filter(x => x.id === kage && x.negTurn !== this.turn) : [];
        const replacement = await pick(this, p, '是否代替' + c.def.name + '被破坏？', possible, 'tribute', true);
        if (replacement) {
          this.sixReplacing = true;
          try { await this.kill(replacement, '代替' + c.def.name + '被效果破坏'); } finally { this.sixReplacing = false; }
          return;
        }
      }
      const result = await base.kill.call(this, c, why, style);
      if (this.over() || !this.P(c.owner).gy.includes(c)) return result;
      if (enemy && c.id === master && !battle) await this.gTrig(c, 'masterDown');
      if ((battle || enemy) && c.id === twin) await this.gTrig(c, 'twinDown');
      if (c.id === michael) await this.gTrig(c, 'michaelDown');
      if (!battle && (c.id === goblin || c.id === beast) && link?.card?.def.arch === 'Scrap')
        await this.gTrig(c, 'scrapDown');
      return result;
    };
    D.resolveBattle = async function (p, a, t, res) {
      if (a.id === jain) a.jainBattle = true;
      if ([goblin, beast].includes(t.id) && t.pos === 'def' && t.faceUp && t.negTurn !== this.turn) t.used.scrapGuard = true;
      try { return await base.resolveBattle.call(this, p, a, t, res); }
      finally { if (a.id === jain) delete a.jainBattle; }
    };
    D.gWindow = async function (p, ctx) {
      const result = await base.gWindow.call(this, p, ctx);
      if (ctx.event === 'end' && !this.over()) {
        for (const side of this.players) for (const c of this.faceUpMonsters(side.idx)) {
          if (c.negTurn === this.turn || !this.zoneOf(c)) continue;
          if (c.used.scrapGuard) {
            await this.kill(c, '废铁调整自身效果破坏');
            if (side.gy.includes(c)) await this.gTrig(c, 'scrapDown');
          }
          if (c.def.lightEnd && side.idx === this.current) await summonWolves(this, mill(this, side.idx, c.def.lightEnd));
        }
      }
      return result;
    };
  }
  const api = { add, configure, install, decks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThemeSynchro = api;
})(this);
