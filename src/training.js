(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const { CARDS, PLAYER_DECKS, PLAY_DECKS, SKILLS } = node ? require('./cards') : root.YGOCards;
  const { Duel, RULES } = node ? require('./engine') : root.YGOEngine;
  const variants = node ? require('./deck-variants') : root.DeckVariants;
  const Fusion = node ? require('./theme-fusion') : root.ThemeFusion;
  const advanced = node ? require('./advanced') : root.YGOAdvanced;
  const rivals = { ...PLAY_DECKS, ...advanced.decks };
  const N = RULES.HAND;
  const unique = ids => [...new Set(ids)];
  const copies = (ids, id) => ids.filter(x => x === id).length;
  const isFusion = c => c.kind === 'spell' && c.fx?.some(f => f.acts?.some(a => a.a === 'fusion'));

  // 每种实体卡组合等可能。选择两次同名卡时要求至少两张，同时计入抽到三张的情形。
  function choose(n, k) {
    if (k < 0 || k > n) return 0;
    let result = 1;
    for (let i = 1; i <= k; i++) result = result * (n - i + 1) / i;
    return result;
  }
  function odds(main, a, b, handSize = N) {
    const count = main.length, total = choose(count, handSize);
    const x = copies(main, a), y = b ? copies(main, b) : 0;
    const absent = n => choose(count - n, handSize);
    let hits = total - absent(x);
    if (a === b) hits -= x * choose(count - x, handSize - 1);
    else if (b) hits -= absent(y) - absent(x + y);
    return { total, hits, rate: total ? hits / total : 0 };
  }

  // 只重排己方的实例。在临时池中先分配锁定牌，避免副本不足时破坏原场面。
  function arrange(pl, slots) {
    if (slots.length !== N || pl.hand.length !== N) throw new Error('应在起手发完时设置手牌');
    const pool = pl.hand.concat(pl.deck);
    const hand = slots.map((id, i) => {
      if (!id) return null;
      const index = pl.hand[i].id === id && pool.includes(pl.hand[i])
        ? pool.indexOf(pl.hand[i]) : pool.findIndex(c => c.id === id);
      if (index < 0) throw new Error('卡组中没有足够的指定牌');
      return pool.splice(index, 1)[0];
    });
    pl.hand = hand.map(c => c || pool.shift());
    pl.deck = pool;
  }

  function opening(deck, seed, slots = Array(N).fill(null), opponent = PLAY_DECKS.jack) {
    const d = new Duel({ decks: [deck, opponent], lp: [null, opponent.lp], seed });
    d.shuffle(d.P(0).deck);
    d.draw(0, N);
    arrange(d.P(0), slots);
    d.phase = 'main';
    d.turn = 1;
    d.checkHandWin();
    return d;
  }

  // 验证技能实际能补出的融合路线，不能只看技能按钮是否亮起。
  function trainingRoute(d) {
    const pl = d.P(0);
    if (pl.skill !== 'fusion_training' || !d.canUseSkill(0)) return;
    for (const { card, material, spell } of d.trainingOptions(0)) {
      const view = d.clone(), copy = view.P(0);
      for (const source of [material, spell]) {
        const i = copy.deck.findIndex(x => x.uid === source.uid);
        copy.hand.push(copy.deck.splice(i, 1)[0]);
      }
      if (view.fusionOptions(0, spell.id).some(x => x.sc.id === card.id))
        return `展示「${card.def.name}」，用「融合特训」补上「${material.def.name}」和「${spell.def.name}」，再发动魔法。`;
    }
  }

  // 在空场副本里只试算至多两次行动。只用手牌与公开检索，不用下一张抽卡做建议。
  async function summonLine(d) {
    if (d.over() || !d.P(0).extra.some(c => ['synchro', 'xyz'].includes(c.def.mtype))) return;
    function moves(view) {
      const cards = view.P(0).hand;
      const normal = cards.filter(c => view.canNormalSummon(0, c) && !view.tributesNeeded(0, c))
        .map(card => ({ card, label: '通常召唤' }));
      const special = view.ignitions(0).filter(x => x.key === 'g:handSS' && cards.includes(x.card));
      return normal.concat(special).filter((x, i, list) => list.findIndex(y => y.card.id === x.card.id && y.key === x.key) === i);
    }
    async function visit(current, steps) {
      for (const { card, label, key } of moves(current)) {
        const view = current.clone(), picks = [];
        let drew = false;
        view.draw = () => { drew = true; return false; };
        // 用固定卡号顺序处理同一组检索选项，不泄漏未来的抽牌顺序。
        view.P(0).deck.sort((x, y) => x.id.localeCompare(y.id));
        view.controllers = [{ choose(_, p, req) {
          const options = req.options.slice(0, Math.max(1, req.min || 0));
          for (const opt of options) if (opt.card && req.options.length > 1) picks.push(opt.card.def.name);
          return options.map(x => x.value);
        } }, null];
        const res = key ? await view.ignite(0, card.uid, key) : await view.normalSummon(0, card.uid);
        if (drew || view.over() || res?.ok === false) continue;
        const actions = steps.concat(`${label}「${card.def.name}」${picks.length ? '，选择' + picks.join('、') : ''}`);
        const option = view.synchroOptions(0)[0] || view.xyzOptions(0)[0];
        if (option) {
          const { sc, combos } = option;
          const type = sc.def.mtype === 'xyz' ? '超量' : '同调';
          const group = combos[0].map(x => x.def.name).join(' ＋ ');
          return { title: type + '示例', text: `${actions.join(' → ')}。用 ${group} ${type}召唤「${sc.def.name}」。` };
        }
        if (!steps.length) {
          const route = await visit(view, actions);
          if (route) return route;
        }
      }
    }
    return visit(d, []);
  }

  function diagnose(d, ace) {
    if (d.over()) return [{ title: '起手胜利', text: d.endReason }];
    const pl = d.P(0), notes = [];
    const add = (title, text) => notes.push({ title, text });
    const names = cards => unique(cards.map(c => c.def.name)).join('、');
    const casts = pl.hand.filter(c => isFusion(c.def));
    const ready = casts.find(c => d.canActivateSpell(0, c));
    if (ready) {
      const options = d.fusionOptions(0, ready.id);
      const pick = options.find(o => o.sc.id === ace) || options[0];
      const combo = pick.combos[0].map(x => `${x.def.name}（${pick.origin(x)}）`).join(' ＋ ');
      const limit = ready.id === 'p6172122' ? '先发动这张魔法，本回合不能再通常召唤或进行其他特殊召唤。' : '';
      add('可直接融合', `「${ready.def.name}」可将 ${combo} 融合为「${pick.sc.def.name}」。${limit}`);
      if (limit) return notes;
    } else {
      const training = trainingRoute(d);
      if (training) add('技能补齐', training);
      else if (casts.length) {
        const help = Fusion.guide(d, 0, casts[0], CARDS);
        const detail = help?.lines.slice(0, 2).map(l => `${l.target}${l.state}`).join('。');
        if (help) add('融合缺口', detail || help.reason);
      } else if (pl.extra.some(x => x.def.mtype === 'fusion')) {
        const spells = pl.deck.filter(x => isFusion(x.def));
        const good = spells.find(x => d.fusionOptions(0, x.id).length);
        if (good) add('缺少魔法', `拿到「${good.def.name}」就有融合路线，可以优先检索它。`);
        else if (spells.length) add('准备融合', `本手没有融合魔法，先找「${spells[0].def.name}」，也要继续收集素材。`);
      }
      if (!training && d.canUseSkill(0)) {
        const skill = SKILLS[pl.skill];
        add('技能可用', `「${skill.name}」${skill.text}`);
      }
    }
    if (pl.hand.some(x => x.id === 'tide_circle' || x.id === 'tide_archon')) {
      const spell = pl.hand.find(x => x.id === 'tide_circle');
      const route = d.ritualOptions(0)[0];
      if (spell && route && d.canActivateSpell(0, spell)) {
        const mats = route.combos[0].map(x => `${x.def.name}（${d.level(x)} 星）`).join(' ＋ ');
        notes.unshift({ title: '仪式召唤', text: `发动「${spell.def.name}」，解放 ${mats}，召唤「${route.sc.def.name}」。` });
      } else {
        const missing = !spell ? '「潮汐之仪」' : !pl.hand.some(x => x.id === 'tide_archon') ? '「潮汐领主」' : '合计恰好 8 星的解放素材';
        notes.unshift({ title: '仪式缺口', text: `还需要${missing}。` });
      }
    }
    const normal = pl.hand.filter(c => d.canNormalSummon(0, c));
    const spells = pl.hand.filter(c => c.def.kind === 'spell' && !isFusion(c.def) && d.canActivateSpell(0, c));
    const effects = d.ignitions(0).filter(ig => pl.hand.includes(ig.card));
    const traps = pl.hand.filter(c => c.def.kind === 'trap');
    if (spells.length) add('可发动魔法', names(spells));
    if (effects.length) add('手牌效果', `「${effects[0].card.def.name}」可以${effects[0].label}。`);
    if (normal.length) add('通常召唤', `本回合起始有 1 次机会，可选${names(normal)}。`);
    else {
      const high = pl.hand.filter(c => c.def.kind === 'monster' && !c.def.cannotNormal && d.tributesNeeded(0, c) > 0);
      if (high.length) add('需要解放', `「${high[0].def.name}」通常召唤需要解放 ${d.tributesNeeded(0, high[0])} 只怪兽。`);
    }
    if (traps.length) add('后场准备', `可盖放${names(traps)}，等待合适的响应时机。`);
    if (!notes.length) add('等待机会', '当前没有可直接发动的手牌或通常召唤。可以试试锁定关键牌后重抽其他位置。');
    return notes;
  }

  // 逐个试真实牌序，在发现一条可演示的召唤路线时停下。不会改动牌表或实际对局。
  const SEARCH_LIMIT = 48;
  async function findOpening(deck, seed, pins, opponent) {
    const types = new Set(['可直接融合','技能补齐','仪式召唤','起手胜利']);
    for (let i = 1; i <= SEARCH_LIMIT; i++) {
      const next = (seed + i) >>> 0;
      const d = opening(deck, next, pins, opponent);
      const solution = diagnose(d, deck.ace).find(row => types.has(row.title)) || await summonLine(d);
      if (solution) return { seed: next, type: solution.title };
    }
  }

  function open(ctx, opt = {}) {
    const el = ctx.root, { esc, defHTML } = root.YGOView;
    const $ = sel => el.querySelector(sel);
    const back = opt.back || ctx.home;
    const valid = d => root.YGOArchive.validDeck(d);
    const choices = [];
    if (opt.deck && !valid(opt.deck)) {
      el.innerHTML = `<main class="tr-page"><section class="tr-panel"><h2>请先补齐卡组</h2>
        <p>主卡组 20 到 30 张，额外卡组最多 6 张，每种卡最多 3 张。请检查卡牌所在区域和技能。</p>
        <button id="trBack">返回修改</button></section></main>`;
      $('#trBack').onclick = back;
      return;
    }
    if (opt.deck) choices.push({ key: opt.key || 'draft', deck: opt.deck, label: '当前配方 · ' + opt.deck.name });
    for (const [key, deck] of Object.entries(advanced.decks)) {
      if (valid(deck)) choices.push({ key, deck, label: '进阶 · ' + deck.name });
    }
    for (const { key, deck } of ctx.decks()) {
      if (Object.hasOwn(advanced.decks, key)) continue;
      if (!Object.hasOwn(PLAYER_DECKS, key)) {
        if (valid(deck)) choices.push({ key, deck, label: '自组 · ' + deck.name });
        continue;
      }
      for (const variant of variants.keys) {
        const d = variants.get(key, variant);
        choices.push({ key, deck: d, label: variants.displayName(d.name, variant) });
      }
    }
    let index = opt.deck ? 0 : choices.findIndex(r => r.key === (opt.key || 'yusei') && (!r.deck.variant || r.deck.variant === 'standard'));
    if (index < 0) index = 0;
    let other, seed = Date.now() >>> 0, locks, slot, hand, a, b;
    let opponent = 'jack', first = 0, hard = true, attempts = 0, wins = 0;
    const deck = () => choices[index].deck;
    const pins = () => locks.map((lock, i) => lock ? hand[i] : null);
    function changeDeck(next) {
      index = next;
      const current = deck();
      other = choices.findIndex((r, i) => i !== index && r.key === choices[index].key &&
        r.deck.variant === (current.variant === 'competitive' ? 'standard' : 'competitive'));
      if (other < 0) other = choices.findIndex((r, i) => i !== index && r.deck.variant === 'standard');
      a = current.main.includes(current.ace) ? current.ace : current.main.find(x => isFusion(CARDS[x])) || current.main[0];
      b = '';
      locks = Array(N).fill(false); slot = 0;
      draw(seed);
    }
    function draw(next) {
      seed = next >>> 0;
      hand = opening(deck(), seed, pins()).P(0).hand.map(c => c.id);
    }
    const option = (value, label, current) => `<option value="${esc(value)}"${value === current ? ' selected' : ''}>${esc(label)}</option>`;
    const list = current => choices.map(({ label }, i) => option(i, label, current)).join('');
    const ids = () => unique(deck().main);
    function comparison() {
      const cardList = selected => ids().map(id => option(id, CARDS[id].name, selected)).join('');
      const page = (i, side) => {
        const r = choices[i], main = r.deck.main, chance = odds(main, a, b), pct = (chance.rate * 100).toFixed(1);
        const qty = unique([a, b].filter(Boolean)).map(x => `${esc(CARDS[x].name)} ×${copies(main, x)}`).join('、');
        return `<div class="tr-rate"><div><strong>${side}　${esc(r.label)}</strong><b>${pct}%</b></div>
          <div class="tr-track"><i style="width:${pct}%"></i></div>
          <small>${main.length} 张 · ${qty}</small>
          <small>${chance.hits.toLocaleString()} / ${chance.total.toLocaleString()} 种起手组合</small></div>`;
      };
      $('#trCompare').innerHTML = `<h2>起手概率</h2><p class="tr-caption">选择搭配牌后，计算两张都抽到的概率。两次选同名牌代表至少抽到两张。</p>
        <div class="tr-data"><label>目标牌<select id="trA">${cardList(a)}</select></label>
        <label>搭配牌<select id="trB">${option('', '不限定', b)}${cardList(b)}</select></label></div>
        <label>对照构筑<select id="trOther">${list(other)}</select></label>
        <div aria-live="polite">${page(index,'我方')}${page(other,'对照')}</div>
        <p class="tr-caption">按随机抽 5 张精确计算。锁牌、换牌、检索和后攻抽卡均不计入。</p>
        <button id="trSet" title="替换当前的锁定牌">锁定目标牌练习</button>
        <button id="trSwitch">换用对照构筑</button>`;
      $('#trOther').onchange = e => { other = +e.target.value; comparison(); };
      $('#trA').onchange = e => { a = e.target.value; comparison(); };
      $('#trB').onchange = e => { b = e.target.value; comparison(); };
      $('#trSet').disabled = !odds(deck().main, a, b).hits;
      $('#trSwitch').disabled = index === other;
      $('#trSwitch').onclick = () => {
        const previous = index, goals = [a, b];
        changeDeck(other); other = previous;
        if (goals.every(id => !id || deck().main.includes(id))) [a, b] = goals;
        render();
      };
      $('#trSet').onclick = () => {
        locks = Array(N).fill(false); locks[0] = true; locks[1] = !!b;
        hand = [a, b]; slot = 0;
        draw(seed); refresh(); $('#trCards').scrollIntoView({ block: 'nearest' });
      };
    }
    let sequence = 0;
    function refresh() {
      const d = opening(deck(), seed, hand, rivals[opponent]);
      const reserve = d.P(0).deck.map(c => c.id);
      const selected = CARDS[hand[slot]];
      const count = locks.filter(Boolean).length;
      $('#trSeed').value = seed;
      $('#trDraw').disabled = count === N;
      $('#trUnlock').disabled = count === 0;
      $('#trFind').disabled = count === N;
      $('#trStatus').textContent = '';
      $('#trCount').textContent = `已锁定 ${count} / ${N}`;
      $('#trCards').innerHTML = hand.map((id,i) => `<button data-slot="${i}" aria-label="${esc(CARDS[id].name)}" aria-pressed="${locks[i]}" class="${slot === i ? 'chosen' : ''}">
        ${defHTML(CARDS[id], 'sm')}<span>${locks[i] ? '已锁定' : '锁定'}</span></button>`).join('');
      $('#trPick').innerHTML = `<label>查看位置<select id="trSlot">${hand.map((id,i) => option(i, `${i+1} · ${CARDS[id].name}`,slot)).join('')}</select></label>
        <label>指定换入<select id="trSwap"><option value="">从剩余卡组选择</option>
        ${unique(reserve).sort((x,y) => deck().main.indexOf(x)-deck().main.indexOf(y)).map(x => option(x, `${CARDS[x].name} ×${copies(reserve,x)}`)).join('')}</select></label>`;
      $('#trDetail').innerHTML = `<summary>${esc(selected.name)} · ${esc(root.YGOView.typeLine(selected))}</summary><p>${esc(selected.text || selected.short || '')}</p>`;
      const notes = $('#trNotes'), more = $('#trMore'), version = ++sequence;
      const note = n => `<div><b>${esc(n.title)}</b><span>${esc(n.text)}</span></div>`;
      const entries = diagnose(d, deck().ace);
      function show(rows) {
        notes.innerHTML = note(rows[0]);
        more.hidden = rows.length < 2;
        more.innerHTML = `<summary>其他可选操作 · ${rows.length - 1}</summary>${rows.slice(1).map(note).join('')}`;
      }
      show(entries);
      summonLine(d).then(route => {
        if (route && version === sequence && notes.isConnected) show([route, ...entries]);
      });
      $('#trSlot').onchange = e => { slot = +e.target.value; refresh(); };
      $('#trSwap').onchange = e => {
        if (!reserve.includes(e.target.value)) return;
        hand[slot] = e.target.value; locks[slot] = true; refresh();
      };
    }
    function render() {
      el.innerHTML = `<main class="tr-page">
        <header class="tr-head"><button id="trBack">← ${opt.back ? '返回' : '主菜单'}</button><h1>起手训练</h1>
          <select id="trDeck" aria-label="训练卡组">${list(index)}</select></header>
        <div class="tr-layout"><section class="tr-panel">
          <div class="tr-row"><h2>我的起手</h2><small id="trCount"></small>
            <button id="trUnlock">全部解锁</button><button id="trDraw">重抽未锁牌</button></div>
          <div id="trCards"></div>
          <p class="tr-caption">点牌锁定或解锁。指定换入后会自动锁定当前位置。</p>
          <div id="trPick" class="tr-data"></div><details id="trDetail"></details>
          <section class="tr-analysis" aria-label="这手怎么打"><div id="trNotes" aria-live="polite"></div>
            <details id="trMore"></details><small>按我方先攻空场推演，不考虑对手响应。</small></section>
          <div class="tr-match">
            <div class="tr-lineup"><label>对手<select id="trOpponent">${Object.entries(rivals).map(([k,v]) => option(k,v.name,opponent)).join('')}</select></label>
              <label>我方<select id="trOrder">${option(0,'先攻',first)}${option(1,'后攻',first)}</select></label>
              <label>电脑<select id="trAI">${option('hard','困难',hard ? 'hard':'normal')}${option('normal','普通',hard ? 'hard':'normal')}</select></label></div>
            <div class="tr-row"><button class="primary" id="trStart">用本手试打</button><small>本次训练 ${wins} 胜 / ${attempts} 局</small></div>
            <p class="tr-caption">保持这 5 张起手，不记录战绩或奖励。后攻时，对手行动与回合抽卡会影响手牌。</p>
          </div>
          <form id="trForm" class="tr-row"><label for="trSeed">牌序号</label><input id="trSeed" aria-label="牌序号" type="number" min="0" max="4294967295" required>
            <button>恢复自然起手</button></form>
          <div class="tr-find" ${deck().extra.length || deck().main.includes('tide_circle') ? '' : 'hidden'}>
            <button id="trFind">寻找展开起手</button><small id="trStatus" role="status"></small>
            <small>保留锁牌，在接下来的 ${SEARCH_LIMIT} 个牌序中寻找融合、仪式或两次行动内的同调和超量路线。</small>
          </div>
        </section>
        <aside class="tr-panel" id="trCompare"></aside></div></main>`;
      $('#trBack').onclick = back;
      $('#trDeck').onchange = e => { changeDeck(+e.target.value); render(); };
      $('#trCards').onclick = e => {
        const btn = e.target.closest('button[data-slot]');
        if (!btn) return;
        slot = +btn.dataset.slot; locks[slot] = !locks[slot]; refresh();
        $('#trCards button[data-slot="' + slot + '"]').focus({ preventScroll: true });
      };
      $('#trUnlock').onclick = () => { locks.fill(false); refresh(); };
      $('#trDraw').onclick = () => { draw(seed + 1); refresh(); };
      $('#trFind').onclick = async e => {
        const version = sequence, btn = e.currentTarget;
        btn.disabled = true;
        const found = await findOpening(deck(), seed, pins(), rivals[opponent]);
        if (!btn.isConnected || sequence !== version) return;
        btn.disabled = false;
        if (found) {
          draw(found.seed); refresh();
          $('#trStatus').textContent = `已找到 · ${found.type}`;
          $('#trCards').scrollIntoView({ block: 'nearest' });
        } else $('#trStatus').textContent = '暂未找到示例，试试解锁部分卡牌。';
      };
      $('#trForm').onsubmit = e => { e.preventDefault(); locks.fill(false); draw(+$('#trSeed').value); refresh(); };
      $('#trOpponent').onchange = e => { opponent = e.target.value; refresh(); };
      $('#trAI').onchange = e => { hard = e.target.value === 'hard'; };
      $('#trOrder').onchange = e => { first = +e.target.value; };
      $('#trStart').onclick = () => {
        const slots = hand.slice();
        ctx.start({ mine: deck(), myKey: choices[index].key, opp: rivals[opponent], oppKey: opponent, hard, first, seed,
          practice: true, setup: d => arrange(d.P(0), slots), back: render,
          settle({ win }) {
            attempts++; wins += +win;
            return `本次训练 ${wins} 胜 / ${attempts} 局。返回后可用相同起手与牌序重试。`;
          } });
      };
      refresh(); comparison(); root.scrollTo(0,0);
    }
    changeDeck(index); render();
  }

  const api = { odds, arrange, opening, diagnose, summonLine, findOpening, open };
  if (node) module.exports = api;
  else root.YGOTraining = api;
})(globalThis);
