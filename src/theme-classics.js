(function (root) {
  'use strict';
  const add = [
    91932350, 12206212, 90219263, 75782277,
    56364287, 86686671, 33041277, 63995093,
    90928333, 64043465, 58604027,
  ];
  const seals = ['p33396948', 'p7902349', 'p70903634', 'p44519536', 'p8124921'];
  const cyber = 'p70095154', core = 'p23893227', herz = 'p56364287', vier = 'p29975188', next = 'p1142880';
  const cyberNames = [cyber, core, herz, vier, next, 'p26439287', 'p5373478', 'p59281922'];
  const ladies = ['p76812113', 'p91932350', 'p75064463', 'p90238142', 'p39392286', 'p63261835', 'p56585883', 'p66386380'];
  const sisters = 'p12206212', hunting = 'p75782277', slash = 'p63261835', mirror = 'p90219263';
  const incarnate = 'p58604027', blaze = 'p64043465';
  const x2 = (id) => [id, id], x3 = (id) => [id, id, id];
  const decks = {
    harpie: {
      name: '神鹰女郎', ace: slash, skill: 'security',
      plan: '通灵者丢弃神鹰卡，特召调香师找万华镜。两只 4 星神鹰就能同调裂碎爪，再发动魔陷让对方怪兽回手。',
      main: [
        ...x3('p90238142'), ...x3('p39392286'), ...x2('p75064463'), ...x2('p91932350'), 'p76812113',
        sisters, 'p56585883', ...x2(mirror), ...x2(hunting), 'p18144507', ...x2('p55144522'), 'monster_reborn', ...x2('mirror_force'),
      ],
      extra: [slash, slash, slash],
    },
    cyberDragon: {
      name: '电子龙', ace: cyber, skill: 'gather_stars',
      plan: '通常召唤电子龙核检索魔陷，机械复制术可再叫出两只电子龙。用次代复活电子龙，与 3 星调整同调，或保留多只怪兽进攻。',
      main: [
        ...x3(cyber), ...x3(core), ...x2(next), ...x2(herz), vier, ...x2('p41431329'),
        ...x2('p60600126'), ...x2('p63995093'), 'p33041277', 'p86686671', 'p82428674', ...x2('p55144522'), 'mirror_force', 'p12580477',
      ],
      extra: ['catastor', 'magical_android', 'stardust', 'red_dragon', 'thought_ruler', 'p84815190'],
    },
    exodia: {
      name: '艾克佐迪亚', ace: seals[0], skill: 'security',
      plan: '把五种被封印部件同时留在手中即可获胜。用三眼怪和黑森林女巫找缺件，魔神火炎炮把手脚送墓后，用暗的量产工厂成对回收。',
      main: [
        seals[0], 'p26202165', 'p78010363', ...x3('p55144522'), ...seals.slice(1), 'p26202165', 'p78010363',
        ...x2('p79571449'), ...x2('p70368879'), ...x2('p90928333'), blaze, incarnate, 'threatening_roar', 'mirror_force',
      ],
      extra: [],
    },
  };

  const acts = (...effects) => ({ t: 'act', acts: effects });
  const trigger = (on, action, options) => ({ t: 'trig', on, acts: [action], opt: true, oncePerName: true, ...options });
  const search = (ids) => ({ a: 'search', f: { ids } });
  const named = (name, desc) => ({ a: name, classicText: desc });
  function configure(C) {
    const set = (id, text, fx = [], extra) => Object.assign(C[id],
      { impl: 'custom', text, short: text, notes: [text], fx, ...extra });
    // “视为同名”只应用于指定区域。手牌、卡组和墓地用不同的候选条件。
    for (const id of ladies) C[id].harpieLady = true;
    const echo = '在场上和墓地视为「神鹰女郎」。';
    set('p91932350', '视为「神鹰女郎」。场上的风属性怪兽攻击力上升 300。');
    set(sisters, '不能通常召唤。可用万华镜从手牌或卡组特殊召唤。', [], { cannotNormal: true });
    set('p90238142', echo + '每回合 1 次，丢弃 1 张神鹰卡，从卡组守备表示特殊召唤通灵者以外的神鹰怪兽。',
      [trigger('ignite', { a: 'deckSS', def: true, f: { ids: Object.keys(C).filter((id) =>
        C[id].arch === 'Harpie' && C[id].kind === 'monster' && id !== 'p90238142') } },
      { cost: { discard: 1, f: { arch: 'Harpie' } } })]);
    set('p39392286', echo + '召唤或特殊召唤时，从卡组检索万华镜、神鹰狩猎场或神鹰羽毛休憩。每回合 1 次。',
      [trigger('summonAny', search([mirror, hunting, 'p39275698', 'p65664792']))]);
    set('p75064463', echo + '丢弃这张卡，从卡组检索神鹰狩猎场。',
      [trigger('ignite', search([hunting]), { where: 'hand', cost: { discardSelf: true }, perCopy: true })]);
    set('p56585883', echo + '通常召唤时，可让自己另 1 只表侧鸟兽族和对方 1 只表侧怪兽一起返回手牌。',
      [trigger('summon', named('harpist', '双方各返回 1 只怪兽'))]);
    set('p66386380', echo + '有 5 星以上神鹰怪兽时，可从手牌特殊召唤。召唤或特殊召唤时可取回墓地的万华镜或狩猎场。',
      [trigger('ignite', { a: 'selfSS' }, { where: 'hand', conds: [{ c: 'have', f: { arch: 'Harpie', lvMin: 5 } }] }),
        trigger('summonAny', { a: 'salvage', f: { ids: [mirror, hunting] } })]);
    set(mirror, '自己场上有表侧神鹰女郎时，从手牌或卡组特殊召唤神鹰女郎、神鹰女郎１或神鹰女郎三姐妹。',
      [{ ...acts({ a: 'ssFrom', locs: ['hand', 'deck'], f: { ids: ['p76812113', 'p91932350', sisters] } }),
        conds: [{ c: 'have', f: { ids: ladies } }] }]);
    set(hunting, '双方鸟兽族攻守上升 200。己方召唤或特殊召唤神鹰女郎或三姐妹后，可破坏对方 1 张魔法或陷阱。',
      [{ t: 'aura', atk: 200, def: 200, f: { race: '鸟兽' } }, trigger('lady', { a: 'destroy', what: 'st', side: 'opp' }, { oncePerName: false })]);
    set(slash, echo + '同调时可把 1 只神鹰怪兽当作调整。每回合 1 次，魔法或陷阱发动结算后，可将对方 1 只怪兽返回手牌。',
      [trigger('afterSpellTrap', { a: 'bounce', what: 'mon' })], { tunerSubstitute: 'Harpie', minNonTuners: 1 });
    set('p39275698', '每回合 1 次，将墓地 3 只神鹰女郎或三姐妹洗回卡组，抽 1 张。场上有 5 星以上神鹰怪兽时抽 2 张。',
      [acts(named('rest', '回收 3 只神鹰并抽卡'))]);

    const electronic = '在场上和墓地视为「电子龙」。';
    set(core, electronic + '通常召唤时，检索 1 张电子龙支援魔陷。只有对方有怪兽时，可除外墓地的此卡从卡组特召电子龙怪兽。每回合只能用其中 1 项。',
      [trigger('summon', search(['p60600126', 'p33041277', 'p86686671', 'p82428674']), { opt: false }),
        trigger('ignite', { a: 'deckSS', f: { arch: 'Cyber Dragon' } }, { where: 'gy', cost: { banishSelf: true }, conds: [{ c: 'empty' }, { c: 'oppHas' }] })]);
    set(next, electronic + '丢弃 1 只其他怪兽，从手牌特殊召唤这张卡。召唤或特殊召唤时，可复活 1 只原本攻击力或守备力为 2100 的机械族。各每回合 1 次。',
      [trigger('ignite', { a: 'selfSS' }, { where: 'hand', cost: { discard: 1, f: { kind: 'monster' } } }),
        trigger('summonAny', { a: 'revive', f: { ids: Object.keys(C).filter((id) =>
          C[id].race === '机械' && (C[id].atk === 2100 || C[id].def === 2100)) } })]);
    set(herz, electronic + '特殊召唤时，可在本回合变为 5 星。被破坏或作为同调素材送墓时，可检索电子龙本体。每回合只能用其中 1 项。',
      [trigger('ss', { a: 'selfLevelSet', n: 5 }), trigger('died', { ...search([cyber]), gy: true }, { alsoOn: 'synMat' })]);
    set(vier, electronic + '场上有电子龙时，可从手牌守备表示特殊召唤。己方电子龙攻守上升 500。',
      [trigger('ignite', { a: 'selfSS', def: true }, { where: 'hand', conds: [{ c: 'have', f: { ids: cyberNames } }] })]);
    set('p26439287', '表侧在场时，视为「电子龙」。');
    set('p59281922', electronic + '通常召唤时，可使自己场上全部电子龙本回合变为 5 星。',
      [trigger('summon', named('drei', '电子龙变为 5 星'))]);
    set('p5373478', '在墓地视为「电子龙」。主动攻击对方怪兽时，本回合战斗阶段攻击力上升 300。', [], { attackBoost: 300 });
    set('p60600126', '每回合 1 次，从卡组检索 1 只光属性机械族的电子龙怪兽。', [acts({ a: 'search', f: { kind: 'monster', attr: '光', race: '机械', arch: 'Cyber Dragon' } })]);
    set('p86686671', '每回合 1 次，自己墓地有电子龙时，可从卡组检索 1 只光属性机械族。', [acts({ a: 'search', f: { kind: 'monster', attr: '光', race: '机械' } })]);
    set('p33041277', '从手牌特殊召唤电子龙本体或复活墓地视为电子龙的怪兽。它在场期间不会被效果破坏。', [acts(named('revsystem', '特殊召唤电子龙'))]);
    set('p63995093', '选择己方攻击力 500 以下的表侧机械族，从卡组特殊召唤至多 2 只同名怪兽。电子龙核等在场上视为电子龙。',
      [acts(named('duplicate', '复制机械族怪兽'))]);
    set('p82428674', '除外自己墓地的 1 只电子龙，破坏对方场上 1 张卡。每回合 1 次。',
      [{ ...acts({ a: 'destroy', what: 'card', side: 'opp' }), cost: { banishGY: { ids: cyberNames.filter((id) => id !== 'p26439287') } } }]);

    seals.forEach((id, i) => { C[id].seal = 1 << i; });
    set(seals[0], '手牌中同时集齐被封印的艾克佐迪亚、左右腕和左右足，立即获得决斗胜利。');
    set('p90928333', '把自己墓地 2 只通常怪兽加入手牌。', [acts(named('factory', '回收 2 只通常怪兽'))]);
    set(incarnate, '只能解放 1 只表侧被封印怪兽从手牌特召。每有 1 只被封印怪兽在己方墓地，攻击力上升 1000。不会被效果破坏。己方结束阶段从墓地取回 1 只被封印怪兽。',
      [trigger('ignite', named('incarnate', '解放被封印怪兽，特殊召唤此卡'), { where: 'hand', cost: { tribute1: true, faceUp: true, f: { ids: seals } } }),
        { t: 'effImmune' }, trigger('classicEnd', { a: 'salvage', f: { ids: seals } }, { opt: false })],
      { cannotNormal: true, cannotSpecial: true });
    const fire = named('blaze', '送墓被封印怪兽或召唤神，弹回 1 只对方怪兽');
    set(blaze, '每回合 1 次，从卡组送墓 1 只被封印怪兽或召唤神 艾克佐迪亚，使对方 1 只怪兽返回手牌。',
      [acts(fire), trigger('ignite', fire)], { fieldIgnition: true });
  }

  const asCyber = (x) => cyberNames.includes(x.id) && x.id !== 'p5373478';
  const inGrave = (x) => cyberNames.includes(x.id) && x.id !== 'p26439287';
  const normal = (x) => x.def.mtype === 'normal';
  const winged = (x) => x.def.race === '鸟兽';
  const restTarget = (x) => x.id === sisters || x.def.harpieLady;
  const reviveTargets = (pl) => pl.hand.filter((x) => x.id === cyber).concat(pl.gy.filter(inGrave));
  const copies = (pl, x) => pl.deck.filter((m) => m.id === (asCyber(x) ? cyber : x.id) && !m.def.cannotSpecial);
  const machines = (d, p) => d.faceUpMonsters(p).filter((m) => m.def.race === '机械' && d.atk(m) <= 500 && copies(d.P(p), m).length);
  const offerings = (pl) => pl.deck.filter((x) => x.def.seal || x.id === incarnate);
  const harpistTargets = (d, p) => d.faceUpMonsters(d.opp(p)).filter(x => d.canTargetEffect(x, p));
  const pick = async (d, p, prompt, cards, kind) => {
    if (cards.length < 2) return cards[0];
    const uid = await d.ask1(p, prompt, cards.map((x) => ({
      label: (d.P(p).gy.includes(x) ? '墓地 · ' : '') + x.def.name, card: x, value: x.uid,
    })), false, { kind });
    return cards.find((x) => x.uid === uid) || cards[0];
  };
  function can(d, p, src, key) {
    const pl = d.P(p), q = d.opp(p);
    switch (key) {
      case 'harpist': return d.faceUpMonsters(p).some((x) => x !== src && winged(x)) && harpistTargets(d, p).length > 0;
      case 'rest': return pl.gy.filter(restTarget).length >= 3;
      case 'drei': return d.faceUpMonsters(p).some(asCyber);
      case 'revsystem': return d.freeZone(p) >= 0 && reviveTargets(pl).length > 0;
      case 'duplicate': return d.freeZone(p) >= 0 && machines(d, p).length > 0;
      case 'factory': return pl.gy.filter(normal).length >= 2;
      case 'incarnate': return pl.hand.includes(src);
      case 'blaze': return offerings(pl).length > 0 && d.allMonsters(q).length > 0;
      default: return false;
    }
  }
  async function resolve(d, p, src, key) {
    const pl = d.P(p), q = d.opp(p);
    if (!can(d, p, src, key)) return;
    const summon = async (x, from, protect = false) => {
      if (d.over() || d.freeZone(p) < 0 || !d.removeFrom(from, x)) return;
      if (from === pl.deck) d.shuffle(pl.deck);
      d.place(p, x, 'atk', 'special');
      if (protect) x.revsystem = true;
      d.log(`✨ ${src.def.name} 特殊召唤了 ${x.def.name}`);
      await d.summonFx(x, 'special');
    };
    switch (key) {
      case 'harpist': {
        const mine = await pick(d, p, '选回到手牌的鸟兽族', d.faceUpMonsters(p).filter((x) => x !== src && winged(x)), 'discard');
        const theirs = await pick(d, p, '选择对方 1 只表侧怪兽', harpistTargets(d, p), 'removal');
        await d.gBounce(mine);
        if (d.zoneOf(theirs)) await d.gBounce(theirs);
        break;
      }
      case 'rest': {
        const n = d.faceUpMonsters(p).some((x) => x.def.arch === 'Harpie' && d.level(x) >= 5) ? 2 : 1;
        for (let i = 0; i < 3; ++i) {
          const x = await pick(d, p, '选择洗回的神鹰', pl.gy.filter(restTarget), 'search');
          d.removeFrom(pl.gy, x);
          if (x.def.mtype === 'synchro' || x.def.mtype === 'fusion') { x.faceUp = true; pl.extra.push(x); }
          else pl.deck.push(x);
        }
        d.shuffle(pl.deck);
        d.draw(p, n);
        d.log(`神鹰羽毛休憩抽 ${n} 张卡`);
        break;
      }
      case 'drei':
        for (const x of d.faceUpMonsters(p).filter(asCyber)) x.used.levelOverride = 5;
        break;
      case 'revsystem': {
        const x = await pick(d, p, '特殊召唤电子龙', reviveTargets(pl), 'revive');
        await summon(x, pl.hand.includes(x) ? pl.hand : pl.gy, true);
        break;
      }
      case 'duplicate': {
        const m = await pick(d, p, '选择复制的机械族怪兽', machines(d, p), 'equip');
        const list = copies(pl, m).slice(0, 2);
        if (list.length > 1 && pl.monsters.filter((x) => !x).length > 1 &&
          !await d.yesNo(p, '要特殊召唤 2 只' + list[0].def.name + '吗？选否只召唤 1 只。', { kind: 'yesno' })) list.pop();
        for (const x of list) await summon(x, pl.deck);
        break;
      }
      case 'factory':
        for (let i = 0; i < 2; ++i) {
          const x = await pick(d, p, '选择取回的通常怪兽', pl.gy.filter(normal), 'search');
          d.removeFrom(pl.gy, x);
          pl.hand.push(x);
          d.log(`🔍 ${x.def.name} 加入手牌`);
        }
        break;
      case 'incarnate': await summon(src, pl.hand); break;
      case 'blaze': {
        const x = await pick(d, p, '选择要送墓的卡', offerings(pl), 'offering');
        d.removeFrom(pl.deck, x); pl.gy.push(x); d.shuffle(pl.deck);
        d.log(`${x.def.name} 送去墓地`);
        await d.gDoActs(p, [{ a: 'bounce', what: 'mon' }], src);
        break;
      }
    }
  }

  function install(Duel) {
    const D = Duel.prototype;
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map((key) => [key, D[key]]));
    const limited = new Set([blaze, 'p39275698', 'p60600126', 'p86686671', 'p82428674']);
    D.gActsText = function (acts) {
      return acts?.[0]?.classicText || base.gActsText.call(this, acts);
    };
    D.gCanActs = function (p, acts, src, ctx) {
      if (limited.has(src?.id) && this.gOnce?.[p + ':classic:' + src.id] === this.turn) return false;
      if (src?.id === 'p86686671' && !this.P(p).gy.some(inGrave)) return false;
      if ((src?.id === core || src?.id === herz) && [0, 1].some((i) => this.gOnce?.[p + ':' + src.id + ':' + i] === this.turn)) return false;
      return acts?.[0]?.classicText ? can(this, p, src, acts[0].a) : base.gCanActs.call(this, p, acts, src, ctx);
    };
    D.gDoActs = async function (p, acts, src, ctx) {
      if (acts?.[0]?.classicText) return resolve(this, p, src, acts[0].a);
      if (src?.id === herz && acts[0]?.a === 'selfLevelSet') { if (this.zoneOf(src)) src.used.levelOverride = 5; return; }
      return base.gDoActs.call(this, p, acts, src, ctx);
    };
    D.chainRun = async function (link) {
      if (limited.has(link.card?.id)) {
        this.gOnce ||= {};
        this.gOnce[link.p + ':classic:' + link.card.id] = this.turn;
      }
      const checkSlash = !this.chainBuild && !this.resolvingChain;
      const before = checkSlash ? this.players.flatMap((pl) => pl.monsters.filter((x) => x?.faceUp && x.id === slash)) : [];
      const result = await base.chainRun.call(this, link);
      if (link.resolvedSpellTrap) for (const x of before) if (this.zoneOf(x) && x.faceUp) await this.gTrig(x, 'afterSpellTrap');
      return result;
    };
    D.gTrig = async function (c, on, ctx) {
      const result = await base.gTrig.call(this, c, on, ctx);
      if ((on === 'summonAny' || on === 'synchro') && restTarget(c) && c.faceUp && this.zoneOf(c)) {
        const p = this.controllerOf(c);
        for (const x of this.P(p).st) if (x?.faceUp && x.id === hunting) await this.gTrig(x, 'lady');
      }
      return result;
    };
    D.gWindow = async function (q, ctx) {
      const result = await base.gWindow.call(this, q, ctx);
      if (ctx.event === 'end' && !this.over()) {
        for (const x of this.faceUpMonsters(this.current)) if (x.id === incarnate) await this.gTrig(x, 'classicEnd');
      }
      return result;
    };
    D.gAtkBonus = function (c, stat) {
      let n = base.gAtkBonus.call(this, c, stat);
      if (!c.faceUp) return n;
      if (stat === 'atk' && c.def.attr === '风') {
        for (const pl of this.players) for (const m of pl.monsters)
          if (m?.id === 'p91932350' && m.faceUp && m.negTurn !== this.turn) n += 300;
      }
      if (asCyber(c)) for (const m of this.P(this.controllerOf(c)).monsters)
        if (m?.id === vier && m.faceUp && m.negTurn !== this.turn) n += 500;
      if (stat === 'atk' && c.id === incarnate && c.negTurn !== this.turn)
        n += 1000 * this.P(this.controllerOf(c)).gy.filter((x) => x.def.seal).length;
      return n;
    };
    D.effectImmune = function (c) { return !!c.revsystem || base.effectImmune.call(this, c); };
    D.resetCard = function (c) {
      delete c.revsystem;
      return base.resetCard.call(this, c);
    };
  }
  const api = { add, decks, configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThemeClassics = api;
})(this);
