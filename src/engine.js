(function (root) {
  'use strict';
  const Cards = (typeof module !== 'undefined' && module.exports) ? require('./cards.js') : root.YGOCards;
  const { CARDS, SKILLS } = Cards;

  const RULES = { LP: 4000, HAND: 4, ZONES: 3, HAND_LIMIT: 6, EXTRA_MAX: 5 };

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  let UID = 1;
  function inst(id, owner) {
    const def = CARDS[id];
    if (!def) throw new Error('unknown card ' + id);
    return { uid: UID++, id, def, owner, faceUp: false, pos: 'atk', atkMod: 0, defMod: 0, tempAtk: 0,
      summonTurn: -1, summonKind: null, attacks: 0, posChanged: false, setTurn: -1, used: {} };
  }

  class Duel {
    constructor(opts) {
      this.rand = rng(opts.seed == null ? Date.now() : opts.seed);
      this.controllers = opts.controllers || [null, null];
      this.onChange = opts.onChange || function () {};
      this.onLog = opts.onLog || function () {};
      this.onFx = opts.onFx || null;
      this.logs = [];
      this.turn = 0;
      this.current = opts.first == null ? 0 : opts.first;
      this.phase = 'setup';
      this.winner = null;
      this.endReason = '';
      this.pendingReturn = [];
      this.players = opts.decks.map((d, i) => {
        if (d.main.length < 20 || d.main.length > 30) throw new Error('主卡组需 20-30 张');
        if (d.extra.length > RULES.EXTRA_MAX) throw new Error('额外卡组最多 ' + RULES.EXTRA_MAX + ' 张');
        const cnt = {};
        for (const id of d.main.concat(d.extra)) if ((cnt[id] = (cnt[id] || 0) + 1) > 3) throw new Error('同名卡最多 3 张：' + id);
        return {
          idx: i, name: d.name, lp: RULES.LP, skill: d.skill, skillUsed: false,
          deck: d.main.map((id) => inst(id, i)), extra: d.extra.map((id) => { const c = inst(id, i); c.faceUp = true; return c; }),
          hand: [], gy: [], monsters: [null, null, null], st: [null, null, null],
          summonsLeft: 1, spellUsed: false, noTribute: false,
        };
      });
    }

    // ---------- 基础工具 ----------
    log(msg) { this.logs.push(msg); this.onLog(msg); }
    opp(p) { return 1 - p; }
    P(p) { return this.players[p]; }
    over() { return this.winner !== null; }
    shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } }
    changed() { this.onChange(this); }
    // 动画/演出钩子：UI 可以 await 播放动画，测试中为空操作
    async fx(ev) { if (this.onFx && !this.over()) { try { await this.onFx(ev, this); } catch (e) { /* 演出失败不影响规则 */ } } }
    async kill(c, why, style) {
      if (!c || !this.zoneOf(c)) return;
      await this.fx({ type: 'destroy', card: c, style: style || (why && why.includes('解放') ? 'tribute' : 'destroy') });
      this.toGY(c, why);
    }
    async hurt(p, n, why) {
      if (n <= 0 || this.over()) return;
      await this.fx({ type: 'damage', p, n, from: this.P(p).lp, to: Math.max(0, this.P(p).lp - n) });
      this.damage(p, n, why);
    }
    async summonFx(c, how) { this.changed(); await this.fx({ type: 'summon', card: c, how }); }
    async effectFx(c, text) { this.changed(); await this.fx({ type: 'effect', card: c, text }); }

    async choose(p, req) {
      const ctl = this.controllers[p];
      if (!ctl) return req.optional ? [] : req.options.slice(0, req.min || 1).map((o) => o.value);
      const r = await ctl.choose(this, p, req);
      return Array.isArray(r) ? r : (r == null ? [] : [r]);
    }
    async ask1(p, prompt, options, optional, ctx) {
      if (!options.length) return null;
      const r = await this.choose(p, Object.assign({ prompt, options, min: optional ? 0 : 1, max: 1, optional: !!optional }, ctx || {}));
      return r.length ? r[0] : null;
    }
    async yesNo(p, prompt, ctx) {
      const r = await this.ask1(p, prompt, [{ label: '发动', value: true }, { label: '不发动', value: false }], false, Object.assign({ kind: 'yesno' }, ctx || {}));
      return r === true;
    }

    level(c) { return c.def.level || 0; }
    atk(c, ctx) {
      let base = c.def.atk;
      if (c.id === 'speed_warrior' && c.summonKind === 'normal' && c.summonTurn === this.turn && this.phase === 'battle') base *= 2;
      let v = base + c.atkMod + c.tempAtk;
      if (ctx && ctx.battleBonus) v += ctx.battleBonus;
      return Math.max(0, v);
    }
    defv(c) { return Math.max(0, c.def.def + c.defMod); }
    zoneOf(c) {
      for (const pl of this.players) {
        let i = pl.monsters.indexOf(c); if (i >= 0) return { p: pl.idx, area: 'monsters', i };
        i = pl.st.indexOf(c); if (i >= 0) return { p: pl.idx, area: 'st', i };
      }
      return null;
    }
    faceUpMonsters(p) { return this.P(p).monsters.filter((c) => c && c.faceUp); }
    allMonsters(p) { return this.P(p).monsters.filter(Boolean); }
    freeZone(p, area) { return this.P(p)[area || 'monsters'].indexOf(null); }

    damage(p, n, why) {
      if (n <= 0 || this.over()) return;
      const pl = this.P(p);
      pl.lp = Math.max(0, pl.lp - n);
      this.log(`💥 ${pl.name} 受到 ${n} 点伤害${why ? '（' + why + '）' : ''}，剩余 LP ${pl.lp}`);
      if (pl.lp <= 0) this.lose(p, 'LP 归零');
    }
    lose(p, reason) {
      if (this.over()) return;
      this.winner = this.opp(p);
      this.endReason = reason;
      this.phase = 'over';
      this.log(`🏁 ${this.P(p).name} ${reason}，${this.P(this.winner).name} 获胜！`);
    }

    draw(p, n) {
      const pl = this.P(p);
      for (let k = 0; k < (n || 1); k++) {
        if (!pl.deck.length) { this.lose(p, '卡组抽空'); return false; }
        const c = pl.deck.shift();
        pl.hand.push(c);
      }
      return true;
    }

    // 场上卡离场 → 墓地
    toGY(c, why) {
      const z = this.zoneOf(c);
      if (z) this.P(z.p)[z.area][z.i] = null;
      this.resetCard(c);
      this.P(c.owner).gy.push(c);
      if (why) this.log(`🪦 ${c.def.name} ${why}`);
    }
    resetCard(c) {
      c.faceUp = false; c.pos = 'atk'; c.atkMod = 0; c.defMod = 0; c.tempAtk = 0; c.attacks = 0;
      c.summonKind = null; c.summonTurn = -1; c.posChanged = false; c.used = {};
    }
    removeFrom(arr, c) { const i = arr.indexOf(c); if (i >= 0) arr.splice(i, 1); return i >= 0; }

    place(p, c, pos, kind, zone) {
      const pl = this.P(p);
      const z = zone != null && pl.monsters[zone] === null ? zone : this.freeZone(p);
      if (z < 0) return false;
      c.owner = c.owner == null ? p : c.owner;
      c.controller = p;
      pl.monsters[z] = c;
      c.pos = pos === 'set' ? 'def' : pos;
      c.faceUp = pos !== 'set';
      c.summonTurn = this.turn; c.summonKind = kind; c.attacks = 0; c.posChanged = false;
      return true;
    }
    controllerOf(c) { const z = this.zoneOf(c); return z ? z.p : null; }

    // ---------- 回合流程 ----------
    async start() {
      for (const pl of this.players) this.shuffle(pl.deck);
      for (let i = 0; i < 2; i++) this.draw(i, RULES.HAND);
      this.log(`⚔️ 速度决斗开始！${this.P(0).name} vs ${this.P(1).name}，${this.P(this.current).name} 先攻`);
      await this.beginTurn(true);
    }

    async beginTurn(first) {
      if (this.over()) return;
      this.turn += 1;
      if (!first) this.current = this.opp(this.current);
      const pl = this.P(this.current);
      pl.summonsLeft = 1; pl.spellUsed = false; pl.noTribute = false;
      for (const c of pl.monsters) if (c) { c.attacks = 0; c.posChanged = false; }
      for (const side of this.players) for (const c of side.monsters) if (c) c.used = {};
      this.phase = 'draw';
      this.log(`—— 第 ${this.turn} 回合：${pl.name} ——`);
      this.changed();
      await this.fx({ type: 'turn', p: this.current });
      if (this.turn > 1) {
        if (!this.draw(this.current)) { this.changed(); return; }
        this.log(`🃏 ${pl.name} 抽卡`);
        this.changed();
        await this.fx({ type: 'draw', p: this.current, card: pl.hand[pl.hand.length - 1] });
      } else this.log('先攻第一回合不抽卡');
      this.phase = 'main';
      this.changed();
    }

    async enterBattle() {
      if (this.phase !== 'main' || this.over()) return { ok: false, err: '现在不能进入战斗阶段' };
      this.phase = 'battle';
      this.log('⚔️ 进入战斗阶段');
      this.changed();
      await this.fx({ type: 'phase', name: '战斗阶段' });
      this.changed();
      return { ok: true };
    }

    async endTurn() {
      if (this.over()) return { ok: false };
      const p = this.current, pl = this.P(p);
      this.phase = 'end';
      // 星尘龙回归
      const back = this.pendingReturn; this.pendingReturn = [];
      for (const r of back) {
        const owner = r.card.owner;
        if (this.P(owner).gy.includes(r.card) && this.freeZone(owner) >= 0) {
          this.removeFrom(this.P(owner).gy, r.card);
          this.place(owner, r.card, 'atk', 'special');
          this.log(`✨ ${r.card.def.name} 在结束阶段回到场上！`);
          await this.summonFx(r.card, 'special');
          await this.effectFx(r.card, '被自身效果解放的星尘龙，在结束阶段回到场上！');
        }
      }
      // 手牌上限
      while (pl.hand.length > RULES.HAND_LIMIT) {
        const v = await this.ask1(p, `手牌超过 ${RULES.HAND_LIMIT} 张，选择 1 张丢弃`, pl.hand.map((c) => ({ label: c.def.name, value: c.uid, card: c })), false, { kind: 'discard' });
        const c = pl.hand.find((x) => x.uid === v) || pl.hand[pl.hand.length - 1];
        this.removeFrom(pl.hand, c); pl.gy.push(c);
        this.log(`🗑 ${pl.name} 丢弃 ${c.def.name}`);
      }
      for (const side of this.players) for (const c of side.monsters) if (c) c.tempAtk = 0;
      await this.beginTurn(false);
      return { ok: true };
    }

    // ---------- 召唤 ----------
    tributesNeeded(p, c) {
      const lv = this.level(c);
      if (this.P(p).noTribute) return 0;
      return lv >= 7 ? 2 : lv >= 5 ? 1 : 0;
    }

    canNormalSummon(p, c) {
      const pl = this.P(p);
      if (this.current !== p || this.phase !== 'main' || pl.summonsLeft <= 0) return false;
      if (c.def.kind !== 'monster' || c.def.mtype === 'synchro') return false;
      const need = this.tributesNeeded(p, c);
      const have = this.allMonsters(p).length;
      if (need === 0) return this.freeZone(p) >= 0;
      return have >= need;
    }

    async normalSummon(p, handUid, opt) {
      opt = opt || {};
      const pl = this.P(p);
      const c = pl.hand.find((x) => x.uid === handUid);
      if (!c || !this.canNormalSummon(p, c)) return { ok: false, err: '不能通常召唤' };
      const need = this.tributesNeeded(p, c);
      let tributes = opt.tributes;
      if (need > 0) {
        if (!tributes) {
          tributes = await this.choose(p, { kind: 'tribute', prompt: `选择 ${need} 只解放的怪兽`, min: need, max: need,
            options: this.allMonsters(p).map((m) => ({ label: m.faceUp ? m.def.name : '里侧怪兽(' + m.def.name + ')', value: m.uid, card: m })) });
        }
        if (!tributes || tributes.length !== need) return { ok: false, err: '解放数量不对' };
        for (const uid of tributes) {
          const m = this.allMonsters(p).find((x) => x.uid === uid);
          if (!m) return { ok: false, err: '解放目标无效' };
        }
        for (const uid of tributes) await this.kill(this.allMonsters(p).find((x) => x.uid === uid), '被解放');
      }
      if (pl.noTribute && need === 0 && this.level(c) >= 5) pl.noTribute = false;
      this.removeFrom(pl.hand, c);
      pl.summonsLeft -= 1;
      if (opt.set) {
        this.place(p, c, 'set', 'normal'); c.setTurn = this.turn;
        this.log(`🂠 ${pl.name} 盖放了 1 只怪兽`);
        await this.summonFx(c, 'set');
      } else {
        this.place(p, c, 'atk', 'normal');
        this.log(`🌟 ${pl.name} 通常召唤 ${c.def.name}（${this.atk(c)}）`);
        await this.summonFx(c, need > 0 ? 'tribute' : 'normal');
        await this.onNormalSummon(p, c);
      }
      this.changed();
      return { ok: true };
    }

    async onNormalSummon(p, c) {
      const pl = this.P(p);
      if (c.id === 'junk_synchron') {
        const cands = pl.gy.filter((x) => x.def.kind === 'monster' && x.def.mtype !== 'synchro' && this.level(x) <= 2);
        if (cands.length && this.freeZone(p) >= 0) {
          const v = await this.ask1(p, '废品同调士：从墓地特殊召唤 1 只 2 星以下怪兽（守备）', cands.map((x) => ({ label: x.def.name, value: x.uid, card: x })), true);
          const t = cands.find((x) => x.uid === v);
          if (t) { await this.effectFx(c, `召唤成功！从墓地把「${t.def.name}」守备表示特殊召唤。`); this.removeFrom(pl.gy, t); this.place(p, t, 'def', 'special'); this.log(`↩️ ${t.def.name} 从墓地守备表示特殊召唤`); await this.summonFx(t, 'special'); }
        }
      } else if (c.id === 'debris_dragon') {
        const cands = pl.gy.filter((x) => x.def.kind === 'monster' && x.def.mtype !== 'synchro' && x.def.atk <= 500);
        if (cands.length && this.freeZone(p) >= 0) {
          const v = await this.ask1(p, '碎片龙：从墓地特殊召唤 1 只攻击力 500 以下怪兽', cands.map((x) => ({ label: x.def.name, value: x.uid, card: x })), true);
          const t = cands.find((x) => x.uid === v);
          if (t) { await this.effectFx(c, `召唤成功！从墓地把「${t.def.name}」特殊召唤。`); this.removeFrom(pl.gy, t); this.place(p, t, 'atk', 'special'); this.log(`↩️ ${t.def.name} 从墓地特殊召唤`); await this.summonFx(t, 'special'); }
        }
      } else if (c.id === 'chain_resonator') {
        const hasSynchro = this.faceUpMonsters(p).some((x) => x.def.mtype === 'synchro');
        const cands = pl.deck.filter((x) => x.def.archetype === 'resonator' && x.id !== 'chain_resonator');
        if (hasSynchro && cands.length && this.freeZone(p) >= 0) {
          const v = await this.ask1(p, '链共鸣者：从卡组特殊召唤 1 只共鸣者', cands.slice(0, 1).map((x) => ({ label: x.def.name, value: x.uid, card: x })), true);
          const t = cands.find((x) => x.uid === v);
          if (t) { await this.effectFx(c, `场上有同调怪兽！从卡组特殊召唤「${t.def.name}」。`); this.removeFrom(pl.deck, t); this.shuffle(pl.deck); this.place(p, t, 'atk', 'special'); this.log(`🔗 ${t.def.name} 从卡组特殊召唤`); await this.summonFx(t, 'special'); }
        }
      }
    }

    async flipSummon(p, uid) {
      const c = this.allMonsters(p).find((x) => x.uid === uid);
      if (!c || this.current !== p || this.phase !== 'main' || c.faceUp || c.setTurn === this.turn || c.posChanged) return { ok: false, err: '不能反转召唤' };
      c.faceUp = true; c.pos = 'atk'; c.posChanged = true;
      this.log(`🔄 ${this.P(p).name} 反转召唤 ${c.def.name}`);
      this.changed();
      return { ok: true };
    }

    async changePosition(p, uid) {
      const c = this.allMonsters(p).find((x) => x.uid === uid);
      if (!c || this.current !== p || this.phase !== 'main' || !c.faceUp || c.posChanged || c.summonTurn === this.turn || c.attacks > 0) return { ok: false, err: '不能改变表示形式' };
      c.pos = c.pos === 'atk' ? 'def' : 'atk'; c.posChanged = true;
      this.log(`↕️ ${c.def.name} 变为${c.pos === 'atk' ? '攻击' : '守备'}表示`);
      this.changed();
      return { ok: true };
    }

    canViceDragon(p, c) {
      return c.id === 'vice_dragon' && this.current === p && this.phase === 'main' && this.allMonsters(p).length === 0 && this.allMonsters(this.opp(p)).length > 0;
    }
    async specialFromHand(p, uid) {
      const pl = this.P(p);
      const c = pl.hand.find((x) => x.uid === uid);
      if (!c || !this.canViceDragon(p, c)) return { ok: false, err: '不能特殊召唤' };
      this.removeFrom(pl.hand, c);
      this.place(p, c, 'atk', 'special');
      c.atkMod = -Math.floor(c.def.atk / 2); c.defMod = -Math.floor(c.def.def / 2);
      this.log(`🐉 ${pl.name} 从手牌特殊召唤 ${c.def.name}（攻守减半 ${this.atk(c)}/${this.defv(c)}）`);
      await this.summonFx(c, 'special');
      await this.effectFx(c, `自己场上没有怪兽，从手牌特殊召唤！代价是攻守减半：${this.atk(c)} / ${this.defv(c)}。`);
      this.changed();
      return { ok: true };
    }

    canQuillbolt(p, c) {
      return c.id === 'quillbolt' && this.current === p && this.phase === 'main' && this.P(p).gy.includes(c)
        && this.freeZone(p) >= 0 && this.faceUpMonsters(p).some((x) => x.def.tuner);
    }
    async quillboltRevive(p, uid) {
      const pl = this.P(p);
      const c = pl.gy.find((x) => x.uid === uid);
      if (!c || !this.canQuillbolt(p, c)) return { ok: false, err: '条件不满足' };
      this.removeFrom(pl.gy, c);
      this.place(p, c, 'def', 'special');
      this.log(`🦔 刺猬从墓地守备表示特殊召唤`);
      await this.effectFx(c, '自己场上有调整，刺猬从墓地爬回来了！');
      await this.summonFx(c, 'special');
      this.changed();
      return { ok: true };
    }

    // ---------- 同调召唤 ----------
    synchroCombos(p, sc) {
      const mats = this.faceUpMonsters(p);
      const out = [];
      const n = mats.length;
      for (let mask = 1; mask < (1 << n); mask++) {
        const set = mats.filter((_, i) => mask & (1 << i));
        if (set.length < 2) continue;
        const tuners = set.filter((x) => x.def.tuner);
        if (tuners.length !== 1) continue;
        if (sc.def.needTuner && tuners[0].id !== sc.def.needTuner) continue;
        const sum = set.reduce((s, x) => s + this.level(x), 0);
        if (sum === this.level(sc)) out.push(set);
      }
      return out;
    }
    synchroOptions(p) {
      if (this.current !== p || this.phase !== 'main') return [];
      return this.P(p).extra.map((sc) => ({ sc, combos: this.synchroCombos(p, sc) })).filter((o) => o.combos.length);
    }
    validMaterials(p, sc, uids) {
      return this.synchroCombos(p, sc).find((set) => set.length === uids.length && set.every((m) => uids.includes(m.uid))) || null;
    }

    async synchroSummon(p, extraUid, materialUids) {
      const pl = this.P(p);
      const sc = pl.extra.find((x) => x.uid === extraUid);
      if (!sc || this.current !== p || this.phase !== 'main') return { ok: false, err: '不能同调召唤' };
      let set;
      if (materialUids) set = this.validMaterials(p, sc, materialUids);
      else {
        const combos = this.synchroCombos(p, sc);
        if (combos.length === 1) set = combos[0];
        else if (combos.length > 1) {
          const v = await this.ask1(p, `选择 ${sc.def.name} 的同调素材`, combos.map((s, i) => ({ label: s.map((m) => `${m.def.name}★${this.level(m)}`).join(' + '), value: i })));
          set = combos[v == null ? 0 : v];
        }
      }
      if (!set) return { ok: false, err: `素材不满足：需要 1 只调整 + 非调整，等级合计 ${this.level(sc)}` };
      const zone = pl.monsters.indexOf(set[0]);
      this.log(`🌠 ${pl.name}：${set.map((m) => `${m.def.name}(★${this.level(m)})`).join(' + ')} 调和！`);
      this.changed();
      await this.fx({ type: 'synchro', card: sc, materials: set.slice(), p });
      for (const m of set) this.toGY(m);
      this.removeFrom(pl.extra, sc);
      this.place(p, sc, 'atk', 'synchro', zone);
      this.changed();
      await this.fx({ type: 'synchroLand', card: sc });
      for (const m of set) if (m.id === 'tuningware') { this.draw(p); this.log('调和装置：抽 1 张卡'); await this.effectFx(m, '作为同调素材送去墓地，抽 1 张卡！'); }
      this.log(`✨ 同调召唤！${sc.def.name}（★${this.level(sc)} ATK ${this.atk(sc)}）`);
      if (sc.id === 'junk_warrior') {
        const bonus = this.faceUpMonsters(p).filter((x) => x !== sc && this.level(x) <= 2).reduce((s, x) => s + this.atk(x), 0);
        if (bonus > 0) { sc.atkMod += bonus; this.log(`废品战士攻击力上升 ${bonus} → ${this.atk(sc)}`); await this.effectFx(sc, `吸收场上 2 星以下怪兽的力量！攻击力上升 ${bonus} → ${this.atk(sc)}`); }
      }
      this.changed();
      return { ok: true, card: sc };
    }

    // ---------- 星尘龙：无效破坏 ----------
    async destroyNegated(actor, sourceName, sourceCard) {
      const defender = this.opp(actor);
      const sd = this.faceUpMonsters(defender).find((x) => x.id === 'stardust');
      if (!sd) return false;
      const use = await this.yesNo(defender, `${this.P(actor).name} 发动「${sourceName}」。解放星尘龙无效并破坏？`);
      if (!use) return false;
      this.log(`🌌 星尘龙：「胜利之光」！解放自身，无效「${sourceName}」`);
      await this.effectFx(sd, `胜利之光！解放自身，无效「${sourceName}」并破坏。结束阶段回到场上。`);
      await this.kill(sd, '解放自身', 'tribute');
      this.pendingReturn.push({ card: sd });
      if (sourceCard && (this.zoneOf(sourceCard) || this.P(actor).hand.includes(sourceCard))) {
        if (this.zoneOf(sourceCard)) await this.kill(sourceCard, '被破坏');
      }
      this.changed();
      return true;
    }

    // ---------- 魔法陷阱 ----------
    spellTargetsOk(p, c) {
      const pl = this.P(p), o = this.opp(p);
      switch (c.id) {
        case 'tuning': return pl.deck.some((x) => x.def.archetype === 'synchron');
        case 'double_summon': return true;
        case 'monster_reborn': return this.freeZone(p) >= 0 && this.players.some((s) => s.gy.some((x) => x.def.kind === 'monster'));
        case 'fissure': return this.faceUpMonsters(o).length > 0;
        case 'rush_recklessly': return this.faceUpMonsters(p).length > 0;
        default: return false;
      }
    }
    canActivateSpell(p, c) {
      if (c.def.kind !== 'spell' || this.current !== p) return false;
      const okPhase = this.phase === 'main' || (c.id === 'rush_recklessly' && this.phase === 'battle');
      if (!okPhase) return false;
      const fromHand = this.P(p).hand.includes(c);
      if (fromHand && this.freeZone(p, 'st') < 0) return false;
      return this.spellTargetsOk(p, c);
    }

    async activateSpell(p, uid) {
      const pl = this.P(p);
      const c = pl.hand.find((x) => x.uid === uid) || pl.st.find((x) => x && x.uid === uid);
      if (!c || !this.canActivateSpell(p, c)) return { ok: false, err: '现在不能发动' };
      if (pl.hand.includes(c)) { this.removeFrom(pl.hand, c); pl.st[this.freeZone(p, 'st')] = c; }
      c.faceUp = true;
      pl.spellUsed = true;
      this.log(`📗 ${pl.name} 发动魔法「${c.def.name}」`);
      this.changed();
      await this.fx({ type: 'activate', card: c, p });
      await this.resolveSpell(p, c);
      if (this.zoneOf(c)) this.toGY(c);
      this.changed();
      return { ok: true };
    }

    async resolveSpell(p, c) {
      const pl = this.P(p), o = this.opp(p);
      if (c.id === 'tuning') {
        const cands = pl.deck.filter((x) => x.def.archetype === 'synchron');
        const t = cands[0];
        if (t) { this.removeFrom(pl.deck, t); pl.hand.push(t); this.shuffle(pl.deck); this.log(`🔍 ${t.def.name} 加入手牌`); }
        if (pl.deck.length) { const m = pl.deck.shift(); pl.gy.push(m); this.log(`卡组顶 ${m.def.name} 送去墓地`); }
      } else if (c.id === 'double_summon') {
        pl.summonsLeft += 1; this.log('这回合可以再通常召唤 1 次');
      } else if (c.id === 'monster_reborn') {
        const cands = [];
        for (const s of this.players) for (const x of s.gy) if (x.def.kind === 'monster') cands.push(x);
        const v = await this.ask1(p, '死者苏生：选择墓地的怪兽', cands.map((x) => ({ label: `${x.def.name}（${x.owner === p ? '己方' : '对方'}墓地，ATK ${x.def.atk}）`, value: x.uid, card: x })), false, { kind: 'reborn' });
        const t = cands.find((x) => x.uid === v);
        if (t && this.freeZone(p) >= 0) {
          this.removeFrom(this.P(t.owner).gy, t);
          this.place(p, t, 'atk', 'special');
          this.log(`⚱️ ${t.def.name} 复活！`);
          await this.summonFx(t, 'special');
        }
      } else if (c.id === 'fissure') {
        if (await this.destroyNegated(p, c.def.name, c)) return;
        const ms = this.faceUpMonsters(o);
        if (!ms.length) return;
        const low = Math.min(...ms.map((x) => this.atk(x)));
        const lows = ms.filter((x) => this.atk(x) === low);
        let t = lows[0];
        if (lows.length > 1) { const v = await this.ask1(p, '地裂：选择攻击力最低的怪兽', lows.map((x) => ({ label: x.def.name, value: x.uid, card: x }))); t = lows.find((x) => x.uid === v) || t; }
        await this.kill(t, '被地裂破坏');
      } else if (c.id === 'rush_recklessly') {
        const ms = this.faceUpMonsters(p);
        const v = await this.ask1(p, '猛进：选择自己的怪兽', ms.map((x) => ({ label: `${x.def.name}（${this.atk(x)}）`, value: x.uid, card: x })));
        const t = ms.find((x) => x.uid === v) || ms[0];
        t.tempAtk += 700; this.log(`${t.def.name} 攻击力 +700 → ${this.atk(t)}`);
        await this.fx({ type: 'buff', card: t, n: 700 });
      }
    }

    async setSpellTrap(p, uid) {
      const pl = this.P(p);
      const c = pl.hand.find((x) => x.uid === uid);
      const z = this.freeZone(p, 'st');
      if (!c || c.def.kind === 'monster' || this.current !== p || this.phase !== 'main' || z < 0) return { ok: false, err: '不能盖放' };
      this.removeFrom(pl.hand, c);
      pl.st[z] = c; c.faceUp = false; c.setTurn = this.turn;
      this.log(`🂠 ${pl.name} 盖放了 1 张魔陷`);
      this.changed();
      return { ok: true };
    }

    // ---------- 技能 ----------
    canUseSkill(p) {
      const pl = this.P(p);
      if (pl.skillUsed || this.current !== p || this.phase !== 'main') return false;
      if (pl.skill === 'gather_stars') return pl.deck.some((x) => x.def.tuner);
      if (pl.skill === 'kings_presence') return pl.lp <= this.P(this.opp(p)).lp && pl.summonsLeft > 0
        && pl.hand.some((x) => x.def.kind === 'monster' && this.level(x) >= 5) && this.freeZone(p) >= 0;
      return false;
    }
    async useSkill(p) {
      const pl = this.P(p);
      if (!this.canUseSkill(p)) return { ok: false, err: '技能条件不满足' };
      pl.skillUsed = true;
      this.log(`🎴 ${pl.name} 发动技能「${SKILLS[pl.skill].name}」`);
      await this.fx({ type: 'skill', p, skill: SKILLS[pl.skill] });
      if (pl.skill === 'gather_stars') {
        const seen = new Set();
        const cands = pl.deck.filter((x) => x.def.tuner && !seen.has(x.id) && seen.add(x.id));
        const v = await this.ask1(p, '选择加入手牌的调整', cands.map((x) => ({ label: `${x.def.name} ★${x.def.level}`, value: x.uid, card: x })));
        const t = cands.find((x) => x.uid === v) || cands[0];
        this.removeFrom(pl.deck, t); pl.hand.push(t); this.shuffle(pl.deck);
        this.log(`🔍 ${t.def.name} 加入手牌`);
      } else if (pl.skill === 'kings_presence') {
        pl.noTribute = true;
        this.log('这回合下一次 5 星以上怪兽的通常召唤不需要解放');
      }
      this.changed();
      return { ok: true };
    }

    // ---------- 战斗 ----------
    canAttack(p, c) {
      return this.current === p && this.phase === 'battle' && this.turn > 1 && c && c.faceUp && c.pos === 'atk' && c.attacks === 0
        && this.P(p).monsters.includes(c);
    }
    attackTargets(p, c) {
      if (!this.canAttack(p, c)) return [];
      const opps = this.allMonsters(this.opp(p));
      return opps.length ? opps.map((m) => m.uid) : ['direct'];
    }

    async attack(p, attackerUid, targetUid) {
      const o = this.opp(p);
      const a = this.allMonsters(p).find((x) => x.uid === attackerUid);
      if (!this.canAttack(p, a)) return { ok: false, err: '这只怪兽不能攻击' };
      const opps = this.allMonsters(o);
      let t = null;
      if (targetUid === 'direct' || targetUid == null) {
        if (opps.length) return { ok: false, err: '对方场上有怪兽，不能直接攻击' };
      } else {
        t = opps.find((x) => x.uid === targetUid);
        if (!t) return { ok: false, err: '目标无效' };
      }
      a.attacks += 1;
      this.log(`🗡 ${a.def.name}（${this.atk(a)}）攻击 ${t ? (t.faceUp ? t.def.name : '里侧怪兽') : '直接攻击'}`);
      this.changed();
      await this.fx({ type: 'declare', attacker: a, target: t, p });

      const res = await this.attackTrapWindow(p, a);
      if (this.over()) return { ok: true };
      if (res.negated || !this.allMonsters(p).includes(a)) { this.changed(); return { ok: true }; }
      if (t && !this.allMonsters(o).includes(t)) { this.changed(); return { ok: true }; }

      if (!t) {
        await this.fx({ type: 'clash', attacker: a, target: null, p });
        await this.hurt(o, res.noDamage ? 0 : this.atk(a), a.def.name + ' 直接攻击');
        this.changed();
        return { ok: true };
      }
      await this.resolveBattle(p, a, t, res);
      this.changed();
      return { ok: true };
    }

    async attackTrapWindow(p, a) {
      const o = this.opp(p), op = this.P(o);
      const res = { negated: false, noDamage: false };
      const traps = op.st.filter((x) => x && !x.faceUp && x.def.kind === 'trap' && x.def.trigger === 'attack' && x.setTurn < this.turn);
      if (!traps.length) return res;
      const v = await this.ask1(o, `${a.def.name}（${this.atk(a)}）攻击宣言！要发动陷阱吗？`,
        traps.map((x) => ({ label: `发动「${x.def.name}」`, value: x.uid, card: x })), true, { kind: 'attackTrap', attacker: a });
      const trap = traps.find((x) => x.uid === v);
      if (!trap) return res;
      trap.faceUp = true;
      this.log(`📕 ${op.name} 发动陷阱「${trap.def.name}」`);
      this.changed();
      await this.fx({ type: 'activate', card: trap, p: o });
      if (trap.def.destroys && await this.destroyNegated(o, trap.def.name, trap)) return res;
      if (trap.id === 'sakuretsu') {
        if (this.allMonsters(p).includes(a)) await this.kill(a, '被炸裂装甲破坏');
        res.negated = true;
      } else if (trap.id === 'mirror_force') {
        for (const m of this.allMonsters(p)) if (m.faceUp && m.pos === 'atk') await this.kill(m, '被反射镜力破坏');
        res.negated = true;
      } else if (trap.id === 'scrap_iron') {
        res.negated = true;
        this.log('攻击被无效，废铁稻草人再次盖放');
        trap.faceUp = false; trap.setTurn = this.turn;
        return res;
      } else if (trap.id === 'defense_draw') {
        res.noDamage = true;
        this.draw(o);
        this.log(`${op.name} 这次战斗伤害为 0，抽 1 张卡`);
      }
      if (this.zoneOf(trap)) this.toGY(trap);
      return res;
    }

    battleIndestructible(c, vs) {
      if (c.id === 'dark_resonator' && !c.used.res) { c.used.res = true; this.log('黑暗共鸣者：这次不会被战斗破坏'); this.laterFx = { card: c, text: '共鸣屏障！每回合 1 次，不会被战斗破坏。' }; return true; }
      if (c.id === 'sonic_chick' && this.atk(vs) >= 1900) { this.log('音速雏鸡：不会被攻击力 1900 以上的怪兽破坏'); this.laterFx = { card: c, text: '对手攻击力 1900 以上，音速雏鸡不会被战斗破坏！' }; return true; }
      return false;
    }

    async resolveBattle(p, a, t, res) {
      const o = this.opp(p);
      const wasDef = t.pos === 'def';
      if (!t.faceUp) { t.faceUp = true; this.log(`里侧怪兽翻开：${t.def.name}（${this.atk(t)}/${this.defv(t)}）`); this.changed(); await this.fx({ type: 'flip', card: t }); }

      // 伤害计算前效果
      if (a.id === 'catastor' || t.id === 'catastor') {
        const victim = a.id === 'catastor' ? t : a;
        const actor = a.id === 'catastor' ? p : o;
        if (victim.def.attr !== '暗') await this.effectFx(a.id === 'catastor' ? a : t, `与非暗属性怪兽「${victim.def.name}」战斗，伤害计算前直接破坏！`);
        if (victim.def.attr !== '暗' && !(await this.destroyNegated(actor, '正义盟军·灾亡'))) {
          await this.kill(victim, '被灾亡破坏'); return;
        }
      }
      if (a.id === 'exploder' && this.atk(t) <= this.atk(a)) {
        const use = await this.yesNo(p, `爆炸翼龙：直接破坏 ${t.def.name} 并给予 ${this.atk(t)} 伤害？`);
        if (use && !(await this.destroyNegated(p, '爆炸翼龙'))) {
          const dmg = this.atk(t);
          await this.effectFx(a, `爆炸！不进行伤害计算，破坏「${t.def.name}」并给予 ${dmg} 点伤害！`);
          await this.kill(t, '被爆炸翼龙破坏');
          await this.hurt(o, dmg, '爆炸翼龙');
          return;
        }
      }
      let halved = 0;
      if (a.id === 'turbo_warrior' && t.def.mtype === 'synchro' && this.level(t) >= 6) {
        halved = Math.floor(this.atk(t) / 2); t.tempAtk -= halved; this.log(`涡轮战士：${t.def.name} 攻击力减半 → ${this.atk(t)}`); await this.effectFx(a, `涡轮冲击！「${t.def.name}」攻击力减半 → ${this.atk(t)}`);
      }
      let bonus = 0;
      if (a.id === 'nitro_warrior' && this.P(p).spellUsed && !a.used.nitro) { a.used.nitro = true; bonus = 1000; this.log('氮气战士：攻击力 +1000！'); await this.effectFx(a, '这回合发动过魔法！氮气全开，攻击力 +1000！'); }

      const av = this.atk(a, { battleBonus: bonus });
      await this.fx({ type: 'clash', attacker: a, target: t, p, av });
      if (!wasDef) {
        const tv = this.atk(t);
        if (av > tv) {
          if (!this.battleIndestructible(t, a)) await this.kill(t, '被战斗破坏');
          if (!res.noDamage) await this.hurt(o, av - tv, '战斗');
        } else if (av < tv) {
          if (!this.battleIndestructible(a, t)) await this.kill(a, '被战斗破坏');
          await this.hurt(p, tv - av, '战斗');
        } else if (av > 0) {
          if (!this.battleIndestructible(t, a)) await this.kill(t, '同归于尽');
          if (!this.battleIndestructible(a, t)) await this.kill(a, '同归于尽');
        }
      } else {
        const dv = this.defv(t);
        if (av > dv) {
          if (!this.battleIndestructible(t, a)) await this.kill(t, '被战斗破坏');
          if (a.def.pierce && !res.noDamage) await this.hurt(o, av - dv, '贯通');
        } else if (av < dv) {
          await this.hurt(p, dv - av, '反弹');
        }
      }
      if (this.laterFx) { const lf = this.laterFx; this.laterFx = null; await this.effectFx(lf.card, lf.text); }
      if (halved && this.zoneOf(t)) t.tempAtk += halved;
      if (this.over()) return;
      if (a.id === 'red_dragon' && wasDef && this.allMonsters(p).includes(a)) {
        const defs = this.allMonsters(o).filter((x) => x.pos === 'def');
        if (defs.length && !(await this.destroyNegated(p, '红莲魔龙'))) {
          this.log('🔥 红莲魔龙：「深红地狱烈焰」！');
          await this.effectFx(a, '深红地狱烈焰！破坏对方场上全部守备表示怪兽！');
          for (const m of defs) await this.kill(m, '被红莲魔龙破坏');
        }
      }
    }

    // ---------- 合法行动列表（UI 与 AI 共用） ----------
    handActions(p, c) {
      const acts = [];
      if (this.current !== p || this.over()) return acts;
      if (c.def.kind === 'monster') {
        if (this.canNormalSummon(p, c)) {
          const need = this.tributesNeeded(p, c);
          acts.push({ key: 'summon', label: need ? `解放 ${need} 只召唤` : '通常召唤' });
          if (need === 0) acts.push({ key: 'set', label: '盖放' });
          else acts.push({ key: 'setTribute', label: `解放 ${need} 只盖放` });
        }
        if (this.canViceDragon(p, c)) acts.push({ key: 'vice', label: '特殊召唤（攻守减半）' });
      } else {
        if (this.canActivateSpell(p, c)) acts.push({ key: 'activate', label: '发动' });
        if (this.phase === 'main' && this.freeZone(p, 'st') >= 0) acts.push({ key: 'setST', label: '盖放' });
      }
      return acts;
    }
  }

  const api = { Duel, RULES, rng };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YGOEngine = api;
})(this);
