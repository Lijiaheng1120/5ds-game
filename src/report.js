(function (root) {
  'use strict';
  const Cards = (typeof module !== 'undefined' && module.exports) ? require('./cards.js') : root.YGOCards;
  const Lab = (typeof module !== 'undefined' && module.exports) ? require('./decklab.js') : root.YGODeckLab;
  const { CARDS, isExtra } = Cards;

  function cardState(d, c, hidden) {
    if (!c) return null;
    if (hidden) return { id: null, name: '盖卡', faceUp: false, pos: c.pos, atk: null, def: null, level: null, tuner: false };
    const monster = c.def.kind === 'monster';
    return { id: c.id, name: c.def.name, pos: c.pos, faceUp: !!c.faceUp,
      atk: monster ? d.atk(c) : null, def: monster ? d.defv(c) : null, level: monster ? d.level(c) : null,
      ...(c.def.mtype === 'xyz' ? { materials: c.overlay?.length || 0 } : {}),
      tuner: monster && (!!c.def.tuner || c.tunerTurn === d.turn) };
  }
  function playerState(d, p, me) {
    const pl = d.P(p), mine = p === me;
    return { name: pl.name, lp: pl.lp, hand: pl.hand.length, deck: pl.deck.length, gy: pl.gy.length, extra: pl.extra.length,
      banished: pl.banished.length, speed: pl.speedCounters || 0, shield: pl.speedShield || 0, skillUsed: !!pl.skillUsed,
      monsters: pl.monsters.map((c) => cardState(d, c, c && !c.faceUp && !mine)),
      st: pl.st.map((c) => cardState(d, c, c && !c.faceUp && !mine)) };
  }
  function classify(message) {
    if (/获胜|LP 归零|卡组抽空/.test(message)) return 'result';
    if (/，(超量|仪式)召唤「/.test(message)) return 'advanced';
    if (/同调召唤|调和！/.test(message)) return 'synchro';
    if (/融合召唤[「！]/.test(message)) return 'fusion';
    if (/受到 \d+ 点伤害/.test(message)) return 'damage';
    if (/攻击/.test(message)) return 'attack';
    if (/发动|技能/.test(message)) return 'activate';
    if (/召唤|特殊召唤|复活/.test(message)) return 'summon';
    if (/破坏|除外|送去墓地/.test(message)) return 'remove';
    if (/抽卡|抽 \d+ 张/.test(message)) return 'draw';
    if (/第 \d+ 回合|阶段/.test(message)) return 'phase';
    return 'info';
  }
  function important(type, message) {
    if (['result', 'synchro', 'fusion', 'advanced', 'damage', 'remove'].includes(type) || message.includes('融合召唤')) return true;
    const m = message.match(/受到 (\d+) 点伤害/); return !!(m && +m[1] >= 1500);
  }
  function capture(d, me, message) {
    if (!d) return null;
    let canSynchro = [];
    try { if (d.current === me && d.phase === 'main') canSynchro = d.synchroOptions(me).map((o) => o.sc.def.name); } catch (e) { canSynchro = []; }
    const type = classify(message), key = important(type, message);
    return { turn: d.turn, phase: d.phase, actor: d.current, actorName: d.P(d.current).name, type, important: key, message,
      canSynchro, players: [playerState(d, 0, me), playerState(d, 1, me)] };
  }
  // 只在实际操作前查验可发动的魔法，不把结算中暂时出现的组合当作机会。
  // 不保存魔法和素材来源，重复的目标只显示一次。
  function fusionTargets(d, me) {
    const pl = d.P(me), targets = new Set(), used = new Set();
    if (!pl.extra.some(c => c.def.mtype === 'fusion')) return [];
    for (const c of pl.hand.concat(pl.st.filter(x => x && !x.faceUp))) {
      if (used.has(c.id) || !c.def.fx?.some(f => f.t === 'act' && f.acts?.[0]?.a === 'fusion')) continue;
      if (!d.canActivateSpell(me, c)) continue;
      used.add(c.id);
      for (const { sc } of d.fusionOptions(me, c.id)) targets.add(sc.def.name);
    }
    return [...targets];
  }
  // 在人类选择前记录当时真正可用的行动，手牌仅计数量。
  function decision(d, me, kind = 'action', chosen = false) {
    const response = kind === 'response';
    const e = capture(d, me, response ? (chosen ? '我方选择响应' : '我方放弃响应') : '我方选择行动');
    e.type = 'decision';
    e.choice = { kind, chosen: !!chosen };
    if (!response && d.current === me) {
      const pl = d.P(me);
      if (d.phase === 'main') {
        e.choice.normal = pl.hand.some((c) => d.canNormalSummon(me, c));
        e.choice.skill = !!d.canUseSkill(me);
        const targets = fusionTargets(d, me);
        if (targets.length) e.canFusion = targets;
        const advanced = d.xyzOptions(me).map(o => o.sc.def.name);
        const spells = pl.hand.concat(pl.st.filter(c => c && !c.faceUp));
        if (spells.some(c => c.id === 'tide_circle' && d.canActivateSpell(me, c)))
          advanced.push(...d.ritualOptions(me).map(o => o.sc.def.name));
        if (advanced.length) e.canAdvanced = advanced;
      }
      if (d.phase === 'battle') {
        const direct = pl.monsters.filter((c) => c && d.canAttack(me, c) && d.attackTargets(me, c).includes('direct'));
        e.choice.direct = direct.reduce((total, c) => total + Math.max(0, d.atk(c)), 0);
      }
    }
    return e;
  }

  // 两方各 9 个数值和 10 个卡位。首帧存非零项，之后只存变动位置与新值。
  // 卡表仅包含可见场上卡的当时数值。里侧卡不写入原 ID，手牌不写入卡名。
  function encodeFrames(events, retained) {
    const cards = [null], refs = new Map(), rows = [], early = [];
    let previous = [];
    function slot(c) {
      if (!c) return 0;
      const data = [c.id, c.pos === 'def' ? 1 : 0, +c.faceUp, c.atk, c.def, c.level, +c.tuner];
      // 保留旧版七列。超量怪兽额外保存当时的素材数量，避免写入隐藏的卡片。
      if (c.materials != null) data.push(c.materials);
      const key = JSON.stringify(data);
      if (!refs.has(key)) { refs.set(key, cards.length); cards.push(data); }
      return refs.get(key);
    }
    for (const e of events) {
      if (rows.length < events.length - retained) {
        const { players, actorName, ...step } = e;
        early.push(step);
      }
      if (!e.players?.[0] || !e.players?.[1]) { rows.push(null); continue; }
      const values = [];
      for (const p of e.players) {
        values.push(p.lp, p.hand, p.deck, p.gy, p.extra, p.banished, p.speed, p.shield, +!!p.skillUsed);
        for (const area of [p.monsters, p.st]) for (let i = 0; i < 5; i++) values.push(slot(area?.[i]));
      }
      const changes = [];
      values.forEach((v, i) => { if ((v || 0) !== (previous[i] || 0)) changes.push(i, v || 0); });
      rows.push(changes);
      previous = values;
    }
    return { v: 1, cards, rows, early };
  }
  function steps(report) {
    const frames = report.frames, recent = report.events || [];
    if (frames?.v !== 1 || !Array.isArray(frames.rows) || !Array.isArray(frames.cards)
      || !Array.isArray(frames.early) || frames.early.length + recent.length !== frames.rows.length
      || !frames.rows.every((row) => row === null || (Array.isArray(row) && !(row.length % 2) && row.every(Number.isFinite)))) return recent;
    const values = Array(38).fill(0);
    const names = [report.mine, report.opp];
    const cards = frames.cards.map((c) => c && ({ id: c[0], name: c[0] ? CARDS[c[0]]?.name || '未知卡' : '盖卡',
      pos: c[1] ? 'def' : 'atk', faceUp: !!c[2], atk: c[3], def: c[4], level: c[5], tuner: !!c[6], ...(c.length === 8 ? { materials: c[7] } : {}) }));
    const area = (k) => values.slice(k, k + 5).map((ref) => cards[ref] || null);
    return frames.early.concat(recent).map((e, i) => {
      const changes = frames.rows[i];
      if (!changes) return e;
      for (let j = 0; j < changes.length; j += 2) values[changes[j]] = changes[j + 1];
      const players = [0, 1].map((side) => {
        const k = side * 19;
        return { name: names[side], lp: values[k], hand: values[k + 1], deck: values[k + 2], gy: values[k + 3],
          extra: values[k + 4], banished: values[k + 5], speed: values[k + 6], shield: values[k + 7], skillUsed: !!values[k + 8],
          monsters: area(k + 9), st: area(k + 14) };
      });
      return { ...e, actorName: names[e.actor], players };
    });
  }
  function groupTurns(events) {
    const map = new Map();
    for (const e of events || []) {
      const k = Math.max(1, e.turn || 1);
      if (!map.has(k)) map.set(k, { turn: k, actor: e.actor, events: [] });
      map.get(k).events.push(e);
    }
    return [...map.values()].sort((a, b) => a.turn - b.turn);
  }
  function damageOf(e) { const m = e.message.match(/受到 (\d+) 点伤害/); return m ? +m[1] : 0; }
  function fusionEvent(e) {
    // 早期战报将融合归为普通召唤；障壁等“无法融合召唤”日志不能计入。
    return e.type === 'fusion' || (e.type === 'summon' && e.message.includes('」融合召唤「'));
  }
  function leavingFusion(e, next) {
    return e.phase === 'main' && Array.isArray(e.canFusion) && e.canFusion.length > 0 &&
      next && (next.turn > e.turn || next.phase === 'end' || next.phase === 'battle');
  }
  function insights(events, opts) {
    const turns = groupTurns(events), out = [];
    const mine = opts.me == null ? 0 : opts.me, win = !!opts.win;
    const damageEvents = events.filter((e) => e.type === 'damage' && damageOf(e) > 0);
    const mineDamage = damageEvents.filter((e) => e.players?.[mine] && e.message.includes(`${e.players[mine].name} 受到`));
    const biggest = mineDamage.sort((a, b) => damageOf(b) - damageOf(a))[0];
    const missed = turns.filter((t) => t.actor === mine && t.events.some((e) => e.canSynchro && e.canSynchro.length)
      && !t.events.some((e) => /同调召唤/.test(e.message)));
    const skippedFusion = events.find((e, i) => e.actor === mine && leavingFusion(e, events[i + 1]));
    // 抽空失败等情况可能在胜负日志之后继续记录一条没有快照的效果文字。
    const final = events.slice().reverse().find((e) => e.type === 'result' && e.players?.[mine]);
    const fp = final?.players[mine];
    if (!win) {
      if (biggest && damageOf(biggest) >= 1500) out.push({ level: 'high', title: `第 ${biggest.turn} 回合承受 ${damageOf(biggest)} 伤害`, text: '这是本局最大的单次失血。回看该事件前的场面，检查是否应提前盖陷阱或改为守备表示。', turn: biggest.turn });
      if (missed.length) out.push({ level: 'mid', title: `有 ${missed.length} 个回合可同调但未同调`, text: `第 ${missed.map((t) => t.turn).join('、')} 回合曾满足同调素材。复盘当时是否有更好的同调目标，或确实需要保留素材。`, turn: missed[0].turn });
      if (skippedFusion) out.push({ level: 'mid', title: `第 ${skippedFusion.turn} 回合离开主要阶段时仍可融合`,
        text: `当时可召唤${skippedFusion.canFusion.join('、')}。回看双方场面，比较立即融合和保留素材的收益。`, turn: skippedFusion.turn });
      if (fp && fp.hand >= 4) out.push({ level: 'mid', title: `败北时仍有 ${fp.hand} 张手牌`, text: '回看这些手牌中是否有能立刻展开、解场或盖放的卡；如果都是高星或条件卡，则应调整卡组结构。' });
      if (Array.isArray(fp?.monsters) && !fp.monsters.some(Boolean)) out.push({ level: 'mid', title: '终局场上没有怪兽', text: '终局缺少怪兽。复盘是否应更早铺设防线；若致死来自效果伤害或可直接攻击怪兽，则应优先检查对应的无效与防护手段。' });
    } else {
      const syn = opts.synchros?.length ?? events.filter((e) => e.actor === mine && e.type === 'synchro' && e.message.includes('同调召唤！')).length;
      const fusion = opts.fusions?.length ?? events.filter((e) => e.actor === mine && fusionEvent(e)).length;
      const summary = [syn && `${syn} 次同调召唤`, fusion && `${fusion} 次融合召唤`].filter(Boolean);
      out.push({ level: 'good', title: summary.length ? '我方完成 ' + summary.join('、') : '我方赢得决斗',
        text: '可以展开下方回合卡片，查看形成胜势的召唤与攻击顺序。' });
    }
    if (opts.deck) {
      const a = Lab.analyze(opts.deck), bad = a.diagnostics.filter((d) => d.severity === 'error' || d.severity === 'warn').slice(0, 2);
      for (const d of bad) out.push({ level: d.severity === 'error' ? 'high' : 'mid', title: '卡组结构提示', text: d.text });
    }
    if (!out.length) out.push({ level: 'info', title: '没有发现明显的单一失误', text: '这局更可能由资源交换和抽牌差异决定。重点比较双方每回合结束时的场面。' });
    return out;
  }
  // 只复制开局时的原始牌表，不保存洗牌结果、实例属性或未公开的手牌。
  function snapshotDeck(deck) {
    if (!deck) return null;
    return { name: deck.name, skill: deck.skill, ace: deck.ace, lp: deck.lp, main: deck.main.slice(), extra: deck.extra.slice(),
      ...(deck.variant ? { variant: deck.variant } : {}) };
  }
  function playableDeck(d) {
    if (!d || !Object.hasOwn(Cards.SKILLS, d.skill)
      || !Array.isArray(d.main) || d.main.length < 20 || d.main.length > 30
      || !Array.isArray(d.extra) || d.extra.length > 6) return false;
    const counts = new Map();
    for (const [i, id] of d.main.concat(d.extra).entries()) {
      if (typeof id !== 'string' || !Object.hasOwn(CARDS, id) || isExtra(CARDS[id]) !== (i >= d.main.length)) return false;
      const n = (counts.get(id) || 0) + 1;
      if (n > 3) return false;
      counts.set(id, n);
    }
    return true;
  }
  function retryDecks(report, lookup = (id) => Cards.PLAYER_DECKS[id]) {
    const decks = report.decks || [lookup(report.myDeckKey), lookup(report.oppKey)];
    if (!Array.isArray(decks) || decks.length !== 2 || !decks.every(playableDeck)) return null;
    return decks.map(snapshotDeck);
  }
  function finalize(events, opts) {
    opts = opts || {};
    const id = opts.id || `r${Date.now()}`;
    const all = (events || []).filter(Boolean);
    const analysis = insights(all, opts);
    const clean = all.slice(-160).map((e) => e.important ? e : { ...e, players: null });
    const frames = encodeFrames(all, clean.length);
    const report = { id, time: opts.time || Date.now(), win: !!opts.win, reason: opts.reason || '', turns: opts.turns || 0,
      mine: opts.mine || all[0]?.players?.[0]?.name || '', opp: opts.opp || all[0]?.players?.[1]?.name || '',
      myDeckKey: opts.myDeckKey || '', oppKey: opts.oppKey || '', custom: !!opts.custom,
      storyId: opts.storyId, mode: opts.mode || (opts.storyId ? 'story' : 'free'), riding: !!opts.riding, frames,
      ...(opts.performance ? { performance: opts.performance } : {}),
      decks: opts.deck && opts.oppDeck ? [snapshotDeck(opts.deck), snapshotDeck(opts.oppDeck)] : undefined,
      hard: !!opts.hard, seed: opts.seed, first: opts.first, oppLP: opts.oppLP, myLP: opts.myLP, events: clean, totalEvents: all.length, insights: analysis };
    // 回合分组由事件推导，不在 localStorage 中重复存储同一组快照。
    Object.defineProperty(report, 'turnGroups', { value: groupTurns(clean) });
    return report;
  }
  function demo() {
    const p = (name, lp, monsters) => ({ name, lp, hand: 3, deck: 17, gy: 2, extra: 5, monsters: (monsters || []).concat(Array(5).fill(null)).slice(0, 5), st: Array(5).fill(null) });
    const card = (id) => ({ id, name: CARDS[id].name, pos: 'atk', faceUp: true, atk: CARDS[id].atk, def: CARDS[id].def, level: CARDS[id].level, tuner: !!CARDS[id].tuner });
    const events = [
      { turn: 2, phase: 'main', actor: 0, type: 'summon', important: false, message: '🌟 不动游星 通常召唤 废品同调士（1300）', canSynchro: [], players: [p('不动游星', 8000, [card('junk_synchron')]), p('杰克·阿特拉斯', 8000)] },
      { turn: 2, phase: 'main', actor: 0, type: 'synchro', important: true, message: '✨ 同调召唤！废品战士（★5 ATK 2300）', canSynchro: ['废品战士'], players: [p('不动游星', 8000, [card('junk_warrior')]), p('杰克·阿特拉斯', 8000)] },
      { turn: 3, phase: 'battle', actor: 1, type: 'damage', important: true, message: '💥 不动游星 受到 3000 点伤害（红莲魔龙 直接攻击），剩余 LP 5000', canSynchro: [], players: [p('不动游星', 5000, [card('junk_warrior')]), p('杰克·阿特拉斯', 8000, [card('red_dragon')])] },
      { turn: 5, phase: 'over', actor: 1, type: 'result', important: true, message: '🏁 不动游星 LP 归零，杰克·阿特拉斯 获胜！', canSynchro: [], players: [p('不动游星', 0, []), p('杰克·阿特拉斯', 6200, [card('red_dragon')])] },
    ];
    return finalize(events, { id: 'demo', win: false, reason: 'LP 归零', turns: 5, mine: '不动游星', opp: '杰克·阿特拉斯', me: 0, deck: Cards.DECKS.yusei, myDeckKey: 'yusei', oppKey: 'jack', hard: true, seed: 42 });
  }
  const API = { capture, decision, steps, classify, groupTurns, insights, fusionEvent, leavingFusion, snapshotDeck, playableDeck, retryDecks, finalize, demo };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.YGOReport = API;
})(this);
