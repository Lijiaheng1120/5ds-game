(function (root) {
  'use strict';
  const add = [51808422, 13504844, 52352005, 93542102, 92826944, 2204140, 6021033, 5309481];
  const x2 = (id) => [id, id], x3 = (id) => [id, id, id];
  const pot = 'p55144522', bolt = 'p12580477', reborn = 'monster_reborn', ash = 'p14558127', turtle = 'p55063751';
  const fault = 'p51808422', call = 'p13504844', gottoms = 'p52352005', phone = 'p93542102';
  const mezuki = 'p92826944', book = 'p2204140', plague = 'p33420078', kaiser = 'p6021033', hades = 'p5309481';
  const odin = 'p93483212', thor = 'p30604579', vanadis = 'p61777313', guldfaxe = 'p41788781';
  const cerb = 'p82888408', catsith = 'p56399890', chawa = 'p29905795', noz = 'p55277252';
  const decks = {
    xSaber: {
      name: 'X－军刀', ace: gottoms, skill: 'gather_stars',
      plan: '波加特骑士从手牌带出低星军刀。留两只军刀让佛洛托尔登场，复活 3 星调整，同调加特姆士。紧急指令可以再把两只军刀拉回场上。',
      main: [...x3('p5998840'), ...x2('p31383545'), ...x2('p42737833'), ...x2('p78422252'), 'p90508760',
        'p23093604', ...x2(fault), 'p87292536', call, ...x2(pot), reborn, bolt, ash,
        'p7572887', 'p32807846', pot, turtle],
      extra: [gottoms, 'p2203790', 'p84815190', 'p83810690', 'p80108118', 'brionac'],
    },
    morphtronic: {
      name: '变形斗士', ace: 'p2403771', skill: 'gather_stars',
      plan: '显微镜在攻击表示时带出手牌的 4 星变形斗士，同调动力工具龙，检索装备。也可用滑板让收录机绕过怪兽直接攻击两次。',
      main: [...x3('p10591919'), ...x2(phone), ...x2('p57108202'), ...x2('p48381268'), 'p55119278',
        'p92720564', ...x2('p37745919'), 'p44424095', ...x2('p56747793'), 'p79571449', ...x3(pot), reborn, ash, turtle, turtle],
      extra: ['p2403771', 'p2403771', 'brionac', 'goyo', 'p73580471', 'p52687916'],
    },
    zombies: {
      name: '不死族同调', ace: hades, skill: 'gather_stars',
      plan: '用愚蠢埋葬把马头鬼或僵尸带菌者送墓。僵尸主宰者复活带菌者，同调哈迪斯或死亡凯萨龙。对方墓地有怪兽时再发动生者之书。',
      main: [...x3(plague), ...x3('p17259470'), ...x3(mezuki), ...x3('p63665875'), 'p77044671',
        ...x2(book), 'p81439173', ...x2(pot), reborn, bolt, ...x2(ash), 'p79571449', 'p79571449'],
      extra: [hades, kaiser, 'brionac', 'goyo', 'p84815190', 'p8763963'],
    },
    nordic: {
      name: '极星与极神', ace: odin, skill: 'gather_stars',
      plan: '金毛猪带出同伴，力矮人从手牌特召。凡娜迪丝可送墓极星改变自身等级，用 1 只调整与 2 只非调整凑到 10 星，呼唤奥丁或索尔。',
      main: [...x3(vanadis), ...x2(guldfaxe), ...x2('p65626958'), ...x3('p91011603'), ...x2('p40666140'),
        ...x2('p14677495'), 'p14464864', ...x3(pot), reborn, 'double_summon', bolt, ash, turtle, 'p83326048'],
      extra: [odin, thor, 'stardust', 'p34408491', 'p73580471', 'p84815190'],
    },
    fabled: {
      name: '魔轰神', ace: 'p47395382', skill: 'gather_stars',
      plan: '用吉娃或野槌丢弃刻耳柏拉尔使两只怪兽一起登场，丢弃凯西则能拆表侧卡。手牌用尽后同调雷吉翁补牌，再接续展开。',
      main: [...x2(chawa), ...x3(cerb), ...x2(catsith), ...x3(noz), ...x2('p24040093'), 'p97439806',
        'p26704411', 'p60434101', ...x2('p79571449'), ...x2(pot), reborn, bolt, ash, 'p77414722', 'p83326048'],
      extra: ['p47395382', 'p47395382', 'p89194103', 'p9061682', 'brionac', 'p54048462'],
    },
  };
  const trigger = (on, act, options) => ({ t: 'trig', on, acts: [act], opt: true, opt1: true, ...options });
  const action = (historyKey, label) => ({ a: historyKey, historyKey, label });
  const spell = (key, label) => ({ t: 'act', acts: [action(key, label)] });
  const ignition = (key, label) => trigger('ignite', action(key, label), { perCopy: true });
  const saber = { kind: 'monster', arch: 'X-Saber' }, zombie = { kind: 'monster', race: '不死' };
  const fabled = { kind: 'monster', arch: 'Fabled' };
  const hand = { where: 'hand', cost: { discard: 1, f: fabled } };
  function configure(C) {
    const set = (id, text, fx, patch) => Object.assign(C[id], { impl: 'custom', text, short: text, notes: [text], fx }, patch);
    set(fault, '仅可在己方有 2 只以上表侧军刀时从手牌特召。每回合 1 次，可复活 1 只 4 星以下的军刀。',
      [trigger('ignite', { a: 'selfSS' }, { where: 'hand', perCopy: true }),
        trigger('ignite', { a: 'revive', f: { ...saber, lvMax: 4 } }, { perCopy: true })],
      { cannotNormal: true, cannotSpecial: true });
    C.p5998840.onlySynchroArch = 'X-Saber';
    set(gottoms, '调整＋地属性非调整。每回合 1 次，解放 1 只己方军刀，让对方随机丢弃 1 张手牌。',
      [trigger('ignite', { a: 'oppDiscard' }, { cost: { tribute1: true, faceUp: true, allowSelf: true, f: saber }, perCopy: true })],
      { nonTunerAttr: '地' });
    set(call, '己方场上有表侧军刀时，从自己墓地特殊召唤 2 只军刀。', [spell('saberCall', '复活 2 只军刀')]);
    set(phone, '攻击表示时每回合 1 次，掷骰子，翻开卡组顶对应数量的卡，可从中特召 1 只 4 星以下变形斗士，其余洗回卡组。',
      [ignition('celfon', '掷骰并从卡组特召变形斗士')]);
    set(mezuki, '从墓地除外这张卡，特殊召唤自己墓地的 1 只其他不死族主卡组怪兽。',
      [trigger('ignite', { a: 'revive', f: zombie }, { where: 'gy', perCopy: true, cost: { banishSelf: true } })]);
    set('p63665875', '从场上被破坏或作为同调素材送墓时，可从卡组检索 1 只守备力 1200 以下的不死族。造成战斗伤害后对方卡组顶 1 张送墓。',
      [trigger('died', { a: 'search', f: { ...zombie, defMax: 1200 } }, { alsoOn: 'synMat' }),
        trigger('hit', action('goblin', '对方卡组顶 1 张送墓'), { opt: false })]);
    set(book, '复活自己墓地的 1 只不死族主卡组怪兽，再除外对方墓地的 1 只怪兽。', [spell('book', '复活不死族并除外对方墓地怪兽')]);
    const zombieMats = { needTuner: plague, nonTunerRace: '不死' };
    set(kaiser, '僵尸带菌者＋不死族非调整。特召时，可从对方墓地把 1 只不死族主卡组怪兽特殊召唤到己方场上。',
      [trigger('ss', action('kaiser', '夺取对方墓地的不死族'))], zombieMats);
    set(hades, '僵尸带菌者＋不死族非调整。在场时，己方不死族战斗破坏的怪兽不能发动被破坏时的诱发效果。', [], zombieMats);
    set('p14677495', '守备表示变成攻击表示后，可从卡组特召同名以外的极星兽。每回合 1 次。',
      [trigger('nordicFlip', { a: 'deckSS', f: { ids: [guldfaxe, 'p65626958'] } })]);
    set(odin, '凡娜迪丝＋至少 2 只非调整。每回合 1 次，可使自身本回合免受效果破坏。被破坏的回合结束时可除外墓地的凡娜迪丝复活自身并抽 1 张。',
      [ignition('odin', '本回合不会被效果破坏')], { needTuner: vanadis, minNonTuners: 2 });
    set(thor, '古尔法克西或凡娜迪丝＋至少 2 只非调整。每回合 1 次，无效对方表侧怪兽的效果直到回合结束。被破坏的回合结束时可除外墓地的古尔法克西复活自身并造成 800 点伤害。',
      [ignition('thor', '无效对方全部表侧怪兽')], { tunerIds: [guldfaxe, vanadis], minNonTuners: 2 });
    set(chawa, '丢弃 1 只其他魔轰神怪兽，从手牌特殊召唤此卡。', [trigger('ignite', { a: 'selfSS' }, hand)]);
    set(noz, '丢弃 1 只其他魔轰神怪兽，从手牌特殊召唤这张卡。以此法登场后可从手牌再特召 1 只 2 星以下的魔轰神。',
      [trigger('ignite', { a: 'selfSS' }, hand), trigger('ss', { a: 'handSS', f: { ...fabled, lvMax: 2 } })]);
    set(cerb, '因丢弃代价或丢弃效果从手牌送墓时，特殊召唤自身。', [trigger('discarded', { a: 'selfRevive' }, { opt: false })]);
    set(catsith, '因丢弃代价或丢弃效果从手牌送墓时，可破坏对方 1 张表侧卡。',
      [trigger('discarded', { a: 'destroy', what: 'card', faceUp: true, side: 'opp' })]);
    set('p9061682', '魔轰神调整＋非调整。特殊召唤时可抽 2 张，之后丢弃 1 张手牌。同名每回合 1 次。',
      [{ t: 'trig', on: 'ss', acts: [{ a: 'draw', n: 2 }, { a: 'selfDiscard', n: 1 }], oncePerName: true, opt: true }], { tunerArch: 'Fabled' });
  }
  const canRevive = (c) => c.def.kind === 'monster' && !c.def.cannotSpecial && c.def.mtype !== 'synchro';
  const undead = (x) => canRevive(x) && x.def.race === '不死';
  const trooper = (x) => canRevive(x) && x.def.arch === 'X-Saber';
  const isMon = (x) => x.def.kind === 'monster';
  const free = (pl) => pl.monsters.filter((x) => !x).length;
  const eligible = (d, p, c, key) => {
    const pl = d.P(p), q = d.opp(p), op = d.P(q);
    switch (key) {
      case 'saberCall': return free(pl) >= 2 && pl.gy.filter(trooper).length >= 2 && d.faceUpMonsters(p).some((x) => x.def.arch === 'X-Saber');
      case 'celfon': return c.pos === 'atk' && free(pl) > 0 && pl.deck.length > 0;
      case 'book': return free(pl) > 0 && pl.gy.some(undead) && op.gy.some(isMon);
      case 'kaiser': return free(pl) > 0 && op.gy.some(undead);
      case 'goblin': return op.deck.length > 0;
      case 'odin': return d.zoneOf(c) && !c.used.odin;
      case 'thor': return d.faceUpMonsters(q).some((x) => x.negTurn !== d.turn);
      default: return false;
    }
  };
  async function choose(d, p, prompt, candidates, kind, optional = false) {
    if (!candidates.length) return;
    const uid = await d.ask1(p, prompt, candidates.map((x) => ({ label: x.def.name, card: x, value: x.uid })), optional, { kind });
    return candidates.find((x) => x.uid === uid) || (optional ? null : candidates[0]);
  }
  async function summon(d, p, x, area) {
    if (!x || d.over() || d.freeZone(p) < 0 || !d.removeFrom(area, x)) return;
    d.place(p, x, 'atk', 'special');
    d.log(`✨ ${d.P(p).name} 特殊召唤 ${x.def.name}`);
    await d.summonFx(x, 'special');
  }
  async function resolve(d, p, c, key) {
    const pl = d.P(p), q = d.opp(p), op = d.P(q);
    if (!eligible(d, p, c, key)) return;
    switch (key) {
      case 'saberCall': {
        const x = await choose(d, p, '紧急指令 · 第 1 只军刀', pl.gy.filter(trooper), 'revive');
        const y = await choose(d, p, '紧急指令 · 第 2 只军刀', pl.gy.filter((m) => m !== x && trooper(m)), 'revive');
        for (const m of [x, y]) await summon(d, p, m, pl.gy);
        break;
      }
      case 'celfon': {
        const die = 1 + Math.floor(6 * d.rand()), shown = pl.deck.slice(0, die);
        d.log(`🎲 掷出 ${die}，翻开 ${shown.map((x) => x.def.name).join('、')}`);
        const x = await choose(d, p, '选择 1 只变形斗士', shown.filter((m) => m.def.arch === 'Morphtronic' &&
          m.def.kind === 'monster' && m.def.level <= 4), 'revive', true);
        d.shuffle(pl.deck);
        await summon(d, p, x, pl.deck);
        break;
      }
      case 'book': {
        const x = await choose(d, p, '生者之书 · 复活不死族', pl.gy.filter(undead), 'revive');
        const y = await choose(d, p, '生者之书 · 除外对方墓地怪兽', op.gy.filter(isMon), 'removal');
        if (d.removeFrom(op.gy, y)) { op.banished.push(y); d.log(`${y.def.name} 从墓地除外`); }
        await summon(d, p, x, pl.gy);
        break;
      }
      case 'kaiser': await summon(d, p, await choose(d, p, '从对方墓地特召不死族', op.gy.filter(undead), 'revive'), op.gy); break;
      case 'goblin': d.toGY(op.deck.shift(), '从卡组顶送墓'); break;
      case 'odin': c.used.odin = true; break;
      case 'thor': for (const m of d.faceUpMonsters(q)) m.negTurn = d.turn; break;
    }
  }
  const fabledDrop = (c) => c.id === cerb || c.id === catsith;
  const recordDiscard = (d, list) => {
    for (const x of list) if (d.P(x.owner).gy.includes(x)) (d.fabledDiscards ||= new Set()).add(x);
  };
  function install(Duel) {
    const D = Duel.prototype;
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map((k) => [k, D[k]]));
    D.gActsText = function (acts) {
      return acts?.[0]?.historyKey ? acts[0].label : base.gActsText.call(this, acts);
    };
    D.gCanActs = function (p, acts, c, ctx) {
      if (c?.id === fault && acts[0]?.a === 'selfSS' && this.faceUpMonsters(p).filter((x) => x.def.arch === 'X-Saber').length < 2) return false;
      if (c?.id === mezuki && !this.P(p).gy.some((x) => x !== c && undead(x))) return false;
      if (c?.id === noz && acts[0]?.a === 'handSS' && !c.used.fromHand) return false;
      const key = acts?.[0]?.historyKey;
      return key ? !!eligible(this, p, c, key) : base.gCanActs.call(this, p, acts, c, ctx);
    };
    D.gPayCost = async function (p, cost, c) {
      if (!cost?.discard) return base.gPayCost.call(this, p, cost, c);
      const hand = this.P(p).hand.filter(fabledDrop);
      const paid = await base.gPayCost.call(this, p, cost, c);
      if (paid) recordDiscard(this, hand);
      return paid;
    };
    D.chainRun = async function (link) {
      const result = await base.chainRun.call(this, link);
      // 丢弃引发的效果在整条连锁结算后另开连锁，避免抢占原效果的召唤位置。
      if (this.fabledDiscards?.size && !this.chainBuild && !this.resolvingChain) {
        const pending = this.fabledDiscards;
        this.fabledDiscards = null;
        for (const x of pending) if (this.P(x.owner).gy.includes(x)) await this.gTrig(x, 'discarded');
      }
      return result;
    };
    D.gDoActs = async function (p, acts, c, ctx) {
      const key = acts?.[0]?.historyKey;
      if (key) return resolve(this, p, c, key);
      if (c?.id === noz && acts[0]?.a === 'selfSS') c.used.fromHand = true;
      if (!acts?.some((a) => ['selfDiscard', 'oppDiscard'].includes(a.a) || ['dealings', 'gateDraw'].includes(a.gx)))
        return base.gDoActs.call(this, p, acts, c, ctx);
      const hand = this.players.flatMap((pl) => pl.hand.filter(fabledDrop));
      const result = await base.gDoActs.call(this, p, acts, c, ctx);
      recordDiscard(this, hand);
      return result;
    };
    D.resolveBattle = async function (p, a, t, res) {
      const previous = this.hadesBlock;
      const active = (s, m) => m.def.race === '不死' && this.faceUpMonsters(s).some((x) => x.id === hades && x.negTurn !== this.turn);
      this.hadesBlock = [active(p, a) ? t.uid : null, active(this.opp(p), t) ? a.uid : null];
      try { return await base.resolveBattle.call(this, p, a, t, res); }
      finally { this.hadesBlock = previous; }
    };
    D.gTrig = async function (c, on, ctx) {
      if ((on === 'battleDied' || (on === 'died' && ctx?.battle)) && this.hadesBlock?.includes(c.uid)) return false;
      return base.gTrig.call(this, c, on, ctx);
    };
    D.changePosition = async function (p, uid) {
      const result = await base.changePosition.call(this, p, uid);
      const x = this.faceUpMonsters(p).find((m) => m.uid === uid);
      if (result.ok && x?.id === 'p14677495' && x.pos === 'atk') await this.gTrig(x, 'nordicFlip');
      return result;
    };
    D.effectImmune = function (c) { return !!c.used?.odin || base.effectImmune.call(this, c); };
    D.kill = async function (c, why, style) {
      const god = (c?.id === odin || c?.id === thor) && c.faceUp && this.zoneOf(c) && style !== 'tribute' && !/解放/.test(why);
      const result = await base.kill.call(this, c, why, style);
      if (god && this.P(c.owner).gy.includes(c)) c.used.godReturn = true;
      return result;
    };
    D.gWindow = async function (q, ctx) {
      const result = await base.gWindow.call(this, q, ctx);
      if (ctx.event !== 'end' || this.over()) return result;
      for (const pl of this.players) for (const god of pl.gy.filter((x) => x.used.godReturn)) {
        const tuner = pl.gy.find((x) => x.id === (god.id === odin ? vanadis : guldfaxe));
        if (!tuner || !free(pl) || !pl.gy.includes(god) || this.over()) continue;
        if (!await this.yesNo(pl.idx, `除外${tuner.def.name}复活${god.def.name}？`, { kind: 'yesno' })) continue;
        this.removeFrom(pl.gy, tuner); pl.banished.push(tuner);
        delete god.used.godReturn;
        await summon(this, pl.idx, god, pl.gy);
        if (this.over()) break;
        if (god.id === odin) this.draw(pl.idx, 1);
        else await this.hurt(this.opp(pl.idx), 800, god.def.name);
      }
      return result;
    };
  }
  const api = { add, decks, configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThemeHistory = api;
})(this);
