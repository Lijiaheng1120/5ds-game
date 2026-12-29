(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const { CARDS, DECKS, CLASSIC_DECKS, isExtra } = node ? require('./cards') : root.YGOCards;
  const Tutorial = node ? require('./tutorial') : root.YGOTutorial;
  const Progress = node ? require('./progress') : root.YGOProgress;
  const Report = node ? require('./report') : root.YGOReport;
  const KEY = 'ygo-puzzles-v1';
  const ZONES = { monsters: '怪兽区', st: '盖放魔陷', hand: '手牌', gy: '墓地', top: '下次抽卡' };
  const GOALS = { win: '赢得对局', clear: '清空对方怪兽区', synchro: '同调指定怪兽', damage: '压低对方 LP' };
  const copy = (obj) => JSON.parse(JSON.stringify(obj));
  const monster = (id, pos = 'atk') => ({ id, pos, faceUp: pos !== 'set', extra: isExtra(CARDS[id]) });
  const synchros = (deck) => [...new Set(deck.extra)].filter((id) => CARDS[id]?.mtype === 'synchro');
  const side = (key, deck = DECKS[key]) => ({ key, deck: Report.snapshotDeck(deck), lp: 8000,
    monsters: [], st: [], hand: [], gy: [], top: [] });

  function sample(kind = 'win') {
    const me = side('yusei', CLASSIC_DECKS.yusei), opp = side('jack', CLASSIC_DECKS.jack);
    const puzzle = { name: '最后一击', goal: 'win', turns: 1, threshold: 1000, target: 'junk_warrior', hard: false, players: [me, opp] };
    if (kind === 'empty') { puzzle.name = '我的残局'; return puzzle; }
    if (kind === 'synchro') {
      puzzle.name = '从墓地展开'; puzzle.goal = 'synchro';
      me.hand.push('junk_synchron'); me.gy.push('speed_warrior');
      me.top.push('mst');
    } else {
      me.monsters.push(monster('junk_warrior'), monster('stardust'));
      opp.monsters.push(monster('mad_archfiend', 'def'));
      opp.lp = 2400;
    }
    return puzzle;
  }

  function candidates(p, zone) {
    const ids = zone === 'monsters' ? p.deck.main.concat(p.deck.extra) : p.deck.main;
    return [...new Set(ids)].filter((id) => {
      const c = CARDS[id];
      if (zone === 'monsters') return c.kind === 'monster';
      if (zone === 'st') return c.kind !== 'monster';
      return true;
    });
  }
  function validate(puzzle) {
    if (!puzzle || !Array.isArray(puzzle.players) || puzzle.players.length !== 2) return '需要双方的卡组与局面。';
    if (typeof puzzle.name !== 'string' || !puzzle.name.trim() || puzzle.name.length > 40) return '请填写不超过 40 字的残局名称。';
    if (!Number.isInteger(puzzle.turns) || puzzle.turns < 1 || puzzle.turns > 5) return '请选择 1 至 5 个我方回合。';
    if (!Object.hasOwn(GOALS, puzzle.goal)) return '请设置胜利目标。';
    for (const [index, p] of puzzle.players.entries()) {
      const who = index ? '对方' : '我方';
      if (!Report.playableDeck(p?.deck)) return who + '卡组不可用，请重新选择。';
      if (!Number.isInteger(p.lp) || p.lp < 1 || p.lp > 99999) return who + ' LP 需为 1 至 99999 的整数。';
      const remaining = p.deck.main.concat(p.deck.extra);
      for (const zone of Object.keys(ZONES)) {
        if (!Array.isArray(p[zone])) return '缺少' + ZONES[zone] + '数据。';
        if (p[zone].length > ({ monsters: 5, st: 5, top: 1 }[zone] || 30)) return who + ZONES[zone] + '已满。';
        const allowed = candidates(p, zone);
        for (const item of p[zone]) {
          const id = zone === 'monsters' || zone === 'st' ? item?.id : item;
          if (!allowed.includes(id)) return who + ZONES[zone] + '放置了无效的卡。';
          if (zone === 'monsters' && !['atk', 'def', 'set'].includes(item.pos)) return '请设置怪兽表示形式。';
          const i = remaining.indexOf(id);
          if (i === -1) return `${who}卡组的「${CARDS[id].name}」数量不足。`;
          remaining.splice(i, 1);
        }
      }
      if (!p.top.length && remaining.every((id) => isExtra(CARDS[id]))) return who + '需至少预留一张主卡用于抽卡。';
    }
    const [me, opp] = puzzle.players;
    if (puzzle.goal === 'clear' && !opp.monsters.length) return '请先为对方放置至少一只怪兽。';
    if (puzzle.goal === 'synchro' && (!synchros(me.deck).includes(puzzle.target) ||
        me.deck.extra.filter((id) => id === puzzle.target).length <= me.monsters.filter((c) => c.id === puzzle.target).length)) return '指定同调目标需留在我方额外卡组。';
    if (puzzle.goal === 'damage' && (!Number.isInteger(puzzle.threshold) || puzzle.threshold < 1 || puzzle.threshold >= opp.lp)) return '目标 LP 需为正整数且低于对方初始 LP。';
    return '';
  }
  function describe(p) {
    const goal = p.goal === 'synchro' ? `同调召唤「${CARDS[p.target]?.name || '请选择目标'}」`
      : p.goal === 'damage' ? `将对方 LP 降至 ${p.threshold} 或以下` : GOALS[p.goal];
    return `${p.turns} 个我方回合内${goal}${p.goal === 'win' ? '' : '，或直接赢得对局'}。`;
  }
  function config(puzzle) {
    const error = validate(puzzle);
    if (error) throw new Error(error);
    const p = copy(puzzle), [me, opp] = p.players;
    const players = p.players.map((s) => ({ lp: s.lp, hand: s.hand, gy: s.gy, deckTop: s.top[0],
      st: s.st.map((c) => ({ id: c.id })), monsters: s.monsters.map((c) => ({
        ...monster(c.id, c.pos), pos: c.pos === 'set' ? 'def' : c.pos,
      })) }));
    // 从第 2 回合起手，允许立即进入战斗。第 2、4、6……回合轮到玩家。
    const expired = (d) => d.turn > p.turns * 2;
    const success = (d) => {
      if (expired(d)) return false;
      if (d.over()) return d.winner === 0;
      if (p.goal === 'clear') return !d.P(1).monsters.some(Boolean);
      if (p.goal === 'damage') return d.P(1).lp <= p.threshold;
      if (p.goal === 'synchro') return d.stats[0].synchros.includes(p.target);
      return false;
    };
    return { mine: me.deck, opp: opp.deck, myKey: me.key, oppKey: opp.key, oppLP: opp.lp, hard: !!p.hard, title: p.name,
      goal: describe(p), practice: true, mode: 'puzzle', first: 0, seed: 1849, shuffle: false,
      setup: Tutorial.setup({ label: p.name, turnBefore: 1, first: 0, players }), expired, success };
  }

  function saved() {
    try {
      const items = JSON.parse(Progress.storage.getItem(KEY));
      return Array.isArray(items) ? items.filter((item) => item && typeof item.id === 'string' && !validate(item)) : [];
    } catch (_) { return []; }
  }
  function save(puzzle, newCopy = false) {
    const error = validate(puzzle);
    if (error) throw new Error(error);
    const item = copy(puzzle), all = saved();
    if (!item.id || newCopy) {
      item.id = 'pz-' + Date.now();
      while (all.some((x) => x.id === item.id)) item.id += '-2';
    }
    const persisted = Progress.storage.setItem(KEY, JSON.stringify([item, ...all.filter((x) => x.id !== item.id)]));
    return { item, persisted };
  }
  function remove(id) {
    return Progress.storage.setItem(KEY, JSON.stringify(saved().filter((x) => x.id !== id)));
  }

  function open(ctx) {
    const el = ctx.root, $ = (s) => el.querySelector(s), esc = root.YGOView.esc;
    const decks = ctx.decks().filter(({ deck }) => Report.playableDeck(deck));
    let draft = sample(), notice = '';
    const zones = ['monsters', 'monsters'];
    const option = (value, text, selected) => `<option value="${esc(value)}" ${selected ? 'selected' : ''}>${esc(text)}</option>`;
    const opts = (obj, selected) => Object.entries(obj).map(([value, text]) => option(value, text, selected === value)).join('');
    function panel(p, n) {
      const deckOptions = decks.map(({ key, deck }) => option(key, deck.name, key === p.key)).join('');
      const snapshot = !decks.some(({ key, deck }) => key === p.key && JSON.stringify(Report.snapshotDeck(deck)) === JSON.stringify(p.deck));
      const slots = Object.entries(ZONES).map(([zone, label]) => {
        const chips = p[zone].map((card, i) => {
          const id = typeof card === 'string' ? card : card.id;
          const pos = zone === 'monsters' ? { atk: '攻', def: '守', set: '盖' }[card.pos] + ' · ' : '';
          return `<button type="button" data-remove="${zone}" data-index="${i}" aria-label="移除${esc(CARDS[id].name)}">${pos}${esc(CARDS[id].name)} ×</button>`;
        });
        return `<div class="pz-area"><span>${label} ${p[zone].length || ''}</span><div>${chips.join('') || '—'}</div></div>`;
      }).join('');
      return `<section class="rv-panel" data-side="${n}"><h2>${n ? '对方' : '我方'} · ${esc(p.deck.name)}</h2>
        <div class="pz-pair"><label>卡组<select data-deck>${deckOptions}${snapshot ? option('', p.deck.name + '（已存快照）', true) : ''}</select></label>
        <label>初始 LP<input type="number" min="1" max="99999" data-lp value="${+p.lp}"></label></div>
        ${slots}
        <div class="pz-choose">
          <div class="pz-pair"><label>放入区域<select data-zone>${opts(ZONES, zones[n])}</select></label>
          <label ${zones[n] === 'monsters' ? '' : 'hidden'}>表示形式<select data-pos>${opts({ atk: '攻击', def: '守备', set: '里侧守备' }, 'atk')}</select></label></div>
          <label>选择卡牌<select data-card>${candidates(p, zones[n]).map((id) => option(id, (CARDS[id].level ? '★' + CARDS[id].level + ' ' : '') + CARDS[id].name)).join('')}</select></label>
          <button type="button" data-add>＋ 加入${ZONES[zones[n]]}</button>
        </div></section>`;
    }
    function feedback(msg) { $('#pzStatus').textContent = msg; }
    function render() {
      const list = saved();
      el.innerHTML = `<div class="yg-puzzle">${ctx.topBar('残局编辑器')}
        <header class="rv-head"><div><small>TRAINING LAB</small><h1>设计残局</h1></div>
         <div class="rv-actions"><button id="pzSave">${draft.id ? '更新残局' : '保存残局'}</button>${draft.id ? '<button id="pzCopy">另存为</button><button id="pzDelete">删除</button>' : ''}
         <button id="pzPlay" class="primary">开始试打</button></div></header>
        <section class="rv-panel">
          <div class="pz-goals">
            <label>模板与存档<select id="pzLoad"><option value="">选择局面…</option>${opts({ empty: '空白局面', win: '最后一击', synchro: '从墓地展开' })}
              <optgroup label="我的残局">${list.map((x) => option(x.id, x.name, draft.id === x.id)).join('')}</optgroup></select></label>
            <label>残局名称<input id="pzName" maxlength="40" value="${esc(draft.name)}"></label>
            <label>目标<select id="pzGoal">${opts(GOALS, draft.goal)}</select></label>
            ${draft.goal === 'synchro' ? `<label>指定同调<select id="pzTarget">${synchros(draft.players[0].deck).map((id) => option(id, CARDS[id].name, id === draft.target)).join('') || option('', '请选有同调怪兽的卡组')}</select></label>` : ''}
            ${draft.goal === 'damage' ? `<label>目标 LP<input id="pzDamage" type="number" min="1" value="${+draft.threshold}"></label>` : ''}
            <label>我方回合数<select id="pzTurns">${[1,2,3,4,5].map((v) => option(v, v, draft.turns === v)).join('')}</select></label>
            <label>对手难度<select id="pzLevel">${option('greedy', '普通', !draft.hard)}${option('hard', '困难', draft.hard)}</select></label>
          </div>
          <p id="pzStatus" role="status">${esc(notice || describe(draft))}</p>
          <p>我方先行动，可立即战斗，开局会额外抽 1 张。卡牌来自所选卡组，点已放置的卡可移除。更换卡组会清空该侧。练习不影响胜率或奖励。</p>
        </section>
        <div class="rv-columns">${draft.players.map(panel).join('')}</div></div>`;
      ctx.bindTop();
      notice = '';
      $('#pzLoad').onchange = (e) => {
        const id = e.target.value;
        if (!id) return;
        draft = list.find((x) => x.id === id) || sample(id);
        render();
      };
      $('#pzName').oninput = (e) => { draft.name = e.target.value; };
      $('#pzGoal').onchange = (e) => { draft.goal = e.target.value; render(); };
      $('#pzTurns').onchange = (e) => { draft.turns = +e.target.value; feedback(describe(draft)); };
      $('#pzLevel').onchange = (e) => { draft.hard = e.target.value === 'hard'; };
      if ($('#pzTarget')) $('#pzTarget').onchange = (e) => { draft.target = e.target.value; feedback(describe(draft)); };
      if ($('#pzDamage')) $('#pzDamage').oninput = (e) => { draft.threshold = +e.target.value; feedback(describe(draft)); };
      el.querySelectorAll('.yg-puzzle section[data-side]').forEach((panel) => {
        const i = +panel.dataset.side, p = draft.players[i], find = (s) => panel.querySelector(s);
        find('[data-deck]').onchange = (e) => {
          const value = decks.find((x) => x.key === e.target.value);
          if (!value) return;
          draft.players[i] = { ...side(value.key, value.deck), lp: p.lp };
          if (i === 0) draft.target = synchros(value.deck)[0] || '';
          render();
        };
        find('[data-lp]').oninput = (e) => { p.lp = +e.target.value; };
        find('[data-zone]').onchange = (e) => { zones[i] = e.target.value; render(); };
        find('[data-add]').onclick = () => {
          const id = find('[data-card]').value, zone = zones[i];
          if (!id) return feedback('这个区域没有可用卡牌。');
          const item = zone === 'monsters' ? monster(id, find('[data-pos]').value) : zone === 'st' ? { id } : id;
          p[zone].push(item);
          const error = validate({ ...draft, name: '临时校验', goal: 'win' });
          if (error) { p[zone].pop(); return feedback(error); }
          render();
        };
        panel.querySelectorAll('[data-remove]').forEach((b) => b.onclick = () => { p[b.dataset.remove].splice(+b.dataset.index, 1); render(); });
      });
      function persist(create) {
        try {
          const { item, persisted } = save(draft, create);
          draft = item; notice = persisted ? '已保存，可从「我的残局」重新载入。' : '存储不可用，残局仅在本页保留。';
          render();
        } catch (err) { feedback(err.message); }
      }
      $('#pzSave').onclick = () => persist(false);
      if ($('#pzCopy')) $('#pzCopy').onclick = () => persist(true);
      if ($('#pzDelete')) $('#pzDelete').onclick = () => {
        if (!confirm('删除这个已保存的残局？')) return;
        notice = remove(draft.id) ? '已删除。' : '仅在本页移除，未能更新本机存档。';
        draft = sample('empty'); render();
      };
      $('#pzPlay').onclick = () => {
        const error = validate(draft);
        if (error) return feedback(error);
        ctx.start({ ...config(draft), back: render,
          settle: ({ win }) => win ? '已完成残局。可继续修改条件再试。' : '本次未达成目标。试试不同的操作顺序。',
          finish: ({ win }) => { notice = win ? '试打成功。可修改局面或保存。' : '已恢复开局，点击「开始试打」重新挑战。'; render(); } });
      };
    }
    render();
  }
  const api = { sample, validate, candidates, config, saved, save, remove, open };
  if (node) module.exports = api; else root.YGOPuzzle = api;
})(this);
