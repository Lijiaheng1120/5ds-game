(function (root) {
  'use strict';
  const { esc, cardHTML } = YGOView;
  const { CARDS, SKILLS } = YGOCards;
  const seatKey = 'speed-duel-seat';
  const session = {
    get() { try { return JSON.parse(sessionStorage.getItem(seatKey)); } catch (_) { return null; } },
    put(value) {
      try { if (value) sessionStorage.setItem(seatKey, JSON.stringify(value)); else sessionStorage.removeItem(seatKey); }
      catch (_) { /* 关闭浏览器存储时仍可在当前页面游玩 */ }
    },
  };
  async function request(body) {
    let res;
    try {
      res = await fetch('/api/rooms', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(12500) });
    } catch (_) { throw new Error('网络中断，稍后自动重连'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || (!data.code && !data.same && !data.closed)) {
      const error = new Error(data.error || '当前服务不支持联机，请使用 npm start 启动');
      error.status = res.status; throw error;
    }
    return data;
  }
  function open(ctx, invite = '') {
    const { root: el } = ctx;
    const decks = ctx.decks().filter(({ deck }) => YGOArchive.validDeck(deck, true));
    const stored = session.get();
    const $ = (sel) => el.querySelector(sel);
    const name = YGOProgress.storage.getItem('ygo-screen-name') || '';
    el.innerHTML = `<main class="net-page">${ctx.topBar('好友对战')}
      <header class="net-heading"><small>ONLINE　 /　 1 VS 1</small><h1>好友对战</h1>
      <p>在同一台服务器上与好友决斗。双方起始 8000 LP，系统随机决定先攻。好友赛不影响单机进度和胜率。</p></header>
      ${stored ? `<button class="net-resume" id="resumeRoom">重新连接房间　${esc(stored.code)} ↗</button>` : ''}
      <section class="net-box net-prep"><label>昵称<input id="netName" maxlength="20" value="${esc(name)}" placeholder="对方可见的昵称"></label>
      <label>出战卡组<select id="netDeck">${decks.map(({ deck }, i) => `<option value="${i}">${esc(deck.name)} · ${deck.main.length} + ${deck.extra.length}</option>`).join('')}</select></label>
      <small>仅限默认可用卡池。创建或加入前，请先完成当前的好友赛。</small></section>
      <div class="net-grid">
        <section class="net-box"><h2>发起约战</h2><label>对战规则<select id="netRule"><option value="normal">标准决斗</option><option value="ride">骑乘决斗</option></select></label>
        <button class="primary" id="createRoom">创建房间</button></section>
        <section class="net-box"><h2>接受邀请</h2><label>8 位房间码<input id="roomCode" maxlength="8" autocapitalize="characters" value="${esc(invite.slice(0, 8))}" placeholder="输入好友发来的房间码"></label>
        <button class="primary" id="joinRoom">加入房间</button></section>
      </div><p id="netInfo" role="status"></p><details class="net-help"><summary>如何跨设备约战</summary>
      <p>另一台设备需要能访问同一服务。在可信局域网内用 npm run start:lan 启动，双方都用主机的局域网 IP 和端口访问。邀请链接会使用浏览器当前地址。公网环境请先部署 HTTPS。</p>
      <p>每次操作限时 5 分钟。刷新后可以在原标签页重连。服务重启或房间闲置 30 分钟会清理房间。</p></details></main>`;
    ctx.bindTop();
    if (invite) history.replaceState(null, '', location.pathname);
    async function enter(op) {
      const info = $('#netInfo'), player = $('#netName').value.trim(), code = $('#roomCode').value.trim().toUpperCase();
      if (op !== 'state' && session.get()) { info.textContent = '请先重新连接原房间并退出，再进入其他房间。'; return; }
      if (op !== 'state' && !player) { info.textContent = '请先填写昵称'; $('#netName').focus(); return; }
      if (op === 'join' && !/^[A-Z0-9]{8}$/.test(code)) { info.textContent = '请输入 8 位房间码'; return; }
      const buttons = el.querySelectorAll('button:not(#tbHome)');
      buttons.forEach((b) => { b.disabled = true; });
      try {
        const data = await request(op === 'state' ? { ...stored, op } : { op, name: player, code,
          riding: $('#netRule').value === 'ride', deck: decks[$('#netDeck').selectedIndex].deck });
        if (op !== 'state') YGOProgress.storage.setItem('ygo-screen-name', player);
        const ticket = { code: data.code, token: data.token || stored?.token };
        session.put(ticket);
        if (info.isConnected) table(ctx, ticket, data);
      } catch (err) {
        if (op === 'state' && [403, 404].includes(err.status)) { session.put(null); $('#resumeRoom')?.remove(); }
        info.textContent = err.message;
      } finally { buttons.forEach((b) => { b.disabled = false; }); }
    }
    $('#createRoom').onclick = () => enter('create');
    $('#joinRoom').onclick = () => enter('join');
    if (stored) $('#resumeRoom').onclick = () => enter('state');
  }

  const phase = { draw: '抽卡', main: '主要阶段', battle: '战斗阶段', end: '结束阶段', over: '决斗结束' };
  function miniature(c, size, field) {
    if (c.hidden) return cardHTML({ def: {}, pos: c.pos }, { hidden: true, size, field });
    const def = CARDS[c.id];
    return cardHTML({ def: { ...def, atk: c.atk ?? def.atk, def: c.def ?? def.def, level: c.level ?? def.level },
      pos: c.pos, uid: c.uid, id: c.id, overlay: c.overlay }, { size, field, peek: field && !c.faceUp });
  }
  function table(ctx, ticket, first) {
    const { root: el } = ctx;
    let state = first, timer, pending = false, stopped = false, clock, reconnecting = false;
    const $ = (sel) => el.querySelector(sel);
    const home = () => { stopped = true; clearTimeout(timer); clearInterval(clock); open(ctx); };
    const info = (msg) => { if ($('#netInfo')) $('#netInfo').textContent = msg; };
    const schedule = () => {
      clearTimeout(timer);
      if (!stopped) timer = setTimeout(() => submit('state'), document.hidden ? 2300 : 750);
    };
    async function playClash(previous, next) {
      const clash = next.clash;
      if (!clash || !root.Duel3D?.play || (previous.round === next.round && clash.seq <= (previous.clash?.seq || 0))) return;
      const speed = ctx.animationSpeed?.();
      if (!(speed > 0)) return;
      const attacker = CARDS[clash.attacker], target = clash.target === null ? null : CARDS[clash.target];
      if (!attacker || target === undefined) return;
      try {
        await root.Duel3D.play({ attacker, target, av: clash.av, tv: clash.tv, defending: clash.defending,
          mine: clash.p === next.me, speed });
      } catch (_) { /* 动画不可用时，联机局面和后续轮询不受影响。 */ }
    }
    async function submit(op, input = {}) {
      if (stopped || (pending && op !== 'state')) return;
      if (pending) { schedule(); return; }
      const version = state.revision;
      if (op !== 'state') { pending = true; el.classList.add('net-busy'); }
      try {
        const next = await request({ op, ...ticket, revision: version, since: op === 'state' ? version : undefined, ...input });
        if (stopped || (op === 'state' && (pending || state.revision !== version))) return;
        if (next.closed || op === 'leave') { session.put(null); return home(); }
        const resumed = reconnecting;
        reconnecting = false;
        if (next.same) { info(''); return; }
        if (next.revision <= state.revision) return;
        const previous = state;
        state = next; render();
        // 进入房间和断线恢复时只同步最新画面。先更新版本，重复轮询不会重播。
        if (!resumed) await playClash(previous, next);
      } catch (err) {
        if (stopped || (op === 'state' && (pending || state.revision !== version))) return;
        if (!err.status || err.status >= 500) reconnecting = true;
        if ([403, 404].includes(err.status)) {
          stopped = true; session.put(null); clearInterval(clock);
          el.innerHTML = `<div class="net-page"><div class="net-box"><h2>${esc(err.message)}</h2><button id="toLobby">回到大厅</button></div></div>`;
          $('#toLobby').onclick = home;
        } else info(err.message);
      } finally {
        if (op !== 'state') { pending = false; el.classList.remove('net-busy'); }
        schedule();
      }
    }
    function player(p) {
      const pl = state.players[p], mine = p === state.me;
      function row(cards, area) {
        return `<div class="row">${cards.map((c, i) => `<div class="zone ${area === 'st' ? 'st' : ''}" ${c && !c.hidden ? `data-inspect="${c.id}" data-side="${p}" data-zone="${area}" data-slot="${i}"` : ''}>
          ${c ? miniature(c, 'sm', true) : `<small>${i + 1}</small>`}</div>`).join('')}</div>`;
      }
      const piles = ['gy', 'banished', ...(mine ? ['extra'] : [])];
      return `<section class="player ${state.current === p ? 'active' : ''}"><div class="bar">
        <b class="lp">${pl.lp} LP</b><strong>${esc(pl.name)}${mine ? ' · 你' : ''}</strong><small>手牌 ${pl.handSize}　卡组 ${pl.deckSize}</small>
        ${piles.map((area) => `<button class="pile" data-area="${area}" data-player="${p}">${({ gy: '墓地', banished: '除外', extra: '额外' })[area]} ${pl[area].length}</button>`).join('')}
        <small title="${esc(SKILLS[pl.skill].text)}">${esc(SKILLS[pl.skill].name)}${pl.used ? ' ✓' : ''}</small>
        ${state.riding ? `<b class="net-charge">高速 ${pl.speed} / 12 · 护盾 ${pl.shield}</b>` : ''}</div>
        ${mine ? row(pl.monsters, 'monsters') + row(pl.st, 'st') : row(pl.st, 'st') + row(pl.monsters, 'monsters')}
        ${mine ? `<div class="hand">${pl.hand.map((c) => `<div data-inspect="${c.id}" class="${state.actions.some((a) => a.uid === c.uid) ? 'net-playable' : ''}">${miniature(c, 'md', false)}</div>`).join('')}</div>` : ''}</section>`;
    }
    function actions() {
      if (state.status === 'over') return `<h2>${state.winner === state.me ? '胜利' : '败北'}</h2><p>${esc(state.reason)} · 共 ${state.turn} 回合</p>
          ${state.left.length ? '<p>好友已离开房间。</p>' : `<button class="primary" id="rematch" ${state.ready.includes(state.me) ? 'disabled' : ''}>${state.ready.includes(state.me) ? '已邀请，等待好友' : state.ready.length ? '接受再战' : '再战一局'}</button>`}`;
      if (state.actor !== state.me) return '<h2>等待好友操作</h2><p>场面会自动更新，可点卡片查看效果。</p>';
      const c = state.choice;
      if (c) {
        const multi = c.max > 1;
        return `<h3>${esc(c.prompt)}</h3>${c.options.map((o, i) => `<button data-answer="${i}" aria-pressed="false">${esc(o.label || CARDS[o.id]?.name || '选项 ' + (i + 1))}</button>`).join('')}
          ${multi ? `<button id="choiceOk" class="primary">确认选择（${c.min} 至 ${c.max} 张）</button>` : ''}
          ${c.optional ? '<button id="choicePass">不发动 / 放弃</button>' : ''}`;
      }
      return `<h3>轮到你了</h3>${state.actions.map((m, i) => `<button data-index="${i}" data-move="${m.key}" class="${m.key === 'end' ? 'primary' : ''}">${esc(m.label)}</button>`).join('')}`;
    }
    function inspect(title, list, uid) {
      const dialog = document.createElement('dialog');
      dialog.className = 'net-inspect';
      const available = uid ? state.actions.map((a, i) => a.uid === Number(uid) ? `<button data-index="${i}">${esc(a.label)}</button>` : '').join('') : '';
      dialog.innerHTML = `<header><b>${esc(title)}</b><button>关闭</button></header><div class="net-options">${available}</div>
        ${list.length ? list.map((c) => `<section><div>${miniature(c, 'md', false)}</div><p><b>${esc(CARDS[c.id].name)}</b><br>${esc(CARDS[c.id].text)}</p></section>`).join('') : '<p>暂无卡片</p>'}`;
      el.appendChild(dialog); dialog.querySelector('header button').onclick = () => dialog.close();
      dialog.querySelectorAll('[data-index]').forEach((b) => b.onclick = () => { dialog.close(); submit('move', { index: +b.dataset.index }); });
      dialog.onclose = () => dialog.remove(); dialog.showModal();
    }
    function render() {
      clearInterval(clock);
      const waiting = state.status === 'waiting', active = state.status === 'playing', closed = state.status === 'closed';
      const link = location.origin + location.pathname + '?room=' + state.code;
      el.innerHTML = `<main class="net-page ${waiting || closed ? '' : 'net-game'}">
        <header class="net-bar"><b>${state.riding ? '骑乘' : '标准'} · 房间 ${state.code}</b><span id="netInfo" role="status"></span>
        <button id="netExit">${waiting ? '关闭房间' : active ? '认输' : '离开房间'}</button></header>
        ${waiting ? `<section class="net-box net-wait"><small>等待好友加入</small><h1 id="inviteCode">${state.code}</h1>
        <p>把房间码或邀请链接发给好友，打开同一服务器的游戏页面即可加入。</p><input id="inviteURL" readonly value="${esc(link)}">
        <button id="copyInvite" class="primary">复制邀请链接</button>
        ${['localhost', '127.0.0.1', '::1', '[::1]'].includes(location.hostname) ? '<small>当前链接仅同一台电脑可用。其他设备请使用服务器的可访问地址和房间码。</small>' : ''}</section>` :
        closed ? '<p>本局结算异常，房间已停止。</p>' :
        `<div class="net-layout"><div class="board">${player(1 - state.me)}
          <div class="net-turn"><b>第 ${state.turn} 回合　${phase[state.phase]}</b><span>${active ? (state.actor === state.me ? '等待你操作' : '等待对手') : '本局结束'}</span><time></time></div>
          ${player(state.me)}</div>
          <aside><section class="net-box net-options">${actions()}</section>
          <ol reversed class="net-history">${state.log.slice().reverse().map((x) => `<li>${esc(x)}</li>`).join('')}</ol></aside></div>`}
        </main>`;
      $('#netExit').onclick = () => {
        if (waiting || closed) return submit('close');
        if (active) { if (confirm('确定认输并结束本局？')) submit('resign'); return; }
        submit('leave');
      };
      if (waiting) {
        $('#copyInvite').onclick = async () => {
          $('#inviteURL').select();
          try { await navigator.clipboard.writeText(link); info('邀请链接已复制'); } catch (_) { info('链接已选中，请手动复制'); }
        };
        return;
      }
      if (closed) return;
      if (active) {
        const until = Date.now() + state.seconds * 1000;
        const update = () => { const time = $('time'); if (time) time.textContent = Math.max(0, Math.ceil((until - Date.now()) / 1000)) + ' 秒'; };
        update(); clock = setInterval(update, 1000);
      }
      const choose = (choices) => submit('answer', { choices });
      const selected = new Set();
      el.querySelectorAll('[data-index]').forEach((b) => b.onclick = () => submit('move', { index: +b.dataset.index }));
      el.querySelectorAll('[data-answer]').forEach((b) => b.onclick = () => {
        const index = +b.dataset.answer;
        if (state.choice.max === 1) return choose([index]);
        if (selected.has(index)) selected.delete(index);
        else if (selected.size < state.choice.max) selected.add(index);
        b.setAttribute('aria-pressed', String(selected.has(index)));
      });
      if ($('#choicePass')) $('#choicePass').onclick = () => choose([]);
      if ($('#choiceOk')) $('#choiceOk').onclick = () => selected.size >= state.choice.min ? choose([...selected]) : info('还需要选择更多目标');
      if ($('#rematch')) $('#rematch').onclick = () => submit('again');
      el.querySelectorAll('[data-inspect]').forEach((e) => {
        const card = e.querySelector('.card'), uid = card?.dataset.uid;
        const attacks = state.actions.filter((a) => a.key === 'attack' && a.uid === Number(uid));
        if (attacks.length === 1 && attacks[0].direct) {
          card.classList.add('direct-ready');
          const index = state.actions.indexOf(attacks[0]);
          e.onclick = () => submit('move', { index });
        } else e.onclick = () => {
          const { side, zone, slot } = e.dataset;
          const c = state.players[side]?.[zone]?.[slot] || { id: e.dataset.inspect };
          const materials = (c.overlay || []).map(id => ({ id }));
          inspect(materials.length ? '卡片与超量素材' : '卡片详情', [c, ...materials], uid);
        };
      });
      el.querySelectorAll('[data-area]').forEach((e) => e.onclick = () => inspect(e.textContent, state.players[+e.dataset.player][e.dataset.area]));
    }
    render(); schedule();
  }
  root.YGOOnline = { open };
})(this);
