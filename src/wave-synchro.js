(function (root) {
  'use strict';
  // 只补卡池的空白条目。素材首行保留数据中的原文，规则说明与本模块的结算范围对应。
  const rules = {
    p15240238: ['clausolas', '每回合 1 次，使对方 1 只表侧怪兽的攻击力变成 0，效果无效，直到回合结束。'],
    p52639377: ['balmung', '被效果破坏送墓时，可从自己墓地特殊召唤此卡以外的 1 只 4 星以下怪兽。'],
    p45298492: ['scarred', '其他表侧战士族怪兽不能成为对方的攻击对象。每回合首次战斗破坏时免于破坏。', { fx: [{ t: 'battleShield1' }] }],
    p47395382: ['ragin', '同调召唤时，可抽卡直到自己有 2 张手牌。', { tunerArch: 'Fabled' }],
    p65961683: ['velphito', '攻守变成全部同调素材的原本攻击力之和。攻击里侧守备怪兽时，可在伤害计算前破坏它。', { nonTunerRace: '恐龙' }],
    p76359406: ['ametrix', '同调召唤时，可将对方特殊召唤的表侧怪兽全部转为守备。同调出场的此卡被破坏送墓时，可复活 1 只非同调的水晶机巧怪兽。'],
    p90953320: ['librarian', '此卡在场时，双方每次同调召唤其他怪兽，若此卡仍表侧存在，自己抽 1 张。'],
    p19974580: ['iron', '可除外自己墓地所有链条怪兽，每只使此卡本回合攻击力上升 200。造成战斗伤害时，对方卡组顶 3 张送墓。'],
    p32995007: ['sirius', '在场上被破坏送墓时，对方 1 只表侧怪兽的攻击力下降 2400。'],
    p46132282: ['inzektron', '同调召唤的回合，此卡不被战斗或效果破坏，自己受到的伤害变为 0。'],
    p53714009: ['uruquizas', '攻击守备怪兽时造成贯通伤害。每次造成战斗伤害，攻击力上升 300。', { pierce: true }],
    p53981499: ['mighty', '战斗破坏对方怪兽时，给予对方其原本攻击力一半的伤害。'],
    p64880894: ['charge', '同调召唤时可抽 1 张，同名卡每回合 1 次。可对特殊召唤的对方怪兽各攻击 1 次。'],
    p97792247: ['assault', '同调召唤时若自己没有其他怪兽，可复活自己墓地 1 只废品怪兽。同名卡每回合 1 次。攻击守备怪兽时造成贯通伤害。', { pierce: true }],
    p16051717: ['raikiri', '以黑羽怪兽为素材同调召唤后视为调整。每回合 1 次，可破坏至多等于自己场上其他黑羽怪兽数量的对方卡片。'],
    p23338098: ['chidori', '以黑羽怪兽为素材同调召唤后视为调整。自己墓地每只黑羽怪兽令此卡攻击力上升 300。被破坏送墓时可复活不同名的鸟兽族同调怪兽。'],
    p32646477: ['strike', '同名卡每回合 1 次，主要阶段可解放自己 1 只怪兽，给予对方其等级 × 200 伤害。'],
    p45815891: ['scrap', '无怪兽效果。'],
    p59771339: ['berserker', '可除外自己墓地 1 只废品怪兽，使对方 1 只表侧怪兽的攻击力下降其攻击力数值。攻击守备怪兽时，伤害计算前破坏它。', { needTuner: 'junk_synchron' }],
    p80032567: ['giganoto', '自己墓地每只朱罗纪怪兽使己方全部表侧朱罗纪怪兽攻击力上升 200。', { nonTunerRace: '恐龙' }],
    p87259077: ['lightning', '战斗破坏对方怪兽并送墓时，给予对方其手牌数 × 300 伤害。'],
    p19204398: ['gazer', '对方墓地每只光属性怪兽使此卡攻击力上升 200。'],
    p39765958: ['hot', '每回合 1 次，主要阶段可破坏此卡以外全部表侧攻击怪兽。发动后本回合只有此卡能攻击。'],
    p74860293: ['junk', '同调召唤时，可破坏场上至多等于本次非调整素材数量的卡。', { needTuner: 'junk_synchron' }],
    p16527176: ['leodrake', '无怪兽效果。', { tunerAttr: '地', nonTunerAttr: '地' }],
    p52687916: ['trishula', '同调召唤时，可从对方手牌、场上、墓地各除外至多 1 张。手牌随机选取。', { minNonTuners: 2 }],
    p63422098: ['castle', '每只非调整同调素材使此卡攻击力和守备力上升 200。'],
    p66698383: ['vermillion', '每回合 1 次，除外自己手牌、墓地或场上表侧的 1 只调整，破坏场上 1 张卡。同调出场后被效果破坏送墓时，可取回 1 只除外的调整。'],
    p69461394: ['marshal', '仅能同调召唤。攻击里侧守备怪兽并将其战斗破坏送墓时，抽 1 张。', { minNonTuners: 2, cannotSpecial: true }],
    p2203790: ['hyunlei', '同调召唤时，可破坏场上至多 3 张魔法或陷阱。', { nonTunerArch: 'X-Saber' }],
    p80108118: ['urbellum', '造成战斗伤害时，若对方有至少 4 张手牌，将其中随机 1 张放回对方卡组顶。'],
    p75991898: ['laval', '将自己墓地 2 只熔岩怪兽洗回卡组，使对方场上 1 张卡回到手牌。', { nonTunerAttr: '火' }],
    p88643579: ['darkEnd', '每回合 1 次，攻守各下降 500，将对方场上 1 只怪兽送墓。', { nonTunerAttr: '暗' }],
    p9348522: ['cloudcastle', '同调召唤时可复活自己墓地 1 只 9 星怪兽。此卡在场时，双方 8 星以下怪兽在被通常或特殊召唤的回合不能攻击。'],
    p28240337: ['zombie', '双方场上表侧及墓地每只不死族怪兽使此卡攻守上升 100。其他不死族怪兽被战斗破坏时，可复活任一墓地 1 只不死族怪兽。同名卡每回合 1 次。'],
    p30757396: ['mefist', '对方准备阶段，可按对方场上的卡片数 × 300 给予伤害。对方每次盖放魔法或陷阱时，给予 300 伤害。'],
    p60992105: ['darkrage', '每回合 1 次，自己受到伤害时可将卡组顶至多 5 张送墓。若其中有怪兽，此卡攻击力上升 400。'],
    p8763963: ['beelzeus', '不被战斗或效果破坏，己方其他怪兽不能攻击。每回合 1 次，使对方 1 只表侧怪兽攻击力变成 0，回复其原本攻击力的 LP。此卡本回合造成的战斗伤害减半。',
      { tunerAttr: '暗', minNonTuners: 2, fx: [{ t: 'noBattleDestroy' }, { t: 'effImmune' }] }],
    p15028680: ['psy', '与对方怪兽战斗后，若双方仍在场，可将这 2 只怪兽除外。'],
    p80666118: ['scarlight', '在场上和墓地也视为红莲魔龙。每回合 1 次，破坏此卡以外攻击力不高于此卡的全部表侧特殊召唤效果怪兽，每破坏 1 只给予对方 500 伤害。'],
  };
  function configure(C) {
    for (const [id, [code, desc, props]] of Object.entries(rules)) {
      const c = C[id];
      if (c?.mtype !== 'synchro' || !['none', 'partial'].includes(c.impl)) continue;
      const text = c.official.split('\n')[0] + '\n' + desc;
      Object.assign(c, { synRule: code, impl: 'custom', fx: [], notes: [], short: desc, text }, props);
    }
  }
  const rule = (c) => c?.def.synRule;
  const enabled = (d, c) => !!c?.faceUp && c.negTurn !== d.turn && !!d.zoneOf(c);
  const face = (d, p, code) => d.faceUpMonsters(p).filter((c) => rule(c) === code && c.negTurn !== d.turn);
  const mon = (c) => c.def.kind === 'monster';
  const special = (c) => ['special', 'synchro', 'fusion', 'ritual', 'xyz'].includes(c.summonKind);
  const is = (series) => (c) => mon(c) && (c.def.arch === series || c.def.en?.includes(series));
  const wing = is('Blackwing'), junk = is('Junk'), dino = is('Jurrac'), lava = is('Laval'), iron = is('Iron Chain');
  const zombie = (c) => mon(c) && c.def.race === '不死';
  const field = (d, p) => d.allMonsters(p).concat(d.P(p).st.filter(Boolean));
  const all = (d, p) => field(d, d.opp(p)).concat(field(d, p));
  const active = (d, c, code) => rule(c) === code && enabled(d, c);
  const attackMode = (d, p, c) => all(d, p).filter((x) => x !== c && mon(x) && x.faceUp && x.pos === 'atk');
  const scarlight = (d, p, c) => all(d, p).filter((x) => x !== c && x.faceUp && mon(x) && special(x) &&
    x.def.mtype !== 'normal' && !['scrap', 'leodrake'].includes(rule(x)) && d.atk(x) <= d.atk(c));
  function options(d, p, cards) {
    return cards.map((c) => {
      const z = d.zoneOf(c), hidden = z && z.p !== p && !c.faceUp;
      const slot = z ? (z.p === p ? '己方' : '对方') + (z.area === 'st' ? '魔陷' : '怪兽') + (z.i + 1) + ' · ' : '';
      return { label: slot + (hidden ? '里侧卡' : c.def.name), card: hidden ? undefined : c, value: c.uid };
    });
  }
  async function pick(d, p, title, cards, kind = 'removal', optional = false) {
    if (!cards.length || d.over()) return null;
    const id = await d.ask1(p, title, options(d, p, cards), optional, { kind });
    return cards.find((x) => x.uid === id) || null;
  }
  async function several(d, p, title, cards, limit, exact = false) {
    if (!cards.length || d.over()) return [];
    const max = Math.min(limit, cards.length);
    const ids = await d.choose(p, { kind: exact ? 'discardN' : 'bounce', prompt: title, min: exact ? max : 1,
      max, options: options(d, p, cards) });
    return cards.filter((x) => ids.includes(x.uid)).slice(0, max);
  }
  // 区域转移以实例为单位，额外怪兽回手或洗回卡组时送回额外卡组。
  function transfer(d, c, dest) {
    if (!c) return false;
    const z = d.zoneOf(c), pl = d.P(c.owner);
    if (z) d.P(z.p)[z.area][z.i] = null;
    else if (![pl.gy, pl.hand, pl.banished].some((list) => d.removeFrom(list, c))) return false;
    d.resetCard(c);
    if ((dest === 'hand' || dest === 'deck') && c.def.mtype === 'synchro') { dest = 'extra'; c.faceUp = true; }
    pl[dest].push(c);
    d.log(c.def.name + ({ banished: ' 被除外', hand: ' 加入手牌', deck: ' 回到卡组', extra: ' 回到额外卡组' })[dest]);
    return true;
  }
  async function destroy(d, p, c, targets) {
    const cards = targets.filter((x) => d.zoneOf(x));
    if (!cards.length || await d.destroyNegated(p, c.def.name, c, cards.filter((x) => d.controllerOf(x) !== p).length)) return 0;
    let n = 0;
    for (const x of cards) if (!d.over() && d.zoneOf(x)) {
      await d.kill(x, '被「' + c.def.name + '」破坏');
      if (!d.zoneOf(x)) n++;
    }
    return n;
  }
  const available = (xs) => xs.filter((x) => mon(x) && !x.def.cannotSpecial);
  async function revive(d, p, c, cards, once) {
    if (d.freeZone(p) < 0 || (once && d.P(p)[once] === d.turn)) return;
    const t = await pick(d, p, c.def.name + ' · 选择复活的怪兽', available(cards), 'revive', true);
    if (!t) return;
    if (once) d.P(p)[once] = d.turn;
    await effect(d, p, c, '复活墓地怪兽', async () => {
      if (d.freeZone(p) < 0 || !d.removeFrom(d.P(t.owner).gy, t)) return;
      d.place(p, t, 'atk', 'special');
      d.log(c.def.name + ' 从墓地特殊召唤 ' + t.def.name);
      await d.summonFx(t, 'special');
    });
  }
  function draw(d, p, c, n = 1) {
    if (n > 0 && d.draw(p, n)) d.log(c.def.name + ' · ' + d.P(p).name + ' 抽 ' + n + ' 张卡');
  }
  function mill(d, p, n) {
    const pl = d.P(p), cards = pl.deck.splice(0, n);
    pl.gy.push(...cards);
    if (cards.length) d.log(pl.name + ' 从卡组顶送墓 ' + cards.map((c) => c.def.name).join('、'));
    return cards.some(mon);
  }
  async function effect(d, p, c, text, resolve) {
    if (d.over()) return;
    const run = async () => {
      await d.effectFx(c, text);
      await resolve();
    };
    d.log('✦ ' + c.def.name + ' · ' + text);
    if (d.chainBuild || d.resolvingChain) await run();
    else await d.chainRun({ card: c, name: c.def.name, p, kind: 'monster', acts: [], resolve: run });
  }
  function install(Duel) {
    const D = Duel.prototype;
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map((k) => [k, D[k]]));
    // 同调成功。已在场的图书馆员只响应其他同调怪兽，不响应自身。
    D.gTrig = async function (c, on, ctx) {
      const result = await base.gTrig.call(this, c, on, ctx);
      if (on !== 'synchro' || this.over()) return result;
      const p = this.controllerOf(c) ?? c.owner, o = this.opp(p);
      const pl = this.P(p), op = this.P(o), mats = ctx?.materials || [];
      const source = (text, fn) => effect(this, p, c, text, fn);
      const opt = (text) => this.yesNo(p, c.def.name + ' · ' + text + '？');
      const non = Math.max(0, mats.length - 1);
      if (enabled(this, c)) switch (rule(c)) {
        case 'raikiri': case 'chidori':
          if (mats.some(wing)) {
            c.synOriginal = c.def;
            c.def = { ...c.def, tuner: true };
            this.log(c.def.name + ' 作为调整使用');
          }
          break;
        case 'castle': c.atkMod += 200 * non; c.defMod += 200 * non; break;
        case 'velphito': {
          const n = mats.reduce((sum, m) => sum + m.def.atk, 0);
          c.atkMod += n; c.defMod += n; break;
        }
        case 'inzektron':
          await source('本回合免受破坏和伤害', () => { c.used.inzektron = true; pl.inzektronTurn = this.turn; });
          break;
        case 'ragin':
          if (pl.hand.length < 2 && await opt('将手牌补至 2 张')) await source('补充手牌', () => draw(this, p, c, 2 - pl.hand.length));
          break;
        case 'charge':
          if (pl.chargeTurn !== this.turn && await opt('抽 1 张卡')) {
            pl.chargeTurn = this.turn;
            await source('抽 1 张卡', () => draw(this, p, c));
          }
          break;
        case 'assault':
          if (this.allMonsters(p).length === 1) await revive(this, p, c, pl.gy.filter(junk), 'assaultTurn');
          break;
        case 'cloudcastle':
          await revive(this, p, c, pl.gy.filter((x) => x.def.level === 9));
          break;
        case 'ametrix': {
          const targets = () => this.faceUpMonsters(o).filter(special);
          if (targets().some((x) => x.pos === 'atk') && await opt('特殊召唤的对方怪兽转为守备')) {
            await source('特殊召唤的对方怪兽转为守备', () => { for (const x of targets()) x.pos = 'def'; });
          }
          break;
        }
        case 'junk': case 'hyunlei': {
          const hyunlei = rule(c) === 'hyunlei';
          const list = all(this, p).filter((x) => !hyunlei || !mon(x));
          const max = Math.min(hyunlei ? 3 : non, list.length);
          if (!max || !await opt('破坏至多 ' + max + ' 张卡')) break;
          const targets = await several(this, p, '选择要破坏的卡', list, max);
          if (targets.length) await source('破坏选中的卡', () => destroy(this, p, c, targets));
          break;
        }
        case 'trishula':
          if ((op.hand.length || field(this, o).length || op.gy.length) && await opt('从对方三个区域各除外至多 1 张')) {
            await source('冰结界的除外效果', async () => {
              if (op.hand.length && await opt('随机除外对方 1 张手牌')) transfer(this, op.hand[Math.floor(this.rand() * op.hand.length)], 'banished');
              transfer(this, await pick(this, p, '除外对方场上的卡', field(this, o), 'removal', true), 'banished');
              transfer(this, await pick(this, p, '除外对方墓地的卡', op.gy, 'removal', true), 'banished');
            });
          }
          break;
      }
      for (const side of [p, o]) for (const m of face(this, side, 'librarian')) {
        if (m !== c && !this.over()) await effect(this, side, m, '其他怪兽同调召唤', () => {
          if (enabled(this, m)) draw(this, side, m);
        });
      }
      return result;
    };
    D.resetCard = function (c) {
      if (c.synOriginal) { c.def = c.synOriginal; delete c.synOriginal; }
      delete c.synZero;
      base.resetCard.call(this, c);
    };
    // 保存破坏前的出场方式，区分战斗、效果和解放。忽略已被代替破坏或离场除外的卡。
    D.kill = async function (c, why, style) {
      const before = this.zoneOf(c), summoned = c?.summonKind === 'synchro';
      const r = await base.kill.call(this, c, why, style);
      if (!before || !mon(c) || this.over() || style === 'tribute' || /解放/.test(why) || !this.P(c.owner).gy.includes(c)) return r;
      const p = c.owner, pl = this.P(p), o = this.opp(p);
      const battle = /战斗|同归于尽/.test(why);
      switch (rule(c)) {
        case 'balmung': if (!battle) await revive(this, p, c, pl.gy.filter((x) => x !== c && x.def.level > 0 && x.def.level <= 4)); break;
        case 'ametrix': if (summoned) await revive(this, p, c, pl.gy.filter((x) => x.def.mtype !== 'synchro' && is('Crystron')(x))); break;
        case 'chidori': await revive(this, p, c, pl.gy.filter((x) => x.def.mtype === 'synchro' && x.def.race === '鸟兽' && x.id !== c.id)); break;
        case 'vermillion':
          if (summoned && !battle) transfer(this, await pick(this, p, '取回除外的调整', pl.banished.filter((x) => x.def.tuner), 'search', true), 'hand');
          break;
        case 'sirius': {
          const t = await pick(this, p, '苍狼星 · 选择攻击力下降的怪兽', this.faceUpMonsters(o));
          if (t) await effect(this, p, c, '攻击力下降 2400', () => { if (this.zoneOf(t)) t.atkMod -= 2400; });
          break;
        }
      }
      if (battle && zombie(c)) for (const side of this.players) {
        const z = face(this, side.idx, 'zombie').find((x) => x !== c);
        if (!z || side.zombieTurn === this.turn || this.freeZone(side.idx) < 0) continue;
        const candidates = this.players.flatMap((s) => s.gy.filter(zombie));
        await revive(this, side.idx, z, candidates, 'zombieTurn');
      }
      return r;
    };
    // 起动效果。先验证行动，再确定对象和支付代价，最后交给现有连锁系统结算。
    const labels = {
      clausolas: '攻击力归零并无效', strike: '解放怪兽造成伤害', beelzeus: '吸收攻击力',
      raikiri: '破坏对方场上的卡', iron: '除外墓地的链条怪兽', berserker: '除外废品降低攻击力',
      hot: '破坏其他攻击表示怪兽', vermillion: '除外调整并破坏卡片', laval: '洗回熔岩使卡回手',
      darkEnd: '攻守下降并送墓', scarlight: '破坏特殊召唤的效果怪兽',
    };
    const tuners = (d, p) => d.P(p).gy.concat(d.P(p).hand, d.faceUpMonsters(p)).filter((x) => x.def.tuner || x.tunerTurn === d.turn);
    const allies = (d, p, c) => d.faceUpMonsters(p).filter((x) => x !== c && wing(x)).length;
    function legal(d, p, c) {
      const pl = d.P(p), o = d.opp(p);
      if (c.used.synIgnition || c.negTurn === d.turn) return false;
      switch (rule(c)) {
        case 'clausolas': case 'beelzeus': return d.faceUpMonsters(o).length > 0;
        case 'strike': return pl.strikeTurn !== d.turn;
        case 'iron': return pl.gy.some(iron);
        case 'raikiri': return allies(d, p, c) > 0 && field(d, o).length > 0;
        case 'berserker': return pl.gy.some(junk) && d.faceUpMonsters(o).length > 0;
        case 'hot': return attackMode(d, p, c).length > 0;
        case 'scarlight': return scarlight(d, p, c).length > 0;
        case 'vermillion': return tuners(d, p).length > 0;
        case 'laval': return pl.gy.filter(lava).length >= 2 && field(d, o).length > 0;
        case 'darkEnd': return d.atk(c) >= 500 && d.defv(c) >= 500 && d.allMonsters(o).length > 0;
        default: return false;
      }
    }
    D.gIgnitions = function (p) {
      const list = base.gIgnitions.call(this, p);
      if (this.phase !== 'main' || this.current !== p || this.over()) return list;
      for (const card of this.faceUpMonsters(p)) if (labels[rule(card)] && legal(this, p, card)) {
        list.push({ card, key: 'g:synchro', label: labels[rule(card)], desc: card.def.short });
      }
      return list;
    };
    D.gIgnite = async function (p, c, key) {
      if (key !== 'g:synchro') return base.gIgnite.call(this, p, c, key);
      const invalid = { ok: false, err: '没有有效对象或无法支付代价' };
      if (!enabled(this, c) || this.controllerOf(c) !== p || !legal(this, p, c)) return invalid;
      const code = rule(c), pl = this.P(p), o = this.opp(p);
      let n = 0, target, targets;
      const select = (cards) => pick(this, p, c.def.name + ' · 选择对象', cards);
      switch (code) {
        case 'strike': {
          const tribute = await pick(this, p, '选择解放的怪兽', this.allMonsters(p), 'tribute');
          if (!tribute) return invalid;
          n = this.level(tribute) * 200;
          pl.strikeTurn = this.turn;
          await this.kill(tribute, '被解放', 'tribute');
          break;
        }
        case 'raikiri':
          targets = await several(this, p, '雷切 · 选择破坏的卡', field(this, o), allies(this, p, c));
          if (!targets.length) return invalid;
          break;
        case 'iron':
          for (const x of pl.gy.filter(iron)) if (transfer(this, x, 'banished')) n += 200;
          break;
        case 'berserker': {
          const cost = await pick(this, p, '选择除外的废品怪兽', pl.gy.filter(junk), 'discard');
          if (!transfer(this, cost, 'banished')) return invalid;
          n = cost.def.atk;
          target = await select(this.faceUpMonsters(o));
          break;
        }
        case 'vermillion':
          if (!transfer(this, await pick(this, p, '选择除外的调整', tuners(this, p), 'discard'), 'banished')) return invalid;
          target = await select(all(this, p));
          break;
        case 'laval': {
          const selected = await several(this, p, '选择洗回卡组的 2 只熔岩怪兽', pl.gy.filter(lava), 2, true);
          if (selected.length !== 2) return invalid;
          for (const x of selected) transfer(this, x, 'deck');
          this.shuffle(pl.deck);
          target = await select(field(this, o));
          break;
        }
        case 'darkEnd': target = await select(this.allMonsters(o)); break;
        case 'clausolas': case 'beelzeus': target = await select(this.faceUpMonsters(o)); break;
        case 'hot': pl.hotTurn = this.turn; pl.hotUid = c.uid; break;
      }
      if (!['iron', 'berserker', 'laval', 'strike'].includes(code)) c.used.synIgnition = true;
      await effect(this, p, c, labels[code], async () => {
        if (target && !this.zoneOf(target)) return;
        switch (code) {
          case 'strike': await this.hurt(o, n, c.def.name); break;
          case 'clausolas':
            if (target?.faceUp) { target.negTurn = this.turn; target.used.synZero = true; }
            break;
          case 'beelzeus':
            if (target?.faceUp) {
              target.synZero = true; pl.lp += target.def.atk; c.used.synHalf = true;
              this.log(pl.name + ' 回复 ' + target.def.atk + ' LP');
              await this.fx({ type: 'heal', p, n: target.def.atk });
            }
            break;
          case 'raikiri': await destroy(this, p, c, targets); break;
          case 'iron': if (this.zoneOf(c)) c.tempAtk += n; break;
          case 'berserker': if (target?.faceUp) target.atkMod -= n; break;
          case 'vermillion': if (target) await destroy(this, p, c, [target]); break;
          case 'laval': if (target) await this.gBounce(target); break;
          case 'hot': await destroy(this, p, c, attackMode(this, p, c)); break;
          case 'scarlight': {
            const total = await destroy(this, p, c, scarlight(this, p, c));
            if (total) await this.hurt(o, 500 * total, c.def.name);
            break;
          }
          case 'darkEnd':
            if (target && enabled(this, c) && this.atk(c) >= 500 && this.defv(c) >= 500) {
              c.atkMod -= 500; c.defMod -= 500;
              this.toGY(target, '由暗黑终结龙送墓');
            }
            break;
        }
      });
      this.changed();
      return { ok: true };
    };

    D.gAtkBonus = function (c, stat) {
      let n = base.gAtkBonus.call(this, c, stat);
      if (!c.faceUp) return n;
      const p = this.controllerOf(c);
      if (p == null || c.zeroTurn === this.turn) return n;
      if (stat === 'atk' && dino(c)) n += 200 * this.P(p).gy.filter(dino).length * face(this, p, 'giganoto').length;
      if (c.negTurn === this.turn) return n;
      if (rule(c) === 'zombie') for (const pl of this.players) n += 100 * pl.gy.concat(this.faceUpMonsters(pl.idx)).filter(zombie).length;
      if (stat === 'atk' && rule(c) === 'chidori') n += 300 * this.P(p).gy.filter(wing).length;
      if (stat === 'atk' && rule(c) === 'gazer') n += 200 * this.P(this.opp(p)).gy.filter((x) => mon(x) && x.def.attr === '光').length;
      return n;
    };
    D.atk = function (c, ctx) {
      if (c.synZero || c.used?.synZero) return 0;
      return base.atk.call(this, c, ctx);
    };
    D.gMatch = function (c, f) {
      if (rule(c) === 'scarlight' && (this.zoneOf(c) || this.P(c.owner)?.gy.includes(c)) &&
          ['红莲魔龙', 'Red Dragon Archfiend'].includes(f?.arch)) return base.gMatch.call(this, c, { ...f, arch: undefined });
      return base.gMatch.call(this, c, f);
    };
    D.effectImmune = function (c) {
      return !!c.used?.inzektron || base.effectImmune.call(this, c);
    };
    D.battleIndestructible = function (c, vs) {
      return !!c.used?.inzektron || base.battleIndestructible.call(this, c, vs);
    };
    // 记录已经宣言攻击的对象。只有从第一击起都以特召怪兽为对象，才可继续攻击。
    D.canAttack = function (p, c) {
      if (!c) return false;
      if ((this.P(p).hotTurn === this.turn && this.P(p).hotUid !== c.uid) ||
          face(this, p, 'beelzeus').some((m) => m !== c)) return false;
      if (c.summonTurn === this.turn && this.level(c) > 0 && this.level(c) <= 8 && this.players.some((s) => face(this, s.idx, 'cloudcastle').length)) return false;
      if (!active(this, c, 'charge') || !c.attacks || !c.used.charge) return base.canAttack.call(this, p, c);
      if (!this.faceUpMonsters(this.opp(p)).some((t) => special(t) && !c.used['hit' + t.uid])) return false;
      const n = c.attacks;
      c.attacks = 0;
      try { return base.canAttack.call(this, p, c); }
      finally { c.attacks = n; }
    };
    D.attackTargets = function (p, c) {
      const targets = base.attackTargets.call(this, p, c);
      if (!targets.length) return targets;
      const o = this.opp(p), defenders = this.allMonsters(o), guards = face(this, o, 'scarred');
      return targets.filter((uid) => {
        const t = defenders.find((m) => m.uid === uid);
        if (t?.faceUp && t.def.race === '战士' && guards.some((m) => m !== t)) return false;
        return !(active(this, c, 'charge') && c.attacks) || !!(t?.faceUp && special(t) && !c.used['hit' + uid]);
      });
    };
    D.attack = async function (p, uid, targetUid) {
      const a = this.allMonsters(p).find((x) => x.uid === uid);
      const t = this.allMonsters(this.opp(p)).find((x) => x.uid === targetUid);
      const charge = active(this, a, 'charge') && t?.faceUp && special(t);
      if (a?.used.synHalf) this.synHalfTo = this.opp(p);
      if (t?.used.synHalf) this.synHalfTo = p;
      try {
        const result = await base.attack.call(this, p, uid, targetUid);
        if (result.ok && charge && this.zoneOf(a)) { a.used.charge = true; a.used['hit' + targetUid] = true; }
        return result;
      } finally { this.synHalfTo = null; }
    };
    D.resolveBattle = async function (p, a, t, res) {
      const hidden = !t.faceUp && t.pos === 'def';
      if ((active(this, a, 'berserker') && t.pos === 'def') ||
          (active(this, a, 'velphito') && hidden && await this.yesNo(p, '迅足龙 · 破坏里侧守备怪兽？'))) {
        await effect(this, p, a, '伤害计算前破坏守备怪兽', () => destroy(this, p, a, [t]));
        if (!this.zoneOf(t) || !this.zoneOf(a) || this.over()) return;
      }
      if (hidden && active(this, a, 'marshal')) a.used.marshal = t.uid;
      try { return await base.resolveBattle.call(this, p, a, t, res); }
      finally { if (a.used.marshal) delete a.used.marshal; }
    };
    D.gAfterBattle = async function (p, a, t, info) {
      await base.gAfterBattle.call(this, p, a, t, info);
      if (this.over()) return;
      const o = this.opp(p);
      for (const [source, foe, damage] of [[a, o, info.dealt], [t, p, info.counter]]) {
        if (!(damage > 0) || !enabled(this, source)) continue;
        const op = this.P(foe);
        if (rule(source) === 'iron') mill(this, foe, 3);
        if (rule(source) === 'uruquizas') { source.atkMod += 300; this.log(source.def.name + ' 攻击力上升 300'); }
        if (rule(source) === 'urbellum' && op.hand.length >= 4) {
          op.deck.unshift(op.hand.splice(Math.floor(this.rand() * op.hand.length), 1)[0]);
          this.log(source.def.name + ' · 对方随机 1 张手牌回到卡组顶');
        }
      }
      if (!t) return;
      if (info.tDestroyed && a.used.marshal === t.uid && enabled(this, a)) draw(this, p, a);
      for (const [c, x, who, killed] of [[a, t, p, info.tDestroyed], [t, a, o, info.aDestroyed]]) {
        if (!enabled(this, c) || this.over()) continue;
        const foe = this.opp(who);
        if (killed && rule(c) === 'mighty') await this.hurt(foe, Math.floor(x.def.atk / 2), c.def.name);
        if (killed && rule(c) === 'lightning') await this.hurt(foe, this.P(foe).hand.length * 300, c.def.name);
        if (rule(c) === 'psy' && this.zoneOf(x) && await this.yesNo(who, '贝希摩斯 · 除外双方战斗怪兽？')) {
          await effect(this, who, c, '双方战斗怪兽除外', () => {
            if (this.zoneOf(c) && this.zoneOf(x)) { transfer(this, c, 'banished'); transfer(this, x, 'banished'); }
          });
        }
      }
    };
    D.damage = function (p, n, ...args) {
      if (this.P(p).inzektronTurn !== this.turn) return base.damage.call(this, p, n, ...args);
    };
    D.hurt = async function (p, n, why) {
      if (this.P(p).inzektronTurn === this.turn) return 0;
      if (this.synHalfTo === p && /^(战斗|反弹|贯通)$| 直接攻击$/.test(why)) n = Math.floor(n / 2);
      const dealt = await base.hurt.call(this, p, n, why);
      if (!(dealt > 0) || this.over()) return dealt;
      for (const c of face(this, p, 'darkrage')) {
        if (c.used.darkrage || this.over()) continue;
        const max = Math.min(5, this.P(p).deck.length);
        if (!max) break;
        const count = await this.ask1(p, '玄翼龙 · 选择从卡组顶送墓的张数',
          Array.from({ length: max }, (_, i) => ({ label: (max - i) + ' 张', value: max - i })), true);
        if (!count) continue;
        c.used.darkrage = true;
        await effect(this, p, c, '从卡组顶送墓', () => {
          if (mill(this, p, count) && enabled(this, c)) { c.atkMod += 400; this.log(c.def.name + ' 攻击力上升 400'); }
        });
      }
      return dealt;
    };
    D.gStandby = async function (p) {
      await base.gStandby.call(this, p);
      const o = this.opp(p);
      for (const c of face(this, o, 'mefist')) {
        if (!this.over() && field(this, p).length && await this.yesNo(o, '血魔 · 按对方场上的卡数给予伤害？')) {
          await effect(this, o, c, '每张卡给予 300 伤害', () => this.hurt(p, field(this, p).length * 300, c.def.name));
        }
      }
    };
    D.setSpellTrap = async function (p, uid) {
      const result = await base.setSpellTrap.call(this, p, uid);
      if (result.ok) for (const c of face(this, this.opp(p), 'mefist')) await this.hurt(p, 300, c.def.name);
      return result;
    };
  }
  const api = { configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WaveSynchro = api;
})(globalThis);
