(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const P = node ? require('./progress') : root.YGOProgress;
  const { CARDS, DECKS } = node ? require('./cards') : root.YGOCards;
  const forgePool = Object.values(CARDS).filter((c) => P.craftCost(c.id))
    .sort((a, b) => P.craftCost(a.id) - P.craftCost(b.id) || a.pid - b.pid);

  function search(text, type, missing) {
    const q = text.trim().toLowerCase(), coll = P.get().coll;
    return forgePool.filter((c) => (!missing || !coll[c.id]) &&
      (!type || c.kind === type || c.mtype === type || (type === 'tuner' && c.tuner)) &&
      (!q || [c.name, c.en, String(c.pid), c.arch].some((v) => v && v.toLowerCase().includes(q))));
  }

  const meter = (v, max) => '<progress value="' + v + '" max="' + max + '" aria-label="进度"></progress>';
  function open(ctx, initialTab = 'daily') {
    const { root: el } = ctx, V = root.YGOView;
    const one = (q) => el.querySelector(q);
    const on = (q, f) => el.querySelectorAll(q).forEach((e) => { e.onclick = () => f(e); });
    const decks = ctx.decks();
    let tab = initialTab, message = '', mine = decks[0]?.key, hard = false;
    let q = '', type = '', missing = true, page = 0;
    const tabs = { daily: '每日挑战', badges: '成就与称号', forge: '卡牌合成' };
    const icon = (i) => ['✦', '✧', '⬡'][i];
    function render() {
      const profile = P.profile(), badges = P.achievements(), day = P.daily();
      const complete = badges.filter((x) => x.unlocked).length;
      const pending = day.tasks.filter((x) => x.done && !x.claimed).length;
      el.innerHTML = `<main class="cr-page">${ctx.topBar('决斗生涯')}
        <header class="cr-header">
          <div class="cr-level" style="--filled:${100 * profile.progress / profile.needed}%"><small>LV.</small><strong>${profile.level}</strong></div>
          <div class="cr-identity"><small>决斗者档案</small><h1>${V.esc(profile.title)}</h1>
            ${meter(profile.progress, profile.needed)}
            <span>${profile.level === 99 ? '已满级' : '升级进度 ' + profile.progress + ' / ' + profile.needed} · 总经验 ${profile.xp}</span>
          </div>
          <div class="cr-stats"><div><small>合成碎片</small><b id="crShards">${profile.shards}</b></div>
            <div><small>当前连胜</small><b>${profile.streak}</b></div>
            <div><small>成就</small><b>${complete}<small> / ${badges.length}</small></b></div></div>
        </header>
        <button class="jr-link" id="crJourney">决斗之旅　·　世界地图、联赛与生涯目标 →</button>
        <nav class="cr-tabs" aria-label="生涯功能">${Object.entries(tabs).map(([key, label]) => `<button data-career="${key}" aria-pressed="${tab === key}">${label}${key === 'daily' && pending ? ' · ' + pending : ''}</button>`).join('')}</nav>
        <p class="cr-notice" role="status">${V.esc(message)}</p>
        <section class="cr-content"></section></main>`;
      ctx.bindTop();
      one('#crJourney').onclick = () => YGOJourneyUI.open(ctx, 'career');
      on('[data-career]', (b) => { tab = b.dataset.career; message = ''; render(); });
      if (tab === 'forge') forge();
      else if (tab === 'badges') medals(badges, profile);
      else daily(day);
    }

    function daily(day) {
      const opp = DECKS[day.oppKey];
      one('.cr-content').innerHTML = `<div class="cr-grid">
        <section class="cr-panel cr-tasks"><div class="cr-heading"><h2>今日目标</h2><small>${day.date} · 当地零点更新</small></div>
          ${day.tasks.map((t, i) => `<article class="cr-task ${t.done ? 'cr-done' : ''}">
            <i aria-hidden="true">${t.done ? '✓' : icon(i)}</i>
            <div><strong>${V.esc(t.name)}</strong><div class="cr-count">${meter(t.cur, t.goal)}<span>${t.cur} / ${t.goal}</span></div>
              <small>碎片 +${t.shards} · 经验 +${t.xp}</small></div>
            <button data-claim="${t.id}" ${t.done && !t.claimed ? 'class="primary"' : 'disabled'}>${t.claimed ? '已领取' : t.done ? '领取' : '进行中'}</button>
          </article>`).join('')}
          <p class="cr-note">生涯累计同调召唤 ${V.esc(P.stat('synchros'))} 次，融合召唤 ${V.esc(P.stat('fusions'))} 次。每次获得 5 经验，每局合计最多 20 经验。</p>
          <p class="cr-note">所有计入战绩的决斗都能推进目标。奖励请在当天领取。胜利可得 8 碎片，困难胜利得 12 碎片，败北也有 4 碎片。</p>
        </section>
        <aside class="cr-panel cr-duel"><small>今日对手</small>
          <div class="cr-rival"><div><h2>${V.esc(opp.name)}</h2><span>王牌 · ${V.esc(CARDS[opp.ace].name)}</span><p>初始 LP ${opp.lp || 8000}</p></div>
            ${V.defHTML(CARDS[opp.ace], 'md')}</div>
          <p class="cr-note">我方先攻。当天使用相同的洗牌种子，换日后更新。</p>
          <label>我的卡组<select id="crDeck">${decks.map(({ key, deck }) => `<option value="${V.esc(key)}" ${key === mine ? 'selected' : ''}>${V.esc(deck.name)}</option>`).join('')}</select></label>
          <label>对战难度<select id="crDifficulty"><option value="greedy">普通</option><option value="hard" ${hard ? 'selected' : ''}>困难</option></select></label>
          <button id="crPlay" class="primary" ${decks.length ? '' : 'disabled'}>挑战今日对手 →</button>
        </aside>
      </div>`;
      one('#crDeck').onchange = (e) => { mine = e.target.value; };
      one('#crDifficulty').onchange = (e) => { hard = e.target.value === 'hard'; };
      on('[data-claim]', (b) => {
        const got = P.claimDaily(b.dataset.claim, day.date);
        message = got ? '已领取 ' + got.shards + ' 碎片和 ' + got.xp + ' 经验' : '挑战状态已更新，请查看今日目标。';
        render();
      });
      one('#crPlay').onclick = () => {
        if (P.daily().date !== day.date) { message = '已跨过零点，今日挑战已更新。'; render(); return; }
        const choice = decks.find((x) => x.key === mine);
        if (!choice) return;
        const back = () => { message = ''; render(); };
        ctx.start({ mine: choice.deck, myKey: choice.key, opp, oppKey: day.oppKey, hard, oppLP: opp.lp || 8000,
          first: 0, seed: Number(day.date.replaceAll('-', '')), mode: 'daily',
          objective: '今日挑战 · 击败' + opp.name, back, finish: back });
      };
    }
    function medals(badges, profile) {
      one('.cr-content').innerHTML = `<div class="cr-heading"><h2>称号收藏</h2><small>达成成就后可立即佩戴对应称号</small></div>
        <div class="cr-badges">${badges.map((b) => `<article class="cr-panel ${b.unlocked ? 'cr-lit' : ''}">
          <div class="cr-heading"><strong>${b.name}</strong><span>${b.unlocked ? '✦' : b.cur + ' / ' + b.goal}</span></div>
          <p>${b.desc} · ${b.goal}</p>${meter(b.cur, b.goal)}
          <button data-title="${b.id}" ${!b.unlocked || b.id === profile.titleId ? 'disabled' : ''}>${b.id === profile.titleId ? '佩戴中' : b.unlocked ? '佩戴称号' : '尚未解锁'}</button>
        </article>`).join('')}</div>`;
      on('[data-title]', (b) => {
        if (P.equipTitle(b.dataset.title)) { message = '已佩戴「' + P.profile().title + '」'; render(); }
      });
    }

    function forge() {
      one('.cr-content').innerHTML = `<div class="cr-heading"><h2>合成工坊</h2><small>通常怪兽 20 · 其他主卡 40 · 额外怪兽 60 碎片</small></div>
        <p class="cr-note">合成后计入收藏，每种最多 3 张。只展示默认可用卡。自由组卡仍可使用未收藏卡。</p>
        <div class="cr-filter"><input id="crQuery" aria-label="搜索卡牌" type="search" value="${V.esc(q)}" placeholder="输入中英文卡名、系列或卡号">
          <select id="crKind" aria-label="筛选卡牌类型">${Object.entries({ '': '全部类型', monster: '怪兽', tuner: '调整', synchro: '同调', fusion: '融合', spell: '魔法', trap: '陷阱' }).map(([k, label]) => `<option value="${k}" ${type === k ? 'selected' : ''}>${label}</option>`).join('')}</select>
          <label><input type="checkbox" id="crMissing" ${missing ? 'checked' : ''}>只看未收藏</label></div>
        <div id="crResults"></div>
        <dialog class="cr-dialog" aria-labelledby="crName"></dialog>`;
      function results() {
        const all = search(q, type, missing), take = 12, pages = Math.max(1, Math.ceil(all.length / take));
        page = Math.max(0, Math.min(pages - 1, page));
        one('#crResults').innerHTML = `<div class="cr-pager">
          <span>${all.length} 种卡 · ${page + 1} / ${pages} 页</span>
          <button id="crPrev" ${page ? '' : 'disabled'}>上一页</button><button id="crNext" ${page + 1 < pages ? '' : 'disabled'}>下一页</button>
          </div><div class="cr-cards">${all.slice(page * take, page * take + take).map((c) => `<button data-forge="${c.id}">
            ${V.defHTML(c, 'sm')}<span><b>${V.esc(c.name)}</b><small>持有 ${V.esc(P.get().coll[c.id] || 0)} / 3</small><em>${P.craftCost(c.id)} 碎片</em></span>
          </button>`).join('') || '<p>没有匹配的卡牌，请尝试更换关键词或取消筛选。</p>'}</div>`;
        one('#crPrev').onclick = () => { page--; results(); };
        one('#crNext').onclick = () => { page++; results(); };
        on('[data-forge]', (b) => confirmCraft(CARDS[b.dataset.forge]));
      }
      one('#crQuery').oninput = (e) => { q = e.target.value; page = 0; results(); };
      one('#crKind').onchange = (e) => { type = e.target.value; page = 0; results(); };
      one('#crMissing').onchange = (e) => { missing = e.target.checked; page = 0; results(); };
      results();
    }
    function confirmCraft(c) {
      const dialog = one('.cr-dialog'), cost = P.craftCost(c.id), count = P.get().coll[c.id] || 0;
      const reason = count >= 3 ? '已集齐 3 张' : cost > P.profile().shards ? '碎片不足' : '';
      dialog.innerHTML = `<div class="cr-detail">${V.defHTML(c, 'lg')}<div><small>${V.esc(V.typeLine(c))} · #${c.pid}</small>
        <h2 id="crName">${V.esc(c.name)}</h2><p>${V.esc(c.text)}</p>
        <strong>持有 ${V.esc(count)} / 3 · 剩余 ${P.profile().shards} 碎片</strong>
        <p>合成消耗 ${cost} 碎片</p>
        <div class="cr-buttons"><button id="crCancel">取消</button>
        <button class="primary" id="crConfirm" ${reason ? 'disabled' : ''}>${reason || '确认合成 1 张'}</button></div>
        </div></div>`;
      one('#crCancel').onclick = () => dialog.close();
      one('#crConfirm').onclick = () => {
        message = P.craft(c.id) ? '已合成「' + c.name + '」，消耗 ' + cost + ' 碎片。' : '合成失败，请检查碎片和收藏数量。';
        dialog.close(); render();
        one('.cr-notice').scrollIntoView({ block: 'nearest' });
      };
      dialog.showModal();
    }
    render();
  }
  const api = { open, search };
  if (node) module.exports = api; else root.YGOCareer = api;
})(this);
