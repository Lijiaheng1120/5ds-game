(function (root) {
  'use strict';
  const add = [75347539, 4740489, 42940404, 47355498, 93023479, 99523325, 72405967];
  const trio = ['p99785935', 'p39256679', 'p11549357'];
  const valkyrion = 'p75347539', delta = 'p12262393', epsilon = 'p52566270', magnetic = 'p4740489';
  const fortress = 'p5556499', frame = 'p42940404', gold = 'p55010259', silver = 'p29021114';
  const gadgets = ['p41172955', 'p86445415', 'p13839120'];
  const valley = 'p47355498', recruiter = 'p93023479', stele = 'p99523325', ritual = 'p72405967';
  const command = 'p17393207', spy = 'p24317029', descendant = 'p30213599', assassin = 'p25262697';
  const pot = 'p55144522', bolt = 'p12580477', barrier = 'p83326048', turtle = 'p55063751';
  const decks = {
    magnetWarriors: {
      name: '磁石战士', ace: valkyrion, skill: 'security',
      plan: '伊普西隆能把磁石战士送墓并复活。用磁石力场补齐阿尔法、贝塔、伽玛，从手牌和场上解放三者，合体为攻击力 3500 的磁铁女神。',
      main: [
        ...trio, ...trio, delta, delta, delta, epsilon, epsilon, epsilon, valkyrion, valkyrion,
        magnetic, magnetic, 'monster_reborn', pot, pot, pot, bolt, turtle, barrier, barrier,
      ], extra: [],
    },
    machinaGadgets: {
      name: '机甲小工具', ace: fortress, skill: 'security',
      plan: '绿色找红色、红色找黄色、黄色再找绿色。用金银小工具加速登场，机甲齿轮传动架检索要塞。丢弃合计至少 8 星的机械族，即可从手牌或墓地出动要塞。',
      main: [
        ...gadgets, ...gadgets, gold, silver, silver, frame, frame, frame, fortress, fortress, fortress,
        'monster_reborn', pot, pot, pot, bolt, turtle, turtle, barrier, 'p77414722',
      ], extra: [],
    },
    gravekeepers: {
      name: '守墓一族', ace: descendant, skill: 'security',
      plan: '司令官换取死灵谷，强化守墓怪兽并限制墓地起动。盖放侦察者展开，末裔解放召唤师破坏对方卡片并补手。先用王家的牲祭清空手牌怪兽，再用石板回收。',
      main: [
        command, command, spy, spy, spy, recruiter, recruiter, recruiter, descendant, descendant, assassin,
        'p21663205', valley, valley, ritual, stele, pot, pot, pot, bolt, bolt, 'p54693926', barrier, barrier,
      ], extra: [],
    },
  };

  const monster = c => c.def.kind === 'monster';
  const keeper = c => monster(c) && c.def.arch === "Gravekeeper's";
  const magnet = c => trio.includes(c.id) || c.id === delta || c.id === epsilon;
  const earthRock = c => c.def.attr === '地' && c.def.race === '岩石';
  const machine = c => c.def.race === '机械';
  const field = (d, p, id) => d.P(p).st.find(c => c?.id === id && c.faceUp && c.negTurn !== d.turn);
  const onValley = d => !!(field(d, 0, valley) || field(d, 1, valley));
  const friendly = (d, p, c) => c.faceUp && d.controllerOf(c) === p && c.negTurn !== d.turn;
  const spec = (dmClassic, label) => ({ a: 'dmEffect', dmClassic, label });
  const spell = (...acts) => ({ t: 'act', acts });
  const fire = (on, act, opt = {}) => ({ t: 'trig', on, acts: [act], ...opt });
  function configure(C) {
    const set = (id, text, fx, extra = {}) => {
      if (C[id]) Object.assign(C[id], { impl: 'custom', text, short: text, notes: [], fx, ...extra });
    };
    set(valkyrion, '不能通常召唤或盖放。从手牌或己方表侧怪兽中解放阿尔法、贝塔、伽玛各 1 只，特召手牌的此卡。也能解放自身，从墓地特召这三种磁石战士各 1 只。别名「磁石战士 电磁武神」。', [
      fire('ignite', spec('combine', '解放三种磁石战士合体'), { where: 'hand', cost: { dmClassic: 'combine' } }),
      fire('ignite', spec('split', '解放自身，复活三种磁石战士'), { cost: { tributeSelf: true } }),
    ], { cannotSpecial: true });
    set(delta, '召唤或特召成功时，可从卡组送墓 1 只 4 星以下磁石战士。此卡送墓时，可除外墓地 3 只其他卡名的磁石战士，从手牌或卡组特召磁铁女神。各同名每回合 1 次。', [
      fire('summonAny', spec('mill', '从卡组送墓 1 只磁石战士'), { opt: true, oncePerName: true }),
    ]);
    set(epsilon, '召唤或特召成功时，可从卡组送墓 1 只不同卡名的 4 星以下磁石战士。然后可复活墓地 1 只己方场上没有同名卡的 4 星以下磁石战士。同名每回合 1 次。', [
      fire('summonAny', spec('epsilon', '送墓并复活磁石战士'), { opt: true, oncePerName: true }),
    ]);
    set(magnetic, '有 4 星以下地属性岩石族时，可复活墓地 1 只 4 星以下磁石战士。己方地属性岩石族战斗后，可把未被战斗破坏的对手返回手牌。各每回合 1 次。', [
      spell(spec('field', '展开磁石力场')), fire('ignite', spec('magnetic', '复活墓地的磁石战士')),
    ], { continuous: true, fieldIgnition: true });
    for (const id of [gold, silver]) set(id, '召唤或特召时，可特召手牌 1 只 4 星机械族。被战斗或效果破坏送墓时，可从卡组特召 1 只其他卡名的 4 星小工具。同名每回合限用其中 1 项。', [
      fire('summonAny', spec('gadget', '特召手牌 4 星机械族'), { opt: true, cost: { dmClassic: 'gadget' } }),
      fire('died', spec('replace', '从卡组特召其他 4 星小工具'), { opt: true, cost: { dmClassic: 'gadget' } }),
    ]);
    set(frame, '通常召唤成功时，可从卡组检索 1 只其他卡名的机甲部队怪兽。', [
      fire('summon', spec('frame', '检索机甲部队怪兽'), { opt: true }),
    ]);
    set(fortress, '丢弃手牌中合计至少 8 星的机械族，从手牌或墓地特召自身。可以把此卡计入代价。被战斗破坏送墓时，破坏对方 1 张场上的卡。', [
      fire('ignite', spec('fortress', '丢弃至少 8 星机械族，出动要塞'), { where: 'both', perCopy: true, cost: { dmClassic: 'fortress' } }),
      fire('battleDied', { a: 'destroy', what: 'card', n: 1, side: 'opp' }),
    ]);
    set(valley, '双方表侧守墓怪兽的攻击力和守备力各上升 500。双方不能从墓地发动起动效果，也不能发动「死者苏生」。', [
      spell(spec('field', '展开王家长眠之谷')),
    ], { continuous: true });
    set(recruiter, '从场上送墓时，从卡组检索 1 只守备力不超过 1500 的守墓怪兽。', []);
    set(stele, '选择墓地 2 只守墓怪兽加入手牌。死灵谷在场时也可发动。', [spell(spec('stele', '回收 2 只守墓怪兽'))]);
    set(ritual, '己方有表侧死灵谷时，双方丢弃各自手牌中的所有怪兽。', [spell(spec('tribute', '双方丢弃手牌中的怪兽'))]);
    set(assassin, '死灵谷在场时，此卡向对方表侧怪兽攻击，可在攻击宣言时改变其表示形式。', []);
    set(command, '丢弃手牌中的此卡，从卡组检索「王家长眠之谷－死灵谷」。', [
      fire('ignite', spec('valley', '丢弃自身，检索死灵谷'), { where: 'hand', cost: { discardSelf: true }, perCopy: true }),
    ]);
    set(descendant, '每回合 1 次，解放己方另外 1 只表侧守墓怪兽，破坏对方场上 1 张卡。', [
      fire('ignite', { a: 'destroy', what: 'card', n: 1, side: 'opp' }, { cost: { tribute1: true, faceUp: true, f: { arch: "Gravekeeper's", kind: 'monster' } }, perCopy: true }),
    ]);
  }

  async function pick(d, p, prompt, list, kind, optional = false) {
    if (!list.length || d.over()) return null;
    const options = list.map(card => ({ card, value: card.uid, label: card.def.name }));
    const uid = await d.ask1(p, prompt, options, optional, { kind });
    return list.find(x => x.uid === uid) || (optional ? null : list[0]);
  }
  async function summon(d, p, c) {
    if (!c || d.over() || d.freeZone(p) < 0) return;
    const pl = d.P(p), from = [pl.hand, pl.gy, pl.deck].find(zone => zone.includes(c));
    if (!from || !d.removeFrom(from, c)) return;
    if (from === pl.deck) d.shuffle(from);
    d.place(p, c, 'atk', 'special');
    d.log('✨ 特殊召唤「' + c.def.name + '」');
    await d.summonFx(c, 'special');
  }
  async function search(d, p, src, list) {
    const pl = d.P(p), t = await pick(d, p, src.def.name + '：选择加入手牌的卡', list, 'search');
    if (t && d.removeFrom(pl.deck, t)) {
      pl.hand.push(t); d.shuffle(pl.deck);
      d.log('🔍 ' + src.def.name + '：' + t.def.name + ' 加入手牌');
    }
  }
  function targets(d, p, c, code) {
    const pl = d.P(p);
    switch (code) {
      case 'frame': return pl.deck.filter(x => monster(x) && x.def.arch === 'Machina' && x.id !== frame);
      case 'valley': return pl.deck.filter(x => x.id === valley);
      case 'mill': return pl.deck.filter(magnet);
      case 'epsilon': return pl.deck.filter(x => magnet(x) && x.id !== epsilon);
      case 'gadget': return pl.hand.filter(x => machine(x) && x.def.level === 4 && !x.def.cannotSpecial);
      case 'replace': return pl.deck.filter(x => x.def.arch === 'Gadget' && x.def.level === 4 && x.id !== c.id && !x.def.cannotSpecial);
      case 'magnetic': return pl.gy.filter(magnet);
      case 'stele': return pl.gy.filter(keeper);
      default: return [];
    }
  }
  const materials = list => trio.map(id => list.find(x => x.id === id));
  function can(d, p, c, code, ctx) {
    const pl = d.P(p);
    switch (code) {
      case 'field': return !field(d, p, c.id);
      case 'combine': {
        const parts = materials(d.faceUpMonsters(p).concat(pl.hand));
        return pl.hand.includes(c) && parts.every(Boolean) &&
          (d.freeZone(p) >= 0 || parts.some(x => pl.monsters.includes(x)));
      }
      case 'split': return materials(pl.gy).every(Boolean) && d.allMonsters(p).length <= pl.monsters.length - 2;
      case 'magnetic':
        return d.freeZone(p) >= 0 && d.faceUpMonsters(p).some(x => earthRock(x) && d.level(x) <= 4) && pl.gy.some(magnet);
      case 'fortress': return d.freeZone(p) >= 0 && pl.hand.filter(machine).reduce((n, x) => n + x.def.level, 0) >= 8;
      case 'replace': if (ctx?.tribute) return false;
        return d.freeZone(p) >= 0 && targets(d, p, c, code).length > 0;
      case 'gadget': return d.freeZone(p) >= 0 && targets(d, p, c, code).length > 0;
      case 'tribute': return !!field(d, p, valley) && d.players.some(s => s.hand.some(monster));
      case 'stele': return pl.gy.filter(keeper).length >= 2;
      default: return targets(d, p, c, code).length > 0;
    }
  }
  async function pay(d, p, c, code) {
    const pl = d.P(p);
    if (code === 'gadget') {
      d.gOnce ||= {};
      d.gOnce['gadget:' + p + ':' + c.id] = d.turn;
      return true;
    }
    if (!can(d, p, c, code)) return false;
    if (code === 'combine') {
      const cards = materials(d.faceUpMonsters(p).concat(pl.hand));
      for (const t of cards) { d.removeFrom(pl.hand, t); d.toGY(t, '为磁石战士合体而解放'); }
    } else if (code === 'fortress') {
      const list = pl.hand.filter(machine), chosen = [];
      let sum = 0;
      while (sum < 8) {
        const t = await pick(d, p, '丢弃机械族，已选 ' + sum + ' 星，至少 8 星', list, 'discard');
        if (!t) return false;
        chosen.push(t); d.removeFrom(list, t); sum += t.def.level;
      }
      for (const t of chosen) { d.removeFrom(pl.hand, t); d.toGY(t, '作为要塞的代价丢弃'); }
    }
    return true;
  }
  async function resolve(d, p, c, code) {
    const pl = d.P(p), list = targets(d, p, c, code);
    switch (code) {
      case 'field':
        if (!friendly(d, p, c)) break;
        for (const x of pl.st) if (x && x !== c && x.faceUp && x.def.sub === 'Field') d.toGY(x, '被新的场地替换');
        break;
      case 'combine': if (pl.hand.includes(c)) await summon(d, p, c); break;
      case 'split': {
        const parts = materials(pl.gy);
        if (parts.every(Boolean) && pl.monsters.filter(x => !x).length >= 3)
          for (const x of parts) if (pl.gy.includes(x)) await summon(d, p, x);
        break;
      }
      case 'fortress': if (pl.hand.includes(c) || pl.gy.includes(c)) await summon(d, p, c); break;
      case 'mill': case 'epsilon': {
        const t = await pick(d, p, '从卡组送墓 1 只磁石战士', list, 'discard');
        if (!t || !d.removeFrom(pl.deck, t)) break;
        d.shuffle(pl.deck); d.toGY(t, '从卡组送墓');
        if (code === 'epsilon' && d.freeZone(p) >= 0) {
          const pool = pl.gy.filter(x => magnet(x) && !d.faceUpMonsters(p).some(y => y.id === x.id));
          await summon(d, p, await pick(d, p, '复活不同名的磁石战士？', pool, 'revive', true));
        }
        break;
      }
      case 'magnetic': case 'gadget': case 'replace':
        if (code === 'magnetic' && (!friendly(d, p, c) || !can(d, p, c, code))) break;
        if (d.freeZone(p) >= 0) await summon(d, p, await pick(d, p, '选择特殊召唤的怪兽', list, 'revive'));
        break;
      case 'frame': case 'valley': return search(d, p, c, list);
      case 'stele':
        if (list.length < 2) break;
        for (let i = 0; i < 2; i++) {
          const t = await pick(d, p, '回收第 ' + (i + 1) + ' 只守墓怪兽', list, 'search');
          if (t && d.removeFrom(pl.gy, t)) { d.removeFrom(list, t); pl.hand.push(t); d.log(t.def.name + ' 返回手牌'); }
        }
        break;
      case 'tribute':
        if (!field(d, p, valley)) break;
        for (const side of d.players) for (const t of side.hand.filter(monster)) {
          d.removeFrom(side.hand, t); d.toGY(t, '因王家的牲祭丢弃');
        }
        break;
    }
  }

  // 同步送墓入口只登记事件，连锁完成后再处理检索和特召。
  async function sent(d) {
    if (d.chainBuild || d.resolvingChain || d.over()) return;
    for (const pl of d.players) for (const c of pl.gy.slice()) {
      if (!c.dmPending || !pl.gy.includes(c)) continue;
      c.dmPending = false;
      const p = pl.idx;
      if (c.id === recruiter) await search(d, p, c, pl.deck.filter(x => keeper(x) && x.def.def <= 1500));
      if (c.id !== delta || d.freeZone(p) < 0 || pl.deltaTurn === d.turn) continue;
      const pool = pl.gy.filter(x => magnet(x) && x.id !== delta);
      const boss = pl.hand.concat(pl.deck).find(x => x.id === valkyrion);
      if (!boss || pool.length < 3 || !await d.yesNo(p, '德尔塔：除外墓地 3 只磁石战士，特召磁铁女神？')) continue;
      pl.deltaTurn = d.turn;
      for (let i = 0; i < 3; i++) {
        const t = await pick(d, p, '除外第 ' + (i + 1) + ' 只磁石战士', pool, 'discard');
        d.removeFrom(pool, t); d.removeFrom(pl.gy, t); pl.banished.push(t);
      }
      await summon(d, p, boss);
    }
  }
  function install(Duel) {
    const D = Duel.prototype;
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map(k => [k, D[k]]));
    D.gActsText = function (acts) {
      return acts?.[0]?.dmClassic ? acts[0].label : base.gActsText.call(this, acts);
    };
    D.gCanActs = function (p, acts, c, ctx) {
      return acts?.[0]?.dmClassic ? can(this, p, c, acts[0].dmClassic, ctx) : base.gCanActs.call(this, p, acts, c, ctx);
    };
    D.gDoActs = async function (p, acts, c, ctx) {
      if (!acts?.[0]?.dmClassic) return base.gDoActs.call(this, p, acts, c, ctx);
      if (!this.over()) return resolve(this, p, c, acts[0].dmClassic);
    };
    D.gCostOk = function (p, cost, c) {
      if (!cost?.dmClassic) return base.gCostOk.call(this, p, cost, c);
      return cost.dmClassic === 'gadget' ? this.gOnce?.['gadget:' + p + ':' + c.id] !== this.turn : can(this, p, c, cost.dmClassic);
    };
    D.gPayCost = async function (p, cost, c) {
      if (!cost?.dmClassic) return base.gPayCost.call(this, p, cost, c);
      return this.gCostOk(p, cost, c) && pay(this, p, c, cost.dmClassic);
    };
    D.canNormalSummon = function (p, c) {
      return c?.id !== valkyrion && base.canNormalSummon.call(this, p, c);
    };
    // 本地死灵谷只锁墓地起动和死者苏生，保留场上效果和石板的回收。
    D.ignitions = function (p) {
      const list = base.ignitions.call(this, p);
      return onValley(this) ? list.filter(x => !this.P(p).gy.includes(x.card)) : list;
    };
    D.canActivateSpell = function (p, c) {
      return !(c.id === 'monster_reborn' && onValley(this)) && base.canActivateSpell.call(this, p, c);
    };
    D.gAtkBonus = function (c, stat) {
      const n = base.gAtkBonus.call(this, c, stat);
      return c.faceUp && keeper(c) && c.zeroTurn !== this.turn && onValley(this) ? n + 500 : n;
    };
    D.toGY = function (c, why) {
      const pending = c.id === delta || (c.id === recruiter && !!this.zoneOf(c));
      const result = base.toGY.call(this, c, why);
      if (pending && this.P(c.owner).gy.includes(c)) c.dmPending = true;
      return result;
    };
    D.chainRun = async function (link) {
      const result = await base.chainRun.call(this, link);
      await sent(this);
      return result;
    };
    D.gTrig = async function (c, on, ctx) {
      const result = await base.gTrig.call(this, c, on, ctx);
      if (on === 'died' || on === 'synMat' || on === 'summonAny') await sent(this);
      return result;
    };
    D.attackTrapWindow = async function (p, a, t) {
      if (a.id === assassin && friendly(this, p, a) && t?.faceUp && onValley(this) &&
          await this.yesNo(p, '守墓的暗杀者：改变攻击对象的表示形式？')) t.pos = t.pos === 'atk' ? 'def' : 'atk';
      return base.attackTrapWindow.call(this, p, a, t);
    };
    D.gAfterBattle = async function (p, a, t, info) {
      await base.gAfterBattle.call(this, p, a, t, info);
      if (!t || this.over()) return;
      for (const [side, mine, other] of [[p, a, t], [this.opp(p), t, a]]) {
        const card = field(this, side, magnetic);
        if (!card || card.used.returned || !earthRock(mine) || !this.zoneOf(other)) continue;
        if (await this.yesNo(side, '磁石力场：使战斗对手返回手牌？')) {
          card.used.returned = true; await this.gBounce(other);
        }
      }
    };
  }
  const api = { add, decks, configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThemeDM = api;
})(globalThis);
