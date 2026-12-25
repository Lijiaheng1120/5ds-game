(function () {
  'use strict';
  const { CARDS, DECKS, SKILLS } = YGOCards;
  const { Duel, RULES } = YGOEngine;
  const AI = YGOAI;
  const V = YGOView;
  const $ = (s, el) => (el || document).querySelector(s);
  const root = $('#root'), menu = $('#menu');

  const SPEEDS = { normal: 1, fast: 0.45, off: 0 };
  let speedKey = /[?&]fast/.test(location.search) ? 'off' : (localStorage.getItem('ygo-speed') || 'normal');
  let duel = null, me = 0, ai = 1, busy = false, mode = null, logs = [];
  AI.level = localStorage.getItem('ygo-ai') || 'hard';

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

  // ---------- 卡组存储 ----------
  const PRESET = { yusei: '🌟', jack: '🔥', kiryu: '💀' };
  const loadDecks = () => { try { return JSON.parse(localStorage.getItem('ygo-decks') || '[]'); } catch (e) { return []; } };
  const saveDecks = (ds) => localStorage.setItem('ygo-decks', JSON.stringify(ds));
  function deckById(id) {
    if (DECKS[id]) return DECKS[id];
    const c = loadDecks().find((x) => x.id === id);
    return c ? { name: c.name, main: c.main, extra: c.extra, skill: c.skill, ace: c.extra.slice(-1)[0] || c.main[0] } : null;
  }
  function validateDeck(dk) {
    const errs = [];
    if (dk.main.length < 20 || dk.main.length > 30) errs.push(`主卡组需要 20–30 张（现在 ${dk.main.length}）`);
    if (dk.extra.length > RULES.EXTRA_MAX) errs.push(`额外卡组最多 ${RULES.EXTRA_MAX} 张（现在 ${dk.extra.length}）`);
    const cnt = {};
    for (const id of dk.main.concat(dk.extra)) cnt[id] = (cnt[id] || 0) + 1;
    for (const id in cnt) if (cnt[id] > 3) errs.push(`「${CARDS[id].name}」超过 3 张`);
    if (!dk.main.some((id) => CARDS[id].tuner) && dk.extra.length) errs.push('主卡组没有调整，无法同调召唤（只是提醒）');
    return errs.filter((e) => !e.includes('提醒')).length ? errs : errs.map((e) => '⚠ ' + e);
  }
  let pick = { mine: localStorage.getItem('ygo-mine') || 'yusei', opp: localStorage.getItem('ygo-opp') || 'jack' };

  // ---------- 开始界面 ----------
  function startScreen() {
    const customs = loadDecks();
    if (!deckById(pick.mine)) pick.mine = 'yusei';
    const heroCard = (k, mine) => {
      const d = deckById(k); const ace = CARDS[d.ace] || CARDS[d.extra[0]] || CARDS[d.main[0]];
      const sel = (mine ? pick.mine : pick.opp) === k;
      return `<div class="hero ${sel ? 'sel' : ''}" data-k="${k}" data-side="${mine ? 'mine' : 'opp'}">${V.cardHTML({ def: ace, id: ace.id }, { size: 'sm' })}
        <div><h2>${PRESET[k] || '🃏'} ${V.esc(d.name)}</h2><p>王牌：${ace.name}</p><p>主 ${d.main.length} · 额外 ${d.extra.length}</p>
        <p>技能「${SKILLS[d.skill].name}」</p>${DECKS[k] ? '' : `<p><a href="#" data-edit="${k}">✏️ 编辑</a></p>`}</div></div>`;
    };
    root.innerHTML = `<div class="start">
      <h1>游戏王 5D's 速度决斗</h1>
      <div style="color:var(--dim)">Duel Links 规则 · 同调召唤 · 人机对战</div>
      <h3 class="sect">① 你的卡组</h3>
      <div class="heroes">${['yusei', 'jack', 'kiryu'].map((k) => heroCard(k, true)).join('')}${customs.map((c) => heroCard(c.id, true)).join('')}
        <div class="hero new" id="bNewDeck"><div style="margin:auto;text-align:center"><h2>＋ 组卡</h2><p>用全部 ${Object.keys(CARDS).length} 种卡自由搭配</p></div></div></div>
      <h3 class="sect">② 对手</h3>
      <div class="heroes">${['yusei', 'jack', 'kiryu'].map((k) => heroCard(k, false)).join('')}
        <div class="hero ${pick.opp === 'random' ? 'sel' : ''}" data-k="random" data-side="opp"><div style="margin:auto;text-align:center"><h2>🎲 随机</h2><p>三人中随机一位</p></div></div></div>
      <div class="startbar"><div style="margin:0 0 10px">对手难度：
        <label><input type="radio" name="lv" value="hard" ${AI.level !== 'greedy' ? 'checked' : ''}> 困难（模拟推演每一步）</label>
        <label style="margin-left:12px"><input type="radio" name="lv" value="greedy" ${AI.level === 'greedy' ? 'checked' : ''}> 普通</label></div>
      <p style="margin:0"><button class="primary" id="bStart" style="font-size:18px;padding:10px 36px">⚔️ 开始决斗</button>
         <button id="bDex0" style="margin-left:10px">📖 查看全部卡牌效果</button></p></div>
      <div class="rules">${rulesHTML()}</div>
    </div>`;
    root.querySelectorAll('.hero[data-k]').forEach((el) => el.onclick = (e) => {
      if (e.target.dataset.edit) { e.preventDefault(); return builder(e.target.dataset.edit); }
      pick[el.dataset.side] = el.dataset.k;
      localStorage.setItem('ygo-' + el.dataset.side, el.dataset.k);
      startScreen();
    });
    $('#bNewDeck').onclick = () => builder(null);
    $('#bDex0').onclick = showDex;
    $('#bStart').onclick = () => {
      const lv = root.querySelector('input[name=lv]:checked'); AI.level = lv ? lv.value : 'hard'; localStorage.setItem('ygo-ai', AI.level);
      let oppKey = pick.opp === 'random' ? ['yusei', 'jack', 'kiryu'][Math.floor(Math.random() * 3)] : pick.opp;
      const mine = deckById(pick.mine);
      const errs = validateDeck(mine).filter((e) => !e.startsWith('⚠'));
      if (errs.length) return infoModal('卡组不合规', `<p>${errs.join('<br>')}</p>`);
      newGame(mine, DECKS[oppKey]);
    };
  }

  function rulesHTML() {
    return `<b>速度决斗规则</b>（Duel Links）：LP ${RULES.LP}；起手 ${RULES.HAND} 张（Duel Links 原版 4 张，这里按你的要求改成 5 张）；主卡组 20–30 张，额外卡组最多 ${RULES.EXTRA_MAX} 张，同名卡最多 3 张；怪兽区 / 魔陷区各 3 格；没有主要阶段 2；先攻第一回合不抽卡、不能攻击；每回合 1 次通常召唤（5–6 星解放 1 只，7 星以上解放 2 只）；回合结束手牌上限 ${RULES.HAND_LIMIT}。<br>
      <b>同调召唤</b>：场上表侧的 <b>1 只调整</b> + <b>1 只以上非调整</b>，等级合计等于同调怪兽等级 → 素材送墓，从额外卡组特殊召唤。特殊召唤不占通常召唤次数，所以「召唤调整 → 效果拉怪 → 同调」是基本连招。<br>
      <b>永火</b>：很多效果要求「自己手牌为 0 张」。<b>地缚神</b>：不能被选为攻击对象，可以直接攻击，场上只能有 1 只。<br>
      <b>操作</b>：鼠标移到卡上看右侧大图和完整效果；点手牌 / 场上卡弹出操作菜单；「同调召唤」按钮发光时可以同调；攻击时点红框目标。`;
  }

  // ---------- 组卡界面 ----------
  function builder(editId) {
    const existing = editId ? loadDecks().find((x) => x.id === editId) : null;
    const dk = existing ? JSON.parse(JSON.stringify(existing)) : { id: 'c' + Date.now(), name: '我的卡组', skill: 'gather_stars', main: [], extra: [] };
    const owner = {};
    for (const k of Object.keys(DECKS)) for (const id of DECKS[k].main.concat(DECKS[k].extra)) (owner[id] = owner[id] || new Set()).add(k);
    const pool = Object.values(CARDS).filter((c) => !c.id.startsWith('unknown'));
    const flt = { kind: 'all', who: 'all', q: '' };
    const count = (id) => dk.main.concat(dk.extra).filter((x) => x === id).length;
    const kindOf = (c) => c.kind !== 'monster' ? c.kind : c.mtype === 'synchro' ? 'synchro' : c.tuner ? 'tuner' : 'monster';
    const order = { tuner: 0, monster: 1, spell: 2, trap: 3, synchro: 4 };
    const sortIds = (ids) => ids.slice().sort((a, b) => (order[kindOf(CARDS[a])] - order[kindOf(CARDS[b])]) || ((CARDS[a].level || 0) - (CARDS[b].level || 0)) || CARDS[a].name.localeCompare(CARDS[b].name));

    root.innerHTML = `<div id="app" class="builder">
      <div>
        <div class="bhead">
          <input id="dName" value="${V.esc(dk.name)}" maxlength="16">
          <label>技能 <select id="dSkill">${Object.entries(SKILLS).map(([k, s]) => `<option value="${k}" ${dk.skill === k ? 'selected' : ''}>${s.name}</option>`).join('')}</select></label>
          <label>套用 <select id="dTpl"><option value="">—</option><option value="yusei">游星卡组</option><option value="jack">杰克卡组</option><option value="kiryu">鬼柳卡组</option><option value="empty">清空</option></select></label>
          <button class="primary" id="dSave">💾 保存</button>
          ${existing ? '<button id="dDel">🗑 删除</button>' : ''}
          <button id="dBack">← 返回</button>
        </div>
        <div class="bfilter">
          ${[['all', '全部'], ['monster', '怪兽'], ['tuner', '调整'], ['synchro', '同调'], ['spell', '魔法'], ['trap', '陷阱']].map(([k, n]) => `<button data-kind="${k}">${n}</button>`).join('')}
          <span style="width:10px"></span>
          ${[['all', '全部角色'], ['yusei', '游星'], ['jack', '杰克'], ['kiryu', '鬼柳'], ['none', '其他']].map(([k, n]) => `<button data-who="${k}">${n}</button>`).join('')}
          <input id="dQ" placeholder="搜索卡名 / 效果">
        </div>
        <div class="bpool" id="pool"></div>
      </div>
      <div class="side">
        <div id="preview"><div class="hint">鼠标移到卡上看完整效果<br>点卡池里的卡加入，点右侧列表里的卡移除</div></div>
        <div id="dStat"></div>
        <div class="blist" id="dList"></div>
      </div>
    </div>`;

    const showPrev = (id) => { const c = { def: CARDS[id], id }; showPreview(c); };
    function renderPool() {
      const q = flt.q.trim();
      const list = pool.filter((c) => (flt.kind === 'all' || kindOf(c) === flt.kind || (flt.kind === 'monster' && kindOf(c) === 'tuner'))
        && (flt.who === 'all' || (flt.who === 'none' ? !owner[c.id] : owner[c.id] && owner[c.id].has(flt.who)))
        && (!q || c.name.includes(q) || c.text.includes(q)));
      list.sort((a, b) => (order[kindOf(a)] - order[kindOf(b)]) || ((a.level || 0) - (b.level || 0)));
      $('#pool').innerHTML = list.map((c) => `<div class="pc" data-id="${c.id}">${V.defHTML(c, 'sm')}<span class="cnt ${count(c.id) ? 'on' : ''}">${count(c.id)}/3</span></div>`).join('');
      root.querySelectorAll('.bfilter [data-kind]').forEach((b) => b.classList.toggle('on', b.dataset.kind === flt.kind));
      root.querySelectorAll('.bfilter [data-who]').forEach((b) => b.classList.toggle('on', b.dataset.who === flt.who));
      root.querySelectorAll('#pool .pc').forEach((el) => {
        el.onmouseenter = () => showPrev(el.dataset.id);
        el.onclick = () => add(el.dataset.id);
      });
    }
    function renderList() {
      const errs = validateDeck(dk);
      const nT = dk.main.filter((id) => CARDS[id].tuner).length, nM = dk.main.filter((id) => CARDS[id].kind === 'monster').length;
      const nS = dk.main.filter((id) => CARDS[id].kind === 'spell').length, nTr = dk.main.filter((id) => CARDS[id].kind === 'trap').length;
      $('#dStat').innerHTML = `<div class="bstat"><b style="color:${dk.main.length >= 20 && dk.main.length <= 30 ? 'var(--green)' : 'var(--red)'}">主卡组 ${dk.main.length}</b> / 20–30 ·
        <b style="color:${dk.extra.length <= RULES.EXTRA_MAX ? 'var(--green)' : 'var(--red)'}">额外 ${dk.extra.length}</b> / ${RULES.EXTRA_MAX}<br>
        <span style="color:var(--dim)">怪兽 ${nM}（调整 ${nT}）· 魔法 ${nS} · 陷阱 ${nTr}</span>
        ${errs.length ? `<div style="color:${errs.every((e) => e.startsWith('⚠')) ? 'var(--gold)' : 'var(--red)'};margin-top:4px">${errs.join('<br>')}</div>` : '<div style="color:var(--green);margin-top:4px">✔ 卡组合规，可以使用</div>'}</div>`;
      const group = (ids, area) => {
        const uniq = sortIds([...new Set(ids)]);
        return uniq.map((id) => { const c = CARDS[id], n = ids.filter((x) => x === id).length;
          return `<div class="li k-${kindOf(c)}" data-id="${id}" data-area="${area}"><span>${c.kind === 'monster' ? '★' + c.level : c.kind === 'spell' ? '魔' : '陷'}</span><span class="nm">${c.name}</span><b>×${n}</b><i>−</i></div>`; }).join('');
      };
      $('#dList').innerHTML = `<div class="lh">主卡组</div>${group(dk.main, 'main') || '<div class="empty">点左侧卡池加入</div>'}<div class="lh">额外卡组</div>${group(dk.extra, 'extra') || '<div class="empty">同调怪兽会放到这里</div>'}`;
      root.querySelectorAll('#dList .li').forEach((el) => {
        el.onmouseenter = () => showPrev(el.dataset.id);
        el.onclick = () => { const arr = dk[el.dataset.area]; arr.splice(arr.indexOf(el.dataset.id), 1); renderList(); renderPool(); };
      });
    }
    function add(id) {
      const c = CARDS[id];
      if (count(id) >= 3) return flash('同名卡最多 3 张');
      if (c.mtype === 'synchro') { if (dk.extra.length >= RULES.EXTRA_MAX) return flash(`额外卡组最多 ${RULES.EXTRA_MAX} 张`); dk.extra.push(id); }
      else { if (dk.main.length >= 30) return flash('主卡组最多 30 张'); dk.main.push(id); }
      renderList(); renderPool();
    }
    function flash(msg) { const el = $('#dStat'); el.insertAdjacentHTML('afterbegin', `<div class="toast">${msg}</div>`); setTimeout(() => { const t = el.querySelector('.toast'); if (t) t.remove(); }, 1400); }

    root.querySelectorAll('.bfilter [data-kind]').forEach((b) => b.onclick = () => { flt.kind = b.dataset.kind; renderPool(); });
    root.querySelectorAll('.bfilter [data-who]').forEach((b) => b.onclick = () => { flt.who = b.dataset.who; renderPool(); });
    $('#dQ').oninput = (e) => { flt.q = e.target.value; renderPool(); };
    $('#dName').oninput = (e) => { dk.name = e.target.value || '我的卡组'; };
    $('#dSkill').onchange = (e) => { dk.skill = e.target.value; };
    $('#dTpl').onchange = (e) => {
      const v = e.target.value; if (!v) return;
      if (v === 'empty') { dk.main = []; dk.extra = []; }
      else { dk.main = DECKS[v].main.slice(); dk.extra = DECKS[v].extra.slice(); dk.skill = DECKS[v].skill; $('#dSkill').value = dk.skill; }
      e.target.value = ''; renderList(); renderPool();
    };
    $('#dSave').onclick = () => {
      const errs = validateDeck(dk).filter((x) => !x.startsWith('⚠'));
      if (errs.length) return infoModal('还不能保存', `<p>${errs.join('<br>')}</p>`);
      const ds = loadDecks().filter((x) => x.id !== dk.id); ds.push(dk); saveDecks(ds);
      pick.mine = dk.id; localStorage.setItem('ygo-mine', dk.id);
      startScreen();
    };
    if (existing) $('#dDel').onclick = () => { saveDecks(loadDecks().filter((x) => x.id !== dk.id)); pick.mine = 'yusei'; startScreen(); };
    $('#dBack').onclick = () => startScreen();
    renderPool(); renderList();
  }

  function newGame(myDeck, oppDeck) {
    logs = []; me = 0; ai = 1;
    const human = { choose: (d, p, req) => askModal(req) };
    AI.delay = speedKey === 'off' ? 10 : 350;
    duel = new Duel({ decks: [myDeck, oppDeck], first: Math.random() < 0.5 ? 0 : 1, controllers: [human, AI],
      onChange: render, onFx: fx, onLog: (m) => { logs.push(m); renderLog(); } });
    buildLayout();
    run(async () => { await duel.start(); await aiLoop(); });
  }

  async function run(fn) {
    if (busy) return;
    busy = true; render();
    try { await fn(); } catch (e) { console.error(e); logs.push('⚠️ ' + e.message); }
    busy = false;
    if (mode && duel.phase !== 'battle') mode = null;
    render();
    if (duel.over()) setTimeout(gameOver, 300);
  }
  async function aiLoop() { while (!duel.over() && duel.current === ai) await AI.takeTurn(duel, ai); }

  // ---------- 布局 ----------
  function buildLayout() {
    root.innerHTML = `<div id="app">
      <div class="board">
        <div class="player" id="p1"></div>
        <div class="midbar"><div class="phase" id="phase"></div><div class="controls" id="controls"></div></div>
        <div class="player" id="p0"></div>
      </div>
      <div class="side">
        <div id="preview"><div class="hint">鼠标移到任意卡上<br>这里显示大图和完整效果</div></div>
        <div class="sidebtns"><button id="bDex">📖 图鉴</button><button id="bRules">📜 规则</button>
          <span class="speedsel">动画 <select id="speed"><option value="normal">正常</option><option value="fast">快速</option><option value="off">关闭</option></select></span></div>
        <div id="log"></div>
        <button onclick="location.reload()">重新开始</button>
      </div>
    </div>`;
    $('#bDex').onclick = showDex;
    $('#bRules').onclick = () => infoModal('📜 规则说明', `<div class="rules" style="max-width:none">${rulesHTML()}</div>`);
    const sel = $('#speed'); sel.value = speedKey;
    sel.onchange = () => { speedKey = sel.value; localStorage.setItem('ygo-speed', speedKey); AI.delay = speedKey === 'off' ? 10 : 350; };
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
      <div class="lpbar"><i style="width:${(pl.lp / RULES.LP) * 100}%"></i></div>
      <span class="who">${mine ? '你 · ' : '对手 · '}${pl.name}</span>
      <span class="pile" data-pile="deck" data-p="${p}">卡组 ${pl.deck.length}</span>
      <span class="pile" data-pile="gy" data-p="${p}">墓地 ${pl.gy.length}</span>
      <span class="pile" data-pile="extra" data-p="${p}">额外 ${pl.extra.length}</span>
      <span class="pile" data-pile="skill" data-p="${p}" title="${skill ? skill.text : ''}">🎴 ${skill ? skill.name : '-'}${pl.skillUsed ? '（已用）' : ''}</span>
      ${mine ? '' : `<span class="pile" data-pile="hand" data-p="${p}">手牌 ${pl.hand.length}</span>`}</div>`;
    const zone = (c, area) => {
      if (!c) return `<div class="zone ${area === 'st' ? 'st' : ''}"></div>`;
      const extra = [];
      const hidden = !c.faceUp && !mine;
      if (mode && mode.type === 'attack' && !mine && area === 'monsters') extra.push('target');
      if (mode && mode.type === 'synchro' && mine && area === 'monsters' && c.faceUp) extra.push(mode.picked.has(c.uid) ? 'picked' : 'pick');
      if (mine && !busy && !mode && duel.current === me && area === 'monsters' && duel.canAttack(me, c)) extra.push('can');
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
    $('#phase').innerHTML = `${AI.level === 'hard' ? '困难' : '普通'} · 第 ${duel.turn} 回合 · <b>${duel.P(duel.current).name}</b> · ${ph}${busy && duel.current === ai ? ' · 对手行动中…' : ''}`;
    renderControls();
    bindCards();
  }

  function renderControls() {
    const c = $('#controls');
    const myTurn = duel.current === me && !busy && !duel.over();
    const syn = myTurn ? duel.synchroOptions(me) : [];
    if (mode && mode.type === 'synchro') {
      const sum = [...mode.picked].reduce((s, u) => s + duel.level(findCard(u)), 0);
      const ok = !!duel.validMaterials(me, mode.sc, [...mode.picked]);
      c.innerHTML = `<span>同调 <b>${mode.sc.def.name}</b> ★${mode.sc.def.level}：点场上怪兽选素材，已选等级 <b style="color:${ok ? 'var(--green)' : 'var(--gold)'}">${sum}</b> / ${mode.sc.def.level}</span>
        <button class="synchro" id="bSynOk" ${ok ? '' : 'disabled'}>✨ 确认同调</button><button id="bCancel">取消</button>`;
      $('#bSynOk').onclick = () => { const sc = mode.sc, uids = [...mode.picked]; mode = null;
        run(async () => { const r = await duel.synchroSummon(me, sc.uid, uids); if (!r.ok) toast(r.err); }); };
      $('#bCancel').onclick = () => { mode = null; render(); };
      return;
    }
    if (mode && mode.type === 'attack') {
      const direct = duel.attackTargets(me, mode.attacker).includes('direct');
      c.innerHTML = `<span>选择攻击目标（${mode.attacker.def.name} ATK ${duel.atk(mode.attacker)}）</span>${direct ? '<button class="primary" id="bDirect">⚡ 直接攻击</button>' : ''}<button id="bCancel">取消</button>`;
      if (direct) $('#bDirect').onclick = () => doAttack('direct');
      $('#bCancel').onclick = () => { mode = null; render(); };
      return;
    }
    c.innerHTML = `<button class="synchro" id="bSyn" ${syn.length ? '' : 'disabled'}>✨ 同调召唤${syn.length ? `（${syn.length}）` : ''}</button>
      <button id="bSkill" ${myTurn && duel.canUseSkill(me) ? '' : 'disabled'} title="${SKILLS[duel.P(me).skill].text}">🎴 技能</button>
      <button id="bBattle" ${myTurn && duel.phase === 'main' && duel.turn > 1 ? '' : 'disabled'}>⚔️ 进入战斗</button>
      <button class="primary" id="bEnd" ${myTurn ? '' : 'disabled'}>结束回合 ▶</button>`;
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
      if (c.tempAtk) notes.push(`本回合攻击力 ${c.tempAtk > 0 ? '+' : ''}${c.tempAtk}`);
      if (c.atkMod) notes.push(`攻击力修正 ${c.atkMod > 0 ? '+' : ''}${c.atkMod}`);
      if (c.attacks) notes.push('本回合已攻击');
      if (d.mtype === 'synchro' && d.needTuner) notes.push(`素材必须包含「${CARDS[d.needTuner].name}」`);
    }
    el.innerHTML = `${cardHTML(c, { size: 'lg' })}
      <div class="ptext"><b>${d.name}</b> <span style="color:var(--dim)">${d.kind === 'monster' ? `${d.attr}属性 · ★${d.level} · ` : ''}${V.typeLine(d)}</span>
      <div style="margin-top:4px">${V.esc(d.text)}</div>${notes.length ? `<div style="margin-top:4px;color:var(--hi)">${notes.join(' · ')}</div>` : ''}</div>`;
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
    if (mode && mode.type === 'attack') { if (duel.P(ai).monsters.includes(c)) doAttack(c.uid); return; }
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
      if (duel.canAttack(me, c)) items.push(['🗡 攻击', `ATK ${duel.atk(c)}，选择对方怪兽或直接攻击`, () => { mode = { type: 'attack', attacker: c }; render(); }]);
      for (const ig of duel.ignitions(me)) if (ig.card === c) items.push(['✦ ' + ig.label, ig.desc, () => run(async () => { const r = await duel.ignite(me, c.uid, ig.key); if (!r.ok) toast(r.err); })]);
      if (duel.phase === 'main') {
        if (!c.faceUp) items.push(['反转召唤', '翻成表侧攻击表示', () => run(() => duel.flipSummon(me, c.uid))]);
        else items.push([`改为${c.pos === 'atk' ? '守备' : '攻击'}表示`, '召唤当回合和攻击过后不能改', () => run(async () => { const r = await duel.changePosition(me, c.uid); if (!r.ok) toast(r.err); })]);
      }
    } else if (pl.st.includes(c)) {
      if (c.def.kind === 'spell' && duel.canActivateSpell(me, c)) items.push(['发动', c.def.text, () => run(() => duel.activateSpell(me, c.uid))]);
      if (c.def.kind === 'trap') items.push(['陷阱待命中', '对方攻击宣言时会询问你是否发动', () => {}]);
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

  function doAttack(target) {
    const a = mode.attacker; mode = null;
    run(async () => { const r = await duel.attack(me, a.uid, target); if (!r.ok) toast(r.err); });
  }

  async function pickSynchro(syn) {
    const v = await askModal({ prompt: '✨ 选择要同调召唤的怪兽（素材已满足条件）', optional: true, min: 0, max: 1,
      options: syn.map((o) => ({ label: `召唤（素材：${o.combos[0].map((m) => m.def.name + '★' + m.def.level).join(' + ')}）`, value: o.sc.uid, card: o.sc })) });
    if (!v.length) return;
    const o = syn.find((x) => x.sc.uid === v[0]);
    mode = { type: 'synchro', sc: o.sc, picked: new Set(o.combos.length === 1 ? o.combos[0].map((m) => m.uid) : []) };
    render();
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
    const mw = 300;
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
  }

  function showDex() {
    const sec = (title, deck) => {
      const ids = [...new Set(deck.main)].concat(deck.extra);
      return `<div class="dex-sec"><h3>${title}</h3><div class="dex">${ids.map((id) => {
        const d = CARDS[id]; const n = deck.main.filter((x) => x === id).length || 1;
        return `<div class="it">${V.defHTML(d, 'sm')}<div><div class="nm">${d.name} <span style="color:var(--dim);font-weight:400">×${n}</span></div>
          <p style="color:var(--dim)">${d.kind === 'monster' ? `${d.attr}属性 · ★${d.level} · ATK ${d.atk} / DEF ${d.def}<br>` : ''}${V.typeLine(d)}</p><p>${V.esc(d.text)}</p></div></div>`;
      }).join('')}</div></div>`;
    };
    const skills = Object.values(SKILLS).map((s) => `<p><b style="color:var(--gold)">🎴 ${s.name}</b>：${s.text}</p>`).join('');
    const used = new Set(Object.values(DECKS).flatMap((d) => d.main.concat(d.extra)));
    const others = Object.keys(CARDS).filter((id) => !used.has(id) && !id.startsWith('unknown'));
    infoModal('📖 卡牌图鉴', sec('🌟 不动游星', DECKS.yusei) + sec('🔥 杰克·阿特拉斯', DECKS.jack) + sec('💀 鬼柳京介', DECKS.kiryu)
      + (others.length ? sec('🃏 其他（组卡可用）', { main: others.filter((id) => CARDS[id].mtype !== 'synchro'), extra: others.filter((id) => CARDS[id].mtype === 'synchro') }) : '') + `<div class="dex-sec"><h3>技能</h3>${skills}</div>`);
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
    const canQ = kind === 'gy' && p === me && !busy ? pl.gy.filter((c) => duel.canQuillbolt(me, c)) : [];
    if (canQ.length) {
      askModal({ prompt: '墓地：刺猬可以特殊召唤（自己场上有调整）', optional: true, min: 0, max: 1,
        options: canQ.map((c) => ({ label: '特殊召唤', value: c.uid, card: c })) }).then((v) => { if (v.length) run(() => duel.quillboltRevive(me, v[0])); });
      return;
    }
    if (!list.length) { toast((kind === 'gy' ? '墓地' : '额外卡组') + '是空的'); return; }
    infoModal(`${pl.name} 的${kind === 'gy' ? '墓地' : '额外卡组'}`, `<div class="opts">${list.map((c) => cardHTML(c, { size: 'md' })).join('')}</div>`);
    document.querySelectorAll('.modal .card').forEach((el) => { const c = findCard(el.dataset.uid); if (c) el.onmouseenter = () => showPreview(c); });
  }

  function gameOver() {
    const win = duel.winner === me;
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="box" style="text-align:center;max-width:460px"><h2 style="font-size:30px">${win ? '🏆 胜利！' : '💀 败北'}</h2><p>${duel.endReason} · 共 ${duel.turn} 回合</p>
      <button class="primary" onclick="location.reload()">再来一局</button></div>`;
    document.body.appendChild(m);
  }

  // 测试钩子（E2E 用）
  window.__ygo = { get duel() { return duel; }, render: () => render(), run: (fn) => run(fn), me: () => me };
  startScreen();
})();
