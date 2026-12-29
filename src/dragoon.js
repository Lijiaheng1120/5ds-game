(function (root) {
  'use strict';
  const id = 'p37818794';
  const burn = { a: 'destroy', side: 'opp', what: 'mon', nonTarget: true, dragoon: true };
  const counter = { t: 'dragoonCounter', cost: { discard: 1 }, destroy: true };
  const trigger = 'g:ign:0';
  function configure(C) {
    const c = C[id];
    if (!c) return;
    const short = '免受效果破坏，双方不能以此卡为效果对象。自己主要阶段可破坏对方 1 只怪兽，成功后按其原本攻击力造成伤害，每回合次数为融合使用的通常怪兽数。每回合 1 次，可丢弃 1 张手牌无效卡或效果的发动，破坏该卡后自身攻击力上升 1000。';
    Object.assign(c, { impl: 'custom', notes: [], text: '黑魔导＋真红眼黑龙或 1 只龙族效果怪兽\n' + short, short,
      fx: [{ t: 'trig', on: 'ignite', perCopy: true, acts: [burn] }, { t: 'effImmune' }, counter] });
  }
  const active = (d, c) => c?.id === id && c.faceUp && c.negTurn !== d.turn && d.zoneOf(c)?.area === 'monsters';
  const limit = c => c.summonKind === 'fusion' ? Math.min(2, c.fusionNormals || 0) : 0;
  const remaining = c => limit(c) - (c.used.dragoonBurn || 0);
  const eligible = (d, p, c) => d.current === p && d.phase === 'main' && !d.over() && active(d, c)
    && d.controllerOf(c) === p && remaining(c) > 0 && d.allMonsters(d.opp(p)).length > 0;
  const canCounter = (d, p, c, link) => link && ['monster', 'spell', 'trap'].includes(link.kind) && !link.negated &&
    link.card?.def?.sub !== 'Counter' && active(d, c) && d.controllerOf(c) === p &&
    !c.used.dragoonCounter && d.gCostOk(p, counter.cost, c);

  // 破坏发生后可能已有其他诱发效果把同一实例重新送回场上。
  // 离场的重置会更换 used，代替破坏和破坏抗性则保留原实例的状态。
  async function destroy(d, card) {
    if (!card || !d.zoneOf(card)) return false;
    const state = card.used;
    await d.kill(card, '被真红眼龙骑兵破坏');
    return state !== card.used;
  }
  async function resolveBurn(d, p, c) {
    const o = d.opp(p);
    if (d.over() || !d.allMonsters(o).length || await d.destroyNegated(p, c.def.name, c, 1)) return;
    // 不取对象。在其他连锁结算完后，才从场上现有的怪兽中挑选。
    const list = d.allMonsters(o);
    const choices = list.map(x => x.faceUp ? { label: x.def.name, value: x.uid, card: x }
      : { label: '对方里侧怪兽 ' + (d.zoneOf(x).i + 1), value: x.uid });
    const uid = await d.ask1(p, '真红眼龙骑兵 · 破坏对方 1 只怪兽', choices, false, { kind: 'removal', nonTarget: true });
    const victim = list.find(x => x.uid === uid);
    if (!victim || d.controllerOf(victim) !== o) return;
    const damage = Math.max(0, victim.def.atk || 0);
    if (await destroy(d, victim)) await d.hurt(o, damage, c.def.name);
  }
  async function respond(d, p, c, link) {
    if (d.over() || !canCounter(d, p, c, link)) return false;
    const source = link.card, sourceState = source?.used, state = c.used;
    const onField = !!source && !!d.zoneOf(source);
    const inHand = source && d.P(link.p).hand.includes(source);
    if (!(await d.gPayCost(p, counter.cost, c))) return false;
    state.dragoonCounter = true;
    d.log(d.P(p).name + ' 丢弃 1 张手牌，发动真红眼龙骑兵的无效效果');
    await d.chainRun({ p, card: c, kind: 'monster', name: c.def.name, acts: [{ a: 'negateLink' }],
      resolve: async () => {
        if (link.negated) return;
        link.negated = true;
        // 在本连锁环节检查破坏是否成功，不让原连锁处理器对同一张卡再破坏一次。
        link.negDestroy = false;
        await d.effectFx(c, '无效「' + link.name + '」的发动');
        let destroyed = false;
        if (onField && source.used === sourceState) destroyed = await destroy(d, source);
        else if (inHand && d.removeFrom(d.P(link.p).hand, source)) {
          d.toGY(source, '从手牌被真红眼龙骑兵破坏');
          destroyed = true;
        }
        if (destroyed && c.used === state && active(d, c)) {
          c.atkMod += 1000;
          d.log('真红眼龙骑兵攻击力上升 1000，当前 ' + d.atk(c));
          await d.fx({ type: 'buff', card: c, n: 1000 });
        }
      } });
    d.changed();
    return true;
  }
  const targetedActions = new Set(['destroy', 'bounce', 'pump', 'weaken', 'flipPos', 'faceDown', 'banish', 'halve', 'negateMon', 'steal']);
  const targetPrompts = new Set(['removal', 'equip', 'bounce', 'gardna']);
  const attackTraps = new Set(['sakuretsu', 'scrap_iron', 'infernity_break', 'p14315573', 'p43250041', 'p62279055']);
  const installed = new WeakSet();
  function install(Duel) {
    const D = Duel.prototype;
    if (installed.has(D)) return;
    installed.add(D);
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map(k => [k, D[k]]));
    D.canTargetEffect = function (c, p) {
      return !active(this, c) && base.canTargetEffect.call(this, c, p);
    };
    D.gTargets = function (p, a, src) {
      const list = base.gTargets.call(this, p, a, src);
      return list && targetedActions.has(a.a) && !a.nonTarget ? list.filter(x => this.canTargetEffect(x, p)) : list;
    };
    D.gEquipTargets = function (p, f) {
      return base.gEquipTargets.call(this, p, f).filter(x => this.canTargetEffect(x, p));
    };
    D.choose = function (p, req) {
      // 手写效果也走选卡入口。攻击对象、解放、融合素材和不取对象的结算不受此限制。
      let options;
      if (req.kind === 'attackTrap' && !this.canTargetEffect(req.attacker, p)) {
        options = req.options.filter(x => !attackTraps.has(x.card?.id));
      } else if (req.kind === 'summonTrap' && !this.canTargetEffect(req.target, p)) {
        options = req.options.filter(x => !['p4206964', 'p42899204'].includes(x.card?.id));
      } else if (targetPrompts.has(req.kind) && !req.nonTarget && this.historyLink?.card?.def?.synRule !== 'trishula') {
        options = req.options.filter(x => !x.card || this.canTargetEffect(x.card, p));
      }
      if (options && options.length !== req.options.length) {
        if (!options.length || options.length < req.min) return Promise.resolve([]);
        req = { ...req, options, max: Math.min(req.max || 1, options.length) };
      }
      return base.choose.call(this, p, req);
    };
    D.gCanActs = function (p, acts, c, ctx) {
      const a = acts?.[0];
      if (a?.dragoon) return eligible(this, p, c);
      if (a?.red === 'equip' && !this.faceUpMonsters(p).some(x => this.canTargetEffect(x, p) &&
          (x.asRedEyes || /\bRed-Eyes\b/.test(x.def.en)))) return false;
      if (a?.a === 'preset') {
        const o = this.opp(p);
        if (['gale', 'blackDragon'].includes(a.code) && !this.faceUpMonsters(o).some(x => this.canTargetEffect(x, p))) return false;
        if (['scrap', 'gungnir'].includes(a.code) && !this.allMonsters(o).some(x => this.canTargetEffect(x, p)) && !this.P(o).st.some(Boolean)) return false;
      }
      return base.gCanActs.call(this, p, acts, c, ctx);
    };
    D.gDoActs = async function (p, acts, c, ctx) {
      const a = acts?.[0];
      // 连锁可能已移走最后一个可选对象，避免手写效果回退到原候选的第一只。
      if ((a?.red === 'equip' || ['gale', 'blackDragon', 'scrap', 'gungnir'].includes(a?.code)) &&
          !this.gCanActs(p, acts, c, ctx)) return;
      return base.gDoActs.call(this, p, acts, c, ctx);
    };
    D.attackTrapResolve = async function (p, a, trap, res) {
      const result = await base.attackTrapResolve.call(this, p, a, trap, res);
      // 反射镜力只破坏攻击表示怪兽，本身没有无效攻击的效果。
      if (trap.id === 'mirror_force' && active(this, a)) res.negated = false;
      return result;
    };
    D.gActsText = function (acts) {
      return acts?.[0]?.dragoon ? '破坏对方 1 只怪兽，并按其原本攻击力造成伤害' : base.gActsText.call(this, acts);
    };
    D.gIgnitions = function (p) {
      const o = this.opp(p);
      return base.gIgnitions.call(this, p).filter(ig => {
        if (ig.card.id === id && ig.key === trigger) ig.label = '破坏并造成伤害（剩余 ' + remaining(ig.card) + ' 次）';
        if (ig.key !== 'g:synchro') return true;
        switch (ig.card.def.synRule) {
          case 'clausolas': case 'berserker': case 'beelzeus':
            return this.faceUpMonsters(o).some(x => this.canTargetEffect(x, p));
          case 'darkEnd': return this.allMonsters(o).some(x => this.canTargetEffect(x, p));
          case 'raikiri': case 'laval':
            return this.P(o).st.some(Boolean) || this.allMonsters(o).some(x => this.canTargetEffect(x, p));
          default: return true;
        }
      });
    };
    D.gIgnite = async function (p, c, key) {
      if (c.id !== id || key !== trigger) return base.gIgnite.call(this, p, c, key);
      if (!eligible(this, p, c)) return { ok: false, err: '当前不能发动真红眼龙骑兵的破坏效果' };
      c.used.dragoonBurn = (c.used.dragoonBurn || 0) + 1;
      this.log(c.def.name + ' 发动破坏效果，本回合剩余 ' + remaining(c) + ' 次');
      await this.chainRun({ p, card: c, name: c.def.name, kind: 'monster', acts: [burn], resolve: async () => {
        await this.effectFx(c, this.gActsText([burn]));
        await resolveBurn(this, p, c);
      } });
      this.changed();
      return { ok: true };
    };
    D.gResponses = function (p, ctx) {
      const options = base.gResponses.call(this, p, ctx);
      if (ctx.event !== 'chain' || this.over()) return options;
      for (const c of this.faceUpMonsters(p)) if (canCounter(this, p, c, ctx.link)) {
        options.push({ type: 'negate', card: c, zone: 'field', f: counter, dragoon: true,
          label: '真红眼龙骑兵 · 无效「' + ctx.link.name + '」', desc: '丢弃 1 张手牌，破坏成功后攻击力上升 1000' });
      }
      return options;
    };
    D.gRespond = async function (p, option, ctx) {
      return option.dragoon ? respond(this, p, option.card, ctx.link) : base.gRespond.call(this, p, option, ctx);
    };
  }
  const api = { configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Dragoon = api;
})(globalThis);
