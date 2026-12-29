(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const { DECKS, CARDS } = node ? require('./cards.js') : root.YGOCards;
  const { Duel, RULES, rng } = node ? require('./engine.js') : root.YGOEngine;
  const AI = node ? require('./ai.js') : root.YGOAI;
  const { storage } = node ? require('./progress.js') : root.YGOProgress;
  const Riding = node ? require('./riding.js') : root.YGORiding;
  const report = () => node ? require('./report.js') : root.YGOReport;
  const KEY = 'ygo-arena-v1';
  const TABS = { riding: '骑乘决斗', streak: '连续挑战', cup: '锦标赛' };
  const ROUNDS = ['八强赛', '半决赛', '决赛'];
  const keys = Object.keys(DECKS);
  const records = ['rides', 'rideWins', 'spent', 'best', 'titles', 'cups'];
  const plain = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  const known = (k) => keys.includes(k);
  const count = (v) => Number.isSafeInteger(v) && v >= 0 ? v : 0;
  const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const name = (key) => key === '@me' ? '你' : DECKS[key]?.name || '待定';
  function legalDeck(deck) {
    return plain(deck) && typeof deck.name === 'string' && typeof deck.skill === 'string' &&
      Array.isArray(deck.main) && Array.isArray(deck.extra) &&
      deck.main.concat(deck.extra).every((id, i) => typeof id === 'string' && Object.hasOwn(CARDS, id) &&
        (CARDS[id].mtype === 'synchro') === (i >= deck.main.length)) && report().playableDeck(deck);
  }
  function valid(run, mode) {
    if (!plain(run) || run.mode !== mode || count(run.seed) !== run.seed || run.seed > 0xffffffff || !count(run.id) ||
        typeof run.hard !== 'boolean' || typeof run.riding !== 'boolean' ||
        !['active', 'won', 'out'].includes(run.status) || count(run.wins) !== run.wins ||
        typeof run.myKey !== 'string' || !run.myKey || !legalDeck(run.deck)) return false;
    if (mode === 'streak') return run.status !== 'won';
    return run.wins <= 3 && (run.status === 'won') === (run.wins === 3) &&
      Array.isArray(run.rounds) && run.rounds.length === 3 && run.rounds.every((round, i) =>
        Array.isArray(round) && round.length === (8 >> i) && round[0] === '@me' &&
        new Set(round).size === round.length && round.slice(1).every((key, j) =>
          known(key) && (!i || run.rounds[i - 1].slice(2 * j + 2, 2 * j + 4).includes(key))));
  }
  // 外部导入时整份校验。本机读取仍可单独跳过损坏的赛程，保留其余进度。
  function validSave(data) {
    if (!plain(data) || typeof data.tab !== 'string' || !Object.hasOwn(TABS, data.tab) ||
        !plain(data.runs) || !plain(data.stats) || !records.every((k) => count(data.stats[k]) === data.stats[k]) ||
        data.stats.rideWins > data.stats.rides || data.stats.titles > data.stats.cups ||
        typeof data.mine !== 'string' || !data.mine || !known(data.opp) ||
        typeof data.hard !== 'boolean' || typeof data.riding !== 'boolean' || ![null, 0, 1].includes(data.first) ||
        count(data.seq) !== data.seq || count(data.race) !== data.race || data.race > data.seq) return false;
    const ids = new Set([data.race]);
    for (const k of ['streak', 'cup']) {
      if (!Object.hasOwn(data.runs, k)) continue;
      const run = data.runs[k];
      if (!valid(run, k) || run.id > data.seq || ids.has(run.id)) return false;
      if (k === 'streak' && run.wins > data.stats.best) return false;
      if (k === 'cup' && run.status === 'won' && !data.stats.titles) return false;
      ids.add(run.id);
    }
    return true;
  }
  function load() {
    let val;
    try { val = JSON.parse(storage.getItem(KEY)); } catch (_) { /* 保留其他存档 */ }
    const data = val && typeof val === 'object' ? val : {};
    const stats = {};
    for (const k of records) stats[k] = count(data.stats?.[k]);
    const runs = {};
    for (const k of ['streak', 'cup']) if (valid(data.runs?.[k], k)) runs[k] = data.runs[k];
    return {
      tab: typeof data.tab === 'string' && Object.hasOwn(TABS, data.tab) ? data.tab : 'riding', stats, runs,
      seq: count(data.seq), race: count(data.race),
      mine: typeof data.mine === 'string' ? data.mine : 'yusei',
      opp: known(data.opp) ? data.opp : 'jack',
      hard: data.hard === true, riding: data.riding === true,
      first: [0, 1].includes(data.first) ? data.first : null,
    };
  }
  const save = (state) => storage.setItem(KEY, JSON.stringify(state));
  function shuffle(list, rand) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  // 每一轮先挑战普通角色，再挑战精英。下一轮洗牌，已结算的场次不重复。
  function order(run) {
    const random = rng(run.seed + Math.floor(run.wins / keys.length));
    return [false, true].flatMap((elite) => shuffle(keys.filter((k) => !!DECKS[k].elite === elite), random));
  }
  function opponent(run) {
    if (run.mode === 'riding') return run.opp;
    if (run.mode === 'cup') return run.rounds[Math.min(2, run.wins)][1];
    return order(run)[run.wins % keys.length];
  }
  function life(run) {
    const bonus = run.mode === 'streak' ? Math.min(3000, 500 * Math.floor(run.wins / 3)) : 0;
    return (DECKS[opponent(run)].lp || RULES.LP) + bonus;
  }
  // 其余签位由独立的真实决斗决出。局面与普通玩家存档隔离，无动画、无奖励。
  async function aiWinner(a, b, run, seed) {
    const decks = [DECKS[a], DECKS[b]];
    const d = new Duel({ decks, lp: decks.map((deck) => deck.lp || RULES.LP),
      controllers: [AI, AI], seed, first: rng(seed)() < 0.5 ? 0 : 1, riding: run.riding });
    d.sim = true;
    await d.start();
    while (!d.over() && d.turn <= 100) await AI.takeTurn(d, d.current, run.hard ? 'hard' : 'greedy');
    if (!d.over()) return d.P(1).lp > d.P(0).lp ? b : a;
    return d.winner === 0 ? a : b;
  }
  async function drawCup(run) {
    const rivals = shuffle(keys.filter((k) => k !== run.myKey), rng(run.seed)).slice(0, 7);
    const rounds = [['@me', ...rivals]];
    // 预先算出与玩家无关的四场比赛，之后只展示已结算轮次的结果。
    while (rounds.length < 3) {
      const prev = rounds.at(-1), next = ['@me'];
      for (let i = 2; i < prev.length; i += 2) next.push(await aiWinner(prev[i], prev[i + 1], run, run.seed + rounds.length * 32 + i));
      rounds.push(next);
    }
    return rounds;
  }
  async function create(state, deck, seed = Math.floor(Math.random() * 4294967296)) {
    if (!legalDeck(deck)) throw new Error('卡组不可用，请先前往组卡器检查。');
    const mode = state.tab;
    const run = { mode, id: state.seq + 1, seed, deck: report().snapshotDeck(deck), myKey: state.mine,
      hard: state.hard, riding: mode === 'riding' || state.riding, wins: 0, status: 'active' };
    if (mode === 'riding') { run.opp = state.opp; run.first = state.first; }
    if (mode === 'cup') run.rounds = await drawCup(run);
    state.seq = run.id;
    if (mode === 'riding') state.race = run.id;
    else state.runs[mode] = run;
    return run;
  }
  function match(run) {
    const seed = (run.seed + run.wins * 2654435761) >>> 0;
    const oppKey = opponent(run);
    const objective = run.mode === 'cup' ? ROUNDS[run.wins] + ' · ' + (run.wins === 2 ? '胜出即可夺冠' : '胜出晋级' + ROUNDS[run.wins + 1])
      : run.mode === 'streak' ? '第 ' + (run.wins + 1) + ' 场 · 当前 ' + run.wins + ' 连胜' : '';
    return {
      mine: report().snapshotDeck(run.deck), myKey: run.myKey, opp: DECKS[oppKey], oppKey,
      title: TABS[run.mode], objective,
      mode: run.mode, hard: run.hard, oppLP: life(run), seed, riding: run.riding, custom: !known(run.myKey),
      first: run.first ?? (rng(seed ^ 0x4a1203)() < 0.5 ? 0 : 1),
    };
  }
  // 每场只结算一次。以开赛时的编号和已赢场数校验，拒绝旧对局覆盖续赛进度。
  function settle(ticket, result) {
    const state = load(), stats = state.stats;
    const run = ticket.mode === 'riding' ? ticket : state.runs[ticket.mode];
    if (!run || run.id !== ticket.id || run.status !== 'active' || run.wins !== ticket.wins ||
        (run.mode === 'riding' && state.race !== run.id)) return '';
    const spent = count(result.duel?.P(0)?.speedSpent);
    if (run.riding) { stats.rides++; stats.spent += spent; if (result.win) stats.rideWins++; }
    let text;
    if (run.mode === 'riding') {
      state.race = 0;
      text = '本场消耗 ' + spent + ' 点高速计数器，骑乘累计 ' + stats.rideWins + ' 胜 / ' + stats.rides + ' 场。';
    } else {
      if (result.win) run.wins++;
      else run.status = 'out';
      if (run.mode === 'streak') {
        stats.best = Math.max(stats.best, run.wins);
        text = result.win ? '已取得 ' + run.wins + ' 连胜，下一场对阵 ' + name(opponent(run)) + '。'
          : '挑战结束，取得 ' + run.wins + ' 连胜。个人纪录为 ' + stats.best + ' 连胜。';
      } else {
        if (run.wins === 3) { run.status = 'won'; stats.titles++; }
        if (run.status !== 'active') stats.cups++;
        text = run.status === 'won' ? '三战全胜，夺得本届冠军！'
          : run.status === 'out' ? ROUNDS[run.wins] + ' 止步，已赢 ' + run.wins + ' 场。'
            : '晋级' + ROUNDS[run.wins] + '，下一场对阵 ' + name(opponent(run)) + '。';
      }
    }
    save(state);
    return text;
  }

  const circuit = `<svg class="arena-track" viewBox="0 0 520 160" aria-hidden="true" fill="none">
    <g transform="translate(20 0) skewX(-14)" stroke-linecap="round">
      <path d="M-30 129H540 M160 22H535 M70 50H522 M-5 90H377" stroke="#274666" stroke-width="2"/>
      <path d="M-35 114H154L225 32H515 M62 139H315L447 15H534" stroke="#112542" stroke-width="18"/>
      <path d="M-35 114H154L225 32H515 M62 139H315L447 15H534" stroke="#57d5ff" opacity=".7" stroke-width="2"/>
      <path d="M20 136H120 M74 68H252 M143 47H298 M174 53H319" stroke="#4997bc" stroke-width="3"/>
      <circle cx="252" cy="106" r="26" stroke="#57d5ff" fill="#081526" stroke-width="6"/>
      <circle cx="393" cy="106" r="26" stroke="#57d5ff" fill="#081526" stroke-width="6"/>
      <path d="M252 106L308 82L343 106Z M304 60L351 70L404 64L346 106H311L278 75L229 66Z" fill="#54dfff"/>
      <path d="M316 73L350 79L380 72L343 98Z M391 72L393 106" stroke="#204669" stroke-width="7"/>
      <path d="M297 68L323 35L351 33L368 57L348 66L333 47L317 68Z M371 58L394 43L406 63Z" fill="#e9f5ff"/>
      <path d="M321 80L347 75L327 110H310Z" fill="#f8b44a"/>
      <circle cx="362" cy="27" r="15" fill="#f8b44a"/><path d="M358 25H378" stroke="#142543" stroke-width="7"/>
    </g></svg>`;
  function bracket(run) {
    return `<div class="arena-bracket">${run.rounds.map((round, i) => {
      const reveal = i <= run.wins, played = i < run.wins || (i === run.wins && run.status === 'out');
      return `<section><h3>${ROUNDS[i]}</h3><div>${Array.from({ length: round.length / 2 }, (_, j) => {
        const winner = !played ? null : j === 0 ? (i < run.wins ? '@me' : round[1]) : run.rounds[i + 1][j];
        return `<div class="arena-pair ${!j && reveal && !played ? 'current' : ''}">${round.slice(2 * j, 2 * j + 2).map((k) =>
          `<span class="${k === winner ? 'won' : winner ? 'lost' : ''}">${reveal ? escape(name(k)) : '待定'}${k === winner ? '<b>✓</b>' : ''}</span>`).join('')}</div>`;
      }).join('')}</div></section>`;
    }).join('')}</div>`;
  }
  function route(run) {
    const at = run.wins % keys.length;
    return `<div class="arena-route">${order(run).map((k, i) =>
      `<span class="${i === at ? 'current' : i < at ? 'cleared' : ''}"><i>${i < at ? '✓' : i + 1 + run.wins - at}</i>${escape(name(k))}${DECKS[k].elite ? '<small>精英</small>' : ''}</span>`).join('')}</div>`;
  }
  function details(tab, run) {
    if (tab === 'riding') return `<div class="arena-guide"><h2>高速计数器</h2><p>双方起步各有 2 点。每个回合开始，双方各得 1 点。每次同调召唤再得 2 点，最多 12 点。</p>
      <div>${Riding.ACTIONS.map((a) => `<div><strong>${a.cost}</strong><b>${a.label}</b><span>${a.effect}</span></div>`).join('')}</div>
      <p>在自己的主要阶段任选一次，也可以留到下回合。护盾可跨回合抵消伤害，耗尽后才能再开。对手遵循相同规则。</p></div>`;
    const cup = tab === 'cup';
    const title = !run ? cup ? '八人单败淘汰赛' : '十人巡回赛' : cup ?
      run.status === 'won' ? '冠军 · 三战全胜' : run.status === 'out' ? '止步' + ROUNDS[run.wins] : ROUNDS[run.wins]
      : (run.status === 'out' ? '挑战结束 · ' : '当前战绩 · ') + run.wins + ' 连胜';
    const help = cup ? '与 7 位对手同场竞技，连胜三场夺冠。其他签位由 AI 实战决出，每轮结束后揭晓晋级名单。'
      : '每轮先战 6 位普通对手，再战 4 位精英。每 3 胜，对手的初始 LP 额外增加 500，最多增加 3000。十场后重新抽签，战败即止。';
    return `<div class="arena-event"><h2>${title}</h2><p>${help}</p>
      ${run ? (cup ? bracket(run) : route(run)) : `<div class="arena-path">${(cup ? ROUNDS : ['角色赛', '精英赛', '下一轮']).map((r, i) =>
        `<div><small>${cup ? ['8 进 4', '4 进 2', '2 进 1'][i] : ['第 1–6 场', '第 7–10 场', '继续连胜'][i]}</small><b>${r}</b></div>`).join('')}</div>`}
      <p>${run?.status === 'active' ? '赛程已保存。退出当前对局后，可从本场开局重新挑战。' : '报名后锁定牌表与难度，每场结算后自动保存进度。'}</p></div>`;
  }
  function option(k, label, selected) {
    return `<option value="${escape(k)}" ${k === selected ? 'selected' : ''}>${escape(label)}</option>`;
  }
  function open(ctx) {
    const state = load(), rootEl = ctx.root, decks = ctx.decks().filter(({ deck }) => legalDeck(deck));
    if (!decks.some((x) => x.key === state.mine)) state.mine = decks[0]?.key || 'yusei';
    const tab = state.tab, run = state.runs[tab], current = run?.status === 'active';
    const { stats } = state, race = tab === 'riding', cup = tab === 'cup';
    const metric = race ? ['骑乘胜场', stats.rideWins + ' / ' + stats.rides] : cup ? ['冠军次数', stats.titles] : ['最佳连胜', stats.best];
    const sub = race ? '积攒速度，选择出手时机。' : cup ? '八席、三轮、一座冠军奖杯。' : '用同一副卡组，刷新你的连胜纪录。';
    const label = current ? '继续比赛' : race ? '开始骑乘决斗' : cup ? '抽取对阵签' : '开始连续挑战';
    const locked = current ? `<div class="arena-locked"><small>参赛卡组</small><b>${escape(run.deck.name)}</b>
      <span>${run.hard ? '困难' : '普通'} AI · ${run.riding ? '骑乘' : '标准'}决斗</span></div>` : '';
    const rival = current ? opponent(run) : state.opp;
    rootEl.innerHTML = `<main class="arena">${ctx.topBar('竞技场')}
      <nav aria-label="比赛类型">${Object.entries(TABS).map(([key, value]) =>
        `<button data-arena="${key}" aria-pressed="${tab === key}">${value}${state.runs[key]?.status === 'active' ? '<i>进行中</i>' : ''}</button>`).join('')}</nav>
      <header class="arena-hero">${circuit}<div><small>竞技场  /  ${metric[0]} <b>${metric[1]}</b></small>
      <h1>${TABS[tab]}</h1><p>${sub}</p></div></header>
      <div class="arena-layout"><section class="arena-form">
        ${locked || `<label>参赛卡组<select id="arenaDeck">${decks.map(({ key, deck }) => option(key, deck.name, state.mine)).join('')}</select></label>
        ${race ? `<label>对手<select id="arenaOpp">${keys.map((k) => option(k, name(k), state.opp)).join('')}</select></label>` : ''}
        <div><label>AI 难度<select id="arenaHard">${option('normal', '普通', state.hard ? '' : 'normal')}${option('hard', '困难', state.hard ? 'hard' : '')}</select></label>
          ${race ? `<label>先后攻<select id="arenaFirst">${option('random', '随机', state.first == null ? 'random' : '')}${option('0', '我方先攻', String(state.first))}${option('1', '对手先攻', String(state.first))}</select></label>`
                  : `<label>对局规则<select id="arenaRules">${option('normal', '标准决斗', state.riding ? '' : 'normal')}${option('riding', '骑乘决斗', state.riding ? 'riding' : '')}</select></label>`}
        </div>`}
        ${current || race ? `<div class="arena-next"><span>${current ? '本场对手' : '对手初始 LP'}</span>
          <b>${current ? escape(name(rival)) + ' · ' + life(run) + ' LP' : DECKS[rival].lp || RULES.LP}</b></div>` : ''}
        <button type="button" id="arenaStart">${label} &nbsp; →</button>
        ${current ? '<button id="arenaStop">放弃本次赛程</button>' : ''}
        <div role="status" id="arenaStatus"></div>
      </section>${details(tab, run)}</div>
    </main>`;
    ctx.bindTop();
    const $ = (s) => rootEl.querySelector(s);
    for (const b of rootEl.querySelectorAll('[data-arena]')) b.onclick = () => {
      state.tab = b.dataset.arena; save(state); open(ctx);
    };
    for (const el of rootEl.querySelectorAll('.arena-form select')) el.onchange = () => {
      state.mine = $('#arenaDeck').value;
      state.hard = $('#arenaHard').value === 'hard';
      if (race) {
        state.opp = $('#arenaOpp').value;
        state.first = $('#arenaFirst').value === 'random' ? null : Number($('#arenaFirst').value);
        $('.arena-next b').textContent = DECKS[state.opp].lp || RULES.LP;
      } else state.riding = $('#arenaRules').value === 'riding';
      save(state);
    };
    if (current) $('#arenaStop').onclick = () => {
      if (!confirm('放弃这次比赛的进度？已获得的对局奖励和历史纪录会保留。')) return;
      delete state.runs[tab]; save(state); open(ctx);
    };
    const start = $('#arenaStart');
    start.onclick = async () => {
      if (start.disabled) return;
      start.disabled = true;
      try {
        if (!current && cup) $('#arenaStatus').textContent = '抽签中，正在推演其他签位的比赛…';
        const ticket = current ? run : await create(state, decks.find((x) => x.key === state.mine)?.deck);
        if (!start.isConnected) return;
        save(state);
        if (!current && cup) { open(ctx); return; }
        const back = () => open(ctx);
        ctx.start({ ...match(ticket), back, settle: (result) => settle(ticket, result), finish: back });
      } catch (e) {
        start.disabled = false;
        $('#arenaStatus').textContent = '暂时无法开赛。' + e.message;
      }
    };
  }
  const api = { open, load, save, validSave, create, match, settle, opponent, order, life, KEY };
  if (node) module.exports = api;
  else root.YGOArena = api;
})(this);
