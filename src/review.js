(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Report = node ? require('./report') : root.YGOReport;
  const Progress = node ? require('./progress') : root.YGOProgress;
  const variants = node ? require('./deck-variants') : root.DeckVariants;
  const KEY = 'ygo-review-v1';
  const phaseName = { setup: '开局', draw: '抽卡', main: '主要', battle: '战斗', end: '结束', over: '结算' };

  // 保留汇总项，不把胜率绑定到只有 8 场的战报缓存。
  function updateStats(rows, report) {
    const id = report.myDeckKey || report.mine;
    if (!id || report.practice || report.id === 'demo') return rows;
    const variant = report.decks?.[0]?.variant || report.variant;
    const match = node ? require('./matchup') : root.Matchup;
    const key = match.keyFor(id, variant);
    let row = rows.find((r) => r.key === key);
    if (!row) {
      row = { key, name: report.mine || key, games: 0, wins: 0, hard: 0, hardWins: 0, turns: 0 };
      rows.push(row);
    }
    if (report.mine) row.name = variants.displayName(report.mine, variant);
    row.games++;
    row.wins += +!!report.win;
    row.turns += Number(report.turns) || 0;
    if (report.hard) { row.hard++; row.hardWins += +!!report.win; }
    // 旧战绩没有先后攻和起手信息。每项单独累计分母，不把缺失记录当作失败。
    if (report.performance) {
      const m = row.metrics ||= { first: 0, firstWins: 0, second: 0, secondWins: 0, ace: 0, aceGames: 0, opening: 0, openingGames: 0 };
      if (report.first === 0 || report.first === 1) {
        const order = report.first ? 'second' : 'first';
        m[order]++; m[order + 'Wins'] += +!!report.win;
      }
      for (const label of ['ace', 'opening']) {
        if (typeof report.performance[label] !== 'boolean') continue;
        m[label + 'Games']++; m[label] += +report.performance[label];
      }
    }
    return rows;
  }
  function statistics(skipLatest = false) {
    try {
      const data = JSON.parse(Progress.storage.getItem(KEY));
      const schema = node ? require('./review-schema') : root.YGOReviewSchema;
      if (schema.validStats(data)) return data;
    } catch (_) { /* 旧版或损坏的汇总可由最近历史恢复 */ }
    const rows = [], names = new Map(Progress.replays().map((r) => [r.myDeckKey, r.mine]));
    const history = (Progress.get().history || []).slice(skipLatest ? 1 : 0);
    for (const r of history) {
      if (!r?.mine) continue;
      const report = Progress.replays().find((x) => x.myDeckKey === r.mine && x.time === r.t);
      updateStats(rows, { ...r, myDeckKey: r.mine, mine: names.get(r.mine) || r.mine, hard: report?.hard,
        decks: report?.decks, first: report?.first, performance: report?.performance });
    }
    return { v: 1, rows, imported: history.length };
  }
  function record(report) {
    if (!report || report.practice || report.id === 'demo') return;
    const last = Progress.get().history?.[0];
    const data = statistics(last && last.mine === report.myDeckKey && last.win === !!report.win);
    if (report.id && report.id === data.last) return;
    updateStats(data.rows, report);
    data.last = report.id;
    Progress.storage.setItem(KEY, JSON.stringify(data));
  }
  function deckStats(rows) {
    return rows.filter((r) => r.games > 0).map((r) => ({
      ...r, rate: Math.round(r.wins / r.games * 100), average: (r.turns / r.games).toFixed(1),
      hardRate: r.hard ? Math.round(r.hardWins / r.hard * 100) : null,
    })).sort((a, b) => b.games - a.games || b.rate - a.rate);
  }

  // 只基于该步可见数据与下一步动作给建议，不窥视对方手牌或推断必胜。
  function decisions(steps) {
    const notes = [];
    function add(index, label, text) { notes.push({ index, label, text }); }
    for (let i = 0; i < steps.length; i++) {
      const e = steps[i], next = steps[i + 1], before = steps[i - 1]?.players;
      const ends = next && (next.turn > e.turn || next.phase === 'end');
      if (e.choice?.kind === 'response') {
        add(i, e.choice.chosen ? '选择响应' : '保留响应', e.choice.chosen
          ? '对照后续连锁的逆序结算，检查消耗的卡能否保住关键怪兽或生命值。'
          : '本次有响应机会。查看下一步实际损失，判断保留资源是否值得。');
      } else if (e.choice && e.phase === 'main' && (ends || next?.phase === 'battle')) {
        if (e.canSynchro?.length) {
          add(i, '离开同调窗口', `离开主要阶段时可同调${[...new Set(e.canSynchro)].join('、')}。本回合没有第二主要阶段，可比较保留素材与同调后再攻击的收益。`);
        }
        if (e.canAdvanced?.length) add(i, '保留召唤机会', `当时可以召唤${e.canAdvanced.join('、')}。比较保留现有怪兽与使用素材的收益。`);
        if (Report.leavingFusion(e, next)) {
          add(i, '离开融合窗口', `当时可以融合召唤${e.canFusion.join('、')}。本回合没有第二主要阶段，进入战斗前可以比较融合后的攻击力和现有攻击次数。`);
        } else if (!e.canSynchro?.length && (e.choice.normal || e.choice.skill)) {
          const left = [e.choice.normal && '通常召唤', e.choice.skill && '角色技能'].filter(Boolean);
          add(i, '保留资源', `转入下一阶段前仍能使用${left.join('、')}。若下回合需要防守，可比较现在展开和留牌的风险。`);
        }
      } else if (e.choice?.direct && ends) {
        add(i, '未用直接攻击', `此时可直接攻击的怪兽合计 ${e.choice.direct} ATK。检查是否需要防范对方盖卡，实际伤害可能不同。`);
      } else if (e.actor === 0 && e.type === 'synchro' && e.message.includes('同调召唤！')) {
        add(i, '完成同调', `${e.message.replace(/^✨\s*/, '')}。对照之前的素材数量，看看这次换来的攻击力和效果。`);
      } else if (e.actor === 0 && e.type === 'advanced') {
        if (e.message.includes('超量召唤')) add(i, '完成超量', '留意叠放素材数量，每次发动效果都会取除素材。');
        else add(i, '完成仪式', '对照仪式前后的手牌，检查是否保留了下回合的资源。');
      } else if (e.actor === 0 && Report.fusionEvent(e)) {
        add(i, '完成融合', `${e.message}。比较这次融合前后的手牌和场上怪兽数量，看看还剩哪些资源可以继续展开或防守。`);
      } else if (e.type === 'damage' && before && e.players) {
        const lost = before[0].lp - e.players[0].lp;
        if (lost >= 1000) add(i, '防线受损', `我方 LP 从 ${before[0].lp} 降至 ${e.players[0].lp}。回看攻击前的表示形式和可用响应。`);
      }
    }
    return notes;
  }

  function open(ctx, report) {
    const { root: el } = ctx, esc = root.YGOView.esc;
    if (!report) {
      const breakdown = m => {
        if (!m) return '';
        const stat = (label, n, total) => total ? `${label} ${root.Matchup.pct(n, total)}（${n}/${total}）` : '';
        const order = [stat('先攻胜率', m.firstWins, m.first), stat('后攻胜率', m.secondWins, m.second)];
        const opening = [stat('王牌登场', m.ace, m.aceGames), stat('起手可召唤', m.opening, m.openingGames)];
        return [order, opening].map(row => row.filter(Boolean).join(' · ')).filter(Boolean)
          .map(text => `<small>${esc(text)}</small>`).join('');
      };
      const reports = Progress.replays(), data = statistics(), rows = deckStats(data.rows);
      const names = new Map(ctx.decks().map(({ key, deck }) => [key, deck.name]));
      const games = rows.reduce((n, r) => n + r.games, 0), wins = rows.reduce((n, r) => n + r.wins, 0);
      el.innerHTML = `<div class="yg-review">${ctx.topBar('深度复盘')}
        <header class="rv-head"><div><small>DUEL REVIEW</small><h1>对局与胜率</h1></div>
        <div class="rv-total"><b>${games ? Math.round(wins / games * 100) + '%' : '—'}</b> ${wins} 胜 / ${games} 局</div></header>
        <div class="rv-columns"><section class="rv-panel"><h2>逐步回放</h2><p>最近 8 局，点击选择对局。</p>
        ${reports.map((r, i) => `<button class="rv-match" data-match="${i}"><span class="${r.win ? 'rv-win' : 'rv-loss'}">${r.win ? '胜' : '负'}</span><span><b>${esc(variants.displayName(r.mine, r.decks?.[0]?.variant))} vs ${esc(variants.displayName(r.opp, r.decks?.[1]?.variant))}</b><small>${esc(new Date(r.time).toLocaleString())} · ${+r.turns} 回合 · ${r.hard ? '困难' : '普通'}${r.riding ? ' · 骑乘' : ''}</small></span><span>›</span></button>`).join('') ||
          '<p>完成自由或剧情对战后，可在这里逐步查看实战场面。</p><button id="rvDemo">查看演示回放</button>'}
        </section><section class="rv-panel"><h2>卡组表现</h2><p>按已完成的对局累计，不含练习。${data.imported ? '含升级前保留的历史，难度未知时不计入困难场次。' : ''}</p>
        ${rows.map((r) => `<article class="rv-score"><b>${esc(names.get(r.key) || r.name)}</b><strong>${r.rate}%</strong>
          <div><i style="width:${r.rate}%"></i></div><small>${r.wins} 胜 / ${r.games} 局 · 平均 ${r.average} 回合 · 困难 ${r.hardRate == null ? '—' : r.hardRate + '%（' + r.hard + ' 局）'}</small>${breakdown(r.metrics)}</article>`).join('') || '<p>暂无已完成的对局。</p>'}
        </section></div></div>`;
      ctx.bindTop();
      el.querySelectorAll('[data-match]').forEach((b) => b.onclick = () => open(ctx, reports[+b.dataset.match]));
      const demo = el.querySelector('#rvDemo');
      if (demo) demo.onclick = () => open(ctx, Report.demo());
      return;
    }

    const log = Report.steps(report), notes = decisions(log), turns = new Map();
    log.forEach((e, i) => { if (!turns.has(e.turn)) turns.set(e.turn, i); });
    const label = (turn) => turn ? `第 ${+turn} 回合` : '开局';
    const $ = (s) => el.querySelector(s);
    el.innerHTML = `<div class="yg-review">${ctx.topBar('深度复盘')}
      <header class="rv-head"><div><small>${report.win ? 'VICTORY' : 'DEFEAT'} · ${log.length} 步</small>
        <h1>${esc(variants.displayName(report.mine, report.decks?.[0]?.variant))} <em>vs</em> ${esc(variants.displayName(report.opp, report.decks?.[1]?.variant))}</h1></div>
        <div class="rv-actions"><button id="rvList">对局与胜率</button><button id="rvReport">文字战报</button></div></header>
      <div class="rv-columns"><section class="rv-panel rv-stage">
        <div class="rv-actions">
          <button id="rvPrev">上一步</button><button class="primary" id="rvPlay">播放</button><button id="rvNext">下一步</button>
          <select id="rvTurn" aria-label="跳转回合">${[...turns].map(([t, i]) => `<option value="${i}">${label(t)}</option>`).join('')}</select>
          <select id="rvSpeed" aria-label="播放速度"><option value="1800">慢速</option><option value="950" selected>正常</option><option value="400">快速</option></select>
        </div>
        <input id="rvSeek" type="range" min="0" max="${Math.max(0, log.length - 1)}" value="0" aria-label="回放进度">
        <div id="rvCaption" aria-live="polite"></div><div id="rvBoard"></div>
        <p class="rv-muted">手牌仅显示数量，对手盖卡保持隐藏。${!report.frames ? '旧战报仅部分步骤有场面记录。' : ''}</p>
      </section><aside class="rv-panel"><h2>关键决策</h2><div class="rv-notes">
        ${notes.map((n) => `<button data-jump="${n.index}"><b>${n.index + 1} · ${n.label}</b>${esc(n.text)}</button>`).join('') || '<p>暂无已记录的关键选择。</p>'}
        </div><h2>行动时间线</h2><div class="rv-log">
        ${log.map((e, i) => `<button data-step="${i}"><small>${i + 1} · ${label(e.turn)}</small>${esc(e.message)}</button>`).join('')}
        </div></aside></div></div>`;
    ctx.bindTop();
    let index = 0, timer = null;
    function stop() {
      clearInterval(timer); timer = null;
      if ($('#rvPlay')) $('#rvPlay').textContent = '播放';
    }
    function play() {
      if (timer) return stop();
      if (index === log.length - 1) draw(0);
      $('#rvPlay').textContent = '暂停';
      const scene = $('#rvBoard');
      timer = setInterval(() => {
        if (!scene.isConnected || scene !== $('#rvBoard')) { clearInterval(timer); return; }
        draw(index + 1);
        if (index === log.length - 1) stop();
      }, +$('#rvSpeed').value);
    }
    $('#rvList').onclick = () => { stop(); open(ctx); };
    $('#rvReport').onclick = () => { stop(); ctx.report(report); };
    $('#tbHome')?.addEventListener('click', stop, { capture: true });
    if (!log.length) {
      $('#rvBoard').textContent = '没有可回放的步骤。';
      el.querySelectorAll('.rv-stage button,.rv-stage select,.rv-stage input').forEach((c) => c.disabled = true);
      return;
    }

    function zone(c, i, st) {
      if (!c) return `<span class="rv-slot">${i + 1}</span>`;
      if (!c.id) return '<span class="rv-slot rv-back">盖卡</span>';
      const info = c.materials != null ? `${+root.YGOCards.CARDS[c.id]?.rank} 阶 · 素材 ${+c.materials}`
        : `★${+c.level} ${c.tuner ? '调整' : ''}`;
      const stat = st ? (c.faceUp ? '表侧' : '盖放') : `${c.faceUp ? (c.pos === 'def' ? '守' : '攻') : '盖'} ${c.pos === 'def' ? c.def : c.atk}`;
      return `<span class="rv-slot rv-unit ${st ? 'rv-spell' : ''}">${!st ? `<small>${info}</small>` : ''}<b>${esc(c.name)}</b><small>${esc(stat)}</small></span>`;
    }
    function side(p, side, old) {
      const cards = (st) => `<div class="rv-zones">${Array.from({ length: 5 }, (_, i) => zone((st ? p.st : p.monsters)?.[i], i, st)).join('')}</div>`;
      const diff = old ? p.lp - old.lp : 0;
      return `<article class="rv-side"><div><b>${side ? '对方' : '我方'} · ${esc(p.name)}</b>
        <strong>${+p.lp} LP ${diff ? `<small class="${diff > 0 ? 'rv-win' : 'rv-loss'}">${diff > 0 ? '+' : ''}${diff}</small>` : ''}</strong></div>
        <p>手牌 ${+p.hand} · 卡组 ${+p.deck} · 墓地 ${+p.gy} · 额外 ${+p.extra} · 除外 ${+p.banished || 0}${report.riding ? ` · 速度 ${+p.speed || 0} · 护盾 ${+p.shield || 0}` : ''}</p>
        ${cards(!!side)}${cards(!side)}</article>`;
    }
    function draw(i) {
      index = Math.max(0, Math.min(log.length - 1, i));
      const e = log[index];
      $('#rvSeek').value = index;
      $('#rvTurn').value = turns.get(e.turn);
      $('#rvPrev').disabled = index === 0;
      $('#rvNext').disabled = index === log.length - 1;
      $('#rvPlay').disabled = log.length < 2;
      $('#rvCaption').innerHTML = `<small>${index + 1} / ${log.length} · ${label(e.turn)} · ${e.actor ? '对方' : '我方'} · ${phaseName[e.phase] || '行动'}</small>
        <b>${esc(e.message)}</b>${e.canSynchro?.length ? `<small>可同调 ${esc(e.canSynchro.join('、'))}</small>` : ''}
        ${Array.isArray(e.canFusion) && e.canFusion.length ? `<small>可融合 ${esc(e.canFusion.join('、'))}</small>` : ''}`;
      $('#rvBoard').innerHTML = e.players?.length === 2 ? [1, 0].map((p) => side(e.players[p], p, log[index - 1]?.players?.[p])).join('') : '<p>这一步没有保存场面。</p>';
      el.querySelectorAll('[aria-current="step"]').forEach((b) => b.removeAttribute('aria-current'));
      const selected = $(`[data-step="${index}"]`);
      selected.setAttribute('aria-current', 'step');
      const list = selected.parentElement;
      list.scrollTop = selected.offsetTop - (list.clientHeight - selected.offsetHeight) / 2;
      $(`[data-jump="${index}"]`)?.setAttribute('aria-current', 'step');
    }
    function jump(i) { stop(); draw(i); }
    $('#rvPrev').onclick = () => jump(index - 1);
    $('#rvNext').onclick = () => jump(index + 1);
    $('#rvPlay').onclick = play;
    $('#rvSeek').oninput = (ev) => jump(+ev.target.value);
    $('#rvTurn').onchange = (ev) => jump(+ev.target.value);
    $('#rvSpeed').onchange = () => { if (timer) { stop(); play(); } };
    el.querySelectorAll('[data-step],[data-jump]').forEach((b) => b.onclick = () => jump(+(b.dataset.step ?? b.dataset.jump)));
    draw(0);
  }
  const api = { open, decisions, record, statistics, updateStats, deckStats };
  if (node) module.exports = api; else root.YGOReview = api;
})(this);
