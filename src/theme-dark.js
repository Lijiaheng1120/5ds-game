(function (root) {
  'use strict';
  const add = [47222536, 23020408, 97631303, 60709218, 49702428, 73616671, 95477924];
  const master = 'p46986414', girl = 'p38033121', rod = 'p7084129', apprentice = 'p30603688';
  const souls = 'p97631303', bond = 'p60709218', blast = 'p49702428', illusion = 'p73616671';
  const circle = 'p47222536', servant = 'p23020408', salvation = 'p95477924', inheritance = 'p41735184';
  const eternal = 'p48680970', navigation = 'p7922915', knives = 'p63391643', attack = 'p2314238';
  const decks = {
    darkMagician: {
      name: '黑魔导', ace: master, skill: 'security',
      plan: '用魔术师之杖找黑之魔导阵。魔术师双魂把黑魔导送墓再复活，配合魔导阵除外对方的卡。师徒羁绊请出黑魔导女孩并盖放爆裂破，永远之魂留给下个回合。',
      main: [
        master, master, girl, rod, rod, souls, souls, apprentice, apprentice, 'p36107810',
        circle, circle, servant, servant, bond, blast, salvation, eternal, navigation,
        'p55144522', 'p55144522', 'p55063751', 'p55063751', 'p83326048',
      ],
      extra: ['magical_android', 'catastor', 'thought_ruler', 'p76774528'],
    },
  };
  const labels = {
    rod: '检索记述黑魔导的魔法或陷阱', discard: '丢弃 1 张其他手牌，特殊召唤自身', apprentice: '从卡组检索黑魔导',
    souls: '从卡组送墓高星魔法师，选择自身登场或复活师徒', trade: '送墓 1～2 张魔陷，抽相同数量的卡',
    circle: '查看卡组顶 3 张，选取黑魔导或支援魔陷，排列余卡', servant: '将师徒相关卡放在卡组顶',
    draw: '除外墓地的此卡，按场上与墓地师徒的不同卡名数抽卡', salvation: '从卡组盖放永远之魂',
    bond: '特殊召唤黑魔导女孩并可盖放专用魔法', blast: '破坏对手全部表侧怪兽', illusion: '解放 1 只魔法师族，检索或回收最多 2 张黑魔导',
    inheritance: '除外墓地 2 张魔法，检索师徒的支援魔陷', navigation: '手牌黑魔导和卡组暗属性魔法师一起登场',
    eternal: '特殊召唤黑魔导或检索专用魔法',
  };
  const effect = (dm, a) => [{ dm, a, label: labels[dm], what: 'mon', who: 'opp' }];
  const act = (dm, a) => ({ t: 'act', acts: effect(dm, a), cost: { dm } });
  const ignite = (dm, a, where) => ({ t: 'trig', on: 'ignite', where, acts: effect(dm, a), cost: { dm } });
  function configure(C) {
    const define = (id, text, fx, continuous = false) => {
      const c = C[id];
      if (!c) return;
      Object.assign(c, { text, short: text, fx, notes: [], impl: 'custom', pool: true, continuous });
      delete c.trigger;
    };
    define(rod, '通常召唤时可检索 1 张记述黑魔导的魔陷。对手回合，自己发动魔陷后，可解放 1 只魔法师族回收墓地的此卡。两项各同名每回合 1 次。',
      [{ t: 'trig', on: 'summon', opt: true, oncePerName: true, acts: effect('rod', 'search') }]);
    define(apprentice, '可丢弃 1 张其他手牌特殊召唤自己。登场时可检索黑魔导。己方其他暗属性魔法师与怪兽战斗时，可从手牌或场上送墓此卡，使其本次战斗攻守各上升 2000。',
      [{ ...ignite('discard', 'selfSS', 'hand'), perCopy: true }, { t: 'trig', on: 'summonAny', opt: true, acts: effect('apprentice', 'search') }]);
    define(souls, '在手牌时从卡组送墓 1 只 6 星以上魔法师族，特殊召唤自己，或把自己送墓并可复活黑魔导或黑魔导女孩。在场时可送墓手牌或场上 1～2 张魔陷，抽等量卡。各同名每回合 1 次。',
      [ignite('souls', 'revive', 'hand'), ignite('trade', 'draw', 'field')]);
    define(circle, '发动时确认卡组顶 3 张，可取得其中 1 张黑魔导或记述他的魔陷，再排列余卡。己方黑魔导登场时可除外对方场上 1 张卡。两项各同名每回合 1 次。',
      [act('circle', 'search')], true);
    define(servant, '从手牌、卡组或墓地将黑魔导或记述师徒的卡放在卡组顶，同名卡除外。自己主要阶段可除外墓地的此卡，按双方场上及墓地师徒与守护神官的不同卡名数抽卡。抽卡效果同名每回合 1 次。',
      [act('servant', 'search'), ignite('draw', 'draw', 'gy')]);
    define(salvation, '发动时可从卡组盖放永远之魂。黑魔导或黑魔导女孩登场时可从自己墓地特殊召唤另一位。本作使用魔陷区，两项各同名每回合 1 次。',
      [act('salvation', 'search')], true);
    define(bond, '场上有黑魔导时，从手牌、卡组或墓地特殊召唤黑魔导女孩，再可从卡组盖放黑・魔・导或黑・魔・导・爆・裂・破。同名每回合 1 次。',
      [act('bond', 'deckSS')]);
    define(blast, '场上有黑魔导女孩时，破坏对方场上全部表侧怪兽。', [act('blast', 'destroyAll')]);
    define(illusion, '解放己方 1 只魔法师族怪兽，检索或从墓地回收合计最多 2 张黑魔导。同名每回合 1 次。', [act('illusion', 'search')]);
    define(inheritance, '除外自己墓地 2 张魔法，从卡组把 1 张记述黑魔导或黑魔导女孩的其他魔陷加入手牌。同名每回合 1 次。', [act('inheritance', 'search')]);
    define(navigation, '从手牌特殊召唤黑魔导，再从卡组特殊召唤 1 只 7 星以下暗属性魔法师。此卡送墓后的下一回合起，己方有黑魔导时，可除外墓地此卡，无效对方这次魔陷发动。', [act('navigation', 'handSS')]);
    define(eternal, '同名每回合 1 次，从手牌或墓地特殊召唤黑魔导，或检索黑・魔・导或千把刀。表侧时，己方黑魔导不会被对手的效果破坏。此卡表侧离场时，破坏己方全部怪兽。',
      [act('eternal', 'revive'), ignite('eternal', 'revive', 'st')], true);
  }
  function install(Duel) {
    const D = Duel.prototype;
    if (installed.has(D)) return;
    installed.add(D);
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map((k) => [k, D[k]]));
    D.gActsText = function (acts) {
      return acts?.[0]?.dm ? acts[0].label : base.gActsText.call(this, acts);
    };
    D.gCanActs = function (p, acts, c, ctx) {
      return acts?.[0]?.dm ? !!can(this, p, c, acts[0].dm) : base.gCanActs.call(this, p, acts, c, ctx);
    };
    D.gConds = function (p, conds, c) {
      // 老卡的自动字段把系列名当作卡名，魔术师之杖、女孩等不能代替黑魔导本体。
      if (c?.id === knives || c?.id === attack) return has(this, p, master);
      return base.gConds.call(this, p, conds, c);
    };
    D.gCanSpell = function (p, c) {
      if ([servant, inheritance, illusion].includes(c.id) && this.P(p).st.includes(c) && c.setTurn >= this.turn) return false;
      return base.gCanSpell.call(this, p, c);
    };
    D.gPayCost = async function (p, cost, c) {
      const ok = cost?.dm ? await pay(this, p, c, cost.dm) : await base.gPayCost.call(this, p, cost, c);
      if (this.players.some((pl) => pl.dmBacklash)) await backlash(this);
      return ok;
    };
    D.gDoActs = async function (p, acts, c, ctx) {
      if (!acts?.[0]?.dm) return base.gDoActs.call(this, p, acts, c, ctx);
      return resolve(this, p, c, acts[0].dm);
    };
    D.gAfterSummon = async function (c, how) {
      const p = this.controllerOf(c);
      await base.gAfterSummon.call(this, c, how);
      if (p != null && pair(c) && c.faceUp && !this.over() && this.controllerOf(c) === p) await arrivals(this, p, c);
    };
    D.gIgnitions = function (p) {
      const out = base.gIgnitions.call(this, p);
      if (this.over() || this.current !== p || this.phase !== 'main') return out;
      const c = active(this, p, eternal);
      if (c && can(this, p, c, 'eternal')) out.push({ card: c, key: 'g:ign:1', label: '发动永远之魂', desc: labels.eternal });
      return out;
    };
    D.gResponses = function (p, ctx) {
      const out = base.gResponses.call(this, p, ctx);
      if (this.over()) return out;
      const c = active(this, p, eternal);
      if (c && can(this, p, c, 'eternal')) {
        out.push({ type: 'st', card: c, f: c.def.fx[1], label: '发动永远之魂', desc: labels.eternal });
      }
      if (ctx.event === 'chain' && ctx.link?.p !== p && ['trap', 'spell'].includes(ctx.link?.kind) && has(this, p, master)) {
        for (const x of this.P(p).gy) if (x.id === navigation && x.dmReady === this.turn) {
          out.push({ type: 'negate', dmNavigation: true, card: x, f: { cost: { banishSelf: true } },
            label: '除外墓地的魔术师导门', desc: '无效对方这次魔法或陷阱发动' });
        }
      }
      return out;
    };
    D.gRespond = async function (p, option, ctx) {
      if (!option.dmNavigation) return base.gRespond.call(this, p, option, ctx);
      const c = option.card;
      if (c.dmReady !== this.turn || !has(this, p, master) || !this.removeFrom(this.P(p).gy, c)) return false;
      this.P(p).banished.push(c); delete c.dmReady;
      this.log('除外墓地的魔术师导门，响应「' + ctx.link.name + '」');
      await this.chainRun({ p, card: c, name: c.def.name, kind: 'trap', fromGY: true, acts: [{ a: 'negateLink' }],
        resolve: async () => { ctx.link.negated = true; ctx.link.negDestroy = false; } });
      return true;
    };
    D.beginTurn = async function (first) {
      for (const pl of this.players) for (const c of pl.gy) if (c.id === navigation) c.dmReady = this.turn + 1;
      return base.beginTurn.call(this, first);
    };
    D.chainRun = async function (link) {
      const p = link.p;
      const rods = p !== this.current && ['spell', 'trap'].includes(link.kind)
        ? this.P(p).gy.filter((c) => c.id === rod) : [];
      if (rods.length || this.players.some((pl) => pl.dmBacklash || pl.st.some((x) => x?.id === eternal))) {
        const after = link.after;
        link.after = async () => {
          if (after) await after();
          await backlash(this);
          if (rods.length && !link.negated) await recoverRod(this, p, rods);
        };
      }
      return base.chainRun.call(this, link);
    };
    D.effectImmune = function (c) {
      if (c?.faceUp && isMaster(c)) {
        const p = this.controllerOf(c);
        if (p != null && (this.dmDestroyer ?? this.presetSource?.p ?? this.current) !== p && active(this, p, eternal)) return true;
      }
      return base.effectImmune.call(this, c);
    };
    D.resetCard = function (c) {
      if (c.id === eternal && c.faceUp && c.dmActive) this.P(c.owner).dmBacklash = true;
      delete c.dmActive; delete c.dmReady; delete c.dmAssist;
      return base.resetCard.call(this, c);
    };
    for (const key of ['kill', 'gBounce']) {
      D[key] = async function (...args) {
        const result = await base[key].apply(this, args);
        if (this.players.some((pl) => pl.dmBacklash)) await backlash(this);
        return result;
      };
    }
    D.beforeMonsterDamage = async function (a, t, wasDef) {
      if (await base.beforeMonsterDamage.call(this, a, t, wasDef)) return true;
      await assist(this, a); await assist(this, t);
      return false;
    };
    D.gAtkBonus = function (c, stat) {
      return base.gAtkBonus.call(this, c, stat) + (c.dmAssist ? 2000 : 0);
    };
    D.resolveBattle = async function (p, a, t, res) {
      try { return await base.resolveBattle.call(this, p, a, t, res); }
      finally { delete a.dmAssist; delete t.dmAssist; }
    };
  }
  const isMaster = (c) => c.id === master;
  const pair = (c) => isMaster(c) || c.id === girl;
  const caster = (c) => c.def.race === '魔法师';
  const dark = (c) => caster(c) && c.def.attr === '暗';
  const magic = (c) => c.def.kind === 'spell' || c.def.kind === 'trap';
  const refers = (c, includeGirl) => {
    const text = c.def.official || '';
    return /「黑魔术师」|「黑魔导」/.test(text) ||
      (includeGirl && /「黑魔术少女」|「黑魔导女孩」/.test(text));
  };
  const support = (c) => magic(c) && refers(c, false);
  const pickMaster = (c) => isMaster(c) || support(c);
  const heir = (c) => c.id !== inheritance && magic(c) && refers(c, true);
  const servantTarget = (c) => c.id !== servant && (isMaster(c) || refers(c, true));
  const darkLow = (c) => dark(c) && c.def.level <= 7 && !c.def.cannotSpecial;
  const high = (c) => caster(c) && c.def.level >= 6;
  const has = (d, p, id) => d.faceUpMonsters(p).some((x) => x.id === id);
  const active = (d, p, id) => d.P(p).st.find((x) => x?.id === id && x.faceUp && x.dmActive && x.negTurn !== d.turn);
  const paths = (pl) => [...pl.deck, ...pl.gy, ...pl.hand];
  const byName = (d, p, key) => d.gOnce?.['dm:' + p + ':' + key] === d.turn;
  function mark(d, p, key) { d.gOnce ||= {}; d.gOnce['dm:' + p + ':' + key] = d.turn; }
  const once = new Set(['circle', 'bond', 'salvation', 'illusion', 'inheritance', 'draw', 'souls', 'trade', 'eternal']);
  const deckSpells = (pl) => pl.deck.filter((x) => [knives, attack].includes(x.id));
  const recycle = (pl) => pl.gy.filter((x) => x.def.kind === 'spell');
  const soulTrade = (pl) => [...pl.hand.filter(magic), ...pl.st.filter(Boolean)];
  function tributeList(d, p) { return d.allMonsters(p).filter(caster); }
  function countNames(d) {
    return new Set(d.players.flatMap((pl) => [...d.faceUpMonsters(pl.idx), ...pl.gy])
      .filter((x) => pair(x) || x.def.en?.startsWith('Palladium Oracle ')).map((x) => x.id)).size;
  }
  function can(d, p, c, key) {
    if (once.has(key) && byName(d, p, key)) return false;
    const pl = d.P(p), space = d.freeZone(p) >= 0;
    switch (key) {
      case 'rod': return pl.deck.some(support);
      case 'apprentice': return pl.deck.some(isMaster);
      case 'discard': return space && pl.hand.some((x) => x !== c);
      case 'souls': return space && pl.deck.some(high);
      case 'trade': return pl.deck.length && soulTrade(pl).length;
      case 'circle': return pl.deck.length >= 3;
      case 'servant': return paths(pl).some(servantTarget);
      case 'draw': return pl.gy.includes(c) && countNames(d) > 0 && countNames(d) <= pl.deck.length;
      case 'salvation': return !active(d, p, salvation);
      case 'bond': return space && has(d, p, master) && paths(pl).some((x) => x.id === girl);
      case 'blast': return has(d, p, girl) && d.faceUpMonsters(d.opp(p)).length;
      case 'illusion': return tributeList(d, p).length && [...pl.deck, ...pl.gy].some(isMaster);
      case 'inheritance': return recycle(pl).length >= 2 && pl.deck.some(heir);
      case 'navigation': return pl.hand.some(isMaster) && pl.deck.some(darkLow) && pl.monsters.filter((x) => !x).length >= 2;
      case 'eternal': return (space && [...pl.hand, ...pl.gy].some(isMaster)) || deckSpells(pl).length || !c.faceUp;
      default: return false;
    }
  }
  function options(d, p, list) {
    const pl = d.P(p);
    return list.map((x) => {
      const z = d.zoneOf(x), hidden = z && z.p !== p && !x.faceUp;
      const source = z ? (z.p === p ? '己方' : '对方') + (z.area === 'st' ? '后场' : '怪兽') + (z.i + 1)
        : pl.deck.includes(x) ? '卡组' : pl.hand.includes(x) ? '手牌' : '墓地';
      return { label: source + ' · ' + (hidden ? '里侧卡' : x.def.name), value: x.uid, card: hidden ? undefined : x };
    });
  }
  async function pick(d, p, cards, prompt, kind = 'search', optional = false) {
    if (!cards.length || d.over()) return;
    if (cards.length === 1 && !optional) return cards[0];
    const uid = await d.ask1(p, prompt, options(d, p, cards), optional, { kind });
    return cards.find((x) => x.uid === uid);
  }
  async function choose(d, p, cards, prompt, min, max, kind) {
    const uids = await d.choose(p, { prompt, options: options(d, p, cards), kind, min, max: Math.min(cards.length, max) });
    const result = cards.filter((x) => uids.includes(x.uid));
    return result.length >= min && result.length <= max ? result : [];
  }
  function detach(d, pl, x) {
    if (!x) return false;
    if (d.removeFrom(pl.deck, x)) { d.shuffle(pl.deck); return true; }
    return d.removeFrom(pl.hand, x) || d.removeFrom(pl.gy, x);
  }
  async function search(d, p, src, list) {
    const x = await pick(d, p, list, src.def.name + ' · 选择加入手牌的卡');
    if (!x || !detach(d, d.P(p), x)) return;
    d.P(p).hand.push(x);
    d.log('🔍 ' + src.def.name + '：' + x.def.name + ' 加入手牌');
  }
  async function summon(d, p, x) {
    if (d.over() || !x || x.def.cannotSpecial || d.freeZone(p) < 0 || !detach(d, d.P(p), x)) return false;
    d.place(p, x, 'atk', 'special');
    d.log('✨ 特殊召唤「' + x.def.name + '」');
    await d.summonFx(x, 'special');
    return true;
  }
  function send(d, p, x) {
    if (d.zoneOf(x)) d.toGY(x, '送去墓地');
    else if (detach(d, d.P(p), x)) d.P(p).gy.push(x);
  }
  async function setDeck(d, p, list, prompt) {
    const zone = d.freeZone(p, 'st'), pl = d.P(p);
    if (zone < 0) return;
    const x = await pick(d, p, list, prompt, 'search', true);
    if (!x || !d.removeFrom(pl.deck, x)) return;
    d.shuffle(pl.deck);
    pl.st[zone] = x; x.setTurn = d.turn; x.faceUp = false;
    d.log('🂠 ' + pl.name + ' 从卡组盖放了 1 张魔陷');
  }
  function draw(d, p, n, c) {
    if (n > 0 && !d.over() && d.draw(p, n)) d.log('🃏 ' + c.def.name + '：抽 ' + n + ' 张');
  }

  // 卡组顶的卡先确认再重排，不能为了展示顺序而随机化余下卡组。
  async function examine(d, p) {
    const pl = d.P(p), top = pl.deck.slice(0, 3);
    const names = top.map((x) => x.def.name).join('、');
    const addCard = await pick(d, p, top.filter(pickMaster), '卡组顶为「' + names + '」。可选 1 张符合条件的卡加入手牌。', 'search', true);
    const rest = top.filter((x) => x !== addCard), ordered = [];
    while (rest.length > 1) {
      const next = await pick(d, p, rest, '黑之魔导阵 · 选择从上往下第 ' + (ordered.length + 1) + ' 张卡');
      if (!next) break;
      d.removeFrom(rest, next); ordered.push(next);
    }
    pl.deck.splice(0, top.length, ...ordered, ...rest);
    if (addCard) { pl.hand.push(addCard); d.log('黑之魔导阵：' + addCard.def.name + ' 加入手牌'); }
  }
  const paid = new WeakMap();
  async function pay(d, p, c, key) {
    if (!can(d, p, c, key)) return false;
    const pl = d.P(p);
    switch (key) {
      case 'discard': {
        const x = await pick(d, p, pl.hand.filter((m) => m !== c), '见习魔导师 · 丢弃 1 张其他手牌', 'discard');
        if (!x) return false;
        send(d, p, x); break;
      }
      case 'souls': {
        const x = await pick(d, p, pl.deck.filter(high), '双魂 · 从卡组送墓 1 只 6 星以上魔法师族怪兽', 'revive');
        if (!x) return false;
        send(d, p, x);
        d.log('魔术师双魂：' + x.def.name + ' 从卡组送墓');
        const opts = [{ label: '特殊召唤魔术师双魂', value: 'self' }];
        if (pl.gy.some(pair)) opts.unshift({ label: '双魂送墓，复活黑魔导或黑魔导女孩', value: 'pair' });
        paid.set(c, await d.ask1(p, '魔术师双魂 · 选择效果', opts));
        break;
      }
      case 'trade': {
        const cards = await choose(d, p, soulTrade(pl), '送去墓地 1～2 张魔陷，抽等量卡', 1, Math.min(2, pl.deck.length), 'discard');
        if (!cards.length) return false;
        paid.set(c, cards.length);
        for (const x of cards) send(d, p, x);
        break;
      }
      case 'draw':
        if (!d.removeFrom(pl.gy, c)) return false;
        pl.banished.push(c); break;
      case 'inheritance': {
        const cards = await choose(d, p, recycle(pl), '除外墓地 2 张魔法', 2, 2, 'discard');
        if (cards.length !== 2) return false;
        for (const x of cards) { d.removeFrom(pl.gy, x); pl.banished.push(x); }
        break;
      }
      case 'illusion': {
        const x = await pick(d, p, tributeList(d, p), '选择解放的魔法师族怪兽', 'tribute');
        if (!x) return false;
        await d.kill(x, '被解放', 'tribute'); break;
      }
      case 'eternal': {
        const opts = [];
        if (d.freeZone(p) >= 0 && [...pl.hand, ...pl.gy].some(isMaster)) opts.push({ label: '从手牌或墓地特殊召唤黑魔导', value: 'summon' });
        if (deckSpells(pl).length) opts.push({ label: '从卡组检索专用魔法', value: 'search' });
        if (!c.faceUp) opts.push({ label: '仅翻开永远之魂，保留本回合效果', value: 'hold' });
        const choice = await d.ask1(p, '永远之魂 · 选择效果', opts);
        paid.set(c, choice);
        if (choice === 'hold') return true;
        break;
      }
    }
    if (once.has(key)) mark(d, p, key);
    return true;
  }

  async function resolve(d, p, c, key) {
    const pl = d.P(p), q = d.opp(p), value = paid.get(c);
    paid.delete(c);
    if (c.def.continuous) {
      if (!d.zoneOf(c) || !c.faceUp) return;
      c.dmActive = true;
    }
    switch (key) {
      case 'rod': return search(d, p, c, pl.deck.filter(support));
      case 'apprentice': return search(d, p, c, pl.deck.filter(isMaster));
      case 'discard': if (pl.hand.includes(c)) await summon(d, p, c); break;
      case 'souls':
        if (!pl.hand.includes(c)) break;
        if (value === 'pair') {
          send(d, p, c);
          await summon(d, p, await pick(d, p, pl.gy.filter(pair), '选择复活的师徒，或取消', 'revive', true));
        } else await summon(d, p, c);
        break;
      case 'trade': draw(d, p, value, c); break;
      case 'circle': await examine(d, p); break;
      case 'servant': {
        let list = paths(pl).filter(servantTarget);
        if (d.controllers[p]?.takeTurn && list.some((x) => !pl.hand.includes(x))) list = list.filter((x) => !pl.hand.includes(x));
        const x = await pick(d, p, list, '魂之侍从 · 选择放在卡组顶的卡');
        if (detach(d, pl, x)) { pl.deck.unshift(x); d.log('魂之侍从：1 张卡放在卡组顶'); }
        break;
      }
      case 'draw': draw(d, p, countNames(d), c); break;
      case 'salvation': await setDeck(d, p, pl.deck.filter((x) => x.id === eternal), '从卡组盖放永远之魂？'); break;
      case 'bond': {
        const x = await pick(d, p, paths(pl).filter((x) => x.id === girl), '选择黑魔导女孩的来源', 'revive');
        if (await summon(d, p, x)) await setDeck(d, p, pl.deck.filter((m) => m.id === blast || m.id === attack), '从卡组盖放 1 张专用魔法？');
        break;
      }
      case 'blast': {
        const targets = d.faceUpMonsters(q);
        if (targets.length && !await d.destroyNegated(p, c.def.name, c, targets.length)) {
          for (const x of targets) if (d.zoneOf(x)) await d.kill(x, '被「' + c.def.name + '」破坏');
        }
        break;
      }
      case 'illusion': {
        const list = [...pl.gy, ...pl.deck].filter(isMaster);
        if (!list.length) return;
        const cards = await choose(d, p, list, '从卡组和墓地合计选择最多 2 张黑魔导', 1, 2, 'search');
        for (const x of cards) if (detach(d, pl, x)) pl.hand.push(x);
        d.log(c.def.name + '：回收或检索了 ' + cards.length + ' 张黑魔导'); break;
      }
      case 'inheritance': await search(d, p, c, pl.deck.filter(heir)); break;
      case 'navigation':
        if (await summon(d, p, pl.hand.find(isMaster)) && d.freeZone(p) >= 0) {
          await summon(d, p, await pick(d, p, pl.deck.filter(darkLow), '从卡组特殊召唤暗属性魔法师', 'revive'));
        }
        break;
      case 'eternal':
        if (value === 'summon') {
          const x = await pick(d, p, [...pl.gy, ...pl.hand].filter(isMaster), '从手牌或墓地选择黑魔导', 'revive');
          await summon(d, p, x);
        } else if (value === 'search') await search(d, p, c, deckSpells(pl));
        break;
    }
  }
  async function arrivals(d, p, c) {
    const q = d.opp(p), pl = d.P(p), op = d.P(q);
    if (isMaster(c) && active(d, p, circle) && !byName(d, p, 'banish')) {
      const x = await pick(d, p, [...op.monsters, ...op.st].filter(Boolean), '黑之魔导阵 · 除外对方场上 1 张卡？', 'removal', true);
      const z = x && d.zoneOf(x);
      if (z && z.p === q) {
        mark(d, p, 'banish');
        await d.fx({ type: 'destroy', card: x, style: 'tribute' });
        op[z.area][z.i] = null; d.resetCard(x); x.banishLeave = false;
        d.P(x.owner).banished.push(x); d.log('黑之魔导阵：除外「' + x.def.name + '」');
        d.changed();
      }
    }
    if (!d.over() && d.freeZone(p) >= 0 && active(d, p, salvation) && !byName(d, p, 'partner')) {
      const list = pl.gy.filter((x) => pair(x) && x.id !== c.id);
      const x = await pick(d, p, list, '魔术师救助 · 从墓地请出另一位师徒？', 'revive', true);
      if (x) { mark(d, p, 'partner'); await summon(d, p, x); }
    }
  }
  async function recoverRod(d, p, candidates) {
    const pl = d.P(p), x = candidates.find((c) => pl.gy.includes(c));
    if (!x || byName(d, p, 'recover') || d.over()) return;
    let choices = tributeList(d, p);
    if (d.controllers[p]?.takeTurn) choices = choices.filter((m) => d.atk(m) <= 1000);
    if (!choices.length || !await d.yesNo(p, '解放 1 只魔法师族，回收墓地的魔术师之杖？')) return;
    const chosen = await pick(d, p, choices, '选择解放的魔法师族怪兽', 'tribute');
    if (!chosen) return;
    mark(d, p, 'recover'); await d.kill(chosen, '被解放', 'tribute');
    if (d.removeFrom(pl.gy, x)) { pl.hand.push(x); d.log('魔术师之杖从墓地回到手牌'); }
  }
  // resetCard 同步清理离场标记。在对应的破坏、弹回、代价或连锁结算完成后再触发反噬。
  async function backlash(d) {
    for (const pl of d.players) {
      if (!pl.dmBacklash || d.over()) continue;
      pl.dmBacklash = false;
      const targets = d.allMonsters(pl.idx);
      if (!targets.length) continue;
      d.log('永远之魂离场，破坏己方场上的怪兽');
      const previous = d.dmDestroyer;
      d.dmDestroyer = pl.idx;
      try {
        for (const x of targets) if (!d.over() && d.zoneOf(x)) await d.kill(x, '永远之魂离场破坏');
      } finally { d.dmDestroyer = previous; }
    }
  }
  async function assist(d, x) {
    const p = d.controllerOf(x);
    if (p == null || !x.faceUp || !dark(x)) return;
    const list = [...d.P(p).hand, ...d.faceUpMonsters(p)].filter((y) => y !== x && y.id === apprentice && y.negTurn !== d.turn);
    const chosen = await pick(d, p, list, '送墓幻想见习魔导师，让「' + x.def.name + '」本次战斗攻守上升 2000？', 'revive', true);
    if (chosen) {
      send(d, p, chosen); x.dmAssist = true;
      await d.effectFx(x, '此战斗攻守各上升 2000');
    }
  }
  const installed = new WeakSet();

  const api = { add, configure, install, decks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThemeDark = api;
})(globalThis);
