(function (root) {
  'use strict';

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  function cardValue(d, c) {
    if (!c) return 0;
    if (c.def.kind !== 'monster') return 900;
    return (c.def.mtype === 'synchro' ? 1500 : 0) + c.def.atk + (c.def.tuner ? 400 : 0);
  }

  function subsetSums(levels) {
    let sums = new Set([0]);
    for (const l of levels) { const n = new Set(sums); for (const s of sums) n.add(s + l); sums = n; }
    sums.delete(0);
    return sums;
  }

  // 如果召唤这只调整，能否同调出东西？返回可达的最高同调攻击力
  function synchroPotential(d, p, tuner) {
    const pl = d.P(p);
    const nonTuners = d.faceUpMonsters(p).filter((x) => !x.def.tuner).map((x) => d.level(x));
    if (tuner.id === 'junk_synchron') {
      const g = pl.gy.filter((x) => x.def.kind === 'monster' && x.def.mtype !== 'synchro' && d.level(x) <= 2);
      if (g.length && d.allMonsters(p).length < 2) nonTuners.push(Math.max(...g.map((x) => d.level(x))));
    }
    const sums = subsetSums(nonTuners);
    let best = 0;
    for (const sc of pl.extra) {
      if (sc.def.needTuner && sc.def.needTuner !== tuner.id) continue;
      if (sums.has(d.level(sc) - d.level(tuner))) best = Math.max(best, sc.def.atk);
    }
    return best;
  }

  function oppBestAtk(d, p) {
    const ms = d.faceUpMonsters(d.opp(p));
    return ms.length ? Math.max(...ms.map((x) => d.atk(x))) : 0;
  }

  const AI = {
    delay: 0,

    async choose(d, p, req) {
      const opts = req.options || [];
      if (!opts.length) return [];
      if (req.kind === 'yesno') return [true];
      if (req.kind === 'attackTrap') {
        const a = req.attacker;
        const av = d.atk(a);
        const mine = d.allMonsters(p);
        const threat = !mine.length ? av >= 800 : av >= 1500 || mine.some((m) => m.faceUp && (m.pos === 'atk' ? d.atk(m) : d.defv(m)) < av);
        if (!threat) return [];
        const pref = ['mirror_force', 'sakuretsu', 'scrap_iron', 'defense_draw'];
        for (const id of pref) {
          const o = opts.find((x) => x.card && x.card.id === id);
          if (!o) continue;
          if (id === 'mirror_force' && d.allMonsters(d.opp(p)).filter((m) => m.faceUp && m.pos === 'atk').length < 1) continue;
          return [o.value];
        }
        return [];
      }
      const withCard = opts.filter((o) => o.card);
      if (req.kind === 'tribute' || req.kind === 'discard') {
        const sorted = withCard.slice().sort((x, y) => cardValue(d, x.card) - cardValue(d, y.card));
        return sorted.slice(0, req.min || 1).map((o) => o.value);
      }
      if (withCard.length) {
        const best = withCard.slice().sort((x, y) => (d.level(y.card) * 1000 + y.card.def.atk) - (d.level(x.card) * 1000 + x.card.def.atk));
        if (req.kind === 'reborn') best.sort((x, y) => cardValue(d, y.card) - cardValue(d, x.card));
        return [best[0].value];
      }
      return [opts[0].value];
    },

    async step(d, fn) { const r = await fn(); if (AI.delay) await wait(AI.delay); return r; },

    async mainPhase(d, p) {
      const pl = d.P(p);
      for (let guard = 0; guard < 30 && !d.over() && d.phase === 'main'; guard++) {
        let acted = false;
        const hand = pl.hand.slice();

        // 技能
        if (d.canUseSkill(p)) {
          const hasTuner = hand.some((c) => c.def.tuner) || d.faceUpMonsters(p).some((c) => c.def.tuner);
          const ob0 = oppBestAtk(d, p);
          const kingsUseful = pl.skill === 'kings_presence' && d.allMonsters(p).length === 0
            && hand.some((c) => c.def.kind === 'monster' && d.level(c) >= 5 && c.def.atk >= ob0);
          if ((pl.skill === 'gather_stars' && !hasTuner) || kingsUseful) {
            await AI.step(d, () => d.useSkill(p)); continue;
          }
        }
        // 魔法
        for (const c of hand) {
          if (c.def.kind !== 'spell' || !d.canActivateSpell(p, c)) continue;
          let go = false;
          if (c.id === 'tuning') go = !hand.some((x) => x.id === 'junk_synchron');
          if (c.id === 'fissure') go = true;
          if (c.id === 'monster_reborn') go = [0, 1].some((i) => d.P(i).gy.some((x) => x.def.kind === 'monster' && x.def.atk >= 1800));
          if (c.id === 'double_summon') go = pl.summonsLeft === 0 && hand.some((x) => x.def.kind === 'monster' && x.def.mtype !== 'synchro' && d.level(x) <= 4) && d.freeZone(p) >= 0;
          if (go) { await AI.step(d, () => d.activateSpell(p, c.uid)); acted = true; break; }
        }
        if (acted) continue;
        // 毁灭龙
        const vice = hand.find((c) => d.canViceDragon(p, c));
        if (vice && !hand.some((c) => d.canNormalSummon(p, c) && d.tributesNeeded(p, c) === 0 && c.def.atk >= 1800)) {
          await AI.step(d, () => d.specialFromHand(p, vice.uid)); continue;
        }
        // 刺猬
        const q = pl.gy.find((c) => d.canQuillbolt(p, c));
        if (q) { await AI.step(d, () => d.quillboltRevive(p, q.uid)); continue; }
        // 同调
        // 只做“升级”的同调：同调怪兽攻击力要高于素材里最强的那只
        let synPick = null;
        for (const o of d.synchroOptions(p).sort((x, y) => y.sc.def.atk - x.sc.def.atk)) {
          const combo = o.combos.slice().sort((x, y) => Math.max(...x.map((m) => d.atk(m))) - Math.max(...y.map((m) => d.atk(m))))[0];
          if (o.sc.def.atk > Math.max(...combo.map((m) => d.atk(m)))) { synPick = { sc: o.sc, combo }; break; }
        }
        if (synPick) { await AI.step(d, () => d.synchroSummon(p, synPick.sc.uid, synPick.combo.map((m) => m.uid))); continue; }
        // 通常召唤
        if (pl.summonsLeft > 0) {
          const cands = hand.filter((c) => d.canNormalSummon(p, c));
          let best = null, bestScore = -1;
          for (const c of cands) {
            const need = d.tributesNeeded(p, c);
            let score = c.def.atk;
            if (need > 0) {
              const fodder = d.allMonsters(p).map((m) => cardValue(d, m)).sort((a, b) => a - b).slice(0, need).reduce((s, v) => s + v, 0);
              score = c.def.atk - fodder;
              if (score < 300) continue;
            }
            if (c.def.tuner) { const pot = synchroPotential(d, p, c); if (pot) score = pot + 500; }
            if (c.id === 'chain_resonator' && d.faceUpMonsters(p).some((x) => x.def.mtype === 'synchro')) score += 1500;
            if (score > bestScore) { bestScore = score; best = c; }
          }
          if (best) {
            const ob = oppBestAtk(d, p);
            const usefulFaceUp = best.def.tuner && synchroPotential(d, p, best) > 0;
            const set = !usefulFaceUp && best.def.atk < ob && best.def.def >= best.def.atk && !pl.noTribute;
            await AI.step(d, () => d.normalSummon(p, best.uid, { set }));
            continue;
          }
        }
        // 盖陷阱
        const trap = hand.find((c) => c.def.kind === 'trap' && d.freeZone(p, 'st') >= 0);
        if (trap) { await AI.step(d, () => d.setSpellTrap(p, trap.uid)); continue; }
        // 改守备
        const ob = oppBestAtk(d, p);
        const weak = d.faceUpMonsters(p).find((m) => m.pos === 'atk' && d.atk(m) < ob && !m.posChanged && m.summonTurn !== d.turn && d.defv(m) > d.atk(m));
        if (weak) { await AI.step(d, () => d.changePosition(p, weak.uid)); continue; }
        const strong = d.faceUpMonsters(p).find((m) => m.pos === 'def' && d.atk(m) > ob + 200 && !m.posChanged && m.summonTurn !== d.turn);
        if (strong) { await AI.step(d, () => d.changePosition(p, strong.uid)); continue; }
        const flip = d.allMonsters(p).find((m) => !m.faceUp && m.setTurn !== d.turn && d.atk(m) > ob);
        if (flip) { await AI.step(d, () => d.flipSummon(p, flip.uid)); continue; }
        break;
      }
    },

    pickTarget(d, p, a) {
      const o = d.opp(p);
      const opps = d.allMonsters(o);
      if (!opps.length) return 'direct';
      const av = d.atk(a);
      let best = null, bestScore = 0;
      for (const t of opps) {
        let score = 0;
        if (!t.faceUp) score = av >= 1800 ? 500 : 0;
        else if (t.pos === 'atk') {
          const tv = d.atk(t);
          if (av > tv) score = 1000 + tv + (av - tv);
          else if (av === tv && cardValue(d, t) > cardValue(d, a)) score = 300;
        } else {
          const dv = d.defv(t);
          if (av > dv) score = 800 + t.def.atk + (a.def.pierce ? av - dv : 0) + (a.id === 'red_dragon' ? 1500 : 0);
        }
        if (a.id === 'exploder' && t.faceUp && d.atk(t) <= av) score = 3000 + d.atk(t);
        if (a.id === 'catastor' && t.faceUp && t.def.attr !== '暗') score = 2500 + t.def.atk;
        if (score > bestScore) { bestScore = score; best = t.uid; }
      }
      return best;
    },

    async battlePhase(d, p) {
      if (d.turn <= 1) return;
      await AI.step(d, () => d.enterBattle());
      for (let guard = 0; guard < 10 && !d.over(); guard++) {
        const attackers = d.allMonsters(p).filter((m) => d.canAttack(p, m)).sort((x, y) => d.atk(y) - d.atk(x));
        let did = false;
        for (const a of attackers) {
          let tgt = AI.pickTarget(d, p, a);
          if (tgt == null) {
            // 猛进能不能帮忙
            const rush = d.P(p).hand.find((c) => c.id === 'rush_recklessly' && d.canActivateSpell(p, c));
            if (rush) {
              const o = d.opp(p);
              const can = d.faceUpMonsters(o).some((t) => (t.pos === 'atk' ? d.atk(t) : d.defv(t)) < d.atk(a) + 700);
              if (can) {
                await AI.step(d, () => d.activateSpell(p, rush.uid));
                tgt = AI.pickTarget(d, p, a);
              }
            }
          }
          if (tgt == null || !d.canAttack(p, a)) continue;
          await AI.step(d, () => d.attack(p, a.uid, tgt));
          did = true;
          break;
        }
        if (!did) break;
      }
    },

    async takeTurn(d, p) {
      await AI.mainPhase(d, p);
      if (d.over()) return;
      await AI.battlePhase(d, p);
      if (d.over()) return;
      await AI.step(d, () => d.endTurn());
    },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = AI; else root.YGOAI = AI;
})(this);
