(function () {
  'use strict';
  const { CARDS, DECKS: ROLES, PLAY_DECKS: RIVALS, PLAYER_DECKS: BASE, THEME_DECKS, SKILLS, isExtra } = YGOCards;
  const advancedDecks = YGOAdvanced.decks;
  const DECKS = { ...BASE, ...advancedDecks }, OPPONENTS = { ...RIVALS, ...advancedDecks };
  const { player: META_DECK, recommended, classicPlayer, upgradePlayer } = WaveDecks;
  const batchCount = (batch) => Object.values(CARDS).filter((c) => c.batch === batch).length;
  const additions = batchCount('2.3');
  const groups = [
    ['人气经典', ['blueEyes', 'darkMagician', 'redEyes', 'redEyesFusion', 'harpie', 'cyberDragon', 'exodia']],
    ['初代主题', Object.keys(ThemeDM.decks)],
    ['GX 主题', Object.keys(ThemeGX.decks)],
    ['GX 融合', Object.keys(ThemeGXFusion.decks)],
    ['同调时代', [...Object.keys(ThemeSynchro.decks), ...Object.keys(ThemeHistory.decks)]],
    ['5D’s 角色', Object.keys(ROLES)],
    ['进阶召唤', Object.keys(advancedDecks)],
  ];
  const { Duel, RULES } = YGOEngine;
  const AI = YGOAI;
  const V = YGOView;
  const Tutorial = YGOTutorial;
  const { TUTORIALS } = Tutorial;
  const Lab = YGODeckLab;
  const Report = YGOReport;
  const storage = YGOProgress.storage;
  const $ = (s, el) => (el || document).querySelector(s);
  const root = $('#root'), menu = $('#menu');

  const SPEEDS = { normal: 1, fast: 0.45, off: 0 };
  // 连锁询问：all 每次都问 / key 只问关键时刻 / auto AI 代为决定 / off 从不发动
  let chainAsk = storage.getItem('ygo-chainask') || 'key';
  const RESP_KINDS = { chainResp: 1, attackTrap: 1, summonTrap: 1, fader: 1 };
  function isKeyMoment(d, p, req) {
    if (req.kind === 'attackTrap' || req.kind === 'fader') return true;            // 自己被攻击
    if (req.kind === 'summonTrap') return d.atk(req.target) >= 1800 || req.target.def.mtype === 'synchro';
    const ctx = req.ctx || {};
    if (ctx.event === 'attack') return true;
    if (ctx.event === 'chain') {
      if (req.opts.some((o) => o.type === 'negate')) return true;                  // 手上有能无效的卡
      return AI.linkThreat(d, p, ctx.link) >= 800;                                   // 对方发动了有威胁的效果
    }
    if (ctx.event === 'summon') return d.atk(ctx.card) >= 1800;
    return false;                                                                    // 战斗阶段开始 / 结束阶段不打扰
  }
  async function humanChoose(d, p, req) {
    if (RESP_KINDS[req.kind]) {
      if (chainAsk === 'off') return [];
      if (chainAsk === 'auto') {
        const r = await AI.choose(d, p, req);
        if (r && r.length) logs.push('🤖 已按「AI 代为决定」自动发动');
        return r;
      }
      if (chainAsk === 'key' && !isKeyMoment(d, p, req)) return [];
    }
    const selected = await askModal(req);
    if (req.optional && d === duel && replayEvents && !gameOpt.tutorial && Report.decision) {
      try { replayEvents.push(Report.decision(d, me, 'response', selected.length > 0)); } catch (_) { /* 继续对战 */ }
    }
    return selected;
  }
  const savedSpeed = storage.getItem('ygo-speed');
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let speedKey = /[?&]fast/.test(location.search) ? 'off' : (savedSpeed || (reduceMotion ? 'off' : 'normal'));
  let duel = null, me = 0, ai = 1, busy = false, mode = null, logs = [], replayEvents = [];
  AI.level = storage.getItem('ygo-ai') || 'hard';

  const cardHTML = (c, o) => V.cardHTML(c, o, duel);
  const fx = YGOFx.createFx({
    layer: $('#fx'),
    speed: () => SPEEDS[speedKey],
    cardHTML,
    isMine: (p) => p === me,
    getEl: (uid) => document.querySelector(`.board [data-uid="${uid}"]`),
    boardEl: () => $('.board'),
    lpEl: (p) => document.querySelector(`.board [data-lp="${p}"]`),
    lpRect: (p) => { const e = document.querySelector(`.board [data-lp="${p}"]`); return e && e.getBoundingClientRect(); },
    pileRect: (p, k) => { const e = document.querySelector(`.board [data-pile="${k}"][data-p="${p}"]`); return e && e.getBoundingClientRect(); },
    handRect: (p) => { const e = p === me ? $('.board .hand') : document.querySelector(`.board [data-pile="hand"][data-p="${p}"]`); return e && e.getBoundingClientRect(); },
    showPreview: (c) => showPreview(c),
    rerender: () => render(),
  });
  function uniqueDeckName(name) {
    const used = new Set(loadDecks().map((d) => d.name));
    if (!used.has(name)) return name;
    let i = 2; while (used.has(`${name} ${i}`)) i++;
    return `${name} ${i}`;
  }

  // ---------- 卡组存储 ----------
  const loadDecks = () => {
    try {
      const saved = JSON.parse(storage.getItem('ygo-decks') || '[]');
      return Array.isArray(saved) ? saved.filter((d) => d && typeof d.id === 'string' && Report.playableDeck(d)).map(upgradePlayer) : [];
    } catch (_) { return []; }
  };
  const saveDecks = (ds) => storage.setItem('ygo-decks', JSON.stringify(ds));
  function ensureMetaDeck() {
    const ds = loadDecks();
    if (!ds.some((d) => d.id === META_DECK.id)) { ds.unshift(META_DECK); saveDecks(ds); }
  }
  ensureMetaDeck();
  function deckById(id) {
    if (DECKS[id]) return DECKS[id];
    const c = loadDecks().find((x) => x.id === id);
    return c ? { name: c.name, main: c.main, extra: c.extra, skill: c.skill, ace: c.ace || c.extra.slice(-1)[0] || c.main[0], note: c.note, builtin: c.builtin } : null;
  }
  function validateDeck(dk) {
    const errs = [];
    if (dk.main.length < 20 || dk.main.length > 30) errs.push(`主卡组需要 20–30 张（现在 ${dk.main.length}）`);
    if (dk.extra.length > RULES.EXTRA_MAX) errs.push(`额外卡组最多 ${RULES.EXTRA_MAX} 张（现在 ${dk.extra.length}）`);
    const cnt = {};
    for (const id of dk.main.concat(dk.extra)) cnt[id] = (cnt[id] || 0) + 1;
    for (const id in cnt) if (cnt[id] > 3) errs.push(`「${CARDS[id].name}」超过 3 张`);
    if (dk.extra.some((id) => CARDS[id].mtype === 'synchro') && !dk.main.some((id) => CARDS[id].tuner) && !Lab.synchroRoutes(dk).some((r) => r.reachable)) errs.push('主卡组没有调整，无法同调召唤（只是提醒）');
    return errs.filter((e) => !e.includes('提醒')).length ? errs : errs.map((e) => '⚠ ' + e);
  }
  let pick = { mine: storage.getItem('ygo-mine') || 'yusei', opp: storage.getItem('ygo-opp') || 'jack' };

  // ---------- 主菜单 ----------
  const Progress = YGOProgress; Progress.load();
  const loadColl = () => Progress.get().coll;
  const PK = () => Object.keys(DECKS);
  function saveNotice() {
    if (storage.temporary) return '<p role="alert" class="badge">本机存储不可用或空间不足，部分变更仅保留在本页。请在刷新前检查浏览器存储设置。</p>';
    if (Progress.trimmed) return '<p role="status" class="badge">本机空间不足，已优先保存进度，部分对局记录未保留。</p>';
    return '';
  }
  function topBar(title) {
    const n = Progress.claimable().length;
    return `<div class="topbar"><button id="tbHome">🏠 主菜单</button><b>${title || ''}</b><span class="gems">💎 ${Progress.get().gems}</span>
      <span class="gems">🃏 收藏 ${Object.keys(Progress.get().coll).length} / ${Object.keys(CARDS).length}</span>${n ? `<span class="badge">${n} 个任务奖励可领取</span>` : ''}</div>${saveNotice()}`;
  }
  function bindTop() { const b = $('#tbHome'); if (b) b.onclick = startScreen; }

  const ctx = {
    root, home: startScreen, topBar, bindTop, report: reportScreen,
    animationSpeed: () => SPEEDS[speedKey],
    decks: () => PK().concat(loadDecks().map((d) => d.id)).map((key) => ({ key, deck: deckById(key) })),
    start(config) {
      const { mine, opp, hard, myKey, oppKey, ...options } = config;
      AI.level = hard ? 'hard' : 'greedy';
      newGame(mine, opp, { ...options, myKey, oppKey, custom: options.custom ?? !YGOJourney.known(myKey) });
    },
    edit(deck, back) { builder(null, { draft: Report.snapshotDeck(deck), back }); },
    importDeck(deck) {
      const saved = { ...Report.snapshotDeck(deck), id: 'c' + Date.now(), name: uniqueDeckName(deck.name) };
      if (!saveDecks([...loadDecks(), saved]) && !storage.temporary) throw new Error('卡组保存失败');
      return saved;
    },
  };

  function startScreen() {
    const n = Progress.claimable().length, s = Progress.get();
    const profile = Progress.profile?.() || { level: 1, title: '新手', shards: 0 };
    const done = Progress.STORY.filter((c) => s.story[c.id]).length;
    const travel = YGOJourneyUI;
    const games = [
      ['mFree', '自由对战', `${PK().length} 套预设 · 四种召唤`, 'M4 4l16 16m0-16L4 20M4 4l5 1M4 4l1 5M20 4l-5 1m5-1l-1 5M14 19l5-5M5 14l5 5', freeScreen],
      ['mArena', '骑乘竞技场', '高速决斗 · 连战 · 锦标赛', 'M3 16a9 9 0 1 1 18 0M5 17h14M12 14l6-7M12 7V5M6 10L4 8', () => YGOArena.open(ctx)],
      ['mOnline', '好友对战', '创建房间或输入邀请码', 'M9 14a5 5 0 1 1 6 0M5 21v-1c0-7 14-7 14 0v1M18 5a4 4 0 0 1 2 7m-16 0a4 4 0 0 1 2-7', () => YGOOnline.open(ctx)],
      ['mStory', '剧情模式', `主线进度 · ${done} / ${Progress.STORY.length}`, 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14', storyScreen],
      ['mCampaign', '分支剧情', '原创对手 · 双结局', 'M12 21V10L5 3m7 10l7-7M5 9V3h6m2 3h6v6', () => YGOCampaign.open(ctx)],
      ['mChallenge', '单机挑战', '五站远征 · 周首领 · 联赛', 'M5 3h14v5a7 7 0 0 1-14 0V3m7 12v6m-5 0h10M5 5H2v3q0 5 5 5M19 5h3v3q0 5-5 5', () => travel.open(ctx, 'expedition')],
      ['mAdvanced', '进阶召唤', '仪式 · 超量 · 固定起手', 'M12 2 2 8l10 6 10-6L12 2ZM2 12l10 6 10-6M2 16l10 6 10-6', () => travel.open(ctx, 'advanced')],
      ['mTraining', '起手训练', '锁牌重抽 · 配方对比', 'M2 6h6v13H2zM10 4h5v13h-5zM17 2h5v13h-5z', () => YGOTraining.open(ctx)],
      ['mTutorial', '互动教程与残局', `已完成 · ${TUTORIALS.filter((t) => s.tutorial[t.id]).length} / ${TUTORIALS.length}`, 'M2 9l10-5 10 5-10 5zM6 12v5q6 4 12 0v-5m4-3v7', tutorialScreen],
    ];
    const tools = [
      ['mCareer', '生涯与合成', '每日挑战 · 成就 · 称号', () => YGOCareer.open(ctx)],
      ['mMission', '任务', n ? `${n} 个奖励待领取` : `共 ${Progress.MISSIONS.length} 项任务`, missionScreen],
      ['mShop', '卡包商店', `${Progress.PACK_COST} 宝石 / 8 张`, shopScreen],
      ['mBuild', '组卡', `已保存 ${loadDecks().length} 套`, () => builder(null, { back: startScreen })],
      ['mLab', '卡组实验室', '自动构筑 · 召唤路线', () => deckLab('yusei', { back: startScreen })],
      ['mDex', '卡牌图鉴', `${Object.keys(CARDS).length} 种 · 新增可用 ${batchCount('2.8')}`, showDex],
      ['mReports', '对局战报', `最近 ${Progress.replays().length} 局`, () => reportScreen()],
      ['mReview', '深度复盘', '逐步回放 · 胜率统计', () => YGOReview.open(ctx)],
      ['mPuzzle', '残局编辑器', '设计局面并试打', () => YGOPuzzle.open(ctx)],
    ];
    root.innerHTML = `<main class="hub">
      <header class="hub-head"><div><small>SPEED DUEL　 /　 3.0</small><h1>游戏王 5D's <i>速度决斗</i></h1></div>
        <button id="mSave">存档与同步 <span>↗</span></button></header>
      <div class="hub-profile"><strong>Lv. ${profile.level}　${V.esc(profile.title)}</strong><span>宝石 <b>${s.gems}</b></span>
        <span>碎片 <b>${profile.shards}</b></span><span>收藏 <b>${Object.keys(s.coll).length}</b></span></div>${saveNotice()}
      ${travel.banner(s)}
      <div class="hub-modes">${games.map(([id, name, desc, path]) => `<button id="${id}" class="hub-tile">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg><strong>${name}</strong><small>${desc}</small><i>↗</i></button>`).join('')}</div>
      <div class="hub-tools">${tools.map(([id, name, desc]) => `<button id="${id}"><strong>${name}</strong><small>${desc}</small></button>`).join('')}</div>
      <details><summary>查看决斗规则</summary><div class="rules">${rulesHTML()}</div></details>
      <footer>非商业同人练习 · 卡表来自 YGOPRODeck，中文效果来自百鸽。卡名、卡图与效果文字版权归原权利人所有。</footer>
    </main>`;
    for (const row of [...games, ...tools]) $('#' + row[0]).onclick = row.at(-1);
    $('#mWorld').onclick = () => travel.open(ctx);
    $('#mJourney').onclick = () => travel.open(ctx, 'career');
    $('#mSave').onclick = () => YGOTransfer.open(ctx);
  }

  // ---------- 自由对战 ----------

  // ---------- 互动教程 / 残局 ----------
  function tutorialScreen() {
    if (gameOpt && gameOpt.savedChainAsk != null) { chainAsk = gameOpt.savedChainAsk; gameOpt.savedChainAsk = null; }
    if (gameOpt.savedLevel) { AI.level = gameOpt.savedLevel; gameOpt.savedLevel = null; }
    const s = Progress.get(), cleared = TUTORIALS.filter((t) => s.tutorial[t.id]).length;
    root.innerHTML = `<div class="start tutorial-home">${topBar('互动教程／残局')}
      <div class="tutorial-head"><div><h1>从通常召唤到同调与融合</h1><p>每关只学习一个机制。固定手牌、固定场面，没有随机发牌。</p></div>
      <div class="tutorial-progress" style="--p:${cleared / TUTORIALS.length}"><b>${cleared} / ${TUTORIALS.length}</b><span>已完成</span></div></div>
      <div class="lesson-grid">${TUTORIALS.map((t, i) => {
        const open = Progress.tutorialUnlocked(i, TUTORIALS), done = !!s.tutorial[t.id];
        return `<button class="lesson ${open ? '' : 'locked'} ${done ? 'done' : ''}" data-i="${i}" ${open ? '' : 'disabled'}>
          <span class="lesson-no">${t.icon}</span><span class="lesson-kind">${t.kind || '教程'}</span>
          <b>${V.esc(t.title)}</b><small>${V.esc(t.lesson)}</small><p>${V.esc(t.desc)}</p>
          <em>${done ? '✓ 已完成' : open ? `首通 💎 ${t.reward}` : '🔒 完成上一关后解锁'}</em></button>`;
      }).join('')}</div>
      <div class="tutorial-legend"><b>操作方式</b><span>发光卡牌＝当前建议操作</span><span>右侧教练面板＝本关目标与提示</span><span>残局＝给定场面，想办法在本回合达成目标</span><span>可以随时重试，不消耗宝石</span></div>
    </div>`;
    bindTop();
    root.querySelectorAll('.lesson:not(.locked)').forEach((el) => el.onclick = () => startTutorial(+el.dataset.i));
  }

  function startTutorial(i) {
    const t = TUTORIALS[i]; if (!t || !Progress.tutorialUnlocked(i, TUTORIALS)) return;
    const savedChainAsk = gameOpt.tutorial && gameOpt.savedChainAsk != null ? gameOpt.savedChainAsk : chainAsk;
    const savedLevel = gameOpt.savedLevel || AI.level;
    chainAsk = 'all';
    AI.level = 'greedy';
    newGame(t.mine, t.opp, { myKey: 'tutorial', oppKey: 'tutorial', tutorial: t, tutorialIndex: i, savedChainAsk, savedLevel,
      first: t.first, setup: t.setup, shuffle: false, back: tutorialScreen });
  }

  function tutorialSuccess() {
    const t = gameOpt.tutorial, i = gameOpt.tutorialIndex;
    if (!t || gameOpt.tutorialReported) return;
    gameOpt.tutorialReported = true; reported = duel;
    const got = Progress.clearTutorial(t.id, t.reward);
    const m = document.createElement('div'); m.className = 'modal tutorial-result';
    m.innerHTML = `<div class="box"><div class="result-burst">${t.icon}</div><h2>教学目标完成</h2><h3>${V.esc(t.title)}</h3>
      <p>${V.esc(t.lesson)}</p>${got.first ? `<div class="tutorial-reward">首通奖励　💎 +${got.gems}</div>` : '<div class="tutorial-reward replay">再次完成</div>'}
      ${saveNotice()}<div class="result-actions"><button id="tList">返回关卡</button>${i + 1 < TUTORIALS.length ? '<button class="primary" id="tNext">下一关 ▶</button>' : '<button class="primary" id="tNext">完成教程</button>'}</div></div>`;
    document.body.appendChild(m);
    $('#tList', m).onclick = () => { m.remove(); tutorialScreen(); };
    $('#tNext', m).onclick = () => { m.remove(); i + 1 < TUTORIALS.length ? startTutorial(i + 1) : tutorialScreen(); };
  }

  function tutorialFailed() {
    const t = gameOpt.tutorial, i = gameOpt.tutorialIndex;
    if (!t || gameOpt.tutorialReported) return;
    gameOpt.tutorialReported = true; reported = duel;
    const m = document.createElement('div'); m.className = 'modal tutorial-result fail';
    m.innerHTML = `<div class="box"><div class="result-burst">↻</div><h2>再试一次</h2><p>${t.expired?.(duel) ? (t.kind === '残局' ? '本回合已经结束，未达成残局目标。重试会恢复开局场面。' : '已错过发动时机。重新开始后，在对手发动魔法时选择响应。') : '重试会恢复开局场面，可以按照提示重新操作。'}</p>
      <div class="result-actions"><button id="tList">返回关卡</button><button class="primary" id="tRetry">重新开始</button></div></div>`;
    document.body.appendChild(m);
    $('#tList', m).onclick = () => { m.remove(); tutorialScreen(); };
    $('#tRetry', m).onclick = () => { m.remove(); startTutorial(i); };
  }
  function freeScreen(state) {
    const customs = loadDecks(), available = Object.fromEntries(customs.map((d) => [d.id, d]));
    if (!deckById(pick.mine)) pick.mine = 'yusei';
    if (!Object.hasOwn(OPPONENTS, pick.opp) && pick.opp !== 'random') pick.opp = 'jack';
    // 两个选择位共用一个列表。回到这里时保留原来的搜索、分类和正在选择的一方。
    let side = state?.side === 'opp' ? 'opp' : 'mine';
    const filters = state?.filters || { mine: { group: -1, q: '' }, opp: { group: -1, q: '' } };
    const back = () => freeScreen({ side, filters });
    const versions = {};
    for (const s of ['mine', 'opp']) {
      const value = storage.getItem('ygo-variant-' + s);
      versions[s] = DeckVariants.keys.includes(value) ? value : 'standard';
    }
    const cache = new Map();
    function byKey(k, s = side) {
      if (Object.hasOwn(advancedDecks, k)) return advancedDecks[k];
      if (!Object.hasOwn(BASE, k)) return available[k];
      const key = Matchup.keyFor(k, versions[s]);
      if (!cache.has(key)) cache.set(key, DeckVariants.get(k, versions[s]));
      return cache.get(key);
    }
    const scoreFor = (k, s) => Object.hasOwn(OPPONENTS, k) ? Matchup.profile(k, versions[s])?.score ?? DECKS[k].difficulty : null;
    const difficulty = (k, compact = false, s = side) => {
      const score = scoreFor(k, s);
      if (!Number.isInteger(score) || score < 1 || score > 10) return '';
      const label = `对手难度 ${score}/10`;
      return `<span class="deck-difficulty" role="img" title="${label}" aria-label="${label}">${compact ? '' : '难度 '}${score}/10</span>`;
    };
    const aceOf = (d) => CARDS[d.ace] || CARDS[d.extra.at(-1)] || CARDS[d.main[0]];
    const covers = (d) => {
      const ace = aceOf(d);
      return V.defHTML(ace, 'sm');
    };
    const entries = groups.flatMap(([label, keys], i) => keys.map((k) => ({ k, label, i })))
      .concat(customs.map((c) => ({ k: c.id, label: '自组', i: groups.length })));
    entries.unshift({ k: recommended.id, label: '★ 玩家推荐', i: -1 });
    const matches = (item, term) => {
      if (!term) return true;
      const v = versions[side];
      if (item.match?.[v]) return item.match[v].includes(term);
      const d = byKey(item.k), ace = aceOf(d);
      item.match ||= {};
      item.match[v] = normalizeQuery([d.name, d.pilot, d.aliases, item.label, ace.name, item.k,
        ...[...new Set([...d.main, ...d.extra])].flatMap((id) => [CARDS[id].name, CARDS[id].en, aliases[id]])].join('|'));
      return item.match[v].includes(term);
    };
    root.innerHTML = `<main class="duel-select">${topBar('自由对战')}
      <div class="match-dock">
        <div class="matchup" id="matchSlots"></div>
        <div class="match-actions"><div class="levels" role="group" aria-label="对手难度">
          <label><input type="radio" name="lv" value="greedy" ${AI.level === 'greedy' ? 'checked' : ''}>普通</label>
          <label><input type="radio" name="lv" value="hard" ${AI.level !== 'greedy' ? 'checked' : ''}>困难</label>
        </div><button id="bPreview3D" title="预览双方王牌的战斗，不计入战绩">3D 预览</button><button class="primary" id="bStart">开始决斗</button></div>
      </div>
      <div id="matchInfo"></div>
      <div class="deck-tools"><div id="deckTabs" class="deck-tabs"></div>
        <div class="deck-order"><select id="deckOrder" aria-label="卡组排序">
          <option value="">默认顺序</option><option value="desc">难度从高到低</option><option value="asc">难度从低到高</option>
        </select><input type="search" id="deckSearch" placeholder="搜索卡组、角色或卡名" aria-label="搜索卡组、角色或卡名"></div>
      </div>
      <div class="deck-count"><b id="pickPrompt" aria-live="polite"></b><small>按困难 AI 对战表现评分，10 分最难。</small>
        <div><button id="evenMatch" hidden>势均力敌</button><button id="pickUtility"></button></div>
      </div>
      <div id="matchSuggestions" aria-live="polite" hidden></div>
      <div id="deckChoices" class="heroes"></div>
    </main>`;
    bindTop();
    DuelCinema.attach($('.duel-select .topbar'));
    const search = $('#deckSearch'), order = $('#deckOrder');
    $('#bPreview3D').onclick = async (e) => {
      const button = e.currentTarget;
      const ace = (s) => {
        const d = byKey(pick[s], s);
        if (!d) return null;
        return [aceOf(d), ...d.extra.map(id => CARDS[id]), ...d.main.map(id => CARDS[id])]
          .find(c => c?.kind === 'monster');
      };
      const attacker = ace('mine'), target = ace('opp');
      if (!attacker) return infoModal('3D 预览', '请先选一套包含怪兽的我方卡组。');
      button.disabled = true;
      const played = await Duel3D.play({ preview: true, attacker, target, mine: true, speed: 1, av: attacker.atk, tv: target?.atk ?? RULES.LP });
      button.disabled = false;
      if (!played && button.isConnected) {
        infoModal('3D 预览', '当前浏览器未能启动 3D 场景。请检查 WebGL 和硬件加速是否开启。对局仍可使用卡片战斗动画。');
      }
    };
    const renderList = () => {
      const mine = side === 'mine', { group, q } = filters[side], term = normalizeQuery(q);
      const items = entries.filter((e) => (mine || Object.hasOwn(OPPONENTS, e.k)) && (group < 0 || group === e.i) && matches(e, term));
      if (order.value) {
        const dir = order.value === 'desc' ? -1 : 1;
        const rank = (entry) => scoreFor(entry.k, side) ?? (dir === 1 ? 11 : 0);
        items.sort((a, b) => dir * (rank(a) - rank(b)));
      }
      $('#pickPrompt').textContent = (mine ? '选择我方卡组' : '选择对手卡组') + ' · ' + items.length;
      $('#deckChoices').innerHTML = items.map(({ k, label }) => {
        const d = byKey(k), selected = k === pick[side];
        return `<button class="hero${selected ? ' sel' : ''}" data-k="${V.esc(k)}" data-side="${side}" aria-pressed="${selected}">
          <span class="tile-art" aria-hidden="true">${covers(d)}</span><span class="tile-label">
          <strong>${V.esc(d.name)}</strong><small>${d.lp && !mine ? '精英 · ' + d.lp + ' LP' : V.esc(d.pilot || label)}${difficulty(k, true)}</small></span></button>`;
      }).join('') || '<div class="no-decks">没有匹配的卡组 <button id="clearDeckSearch">显示全部</button></div>';
      if (!items.length) $('#clearDeckSearch').onclick = () => { filters[side] = { group: -1, q: '' }; renderPicker(); };
    };
    const slot = (s) => {
      const k = pick[s], d = byKey(k, s);
      const mode = BASE[k] || k === 'random' ? `<select data-variant="${s}" aria-label="${s === 'mine' ? '我方' : '对手'}构筑版本">
        ${DeckVariants.keys.map(v => `<option value="${v}" ${v === versions[s] ? 'selected' : ''}>${DeckVariants.labels[v]}版</option>`).join('')}</select>` : '';
      return `<div class="match-slot" data-owner="${s}">
        <button data-slot="${s}" aria-pressed="${s === side}">
          <span class="slot-art" aria-hidden="true">${d ? covers(d) : '？'}</span>
          <span><small>${s === 'mine' ? '我方' : '对手'}${difficulty(k, false, s)}</small><strong>${d ? V.esc(d.name) : '随机对手'}</strong></span>
        </button>
        <div class="slot-options">${mode}${d ? `<button class="slot-detail" data-plan="${V.esc(k)}">${d.builtin || DECKS[k] ? '查看构筑' : '编辑'}</button>` : ''}</div>
      </div>`;
    };
    // 按自己的构筑提示可用手段，切换对手后不占用列表空间。
    const dragoonAdvice = () => {
      if (pick.opp !== 'redEyesFusion') return '';
      const main = byKey(pick.mine, 'mine')?.main || [];
      const early = main.includes('p83326048') ? '先盖好次元障壁，连锁真红眼结合时宣言「融合」。'
        : main.includes('p14558127') ? '把灰流丽留在手里，等真红眼结合发动时再丢弃。'
        : main.includes('p77538567') ? '提前盖好魔宫的贿赂，等真红眼结合发动时再反击。' : '';
      const late = main.includes('p55063751') ? '龙骑兵登场后，用海龟坏兽解放它，再处理留下的 2200 攻怪兽。'
        : main.includes('p54693926') ? '先开冥王结界波再清场。这回合对手不受伤害。'
        : main.includes('p7572887') ? '先骗出无效，再用异次元女战士战斗除外。注意保留足够的生命值。'
        : '龙骑兵不能被指定或被效果破坏。趁它还没加攻，用高攻怪兽战斗突破。';
      return `<p data-dragoon-tip><strong>我方应对</strong>　${early}${late}</p>`;
    };
    const renderPicker = () => {
      const mine = side === 'mine', d = byKey(pick[side]);
      const record = Matchup.profile(pick[side], versions[side]);
      const metrics = record ? `<div class="match-stats">
          ${[['先攻获胜', record.first, record.games / 2], ['后攻获胜', record.second, record.games / 2],
             ['王牌登场', record.ace, record.games], ['起手可召唤', record.opening, record.games]].map(([label,n,total]) =>
            `<div><span>${label}</span><b>${Matchup.pct(n,total)}</b><small>${n}/${total}</small></div>`).join('')}
          <small>困难 AI 对阵强化版预设，共 ${record.games} 局。起手按 5 张牌可直接通常召唤、融合或仪式统计，不计检索、技能和后攻抽卡。王牌为「${V.esc(aceOf(d).name)}」。</small>
        </div>` : '';
      $('#matchSlots').innerHTML = slot('mine') + '<i>VS</i>' + slot('opp');
      const advice = dragoonAdvice();
      $('#matchInfo').innerHTML = d ? `<details><summary>打法与技能 · ${V.esc(d.name)}${record ? ' · 模拟胜率 ' + Matchup.pct(record.wins,record.games) : ''}${advice ? ' · 龙骑兵对策' : ''}</summary>${advice}${metrics}
        <p>${V.esc(d.plan || d.note || '')}</p><p>主卡组 ${d.main.length}　额外 ${d.extra.length}　技能「${V.esc(SKILLS[d.skill].name)}」 ${V.esc(SKILLS[d.skill].text)}</p></details>` : '开局时从全部预设中随机选择';
      const tabs = ['全部', ...groups.map(([name]) => name)];
      if (mine) tabs.push('自组');
      $('#deckTabs').innerHTML = tabs.map((label, i) =>
        `<button data-group="${i - 1}" aria-pressed="${filters[side].group === i - 1}">${label}</button>`).join('');
      search.value = filters[side].q;
      order.value = filters[side].order || '';
      const action = $('#pickUtility');
      $('#evenMatch').hidden = mine;
      $('#matchSuggestions').hidden = true;
      $('#evenMatch').setAttribute('aria-expanded', 'false');
      action.textContent = mine ? '＋ 新建卡组' : '随机对手';
      action.onclick = () => mine ? builder(null, { back }) : choose('random');
      renderList();
    };
    const choose = (k) => {
      pick[side] = k;
      storage.setItem('ygo-' + side, k);
      if (side === 'mine') side = 'opp';
      renderPicker();
      window.scrollTo(0, 0);
    };
    $('#matchSlots').onclick = (e) => {
      const button = e.target.closest('button');
      if (!button) return;
      if (button.dataset.slot) { side = button.dataset.slot; renderPicker(); window.scrollTo(0, 0); return; }
      const k = button.dataset.plan, d = byKey(k, button.closest('[data-owner]').dataset.owner);
      if (DECKS[k] || d.builtin) builder(null, { draft: Report.snapshotDeck(d), back });
      else builder(k, { back });
    };
    $('#matchSlots').onchange = (e) => {
      const s = e.target.dataset.variant;
      if (!s || !DeckVariants.keys.includes(e.target.value)) return;
      versions[s] = e.target.value;
      storage.setItem('ygo-variant-' + s, versions[s]);
      side = s;
      renderPicker();
      root.querySelector(`[data-variant="${s}"]`).focus({ preventScroll: true });
    };
    $('#evenMatch').onclick = () => {
      const panel = $('#matchSuggestions');
      panel.hidden = !panel.hidden;
      $('#evenMatch').setAttribute('aria-expanded', String(!panel.hidden));
      if (panel.hidden) return;
      const options = Matchup.suggest(pick.mine, byKey(pick.mine, 'mine'), versions.mine, versions.opp, YGOReview.statistics().rows);
      const category = options.some(o => Object.hasOwn(advancedDecks, o.key)) ? '强化版和进阶召唤' : DeckVariants.labels[versions.opp] + '版对手';
      panel.innerHTML = `<small>${V.esc(options[0].reason)} · ${category}</small>
        ${options.map(({key}) => `<button data-suggest="${key}">${V.esc(byKey(key, 'opp').name)} ${difficulty(key,true,'opp')}</button>`).join('')}`;
    };
    $('#matchSuggestions').onclick = e => {
      const button = e.target.closest('button[data-suggest]');
      if (button) choose(button.dataset.suggest);
    };
    $('#deckTabs').onclick = (e) => {
      if (e.target.dataset.group == null) return;
      filters[side].group = +e.target.dataset.group;
      renderPicker();
    };
    $('#deckChoices').onclick = (e) => {
      const button = e.target.closest('[data-k]');
      if (button) choose(button.dataset.k);
    };
    order.onchange = () => { filters[side].order = order.value; renderList(); };
    search.oninput = () => { filters[side].q = search.value; renderList(); };
    renderPicker();
    root.querySelectorAll('input[name=lv]').forEach((radio) => radio.onchange = () => { AI.level = radio.value; });
    $('#bStart').onclick = () => {
      const lv = root.querySelector('input[name=lv]:checked'); AI.level = lv ? lv.value : 'hard'; storage.setItem('ygo-ai', AI.level);
      const opponents = Object.keys(OPPONENTS);
      const oppKey = pick.opp === 'random' ? opponents[Math.floor(Math.random() * opponents.length)] : pick.opp;
      const mine = byKey(pick.mine, 'mine');
      const errs = validateDeck(mine).filter((e) => !e.startsWith('⚠'));
      if (errs.length) return infoModal('卡组不合规', `<p>${errs.join('<br>')}</p>`);
      newGame(mine, byKey(oppKey, 'opp'), { myKey: pick.mine, oppKey, custom: !DECKS[pick.mine], back });
    };
  }

  // ---------- 剧情 ----------
  function storyScreen() {
    const s = Progress.get();
    if (!deckById(pick.mine)) pick.mine = 'yusei';
    root.innerHTML = `<div class="start">${topBar('剧情模式')}
      <div class="story-list">${Progress.STORY.map((c, i) => {
        const open = Progress.storyUnlocked(i), clear = s.story[c.id];
        const od = c.deck || DECKS[c.opp];
        return `<div class="chap ${open ? '' : 'lock'} ${clear ? 'clear' : ''}" data-i="${i}" style="--bg:${c.bg}">
          <div class="ct">${c.title}</div><div class="cs">对手：${od.name}${c.deck ? ' · 剧情卡组' : ''}${c.oppLP !== RULES.LP ? ` · LP ${c.oppLP}` : ''}</div>
          <div class="cr">${clear ? '✔ 已通关' : open ? `首通奖励：💎${c.reward.gems}${c.reward.pack ? ` + 卡包 ×${c.reward.pack}` : ''}${c.reward.cards ? ' + 卡牌' : ''}` : '🔒 通关上一章解锁'}</div></div>`;
      }).join('')}</div>
      <p style="color:var(--dim)">使用卡组：<select id="stDeck">${PK().map((k) => `<option value="${k}" ${pick.mine === k ? 'selected' : ''}>${DECKS[k].name}</option>`).join('')}${loadDecks().map((d) => `<option value="${V.esc(d.id)}" ${pick.mine === d.id ? 'selected' : ''}>${V.esc(d.name)}</option>`).join('')}</select>
        （剧情里游星默认用自己的卡组，你也可以换成任意卡组）</p>
    </div>`;
    bindTop();
    $('#stDeck').onchange = (e) => { pick.mine = e.target.value; storage.setItem('ygo-mine', pick.mine); };
    root.querySelectorAll('.chap').forEach((el) => el.onclick = () => {
      const i = +el.dataset.i; if (!Progress.storyUnlocked(i)) return;
      const ch = Progress.STORY[i];
      dialogue(ch, ch.intro, () => {
        AI.level = i >= 3 ? 'hard' : (storage.getItem('ygo-ai') || 'hard');
        newGame(deckById(pick.mine), ch.deck || DECKS[ch.opp], { myKey: pick.mine, oppKey: ch.opp, custom: !DECKS[pick.mine], storyId: ch.id, oppLP: ch.oppLP, back: storyScreen });
      });
    });
  }

  function dialogue(ch, lines, done) {
    let i = 0;
    const portrait = (who) => { const k = Object.keys(DECKS).find((x) => DECKS[x].name === who); if (!k) return ''; const ace = CARDS[DECKS[k].ace]; return ace ? V.cardHTML({ def: ace, id: ace.id }, { size: 'md' }) : ''; };
    const m = document.createElement('div'); m.className = 'dlg'; m.style.setProperty('--bg', ch.bg);
    document.body.appendChild(m);
    const show = () => {
      const l = lines[i];
      m.innerHTML = `<div class="dlg-title">${ch.title}</div><div class="dlg-por">${portrait(l.who)}</div>
        <div class="dlg-box"><div class="dlg-who">${l.who}</div><div class="dlg-text"></div><div class="dlg-next">${i < lines.length - 1 ? '点击继续 ▼' : '点击开始 ▶'}</div></div>
        <button class="dlg-skip">跳过 ⏭</button>`;
      const t = m.querySelector('.dlg-text'); let k = 0;
      const tick = setInterval(() => { k += 2; t.textContent = l.text.slice(0, k); if (k >= l.text.length) clearInterval(tick); }, 25);
      m.querySelector('.dlg-skip').onclick = (e) => { e.stopPropagation(); clearInterval(tick); m.remove(); done(); };
      m.onclick = () => { if (k < l.text.length) { k = l.text.length; t.textContent = l.text; return; } clearInterval(tick); i++; if (i >= lines.length) { m.remove(); done(); } else show(); };
    };
    show();
  }

  // ---------- 任务 ----------
  function missionScreen() {
    const ms = Progress.missions();
    root.innerHTML = `<div class="start">${topBar('任务')}
      <p><button class="primary" id="bClaimAll" ${Progress.claimable().length ? '' : 'disabled'}>🎁 一键领取全部奖励</button></p>
      <div class="mission-list">${ms.map((m) => `<div class="mis ${m.done ? 'done' : ''} ${m.claimed ? 'claimed' : ''}">
        <div><b>${m.name}</b><div style="color:var(--dim);font-size:12.5px">${m.desc}</div>
        <div class="bar"><i style="width:${Math.round(100 * m.cur / m.goal)}%"></i></div><small>${m.cur} / ${m.goal}</small></div>
        <div class="mr">${m.storyReward ? '<span style="color:var(--dim)">奖励见剧情</span>' : `💎 ${m.gems}`}<br>${m.claimed ? '<span style="color:var(--dim)">已领取</span>' : m.done && m.gems ? `<button data-id="${m.id}" class="primary">领取</button>` : ''}</div></div>`).join('')}</div>
    </div>`;
    bindTop();
    $('#bClaimAll').onclick = () => { const n = Progress.claimAll(); toastBig(`领取了 💎 ${n}`); missionScreen(); };
    root.querySelectorAll('.mis button[data-id]').forEach((b) => b.onclick = () => { const n = Progress.claim(b.dataset.id); toastBig(`💎 +${n}`); missionScreen(); });
  }
  function toastBig(msg) { const t = document.createElement('div'); t.className = 'toastbig'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 1600); }

  // ---------- 卡包 ----------
  function shopScreen() {
    root.innerHTML = `<div class="start">${topBar('卡包商店')}
      <div class="pack-wrap"><div class="pack" id="pack"><div class="pk-t">5D's</div><div class="pk-s">SYNCHRO PACK</div><div class="pk-c">💎 ${Progress.PACK_COST}</div></div>
        <div><p>每包 ${Progress.PACK_SIZE} 张，含 5 张随机卡、2 张保底效果卡和 1 张保底同调怪兽。3 张保底卡均可在默认卡池使用。</p>
        <p>同名卡最多收藏 3 张，每张多余的卡返还 ${Progress.EXTRA_CARD_GEMS} 宝石。组卡时可以勾选「仅已收集」。</p>
        <p><button class="primary" id="bOpen" ${Progress.get().gems >= Progress.PACK_COST ? '' : 'disabled'}>打开 1 包</button>
           <button id="bOpen10" ${Progress.get().gems >= Progress.PACK_COST * 10 ? '' : 'disabled'}>连开 10 包</button></p>
        <p style="color:var(--dim)">每局完成对战均有宝石奖励。普通胜利 +${Progress.DUEL_GEMS.win}，困难胜利 +${Progress.DUEL_GEMS.hardWin}，败北 +${Progress.DUEL_GEMS.loss}。退出对局不计。</p></div></div>
      <div id="packOut" class="pack-out"></div>
    </div>`;
    bindTop();
    const open = (n) => {
      const before = Progress.get().gems;
      let all = [];
      for (let k = 0; k < n; k++) { const r = Progress.openPack(); if (!r) break; all = all.concat(r); }
      if (!all.length) return;
      const refund = Progress.get().gems + all.length / Progress.PACK_SIZE * Progress.PACK_COST - before;
      shopScreen();
      revealCards(all);
      if (refund) toastBig(`重复卡返还 💎 +${refund}`);
    };
    $('#bOpen').onclick = () => open(1); $('#bOpen10').onclick = () => open(10);
  }
  function revealCards(ids, el) {
    const out = el || $('#packOut');
    out.innerHTML = ids.map((id, i) => `<div class="flip" style="animation-delay:${Math.min(i, 40) * 90}ms" data-id="${id}"><div class="fi">${V.defHTML(CARDS[id], 'md')}</div></div>`).join('');
    out.querySelectorAll('.flip').forEach((f) => { f.onmouseenter = () => {}; f.onclick = () => infoModal(CARDS[f.dataset.id].name, `<div class="lab-card-modal">${V.defHTML(CARDS[f.dataset.id], 'lg')}<div style="white-space:pre-line">${V.esc(CARDS[f.dataset.id].text)}${implHTML(CARDS[f.dataset.id])}</div></div>`); });
  }

  function rulesHTML() {
    return `<b>速度决斗规则</b>（以 Duel Links 为基础，本作自定义五格场地）：LP ${RULES.LP}；起手 ${RULES.HAND} 张（Duel Links 原版 4 张，这里按你的要求改成 5 张）；主卡组 20–30 张，额外卡组最多 ${RULES.EXTRA_MAX} 张，同名卡最多 3 张；怪兽区 / 魔陷区各 ${RULES.ZONES} 格；没有主要阶段 2；先攻第一回合不抽卡、不能攻击；每回合 1 次通常召唤（5–6 星解放 1 只，7 星以上解放 2 只）；回合结束手牌上限 ${RULES.HAND_LIMIT}。<br>
      <b>同调召唤</b>：场上表侧的 <b>1 只调整</b> + <b>1 只以上非调整</b>，等级合计等于同调怪兽等级 → 素材送墓，从额外卡组特殊召唤。特殊召唤不占通常召唤次数，所以「召唤调整 → 效果拉怪 → 同调」是基本连招。<br>
      <b>融合召唤</b>　把融合怪兽放在额外卡组。主要阶段发动「融合」或「真红眼结合」等魔法，按卡片效果使用素材，召唤对应的融合怪兽。<br>
      <b>仪式召唤</b>　把潮汐领主放入主卡组。领主在手牌时发动「潮汐之仪」，从手牌或场上解放等级合计恰好为 8 的其他怪兽。<br>
      <b>超量召唤</b>　把星轨超量怪兽放入额外卡组。场上有两只表侧 4 星怪兽时，点「超量召唤」选择目标与素材。叠放的卡留在怪兽下方，取除或怪兽离场时送去墓地。<br>
      <b>永火</b>：很多效果要求「自己手牌为 0 张」。<b>地缚神</b>：不能被选为攻击对象，可以直接攻击，场上只能有 1 只。<br>
      <b>操作</b>：鼠标移到卡上看右侧大图和完整效果；点手牌 / 场上卡弹出操作菜单；「同调召唤」按钮发光时可以同调；攻击时点红框目标。怪兽标有「直攻」时，点一次即可直接攻击。`;
  }

  // ---------- 独立卡组实验室 ----------
  function deckLab(source, opt) {
    opt = opt || {};
    const fromKey = (key) => key.startsWith('p:') ? DECKS[key.slice(2)] : deckById(key.slice(2));
    const sourceOptions = () => Object.entries(DECKS).map(([k, d]) => [`p:${k}`, d.name]).concat(loadDecks().map((d) => [`c:${d.id}`, d.name]));
    const hasInitialDraft = typeof source !== 'string';
    let hasDraft = hasInitialDraft;
    let labDeck = typeof source === 'string' ? JSON.parse(JSON.stringify(DECKS[source] || deckById(source) || DECKS.yusei)) : JSON.parse(JSON.stringify(source));
    let draftDeck = hasDraft ? JSON.parse(JSON.stringify(labDeck)) : null;
    let sourceKey = typeof source === 'string' ? (DECKS[source] ? `p:${source}` : `c:${source}`) : 'draft';
    const scoreName = { consistency: '稳定性', combo: '展开', offense: '进攻', defense: '防守', removal: '解场', coverage: '可用卡占比' };
    const grade = (n) => n >= 90 ? 'S' : n >= 80 ? 'A' : n >= 68 ? 'B' : n >= 55 ? 'C' : n >= 40 ? 'D' : 'E';
    const selectedAce = () => [labDeck.ace, ...(labDeck.extra || [])].find((id) => Lab.implemented(CARDS[id]) && CARDS[id].mtype === 'synchro');
    const synchros = Object.values(CARDS).filter((c) => c.mtype === 'synchro' && Lab.implemented(c)).sort((a, b) => a.level - b.level || b.atk - a.atk);
    const deckRows = (ids) => [...new Set(ids)].map((id) => ({ c: CARDS[id], n: ids.filter((x) => x === id).length })).filter((x) => x.c)
      .sort((a, b) => (a.c.level || 20) - (b.c.level || 20) || a.c.name.localeCompare(b.c.name, 'zh'));

    function renderLab() {
      const a = Lab.analyze(labDeck);
      const fusions = [...new Map((a.fusionRoutes || []).map((r) => [r.target.id, r])).values()];
      const advanced = a.advancedRoutes;
      const useSpecial = fusions.length || advanced.length;
      const ace = selectedAce() || (useSpecial ? '' : 'stardust');
      const routeTarget = (c) => `<div class="route-target lab-card" data-id="${c.id}">${V.defHTML(c, 'sm')}<div><b>${V.esc(c.name)}</b><small>${c.rank ? c.rank + ' 阶' : '★' + c.level} · ATK ${c.atk}</small></div></div>`;
      const specialHTML = advanced.map(r => `<section class="route-card">${routeTarget(r.target)}<div class="route-lines">
        <div class="route-line"><span class="route-tag engine">${V.esc(r.label)}</span></div>
        ${r.reachable ? r.combos.slice(0, 3).map(g => `<div class="route-line">${g.map(c => `<span class="mat">${V.esc(c.name)}</span>`).join('<i>＋</i>')}</div>`).join('')
          : `<div class="route-missing">缺少　${V.esc(r.missing.join('、'))}</div>`}</div></section>`).join('');
      const fusionHTML = fusions.map((r) => {
        const spells = r.spells.map((c) => V.esc(c.name)).join(' / ');
        const materials = r.materials.map((c) => `<span class="mat">${V.esc(c.name)}</span>`).join('<i>＋</i>');
        const missing = r.missing.length ? `<span class="route-missing">缺少素材　${r.missing.map((c) => V.esc(c.name)).join('、')}</span>` : '';
        return `<section class="route-card">${routeTarget(r.target)}<div class="route-lines">
          <div class="route-line"><span class="route-tag">${spells || '缺少对应的融合魔法'}</span>${materials}</div>${missing}</div></section>`;
      }).join('');
      const scoreCards = Object.entries(a.scores).map(([k, n]) => `<div class="score-card ${k === 'coverage' ? 'coverage' : ''}"><div class="score-ring" style="--score:${n}"><b>${grade(n)}</b><span>${n}${k === 'coverage' ? '%' : ' 分'}</span></div><strong>${scoreName[k]}</strong></div>`).join('');
      const routeHTML = a.routes.map((r) => {
        const target = r.target;
        if (!target) return '';
        const body = r.reachable ? r.routes.slice(0, 3).map((x) => `<div class="route-line"><span class="route-tag ${x.quality === '展开路线' ? 'engine' : ''}">${x.quality}</span>
          <span class="mat tuner">★${x.tunerLevel} ${V.esc(x.tuner.name)}</span><i>＋</i>${x.nonTuners.map((c) => `<span class="mat">★${c.level} ${V.esc(c.name)}</span>`).join('<i>＋</i>')}<i>→</i><b>★${target.level}</b></div>`).join('')
          : '<div class="route-missing">当前主卡组没有满足素材限制的等级组合</div>';
        return `<section class="route-card ${r.reachable ? '' : 'missing'}">${routeTarget(target)}<div class="route-lines">${body}</div></section>`;
      }).join('') || '<div class="lab-empty">额外卡组没有同调怪兽。选择王牌后可以自动生成。</div>';
      const rows = deckRows(labDeck.main || []);
      const compact = rows.map((x) => `<span class="deck-chip ${x.c.tuner ? 'tuner' : x.c.kind}">${x.c.kind === 'monster' ? '★' + x.c.level : x.c.kind === 'spell' ? '魔' : '陷'} ${V.esc(x.c.name)} ×${x.n}</span>`).join('');
      root.innerHTML = `<div class="lab-page">${topBar('卡组实验室')}
        <header class="lab-hero"><div><span class="lab-kicker">DECK LAB</span><h1>分析卡组，验证召唤路线</h1><p>评分用于发现结构问题，不代表真实胜率。自动构筑只使用默认卡池。</p></div>
          <div class="lab-actions"><label>分析卡组<select id="labSource">${hasDraft ? `<option value="draft" ${sourceKey === 'draft' ? 'selected' : ''}>当前实验室草稿</option>` : ''}${sourceOptions().map(([k, n]) => `<option value="${k}" ${sourceKey === k ? 'selected' : ''}>${V.esc(n)}</option>`).join('')}</select></label>
          <button id="labTrain">起手训练</button><button id="labBack">← 返回</button></div></header>
        <section class="lab-build"><div class="ace-pick"><label>选择同调王牌<select id="labAce">${ace ? '' : '<option value="" disabled selected>请选择同调怪兽</option>'}${synchros.map((c) => `<option value="${c.id}" ${ace === c.id ? 'selected' : ''}>★${c.level} ${V.esc(c.name)}</option>`).join('')}</select></label>
          <button class="primary" id="labAuto" ${ace ? '' : 'disabled'}>⚗️ 围绕王牌自动组卡</button><button id="labStable">🧰 一键补强稳定性</button><button id="labCopy">✏️ 复制到组卡器</button></div>
          <div class="lab-meta"><b>${V.esc(labDeck.name || '未命名卡组')}</b><span>主卡组 ${a.counts.main}</span><span>额外 ${a.counts.extra}</span><span>调整 ${a.counts.tuners}</span><span>可用卡占比 ${a.scores.coverage}%</span></div>
          <div class="lab-build-note">${useSpecial ? '自动组卡会生成一套新的同调卡组。要保留当前构筑，请用一键补强或复制到组卡器。' : '一键补强会精简到 20 张以提高核心卡抽取率。规则允许 20–30 张。'}</div></section>
        <div class="lab-score-note"><b>结构评分 · 非胜率</b><span>可用卡占比按专门实现和模板标记统计，部分效果有简化。</span></div>
        <section class="lab-scores">${scoreCards}</section>
        <div class="lab-grid"><main>
          ${advanced.length ? `<section class="lab-panel"><div class="panel-title"><h2>仪式与超量路线</h2><span>${advanced.filter(r => r.reachable).length} / ${advanced.length} 个目标素材齐全</span></div>
          <div class="route-legend">按卡面等级核对。仪式需手牌中的怪兽和魔法，超量需场上的表侧怪兽。</div>
          <div class="routes">${specialHTML}</div></section>` : ''}
          ${fusions.length ? `<section class="lab-panel"><div class="panel-title"><h2>融合路线</h2><span>${fusions.filter((r) => r.reachable).length} / ${fusions.length} 种目标可召唤</span></div>
          <div class="route-legend">主要阶段发动对应的融合魔法，按卡片效果选择素材。</div><div class="routes">${fusionHTML}</div></section>` : ''}
          ${a.routes.length || !useSpecial ? `<section class="lab-panel"><div class="panel-title"><h2>同调路线</h2><span>${a.routes.filter((r) => r.reachable).length} / ${a.routes.length} 个目标可召唤</span></div>
          <div class="route-legend"><span class="mat tuner">调整</span><i>＋</i><span class="mat">非调整素材</span><b>星级相加＝同调怪兽星级</b><small>展开＝含可特殊召唤组件　稳定＝素材各有至少 2 张　理论＝可行但可能抽不齐</small></div>
          <div class="routes">${routeHTML}</div></section>` : ''}</main>
          <aside><section class="lab-panel diagnosis"><div class="panel-title"><h2>诊断建议</h2></div><ul>${a.diagnostics.map((d) => `<li class="${d.severity}">${V.esc(d.text)}</li>`).join('')}</ul></section>
          <section class="lab-panel"><div class="panel-title"><h2>构成</h2></div><div class="composition"><span>怪兽 <b>${a.counts.monsters}</b></span><span>调整 <b>${a.counts.tuners}</b></span><span>魔法 <b>${a.counts.spells}</b></span><span>陷阱 <b>${a.counts.traps}</b></span><span>检索/展开 <b>${a.counts.engines}</b></span><span>解场 <b>${a.counts.removals}</b></span></div></section></aside></div>
        <section class="lab-panel deck-overview"><div class="panel-title"><h2>主卡组速览</h2><span>点击“复制到组卡器”后可逐张修改</span></div><div class="deck-chips">${compact || '空卡组'}</div></section>
      </div>`;
      bindTop();
      $('#labTrain').onclick = () => YGOTraining.open(ctx, { deck: labDeck, key: sourceKey === 'draft' ? undefined : sourceKey.slice(2), back: renderLab });
      $('#labBack').onclick = () => (opt.back || startScreen)();
      $('#labSource').onchange = (e) => {
        if (e.target.value === 'draft' && draftDeck) { labDeck = JSON.parse(JSON.stringify(draftDeck)); sourceKey = 'draft'; return renderLab(); }
        const d = fromKey(e.target.value); if (d) { labDeck = JSON.parse(JSON.stringify(d)); sourceKey = e.target.value; renderLab(); }
      };
      $('#labAce').onchange = (e) => { $('#labAuto').disabled = !e.target.value; if (!useSpecial) labDeck.ace = e.target.value; };
      $('#labAuto').onclick = () => { try { labDeck = Lab.autoBuild($('#labAce').value); draftDeck = JSON.parse(JSON.stringify(labDeck)); hasDraft = true; sourceKey = 'draft'; renderLab(); toastBig('已生成 20 张自动构筑'); } catch (e) { infoModal('无法自动构筑', `<p>${V.esc(e.message)}</p>`); } };
      $('#labStable').onclick = () => { try { labDeck = Lab.stabilize(labDeck); draftDeck = JSON.parse(JSON.stringify(labDeck)); hasDraft = true; sourceKey = 'draft'; renderLab(); toastBig(`已生成 ${labDeck.main.length} 张稳定版草稿`); } catch (e) { infoModal('暂时无法补强', `<p>${V.esc(e.message)}</p>`); } };
      $('#labCopy').onclick = () => { const copy = JSON.parse(JSON.stringify(labDeck)); copy.name = uniqueDeckName(copy.name); builder(null, { draft: copy, back: () => deckLab(copy, opt) }); };
      root.querySelectorAll('.lab-card').forEach((el) => el.onclick = () => { const c = CARDS[el.dataset.id]; infoModal(c.name, `<div class="lab-card-modal">${V.defHTML(c, 'lg')}<div><p>${V.esc(c.text)}</p>${implHTML(c)}</div></div>`); });
    }
    renderLab();
  }

  // ---------- 组卡界面（browse=true 时作为图鉴） ----------
  const aliases = {
    p89631139: '蓝眼白龙 白龙 海马濑人', p46986414: '黑魔术师 黑魔法师 武藤游戏', p38033121: '黑魔术少女 黑魔导少女',
    p74677422: '真红眼黑龙 黑龙 城之内克也', p33396948: '埃及使者 黑暗大法师 艾克索迪亚 武藤游戏',
    p37818794: '真红眼龙骑士 红爹 真红眼德拉古恩 真红眼龙骑兵 红眼龙骑士 超魔导龙骑士',
    p30576089: '青眼喷射龙 喷气白龙 青眼喷气白龙',
    p35809262: '火焰翼侠 火焰翼人 游城十代', p25366484: '闪光火焰翼侠 闪耀火焰翼人', p61204971: '雷霆巨人 电光巨人',
    p21844576: '羽翼侠', p58932615: '爆热女郎', p84327329: '黏土侠 粘土侠', p20721928: '电光侠',
    p22160245: '邪心英雄 地狱翼魔 霸王十代', p21947653: '闪电巨人', p94820406: '暗黑融合',
    p74157028: '电子双生龙', p37630732: '力量结合 力量融合', p12652643: '古代的机械究极巨人',
    p90140980: '扰乱王', p40391316: '扰乱骑士', p10248389: '电子化冰刀手 电子冰刀手',
    p6172122: '真红眼融合 真红眼结合',
    p11901678: '黑恶魔龙 黑魔龙 恶魔龙', p90660762: '陨星黑龙 流星黑龙',
    p47222536: '黑魔导阵 黑魔术阵', p23020408: '魂之仆人', p48680970: '永恒之魂',
    p60709218: '师徒的牵绊', p95477924: '魔术师的救出', p88264978: '真红眼暗钢龙',
  };
  const normalizeQuery = (s) => s.normalize('NFKC').toLowerCase().replace(/[\s・·'’－-]/g, '')
    .replace(/龍/g, '龙').replace(/導/g, '导').replace(/紅/g, '红').replace(/藍/g, '蓝')
    .replace(/術/g, '术').replace(/師/g, '师').replace(/鹰身/g, '神鹰').replace(/電子/g, '电子')
    .replace(/拾拾军刀/g, 'xx军刀').replace(/拾军刀/g, 'x军刀');
  function builder(editId, opt) {
    opt = opt || {};
    const browse = !!opt.browse;
    const existing = editId ? loadDecks().find((x) => x.id === editId) : null;
    const draft = opt.draft ? JSON.parse(JSON.stringify(opt.draft)) : null;
    const dk = draft || (existing ? JSON.parse(JSON.stringify(existing)) : { id: 'c' + Date.now(), name: '我的卡组', skill: 'gather_stars', main: [], extra: [] });
    if (draft && !opt.preserveDraftId) { dk.id = 'c' + Date.now(); dk.name = uniqueDeckName(dk.name); }
    // 复制模板后属于独立的自组卡组，不沿用原预设的模拟记录。
    delete dk.variant;
    const owner = {};
    for (const k of Object.keys(DECKS)) for (const id of DECKS[k].main.concat(DECKS[k].extra)) (owner[id] = owner[id] || new Set()).add(k);
    const coll = loadColl();
    const pool = Object.values(CARDS).filter((c) => !c.id.startsWith('unknown'));
    const savedPoolMode = storage.getItem('ygo-pool-mode');
    const flt = { kind: 'all', who: 'all', q: '', lv: '', attr: '', race: '', mode: ['ready', 'experimental', 'sandbox'].includes(savedPoolMode) ? savedPoolMode : 'ready', fresh: '', dl: false, own: false, page: 0, sort: 'type' };
    const PER = 60;
    const count = (id) => dk.main.concat(dk.extra).filter((x) => x === id).length;
    const kindOf = (c) => c.kind !== 'monster' ? c.kind : isExtra(c) || c.mtype === 'ritual' ? c.mtype : c.tuner ? 'tuner' : 'monster';
    const order = { tuner: 0, monster: 1, spell: 2, trap: 3, synchro: 4, fusion: 5, ritual: 6, xyz: 7 };
    const sortIds = (ids) => ids.slice().sort((a, b) => (order[kindOf(CARDS[a])] - order[kindOf(CARDS[b])]) || ((CARDS[a].level || 0) - (CARDS[b].level || 0)) || CARDS[a].name.localeCompare(CARDS[b].name));
    const races = [...new Set(pool.filter((c) => c.kind === 'monster').map((c) => c.race))].filter(Boolean).sort();
    const attrs = ['光', '暗', '地', '水', '火', '风', '神'];

    root.innerHTML = `<div id="app" class="builder">
      <div>
        <div class="bhead">
          ${browse ? '<b style="font-size:18px;color:var(--gold)">📖 卡牌图鉴</b>' : `<input id="dName" value="${V.esc(dk.name)}" maxlength="16">
          <label>技能 <select id="dSkill">${Object.entries(SKILLS).map(([k, s]) => `<option value="${k}" ${dk.skill === k ? 'selected' : ''}>${s.name}</option>`).join('')}</select></label>
          <label>套用 <select id="dTpl"><option value="">—</option>
            <option value="${recommended.id}">★ 玩家推荐 · ${recommended.name}</option>
            <optgroup label="经典主题">${Object.entries(THEME_DECKS).map(([k, d]) => `<option value="${k}">${d.name}</option>`).join('')}</optgroup>
            <optgroup label="强化版">${Object.entries({ ...ROLES, player: META_DECK }).map(([k, d]) => `<option value="${k}">${d.name}卡组</option>`).join('')}</optgroup>
            ${['classic','competitive'].map(v => `<optgroup label="${DeckVariants.labels[v]}版">${Object.entries(BASE).map(([k,d]) => `<option value="${v}-${k}">${d.name} · ${DeckVariants.labels[v]}</option>`).join('')}</optgroup>`).join('')}
            <optgroup label="进阶召唤">${Object.entries(YGOAdvanced.decks).map(([k,d]) => `<option value="${k}">${V.esc(d.name)}</option>`).join('')}</optgroup>
            <option value="classic-player">${classicPlayer.name} · 经典</option>
            <option value="empty">清空</option></select></label>
          <button class="primary" id="dSave">💾 保存</button>
          <button id="dLab">🧪 实验室</button>
          <button id="dTrial">试抽与试打</button><button id="dTrain">起手训练</button>
          ${existing ? '<button id="dDel">🗑 删除</button>' : ''}`}
          <button id="dBack">← 返回</button>
          <span style="color:var(--dim);font-size:12px">共 ${pool.length} 种卡</span>
        </div>
        <div class="bfilter">
          ${[['all', '全部'], ['monster', '怪兽'], ['tuner', '调整'], ['synchro', '同调'], ['fusion', '融合'], ['ritual', '仪式'], ['xyz', '超量'], ['spell', '魔法'], ['trap', '陷阱']].map(([k, n]) => `<button data-kind="${k}">${n}</button>`).join('')}
          <button id="fAdvanced" data-batch="2.8" aria-pressed="false">仪式与超量 · ${batchCount('2.8')}</button>
          <button id="fCounters" data-batch="2.3" aria-pressed="false">v2.3 新增可用 · ${additions}</button>
          <button id="fThemes" data-batch="2.2" aria-pressed="false">v2.2 · ${batchCount('2.2')}</button>
          <button id="fFresh" data-batch="2.1" aria-pressed="false">v2.1 · ${batchCount('2.1')}</button>
          <select id="fWho" aria-label="按预设卡组筛选"><option value="all">全部来源</option>
            <option value="${recommended.id}">★ 玩家推荐 · ${recommended.name}</option>
            ${groups.map(([label, keys]) => `<optgroup label="${label}">${keys.map((k) => `<option value="${k}">${DECKS[k].name}</option>`).join('')}</optgroup>`).join('')}
          </select>
        </div>
        <div class="bfilter">
          <select id="fLv"><option value="">等级</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">★${i + 1}</option>`).join('')}</select>
          <select id="fAttr"><option value="">属性</option>${attrs.map((a) => `<option>${a}</option>`).join('')}</select>
          <select id="fRace"><option value="">种族</option>${races.map((r) => `<option>${r}</option>`).join('')}</select>
          <select id="fMode"><option value="ready">默认可用（含模板）</option><option value="experimental">实验模式（含部分实现）</option><option value="sandbox">沙盒模式（全部卡）</option></select>
          <select id="fSort"><option value="type">按类型</option><option value="atk">按攻击力</option><option value="name">按名称</option></select>
          <label><input type="checkbox" id="fDl"> 仅 Duel Links 收录</label>
          <label><input type="checkbox" id="fOwn"> 仅已收集</label>
          <input id="dQ" placeholder="卡名、英文名、卡号或效果">
        </div>
        <div class="bpage" id="pageBar"></div>
        <div class="bpool" id="pool"></div>
      </div>
      <div class="side">
        <div id="preview"><div class="hint">鼠标移到卡上看大图和官方效果${browse ? '' : '<br>点卡池里的卡加入，点右侧列表里的卡移除'}</div></div>
        ${browse ? '' : '<div id="dStat"></div><div class="blist" id="dList"></div>'}
      </div>
    </div>`;

    const showPrev = (id) => showPreview({ def: CARDS[id], id });
    const searchText = new Map(pool.map((c) => [c, normalizeQuery([c.name, c.en, c.pid, aliases[c.id], c.text, c.official].join('|'))]));
    function filtered() {
      const q = normalizeQuery(flt.q.trim());
      const list = pool.filter((c) => (flt.kind === 'all' || kindOf(c) === flt.kind || (flt.kind === 'monster' && kindOf(c) === 'tuner'))
        && (flt.who === 'all' || (owner[c.id] && owner[c.id].has(flt.who)))
        && (!flt.lv || c.level === +flt.lv) && (!flt.attr || c.attr === flt.attr) && (!flt.race || c.race === flt.race)
        && Lab.poolModeAllows(c, flt.mode) && (!flt.fresh || c.batch === flt.fresh) && (!flt.dl || c.dl || !c.pool) && (!flt.own || coll[c.id] || !c.pool)
        && (!q || searchText.get(c).includes(q)));
      if (flt.sort === 'atk') list.sort((a, b) => (b.atk || -1) - (a.atk || -1));
      else if (flt.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'zh'));
      else list.sort((a, b) => (order[kindOf(a)] - order[kindOf(b)]) || ((a.level || 0) - (b.level || 0)) || ((b.atk || 0) - (a.atk || 0)));
      return list;
    }
    function renderPool() {
      const list = filtered();
      const pages = Math.max(1, Math.ceil(list.length / PER));
      flt.page = Math.min(flt.page, pages - 1);
      const view = list.slice(flt.page * PER, flt.page * PER + PER);
      const modeName = { ready: '默认可用', experimental: '实验模式', sandbox: '沙盒模式' }[flt.mode];
      $('#pageBar').innerHTML = `<button id="pPrev" ${flt.page ? '' : 'disabled'}>‹ 上一页</button> 第 ${flt.page + 1} / ${pages} 页 · <b class="pool-mode mode-${flt.mode}">${modeName}</b> · 筛出 ${list.length} 张 <button id="pNext" ${flt.page < pages - 1 ? '' : 'disabled'}>下一页 ›</button>`;
      $('#pPrev').onclick = () => { flt.page--; renderPool(); $('#pool').scrollTop = 0; };
      $('#pNext').onclick = () => { flt.page++; renderPool(); $('#pool').scrollTop = 0; };
      $('#pool').innerHTML = view.map((c) => `<div class="pc ${c.pool && !coll[c.id] ? 'unown' : ''}" data-id="${c.id}">${V.defHTML(c, 'sm')}${browse ? '' : `<span class="cnt ${count(c.id) ? 'on' : ''}">${count(c.id)}/3</span>`}</div>`).join('');
      root.querySelectorAll('.bfilter [data-kind]').forEach((b) => b.classList.toggle('on', b.dataset.kind === flt.kind));
      root.querySelectorAll('[data-batch]').forEach((b) => {
        const on = b.dataset.batch === flt.fresh;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
      root.querySelectorAll('#pool .pc').forEach((el) => {
        el.onmouseenter = () => showPrev(el.dataset.id);
        el.onclick = () => {
          const id = el.dataset.id;
          if (browse && matchMedia('(max-width: 960px), (hover: none)').matches) return inspectCard({ def: CARDS[id], id });
          showPrev(id);
          if (!browse) add(id);
        };
      });
    }
    function renderList() {
      if (browse) return;
      const errs = validateDeck(dk);
      const nT = dk.main.filter((id) => CARDS[id].tuner).length, nM = dk.main.filter((id) => CARDS[id].kind === 'monster').length;
      const nS = dk.main.filter((id) => CARDS[id].kind === 'spell').length, nTr = dk.main.filter((id) => CARDS[id].kind === 'trap').length;
      const nIncomplete = dk.main.concat(dk.extra).filter((id) => ['partial', 'none'].includes(CARDS[id].impl)).length;
      $('#dStat').innerHTML = `<div class="bstat"><b style="color:${dk.main.length >= 20 && dk.main.length <= 30 ? 'var(--green)' : 'var(--red)'}">主卡组 ${dk.main.length}</b> / 20–30 ·
        <b style="color:${dk.extra.length <= RULES.EXTRA_MAX ? 'var(--green)' : 'var(--red)'}">额外 ${dk.extra.length}</b> / ${RULES.EXTRA_MAX}<br>
        <span style="color:var(--dim)">怪兽 ${nM}（调整 ${nT}）· 魔法 ${nS} · 陷阱 ${nTr}${nIncomplete ? ` · <span style="color:#ff9a9a">${nIncomplete} 张不是完整实现</span>` : ''}</span>
        ${errs.length ? `<div style="color:${errs.every((e) => e.startsWith('⚠')) ? 'var(--gold)' : 'var(--red)'};margin-top:4px">${errs.join('<br>')}</div>` : '<div style="color:var(--green);margin-top:4px">✔ 卡组合规，可以使用</div>'}</div>`;
      const group = (ids, area) => sortIds([...new Set(ids)]).map((id) => { const c = CARDS[id], n = ids.filter((x) => x === id).length;
        return `<div class="li k-${kindOf(c)}" data-id="${id}" data-area="${area}"><span>${c.rank ? c.rank + '阶' : c.kind === 'monster' ? '★' + c.level : c.kind === 'spell' ? '魔' : '陷'}</span><span class="nm">${c.name}</span><b>×${n}</b><i>−</i></div>`; }).join('');
      $('#dList').innerHTML = `<div class="lh">主卡组</div>${group(dk.main, 'main') || '<div class="empty">点左侧卡池加入</div>'}<div class="lh">额外卡组</div>${group(dk.extra, 'extra') || '<div class="empty">同调、融合和超量怪兽会放到这里</div>'}`;
      root.querySelectorAll('#dList .li').forEach((el) => {
        el.onmouseenter = () => showPrev(el.dataset.id);
        el.onclick = () => { const arr = dk[el.dataset.area]; arr.splice(arr.indexOf(el.dataset.id), 1); renderList(); renderPool(); };
      });
    }
    function add(id) {
      const c = CARDS[id];
      if (count(id) >= 3) return flash('同名卡最多 3 张');
      if (isExtra(c)) { if (dk.extra.length >= RULES.EXTRA_MAX) return flash(`额外卡组最多 ${RULES.EXTRA_MAX} 张`); dk.extra.push(id); }
      else { if (dk.main.length >= 30) return flash('主卡组最多 30 张'); dk.main.push(id); }
      renderList(); renderPool();
    }
    function flash(msg) { const el = $('#dStat'); el.insertAdjacentHTML('afterbegin', `<div class="toast">${msg}</div>`); setTimeout(() => { const t = el.querySelector('.toast'); if (t) t.remove(); }, 1400); }

    const re = () => { flt.page = 0; renderPool(); };
    root.querySelectorAll('.bfilter [data-kind]').forEach((b) => b.onclick = () => { flt.kind = b.dataset.kind; re(); });
    $('#fWho').onchange = (e) => { flt.who = e.target.value; re(); };
    let qt = null;
    const applyQuery = () => {
      clearTimeout(qt); qt = null;
      flt.q = $('#dQ').value; re();
    };
    $('#dQ').oninput = (e) => {
      clearTimeout(qt);
      qt = setTimeout(() => { if (e.target.isConnected) applyQuery(); }, 180);
    };
    $('#fLv').onchange = (e) => { flt.lv = e.target.value; re(); };
    $('#fAttr').onchange = (e) => { flt.attr = e.target.value; re(); };
    $('#fRace').onchange = (e) => { flt.race = e.target.value; re(); };
    root.querySelectorAll('[data-batch]').forEach((b) => b.onclick = () => {
      flt.fresh = flt.fresh === b.dataset.batch ? '' : b.dataset.batch;
      re(); $('#pool').scrollTop = 0;
    });
    $('#fMode').value = flt.mode;
    $('#fMode').onchange = (e) => { flt.mode = e.target.value; storage.setItem('ygo-pool-mode', flt.mode); re(); };
    $('#fSort').onchange = (e) => { flt.sort = e.target.value; re(); };
    $('#fDl').onchange = (e) => { flt.dl = e.target.checked; re(); };
    $('#fOwn').onchange = (e) => { flt.own = e.target.checked; re(); };
    $('#dBack').onclick = () => (opt.back || startScreen)();
    if (!browse) {
      $('#dName').oninput = (e) => { dk.name = e.target.value || '我的卡组'; };
      $('#dLab').onclick = () => deckLab(dk, { back: () => builder(editId, Object.assign({}, opt, { draft: dk, preserveDraftId: true })) });
      function leaveDraft() {
        if (qt != null) applyQuery();
        // 暂时保留整个编辑器，返回时恢复筛选、未保存的卡位及滚动位置。
        const view = root.firstElementChild, scroll = window.scrollY;
        view.remove();
        return () => { root.replaceChildren(view); window.scrollTo(0, scroll); gameOpt = {}; };
      }
      $('#dTrain').onclick = () => YGOTraining.open(ctx, { deck: dk, back: leaveDraft() });
      $('#dTrial').onclick = () => {
        const errs = validateDeck(dk).filter(x => !x.startsWith('⚠'));
        if (errs.length) return infoModal('请先补齐卡组', `<p>${errs.map(V.esc).join('<br>')}</p>`);
        const dialog = infoModal('试抽与试打', `<section class="trial">
          <div class="trial-head"><b id="trialRate" aria-live="polite"></b><button id="trialDraw">再抽 100 次</button></div>
          <div id="trialHand"></div>
          <small>展示最后一手。起手以 5 张牌能直接通常召唤、融合或仪式为准，不计检索、技能和后攻抽卡。</small>
          <div class="trial-options">
            <label>对手<select id="trialOpp">${Object.entries(OPPONENTS).map(([key,d]) => `<option value="${key}" ${key === pick.opp ? 'selected' : ''}>${V.esc(d.name)}</option>`).join('')}</select></label>
            <label>构筑<select id="trialBuild">${DeckVariants.keys.map(v => `<option value="${v}" ${v === 'standard' ? 'selected' : ''}>${DeckVariants.labels[v]}版</option>`).join('')}</select></label>
            <label>我方<select id="trialFirst"><option value="0">先攻</option><option value="1">后攻</option></select></label>
          </div>
          <button id="trialStart" class="primary">用草稿试打</button>
          <small>另行洗牌，不计入生涯和战绩。退出时返回当前草稿。</small></section>`);
        $('#trialOpp').onchange = () => { $('#trialBuild').disabled = !!advancedDecks[$('#trialOpp').value]; };
        $('#trialOpp').onchange();
        const draw = () => {
          const { playable, count, hand } = Matchup.sample(dk, Date.now());
          $('#trialRate').textContent = `起手可召唤　${playable} / ${count}`;
          $('#trialHand').innerHTML = hand.map(id => `<div>${V.defHTML(CARDS[id], 'sm')}<small>${V.esc(CARDS[id].name)}</small></div>`).join('');
        };
        $('#trialDraw').onclick = draw;
        draw();
        $('#trialStart').onclick = () => {
          const oppKey = $('#trialOpp').value, first = +$('#trialFirst').value;
          const opponent = YGOJourney.deck(oppKey, $('#trialBuild').value);
          dialog.remove();
          const back = leaveDraft();
          newGame(dk, opponent, { practice: true, myKey: dk.id, oppKey, first, custom: true, back });
        };
      };
      $('#dSkill').onchange = (e) => { dk.skill = e.target.value; };
      $('#dTpl').onchange = (e) => {
        const v = e.target.value; if (!v) return;
        if (v === 'empty') { dk.main = []; dk.extra = []; delete dk.ace; }
        else {
          const variant = /^(classic|competitive)-(.+)$/.exec(v);
          const template = v === 'player' ? META_DECK : v === 'classic-player' ? classicPlayer
            : variant ? DeckVariants.get(variant[2], variant[1]) : DECKS[v];
          dk.main = template.main.slice(); dk.extra = template.extra.slice(); dk.skill = template.skill; dk.ace = template.ace;
          $('#dSkill').value = dk.skill;
        }
        e.target.value = ''; renderList(); renderPool();
      };
      $('#dSave').onclick = () => {
        const errs = validateDeck(dk).filter((x) => !x.startsWith('⚠'));
        if (errs.length) return infoModal('还不能保存', `<p>${errs.join('<br>')}</p>`);
        const ds = loadDecks().filter((x) => x.id !== dk.id); ds.push(dk); saveDecks(ds);
        pick.mine = dk.id; storage.setItem('ygo-mine', dk.id);
        Progress.event('deckSaved');
        startScreen();
      };
      if (existing) $('#dDel').onclick = () => { saveDecks(loadDecks().filter((x) => x.id !== dk.id)); pick.mine = 'yusei'; startScreen(); };
    }
    renderPool(); renderList();
  }

  let gameOpt = {};
  function newGame(myDeck, oppDeck, opt) {
    gameOpt = { ...opt, deck: Report.snapshotDeck(myDeck), oppDeck: Report.snapshotDeck(oppDeck) };
    gameOpt.oppLP = gameOpt.oppLP || oppDeck.lp || RULES.LP;
    logs = []; replayEvents = []; me = 0; ai = 1; mode = null; busy = false;
    if (gameOpt.seed == null) gameOpt.seed = Date.now();
    if (gameOpt.first == null) gameOpt.first = Math.random() < 0.5 ? 0 : 1;
    const human = { choose: humanChoose };
    AI.delay = speedKey === 'off' ? 10 : 350;
    const setup = gameOpt.setup || (d => { gameOpt.opening = Matchup.canOpen(d, me); });
    duel = new Duel({ decks: [myDeck, oppDeck], first: gameOpt.first, seed: gameOpt.seed,
      riding: !!gameOpt.riding, shuffle: gameOpt.shuffle, setup, controllers: [human, AI], lp: [gameOpt.myLP, gameOpt.oppLP],
      onChange: render, onFx: fx, onLog: (m) => {
        logs.push(m);
        if (!gameOpt.tutorial && replayEvents) {
          try { const e = Report.capture(duel, me, m); if (e) replayEvents.push(e); }
          catch (err) { replayEvents = null; console.warn('战报采集失败', err); }
        }
        renderLog();
      } });
    buildLayout();
    run(async () => { await duel.start(); await aiLoop(); });
  }

  function checkObjective() {
    if (duel.over()) return;
    if (gameOpt.expired?.(duel)) duel.lose(me, '已超出限定回合');
    else if (gameOpt.success?.(duel)) duel.lose(ai, '我方达成特殊胜利条件');
  }
  async function run(fn) {
    if (busy) return;
    const current = duel;
    busy = true; render();
    if (!gameOpt.tutorial && replayEvents && duel.turn && duel.current === me && Report.decision) {
      try { replayEvents.push(Report.decision(duel, me)); } catch (_) { /* 继续对战 */ }
    }
    try { await fn(); if (current === duel) checkObjective(); } catch (e) { console.error(e); logs.push('⚠️ ' + e.message); }
    if (current !== duel || reported === duel) return;
    busy = false;
    if (mode && duel.phase !== 'battle') mode = null;
    render();
    if (gameOpt.tutorial?.expired?.(duel)) return tutorialFailed();
    const success = gameOpt.tutorial?.check(duel);
    if (success || duel.over()) {
      busy = true;
      setTimeout(() => {
        if (current === duel && reported !== duel) (success ? tutorialSuccess : gameOpt.tutorial ? tutorialFailed : gameOver)();
      }, success ? 260 : 300);
    }
  }
  async function aiLoop() {
    const current = duel;
    checkObjective();
    while (duel === current && !duel.over() && duel.current === ai && !gameOpt.tutorial?.expired?.(duel)) {
      await AI.takeTurn(duel, ai);
      if (current === duel) checkObjective();
    }
  }

  // ---------- 布局 ----------
  function buildLayout() {
    root.innerHTML = `<div id="app" class="${gameOpt.tutorial ? 'tutorial-duel ' : ''}cinematic-3d">
      <div class="board">
        ${gameOpt.objective || gameOpt.goal ? `<div class="duel-goal"><b>${V.esc(gameOpt.title || '本局目标')}</b> ${V.esc(gameOpt.objective || gameOpt.goal)}</div>` : ''}
        ${gameOpt.riding ? '<div id="modePanel"></div>' : ''}
        <div class="player" id="p1"></div>
        <div class="midbar"><div class="phase" id="phase"></div><div class="controls" id="controls"></div></div>
        <div class="player" id="p0"></div>
      </div>
      <div class="side">
        ${gameOpt.tutorial ? '<div id="tutorialGuide"></div>' : ''}
        <div id="preview"><div class="hint">鼠标移到任意卡上<br>这里显示大图和完整效果</div></div>
        <div class="sidebtns"><button id="bDex">📖 图鉴</button><button id="bRules">📜 规则</button>
          <span class="speedsel">动画 <select id="speed"><option value="normal">3D 正常</option><option value="fast">3D 快速</option><option value="off">关闭</option></select></span>
          <span class="speedsel" title="对方回合 / 连锁时要不要弹窗问你">连锁询问 <select id="chainAsk"><option value="all">每次都问</option><option value="key">只问关键时刻</option><option value="auto">AI 帮我决定</option><option value="off">从不询问</option></select></span></div>
        <div id="log"></div>
        <button id="bQuit">${gameOpt.tutorial ? '退出教程' : '退出对局'}</button>
      </div>
    </div>`;
    $('#bDex').onclick = showDex;
    $('#bQuit').onclick = () => { const msg = gameOpt.tutorial ? '退出教程？已经完成的关卡进度会保留。' : '退出这局决斗？（不计胜负）'; if (confirm(msg)) { duel.winner = -1; reported = duel; location.hash = ''; (gameOpt.back || startScreen)(); } };
    $('#bRules').onclick = () => infoModal('📜 规则说明', `<div class="rules" style="max-width:none">${rulesHTML()}</div>`);
    const sel = $('#speed'); sel.value = speedKey;
    sel.onchange = () => { speedKey = sel.value; storage.setItem('ygo-speed', speedKey); AI.delay = speedKey === 'off' ? 10 : 350; };
    DuelCinema.attach($('.sidebtns'));
    const ca = $('#chainAsk'); ca.value = chainAsk;
    ca.onchange = () => { chainAsk = ca.value; storage.setItem('ygo-chainask', chainAsk); logs.push('⚙️ 连锁询问：' + ca.options[ca.selectedIndex].text); renderLog(); };
  }

  function findCard(uid) {
    uid = +uid;
    for (const pl of duel.players) for (const area of ['hand', 'monsters', 'st', 'gy', 'extra', 'deck']) {
      const c = pl[area].find((x) => x && x.uid === uid); if (c) return c;
    }
    return null;
  }
  const visibleToMe = (c) => c.faceUp || duel.P(me).hand.includes(c) || duel.P(me).monsters.includes(c) || duel.P(me).st.includes(c) || duel.P(me).extra.includes(c)
    || duel.players.some((pl) => pl.gy.includes(c));

  function renderPlayer(p) {
    const pl = duel.P(p), mine = p === me;
    const el = $('#p' + (mine ? 0 : 1));
    el.classList.toggle('active', duel.current === p && !duel.over());
    const skill = SKILLS[pl.skill];
    const bar = `<div class="bar"><div class="lp" data-lp="${p}"><span class="lpv">${pl.lp}</span><small> LP</small></div>
      <div class="lpbar"><i style="width:${Math.min(100, pl.lp * 100 / (mine ? (gameOpt.myLP || RULES.LP) : gameOpt.oppLP))}%"></i></div>
      <span class="who">${mine ? '你 · ' : '对手 · '}${V.esc(DeckVariants.displayName(pl.name, (mine ? gameOpt.deck : gameOpt.oppDeck)?.variant))}</span>
      <span class="pile" data-pile="deck" data-p="${p}">卡组 ${pl.deck.length}</span>
      <span class="pile ${mine && !busy && duel.current === me && duel.ignitions(me).some((ig) => pl.gy.includes(ig.card)) ? 'can-pile' : ''}" data-pile="gy" data-p="${p}">墓地 ${pl.gy.length}</span>
      <span class="pile" data-pile="extra" data-p="${p}">额外 ${pl.extra.length}</span>
      <span class="pile" data-pile="skill" data-p="${p}" title="${skill ? skill.text : ''}">🎴 ${skill ? skill.name : '-'}${pl.skillUsed ? '（已用）' : ''}</span>
      ${mine ? '' : `<span class="pile" data-pile="hand" data-p="${p}">手牌 ${pl.hand.length}</span>`}</div>`;
    const zone = (c, area) => {
      if (!c) return `<div class="zone ${area === 'st' ? 'st' : ''}"></div>`;
      const extra = [];
      const hidden = !c.faceUp && !mine;
      if (mode?.type === 'attack' && !mine && area === 'monsters' && mode.targets.includes(c.uid)) extra.push('target');
      if (mode && mode.type === 'synchro' && mine && area === 'monsters' && c.faceUp) extra.push(mode.picked.has(c.uid) ? 'picked' : 'pick');
      if (mine && !busy && !mode && area === 'monsters' && duel.canAttack(me, c)) {
        const targets = duel.attackTargets(me, c);
        if (targets.length) extra.push('can');
        if (targets.length === 1 && targets[0] === 'direct') extra.push('direct-ready');
      }
      return `<div class="zone">${cardHTML(c, { size: 'sm', field: true, hidden, peek: !c.faceUp && mine, extra })}</div>`;
    };
    const mons = `<div class="row">${pl.monsters.map((c) => zone(c, 'monsters')).join('')}</div>`;
    const sts = `<div class="row">${pl.st.map((c) => zone(c, 'st')).join('')}</div>`;
    const hand = mine ? `<div class="hand">${pl.hand.map((c) => cardHTML(c, { size: 'md', extra: !busy && !mode && duel.handActions(me, c).length ? ['can'] : [] })).join('')}</div>` : '';
    el.innerHTML = mine ? bar + mons + sts + hand : bar + sts + mons;
  }

  function render() {
    if (!duel || !$('#p0')) return;
    renderPlayer(0); renderPlayer(1);
    const ph = { setup: '准备', draw: '抽卡阶段', main: '主要阶段', battle: '战斗阶段', end: '结束阶段', over: '决斗结束' }[duel.phase] || '';
    $('#phase').innerHTML = `${AI.level === 'hard' ? '困难' : '普通'} · 第 ${duel.turn} 回合 · <b>${V.esc(duel.P(duel.current).name)}</b> · ${ph}${busy && duel.current === ai ? ' · 对手行动中…' : ''}`;
    renderControls();
    if (gameOpt.riding) YGORiding.render($('#modePanel'), duel, { busy: busy || !!mode, run, me });
    renderTutorialGuide();
    bindCards();
  }

  function renderControls() {
    const c = $('#controls');
    const myTurn = duel.current === me && !busy && !duel.over();
    const syn = myTurn ? duel.synchroOptions(me) : [];
    if (mode && mode.type === 'synchro') {
      const sum = [...mode.picked].reduce((s, u) => s + duel.materialLevel(findCard(u), mode.sc), 0);
      const ok = !!duel.validMaterials(me, mode.sc, [...mode.picked]);
      c.innerHTML = `<span>同调 <b>${mode.sc.def.name}</b> ★${mode.sc.def.level}：点场上怪兽选素材，已选等级 <b style="color:${ok ? 'var(--green)' : 'var(--gold)'}">${sum}</b> / ${mode.sc.def.level}</span>
        <button class="synchro" id="bSynOk" ${ok ? '' : 'disabled'}>✨ 确认同调</button><button id="bCancel">取消</button>`;
      $('#bSynOk').onclick = () => { const sc = mode.sc, uids = [...mode.picked]; mode = null;
        run(async () => { const r = await duel.synchroSummon(me, sc.uid, uids); if (!r.ok) toast(r.err); }); };
      $('#bCancel').onclick = () => { mode = null; render(); };
      return;
    }
    if (mode && mode.type === 'attack') {
      const direct = mode.targets.includes('direct');
      c.innerHTML = `<span>选择攻击目标（${mode.attacker.def.name} ATK ${duel.atk(mode.attacker)}）</span>${direct ? '<button class="primary" id="bDirect">⚡ 直接攻击</button>' : ''}<button id="bCancel">取消</button>`;
      if (direct) $('#bDirect').onclick = () => doAttack('direct');
      $('#bCancel').onclick = () => { mode = null; render(); };
      return;
    }
    const hasXyz = duel.P(me).extra.some(card => card.def.mtype === 'xyz');
    const xyz = myTurn && hasXyz ? duel.xyzOptions(me) : [];
    c.innerHTML = `<button class="synchro" id="bSyn" ${syn.length ? '' : 'disabled'}>✨ 同调召唤${syn.length ? `（${syn.length}）` : ''}</button>
      ${hasXyz ? `<button id="bXyz" ${xyz.length ? '' : 'disabled'}>超量召唤</button>` : ''}
      <button id="bSkill" ${myTurn && duel.canUseSkill(me) ? '' : 'disabled'} title="${SKILLS[duel.P(me).skill].text}">🎴 技能</button>
      <button id="bBattle" ${myTurn && duel.phase === 'main' && duel.turn > 1 && duel.P(me).skipBattle !== duel.turn ? '' : 'disabled'}>⚔️ 进入战斗</button>
      <button class="primary" id="bEnd" ${myTurn ? '' : 'disabled'}>结束回合 ▶</button>`;
    if (hasXyz) $('#bXyz').onclick = () => run(async () => {
      const r = await duel.xyzSummon(me);
      if (!r.ok && r.err) toast(r.err);
    });
    $('#bSyn').onclick = () => pickSynchro(syn);
    $('#bSkill').onclick = () => run(() => duel.useSkill(me));
    $('#bBattle').onclick = () => run(() => duel.enterBattle());
    $('#bEnd').onclick = () => run(async () => { await duel.endTurn(); await aiLoop(); });
  }

  function renderLog() {
    const el = $('#log'); if (!el) return;
    el.innerHTML = logs.slice(-150).map((m) => `<div>${V.esc(m)}</div>`).join('');
    el.scrollTop = el.scrollHeight;
  }

  function showPreview(c) {
    const el = $('#preview'); if (!el || !c) return;
    const d = c.def;
    const notes = [];
    if (duel && c.owner != null && d.kind === 'monster' && duel.zoneOf(c)) {
      notes.push(c.pos === 'atk' ? '攻击表示' : '守备表示');
      if (c.overlay?.length) notes.push('叠放素材　' + c.overlay.map(m => V.esc(m.def.name)).join('、'));
      if (c.tempAtk) notes.push(`本回合攻击力 ${c.tempAtk > 0 ? '+' : ''}${c.tempAtk}`);
      if (c.atkMod) notes.push(`攻击力修正 ${c.atkMod > 0 ? '+' : ''}${c.atkMod}`);
      if (c.attacks) notes.push('本回合已攻击');
      if (d.mtype === 'synchro' && d.needTuner) notes.push(`素材必须包含「${CARDS[d.needTuner].name}」`);
    }
    el.innerHTML = `${cardHTML(c, { size: 'lg' })}
      <div class="ptext"><b>${d.name}</b> <span style="color:var(--dim)">${d.kind === 'monster' ? `${d.attr}属性 · ${d.rank ? d.rank + ' 阶' : '★' + d.level} · ` : ''}${V.typeLine(d)}</span>
      <div style="margin-top:4px;white-space:pre-line">${V.esc(d.text)}</div>${notes.length ? `<div style="margin-top:4px;color:var(--hi)">${notes.join(' · ')}</div>` : ''}
      ${implHTML(d)}</div>`;
  }

  function implHTML(d) {
    const im = d.impl || 'custom';
    if (im === 'custom') return `<div class="impl custom">◆ ${d.batch ? 'v' + d.batch + ' 新增可用 · ' : ''}本作专门实现${d.official && d.official !== d.text ? '（有简化，下为官方原文）' : ''}</div>${d.official && d.official !== d.text ? `<div style="margin-top:4px;font-size:12px;color:var(--dim);white-space:pre-line">${V.esc(d.official)}</div>` : ''}`;
    const n = (d.notes || []).join('；');
    if (im === 'full') return `<div class="impl full">✔ 已按模板实现${n ? '：' + V.esc(n) : ''}（由官方效果文本自动识别，可能有简化）</div>`;
    if (im === 'partial') return `<div class="impl partial">◐ 部分实现：${V.esc(n)}。其余效果仅作说明</div>`;
    return '<div class="impl none">✖ 效果未实现：对局中按无效果怪兽 / 不能发动处理</div>';
  }

  function renderTutorialGuide() {
    const el = $('#tutorialGuide'), t = gameOpt.tutorial;
    if (!el || !t) return;
    el.innerHTML = `<div class="coach-top"><span>${t.icon}</span><div><small>${t.kind || '教程'} · ${t.lesson}</small><b>${V.esc(t.title)}</b></div></div>
      <div class="coach-goal">目标：${V.esc(t.desc)}</div>
      <ol>${t.steps.map((s) => `<li>${V.esc(s)}</li>`).join('')}</ol>
      <div class="coach-hint"><span>游星提示</span>${V.esc(t.hint(duel))}</div>
      <button id="restartLesson" ${busy ? 'disabled' : ''}>重新开始本关</button>`;
    $('#restartLesson', el).onclick = () => { if (!busy) { hideMenu(); startTutorial(gameOpt.tutorialIndex); } };
    const focus = {
      'basic-summon': ['speed_warrior'], 'tribute-summon': ['vice_dragon'], 'spell-trap': ['monster_reborn', 'sakuretsu'],
      battle: ['stardust'], 'synchro-basic': ['junk_synchron', 'speed_warrior'], 'junk-combo': ['junk_synchron', 'speed_warrior'],
      'chain-order': ['p77414722'], 'stardust-negate': ['stardust'], 'puzzle-otk': ['junk_warrior', 'stardust'],
      'puzzle-stardust': ['debris_dragon', 'shield_warrior', 'sonic_chick'],
    }[t.id] || t.focus || [];
    if (t.id === 'fusion-basic' && duel.canUseSkill(me)) $('#bSkill')?.classList.add('tutorial-focus-btn');
    root.querySelectorAll('.board .card').forEach((node) => {
      const c = findCard(node.dataset.uid); node.classList.toggle('tutorial-focus', !!c && focus.includes(c.id));
    });
    if (['synchro-basic', 'junk-combo', 'puzzle-stardust'].includes(t.id) && duel.synchroOptions(me).length) $('#bSyn')?.classList.add('tutorial-focus-btn');
    if (['battle', 'puzzle-otk'].includes(t.id) && duel.phase === 'main') $('#bBattle')?.classList.add('tutorial-focus-btn');
  }

  function bindCards() {
    root.querySelectorAll('.board .card').forEach((el) => {
      const c = findCard(el.dataset.uid);
      if (!c) return;
      el.onmouseenter = () => { if (!el.classList.contains('back') && visibleToMe(c)) showPreview(c); };
      el.onclick = (ev) => { ev.stopPropagation(); onCardClick(c, el); };
    });
    root.querySelectorAll('.pile[data-pile]').forEach((el) => el.onclick = () => showPile(el.dataset.pile, +el.dataset.p));
  }

  // ---------- 交互 ----------
  function summonDesc(c) {
    const trig = { junk_synchron: '召唤后：可以从墓地复活 ≤2 星怪兽，接着同调！', debris_dragon: '召唤后：可以从墓地复活 ATK≤500 的怪兽',
      chain_resonator: '召唤后：场上有同调怪兽时，从卡组拉 1 只共鸣者', speed_warrior: '召唤回合战斗阶段 ATK 变成 1800' }[c.id];
    return trig || c.def.short;
  }

  function onCardClick(c, el) {
    if (busy || duel.over()) return;
    const pl = duel.P(me);
    if (mode?.type === 'attack') { if (mode.targets.includes(c.uid)) doAttack(c.uid); return; }
    if (mode && mode.type === 'synchro') {
      if (pl.monsters.includes(c) && c.faceUp) { mode.picked.has(c.uid) ? mode.picked.delete(c.uid) : mode.picked.add(c.uid); render(); }
      return;
    }
    if (duel.current !== me) return;
    const items = [];
    if (pl.hand.includes(c)) {
      for (const a of duel.handActions(me, c)) {
        let desc = '';
        if (a.key === 'summon') desc = summonDesc(c);
        else if (a.key === 'set' || a.key === 'setTribute') desc = '里侧守备表示放置，对手看不到';
        else if (a.key.startsWith('ig:')) desc = a.desc || c.def.short;
        else if (a.key === 'activate') desc = c.def.text;
        else if (a.key === 'setST') desc = c.def.kind === 'trap' ? '盖放后，下个对手回合起可在对方攻击时发动' : '盖放到魔陷区';
        items.push([a.label, desc, () => handAct(c, a.key)]);
      }
    } else if (pl.monsters.includes(c)) {
      if (duel.canAttack(me, c)) {
        const targets = duel.attackTargets(me, c);
        if (targets.includes('direct')) {
          if (targets.length === 1) return doAttack('direct', c);
          items.push(['⚡ 直接攻击', `ATK ${duel.atk(c)}`, () => doAttack('direct', c)]);
        }
        if (targets.some((t) => t !== 'direct')) items.push(['🗡 攻击', `ATK ${duel.atk(c)}，选择对方怪兽`,
          () => { mode = { type: 'attack', attacker: c, targets }; render(); }]);
      }
      for (const ig of duel.ignitions(me)) if (ig.card === c) items.push(['✦ ' + ig.label, ig.desc, () => run(async () => { const r = await duel.ignite(me, c.uid, ig.key); if (!r.ok) toast(r.err); })]);
      if (duel.phase === 'main') {
        if (!c.faceUp) items.push(['反转召唤', '翻成表侧攻击表示', () => run(() => duel.flipSummon(me, c.uid))]);
        else items.push([`改为${c.pos === 'atk' ? '守备' : '攻击'}表示`, '召唤当回合和攻击过后不能改', () => run(async () => { const r = await duel.changePosition(me, c.uid); if (!r.ok) toast(r.err); })]);
      }
    } else if (pl.st.includes(c)) {
      if (c.def.kind === 'spell' && duel.canActivateSpell(me, c)) items.push(['发动', c.def.text, () => run(() => duel.activateSpell(me, c.uid))]);
      for (const ig of duel.ignitions(me).filter((ig) => ig.card === c)) {
        items.push([ig.label, ig.desc, () => run(async () => {
          const r = await duel.ignite(me, c.uid, ig.key);
          if (!r.ok) toast(r.err);
        })]);
      }
      if (c.def.kind === 'trap' && !items.length) items.push(['陷阱待命中', '满足发动条件后依照连锁设置询问。', () => {}]);
    }
    if (c.def.kind === 'spell') {
      const guide = ThemeFusion.guide(duel, me, c, CARDS);
      if (guide) {
        const ready = guide.lines.filter(r => r.ready).length;
        const summary = guide.reason || `当前有 ${ready} 种融合怪兽可召唤`;
        items.push([guide.reason ? '为什么不能融合？' : '查看融合条件', summary, () => {
          const targets = guide.lines.map(r => `<p><b>${V.esc(r.target)}</b>　<span style="color:var(--${r.ready ? 'green' : 'gold'})">${V.esc(r.state)}</span><br>
            <small>${r.materials.map(V.esc).join(' ＋ ')}</small></p>`).join('');
          infoModal(V.esc(c.def.name) + ' · 融合条件', `<p>${V.esc(guide.source || guide.reason)}</p>${targets || (guide.source ? V.esc(guide.reason) : '')}`);
        }]);
      }
    }
    if (visibleToMe(c) && matchMedia('(max-width: 960px), (hover: none)').matches) {
      if (!items.length) return inspectCard(c);
      items.push(['查看卡牌', c.def.name, () => inspectCard(c)]);
    }
    showMenu(el, items);
  }

  function handAct(c, key) {
    run(async () => {
      let r;
      if (key === 'summon') r = await duel.normalSummon(me, c.uid);
      else if (key === 'set' || key === 'setTribute') r = await duel.normalSummon(me, c.uid, { set: true });
      else if (key.startsWith('ig:')) r = await duel.ignite(me, c.uid, key.slice(3));
      else if (key === 'activate') r = await duel.activateSpell(me, c.uid);
      else if (key === 'setST') r = await duel.setSpellTrap(me, c.uid);
      if (r && !r.ok) toast(r.err);
    });
  }

  function doAttack(target, a = mode.attacker) {
    hideMenu();
    mode = null;
    run(async () => { const r = await duel.attack(me, a.uid, target); if (!r.ok) toast(r.err); });
  }

  async function pickSynchro(syn) {
    const v = await askModal({ prompt: '✨ 选择要同调召唤的怪兽（素材已满足条件）', optional: true, min: 0, max: 1,
      options: syn.map((o) => ({ label: `召唤（素材：${o.combos[0].map((m) => m.def.name + '★' + duel.materialLevel(m, o.sc)).join(' + ')}）`, value: o.sc.uid, card: o.sc })) });
    if (!v.length) return;
    const o = syn.find((x) => x.sc.uid === v[0]);
    mode = { type: 'synchro', sc: o.sc, picked: new Set(o.combos.length === 1 ? o.combos[0].map((m) => m.uid) : []) };
    render();
  }

  function inspectCard(c) {
    infoModal(V.esc(c.def.name), `<div class="lab-card-modal">${cardHTML(c, { size: 'lg' })}
      <div><p>${V.esc(c.def.text)}</p>${implHTML(c.def)}</div></div>`);
  }

  function showMenu(el, items) {
    if (!items.length) { hideMenu(); return; }
    const r = el.getBoundingClientRect();
    menu.innerHTML = '';
    for (const [label, desc, fn] of items) {
      const b = document.createElement('button');
      b.innerHTML = `<span>${label}</span>${desc ? `<small>${V.esc(desc)}</small>` : ''}`;
      b.onclick = (e) => { e.stopPropagation(); hideMenu(); fn(); };
      menu.appendChild(b);
    }
    menu.style.display = 'flex';
    const mw = menu.offsetWidth;
    menu.style.left = (r.right + mw + 10 > window.innerWidth ? Math.max(8, r.left - mw - 6) : r.right + 6) + 'px';
    menu.style.top = Math.max(8, Math.min(window.innerHeight - menu.offsetHeight - 8, r.top)) + 'px';
  }
  function hideMenu() { menu.style.display = 'none'; }
  document.addEventListener('click', hideMenu);

  function toast(msg) { logs.push('⚠️ ' + msg); renderLog(); }

  function infoModal(title, html) {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="box"><h2>${title}</h2>${html}<p style="text-align:right"><button class="primary" id="mClose">关闭</button></p></div>`;
    document.body.appendChild(m);
    $('#mClose', m).onclick = () => m.remove();
    m.onclick = (e) => { if (e.target === m) m.remove(); };
    return m;
  }

  function showDex() {
    if (duel && !duel.over() && $('#p0')) {
      const skills = Object.values(SKILLS).map((s) => `<p><b style="color:var(--gold)">🎴 ${s.name}</b>：${s.text}</p>`).join('');
      return infoModal('📖 对局中图鉴', '<p>对局中只显示技能说明。完整的 5000+ 张卡请回到开始页打开「卡牌图鉴」。鼠标移到任意卡上，右侧也会显示效果，手机可点卡片查看。</p>' + skills);
    }
    builder(null, { browse: true });
  }

  function askModal(req) {
    return new Promise((resolve) => {
      hideMenu();
      const m = document.createElement('div'); m.className = 'modal';
      const multi = (req.max || 1) > 1;
      const picked = new Set();
      const opts = req.options.map((o, i) => o.card
        ? `<div class="opt" data-i="${i}">${cardHTML(o.card, { size: 'md' })}<button data-i="${i}" style="max-width:200px">${multi ? '选择' : V.esc(o.label)}</button></div>`
        : `<button data-i="${i}" class="primary">${V.esc(o.label)}</button>`).join('');
      m.innerHTML = `<div class="box"><h2>${V.esc(req.prompt)}</h2><div class="opts">${opts}</div>
        ${multi ? `<button class="primary" id="mOk">确定（需选 ${req.min} 张）</button> ` : ''}${req.optional ? '<button id="mNo">不发动 / 取消</button>' : ''}</div>`;
      document.body.appendChild(m);
      const done = (vals) => { m.remove(); resolve(vals); };
      m.querySelectorAll('.opts [data-i]').forEach((el) => {
        el.onclick = (ev) => {
          ev.stopPropagation();
          const i = +el.dataset.i, o = req.options[i];
          if (!multi) return done([o.value]);
          if (!picked.has(i) && picked.size >= req.max) return;
          picked.has(i) ? picked.delete(i) : picked.add(i);
          if (!o.card) el.style.outline = picked.has(i) ? '3px solid var(--gold)' : '';
          m.querySelectorAll('.opt').forEach((x) => { const cd = x.querySelector('.card'); if (cd) cd.classList.toggle('picked', picked.has(+x.dataset.i)); });
        };
      });
      m.querySelectorAll('.opt .card').forEach((el) => { const c = findCard(el.dataset.uid); if (c) el.onmouseenter = () => showPreview(c); });
      if (req.options[0] && req.options[0].card) showPreview(req.options[0].card);
      if (multi) $('#mOk', m).onclick = () => { if (picked.size < (req.min || 0)) return; done([...picked].map((i) => req.options[i].value)); };
      if (req.optional) $('#mNo', m).onclick = () => done([]);
    });
  }

  function showPile(kind, p) {
    if (kind === 'deck' || kind === 'hand') return;
    const pl = duel.P(p);
    if (kind === 'skill') { const s = SKILLS[pl.skill]; return infoModal(`🎴 ${s.name}`, `<p>${s.text}</p><p style="color:var(--dim)">${pl.skillUsed ? '本局已使用' : '本局尚未使用'}</p>`); }
    if (kind === 'extra' && p !== me) return infoModal('对手的额外卡组', `<p>还剩 ${pl.extra.length} 张（里侧，看不到）</p>`);
    const list = kind === 'gy' ? pl.gy : pl.extra;
    const gyIgs = kind === 'gy' && p === me && !busy ? duel.ignitions(me).filter((ig) => pl.gy.includes(ig.card)) : [];
    if (gyIgs.length) {
      askModal({ prompt: '墓地里有可以发动的效果', optional: true, min: 0, max: 1,
        options: gyIgs.map((ig, i) => ({ label: `${ig.label}：${ig.desc}`, value: i, card: ig.card })) }).then((v) => {
        if (v.length) { const ig = gyIgs[v[0]]; run(async () => { const r = await duel.ignite(me, ig.card.uid, ig.key); if (!r.ok) toast(r.err); }); }
      });
      return;
    }
    if (!list.length) { toast((kind === 'gy' ? '墓地' : '额外卡组') + '是空的'); return; }
    infoModal(`${V.esc(pl.name)} 的${kind === 'gy' ? '墓地' : '额外卡组'}`, `<div class="opts">${list.map((c) => cardHTML(c, { size: 'md' })).join('')}</div>`);
    document.querySelectorAll('.modal .card').forEach((el) => { const c = findCard(el.dataset.uid); if (c) el.onmouseenter = () => showPreview(c); });
  }

  // ---------- 对局战报 / 失败分析 ----------
  function reportScreen(report) {
    if (typeof report === 'string') report = Progress.replay(report);
    const saved = Progress.replays();
    if (!report) {
      root.innerHTML = `<div class="report-page">${topBar('对局战报')}<header class="report-title"><div><span>BATTLE REPORTS</span><h1>最近对局与失败分析</h1><p>保存最近 8 局。打开一局后按回合查看操作和当时场面。</p></div></header>
        <div class="report-list">${saved.length ? saved.map((r) => `<button class="report-row ${r.win ? 'win' : 'lose'}" data-id="${V.esc(r.id)}"><span class="report-result">${r.win ? '胜' : '负'}</span><div><b>${V.esc(DeckVariants.displayName(r.mine, r.decks?.[0]?.variant))} vs ${V.esc(DeckVariants.displayName(r.opp, r.decks?.[1]?.variant))}</b><small>${new Date(r.time).toLocaleString()} · ${V.esc(r.turns)} 回合 · ${r.hard ? '困难' : '普通'}</small></div><em>${V.esc(r.reason)}</em></button>`).join('') : '<div class="report-empty"><b>还没有战报</b><p>完成一局自由对战或剧情后，战报会自动保存在这里。</p></div>'}</div></div>`;
      bindTop(); root.querySelectorAll('.report-row').forEach((el) => el.onclick = () => reportScreen(el.dataset.id)); return;
    }
    const icon = { result: '🏁', advanced: '◇', synchro: '✨', fusion: '🌀', damage: '💥', attack: '⚔️', activate: '◆', summon: '🌟', remove: '💨', draw: '🃏', phase: '⏱', info: '·' };
    const miniCard = (c) => c ? `<span class="snap-card ${c.pos === 'def' ? 'def' : ''} ${c.tuner ? 'tuner' : ''}" title="${V.esc(c.name)}">${c.materials != null ? `素材 ${+c.materials} ` : c.level ? `★${V.esc(c.level)} ` : ''}${V.esc(c.name)}</span>` : '<span class="snap-slot"></span>';
    const playerSnap = (p, cls, sideLabel) => `<div class="snap-player ${cls}"><div class="snap-head"><i>${sideLabel}</i><b>${V.esc(p.name)}</b><span>${V.esc(p.lp)} LP</span><small>手牌 ${V.esc(p.hand)} · 卡组 ${V.esc(p.deck)} · 墓地 ${V.esc(p.gy)}</small></div><div class="snap-zones">${(p.monsters || []).map(miniCard).join('')}</div><div class="snap-st">魔陷 ${(p.st || []).filter(Boolean).length} 张</div></div>`;
    const eventHTML = (e) => `<details class="report-event type-${V.esc(e.type)} ${e.important ? 'key' : ''}" ${e.important ? 'open' : ''}><summary><span>${icon[e.type] || '·'}</span><b>${V.esc(e.message)}</b><em>${V.esc(e.phase)}</em></summary>${e.players ? `<div class="event-scene">${playerSnap(e.players[1], 'opp', '对手')}${playerSnap(e.players[0], 'mine', '我方')}</div>` : '<div class="event-text-only">普通事件仅保存文字；关键事件会保存完整场面。</div>'}${e.canAdvanced?.length ? `<div class="event-note">当时可仪式或超量召唤　${e.canAdvanced.map(V.esc).join('、')}</div>` : ''}${e.canFusion?.length ? `<div class="event-note">当时可融合　${e.canFusion.map(V.esc).join('、')}</div>` : ''}${e.canSynchro && e.canSynchro.length ? `<div class="event-note">当时可同调：${e.canSynchro.map(V.esc).join('、')}</div>` : ''}</details>`;
    const groups = report.turnGroups || Report.groupTurns(report.events);
    const turns = groups.map((t) => `<section class="turn-report" data-turn="${t.turn}" data-important="${t.events.some((e) => e.important) ? '1' : '0'}"><header><b>第 ${t.turn} 回合</b><span>${V.esc((t.events[0] && (t.events[0].actorName || (t.events[0].players && t.events[0].players[t.actor] && t.events[0].players[t.actor].name))) || '')}</span><em>${t.events.length} 个事件</em></header><div>${t.events.map(eventHTML).join('')}</div></section>`).join('');
    const decks = Report.retryDecks(report, deckById);
    const truncated = report.totalEvents > report.events.length;
    root.innerHTML = `<div class="report-page">${topBar('对局战报')}<header class="report-detail-head ${report.win ? 'win' : 'lose'}"><div class="report-verdict">${report.win ? 'VICTORY' : 'DEFEAT'}</div><div><h1>${V.esc(DeckVariants.displayName(report.mine, report.decks?.[0]?.variant))} <span>vs</span> ${V.esc(DeckVariants.displayName(report.opp, report.decks?.[1]?.variant))}</h1><p>${V.esc(report.reason)} · ${V.esc(report.turns)} 回合 · ${report.hard ? '困难 AI' : '普通 AI'}</p></div><div class="report-head-actions"><button id="replaySteps">逐步回放</button><button id="reportList">全部战报</button><button id="retrySeed" ${decks ? '' : 'disabled'}>↻ ${report.decks || !report.custom ? '相同开局再战' : '用当前卡组再战'}</button></div></header>
      <section class="insight-grid">${(report.insights || []).map((x) => `<article class="insight ${V.esc(x.level)}"><span>${x.level === 'good' ? '✓' : x.level === 'high' ? '!' : 'i'}</span><div><b>${V.esc(x.title)}</b><p>${V.esc(x.text)}</p>${x.turn && groups.some((g) => g.turn === x.turn) ? `<button data-turn="${x.turn}">跳到第 ${x.turn} 回合</button>` : ''}</div></article>`).join('')}</section>
      <div class="report-toolbar"><b>回合卡片流</b><button data-filter="all" class="on">全部事件</button><button data-filter="key">只看关键事件</button><span>${truncated ? `分析覆盖全部 ${report.totalEvents} 个事件，列表保留最近 ${report.events.length} 个。` : '点击关键事件可展开当时场面，对手盖卡身份保持隐藏。'}</span></div>
      <main class="turn-stream">${turns}</main></div>`;
    bindTop();
    $('#replaySteps').onclick = () => YGOReview.open(ctx, report);
    $('#reportList').onclick = () => reportScreen();
    $('#retrySeed').onclick = () => {
      if (!decks) return;
      const [my, opp] = decks;
      const chapter = Progress.STORY.find((c) => c.id === report.storyId && c.opp === report.oppKey);
      AI.level = report.hard ? 'hard' : 'greedy';
      newGame(my, opp, { myKey: report.myDeckKey, oppKey: report.oppKey, custom: report.custom, seed: report.seed, first: report.first,
        practice: ['map', 'boss', 'expedition', 'league'].includes(report.mode),
        ...(report.mode === 'boss' ? { expired: d => d.turn > 16, objective: '周首领练习 · 双方合计 16 回合内获胜' } : {}),
        storyId: chapter?.id, myLP: report.myLP, oppLP: report.oppLP, riding: report.riding, mode: report.mode, back: () => reportScreen(report),
        ...(YGOCampaign.retry(ctx, report.oppKey, report.myDeckKey) || {}) });
    };
    root.querySelectorAll('.insight button[data-turn]').forEach((b) => b.onclick = () => {
      root.querySelector('.report-toolbar [data-filter="all"]').click();
      root.querySelector(`.turn-report[data-turn="${b.dataset.turn}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    root.querySelectorAll('.report-toolbar button[data-filter]').forEach((b) => b.onclick = () => {
      root.querySelectorAll('.report-toolbar button').forEach((x) => x.classList.toggle('on', x === b));
      root.querySelectorAll('.report-event').forEach((e) => e.style.display = b.dataset.filter === 'key' && !e.classList.contains('key') ? 'none' : 'block');
      root.querySelectorAll('.turn-report').forEach((t) => t.style.display = b.dataset.filter === 'key' && t.dataset.important !== '1' ? 'none' : 'block');
    });
  }

  let reported = false;
  function gameOver() {
    if (reported === duel) return;
    reported = duel;
    const win = duel.winner === me;
    const st = duel.stats[me];
    const performance = Matchup.performance(gameOpt.deck, st, gameOpt.opening);
    let replay = null;
    try {
      if (replayEvents) replay = Report.finalize(replayEvents, { win, reason: duel.endReason, turns: duel.turn, mine: duel.P(me).name, opp: duel.P(ai).name, me,
        performance, synchros: st.synchros, fusions: st.fusions,
        deck: gameOpt.deck, oppDeck: gameOpt.oppDeck, myDeckKey: gameOpt.myKey, oppKey: gameOpt.oppKey, custom: gameOpt.custom, hard: AI.level === 'hard',
        riding: !!gameOpt.riding, mode: gameOpt.mode, storyId: gameOpt.storyId, seed: gameOpt.seed, first: gameOpt.first, myLP: gameOpt.myLP, oppLP: gameOpt.oppLP });
    } catch (err) { console.warn('战报生成失败，继续结算对局', err); }
    const res = gameOpt.practice ? { newly: [], gems: 0 } : Progress.recordDuel({ win, hard: AI.level === 'hard', myDeckKey: gameOpt.myKey, oppKey: gameOpt.oppKey, custom: gameOpt.custom,
      ticket: gameOpt.ticket, performance, endLP: duel.P(me).lp, rituals: st.rituals, xyzs: st.xyzs,
      turns: duel.turn, lpLost: ((gameOpt.myLP || RULES.LP) - duel.P(me).lp), synchros: st.synchros, fusions: st.fusions, summoned: st.summoned, kills: st.kills, traps: st.traps, spells: st.spells,
      bestTurnDamage: st.best, storyId: gameOpt.storyId, report: replay });
    const result = { win, duel, stats: st, report: replay };
    let summary = res.journey || '';
    if (!gameOpt.practice && window.YGOReview) {
      try { YGOReview.record(replay || { win, turns: duel.turn, myDeckKey: gameOpt.myKey, mine: duel.P(me).name,
        decks: [gameOpt.deck, gameOpt.oppDeck], first: gameOpt.first, performance, hard: AI.level === 'hard' }); }
      catch (err) { console.warn('统计记录失败', err); }
    }
    if (gameOpt.settle) summary = gameOpt.settle(result) || '';
    const ch = gameOpt.storyId && Progress.STORY.find((c) => c.id === gameOpt.storyId);
    const back = gameOpt.back || startScreen;
    const showResult = () => {
      const m = document.createElement('div'); m.className = 'modal';
      const story = res.story;
      m.innerHTML = `<div class="box" style="text-align:center;max-width:760px"><h2 style="font-size:30px">${win ? '🏆 胜利！' : '💀 败北'}</h2>
        <p>${V.esc(duel.endReason)} · 共 ${duel.turn} 回合 · 同调 ${st.synchros.length} 次 · 融合 ${st.fusions.length} 次${st.rituals.length ? ' · 仪式 ' + st.rituals.length + ' 次' : ''}${st.xyzs.length ? ' · 超量 ' + st.xyzs.length + ' 次' : ''} · 破坏 ${st.kills} 只 · 单回合最高伤害 ${st.best}</p>
        <p>${gameOpt.practice ? '练习对局 · 不计入生涯和胜率' : `对局奖励 💎 +${res.gems}${story?.got.bonus ? ' · 重复卡返还 💎 +' + story.got.bonus : ''}`}</p>
        ${res.career ? `<p class="duel-career">经验 +${res.career.xp} · 碎片 +${res.career.shards}${res.career.levelUp ? ' · 升至 Lv.' + res.career.level : ''}${res.career.achievements?.length ? ' · 解锁 ' + V.esc(res.career.achievements.join('、')) : ''}</p>` : ''}
        ${summary ? `<p class="duel-goal">${V.esc(summary)}</p>` : ''}
        ${saveNotice()}
        ${story && story.first ? `<p style="color:var(--gold)">剧情首通奖励：💎 ${story.got.gems}${story.got.cards.length ? ' · 卡牌 ' + story.got.cards.map((id) => CARDS[id].name).join('、') : ''}${story.got.packs.length ? ` · 卡包 ×${story.got.packs.length}` : ''}</p><div id="rwOut" class="pack-out"></div>` : ''}
        ${res.newly.length ? `<p style="color:var(--green)">🎯 完成任务：${res.newly.map((x) => x.name).join('、')}（去任务页领取奖励）</p>` : ''}
        <p>${gameOpt.practice ? '' : replay ? '<button class="primary" id="viewReport">📊 查看战报与分析</button>' : '战报生成失败，本局已结算。'} <button id="goBack">${gameOpt.finish ? '继续' : '返回'}</button> ${win || !ch ? '' : '<button id="retry">再挑战一次</button>'}</p></div>`;
      document.body.appendChild(m);
      if (story && story.first) revealCards([].concat(story.got.cards, ...story.got.packs), $('#rwOut', m));
      if (replay && !gameOpt.practice) $('#viewReport', m).onclick = () => { m.remove(); reportScreen(replay); };
      $('#goBack', m).onclick = () => { m.remove(); if (gameOpt.finish) gameOpt.finish(result); else back(); };
      const r = $('#retry', m); if (r) r.onclick = () => {
        m.remove();
        dialogue(ch, ch.intro.slice(-1), () => newGame(gameOpt.deck, gameOpt.oppDeck, { ...gameOpt, seed: null, first: null }));
      };
    };
    if (win && ch) dialogue(ch, ch.outro, showResult); else showResult();
  }

  // 测试钩子（E2E 用）
  window.__ygo = { get duel() { return duel; }, render: () => render(), run: (fn) => run(fn), me: () => me };
  const query = new URLSearchParams(location.search);
  const tutorialParam = query.get('tutorial');
  if (query.has('room')) YGOOnline.open(ctx, query.get('room'));
  else if (query.has('world')) YGOJourneyUI.open(ctx, query.get('world') || 'map');
  else if (query.has('training')) YGOTraining.open(ctx);
  else if (query.has('free')) freeScreen();
  else if (query.has('battle3d')) {
    // A preview link temporarily selects two aces without changing stored deck choices.
    pick = { mine: recommended.id, opp: 'redEyesFusion' };
    freeScreen();
    $('#bPreview3D').click();
  }
  else if (query.has('report')) reportScreen(query.get('report') === 'demo' ? Report.demo() : query.get('report'));
  else if (query.has('reports')) reportScreen();
  else if (query.has('lab')) deckLab(query.get('lab') || 'yusei', { back: startScreen });
  else if (query.has('build')) builder(null, { back: startScreen });
  else if (query.has('dex')) builder(null, { browse: true, back: startScreen });
  else if (tutorialParam != null) {
    const i = Math.max(0, parseInt(tutorialParam, 10) - 1);
    Number.isFinite(i) && Progress.tutorialUnlocked(i, TUTORIALS) ? startTutorial(i) : tutorialScreen();
  } else startScreen();
})();
