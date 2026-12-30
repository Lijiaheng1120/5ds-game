(function (root) {
  'use strict';
  const J = YGOJourney, P = YGOProgress, V = YGOView, { CARDS, PLAYER_DECKS } = YGOCards;
  const { esc } = V;
  const variants = DeckVariants, advanced = YGOAdvanced.decks;
  const option = (key, label, current) => `<option value="${esc(key)}" ${current === key ? 'selected' : ''}>${esc(label)}</option>`;
  const card = id => V.defHTML(CARDS[id], 'md');
  const rank = s => J.divisions[J.division(s)];
  const pad = n => String(n).padStart(2, '0');
  const tabs = { map: '世界地图', advanced: '进阶召唤', expedition: '五站远征', boss: '周首领', league: '单机联赛', career: '生涯目标', mastery: '卡组熟练度' };
  const positions = [[15, 48], [49, 21], [49, 68], [85, 48]];
  // 每区的天际线和地标共享海岸背景，节点与路线独立于场景。
  function skyCampus(glow) {
    const island = (x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale})">
      <path fill="#0e2037" d="M-117 0H122L92 23 79 21 62 60 44 48 26 74 21 63 -8 102 -19 68 -37 77 -51 45 -70 48 -77 30 -95 29Z"/>
      <path fill="#214361" d="M-114 3L-71 25 -52 21 -37 63 -29 20 6 22 -9 73 25 23 41 13 61 47 77 13 93 17 115 1Z"/>
      <path fill="#081b37" d="M-105 0v-18h18v-19l9-21 9 21v16h15v-34l8-14 8 14v25h12v-41l10-12v-11L0-124 16-94v11l10 12v41h19v-14l11-21 11 21v20h12v-10h16v34Z"/>
      <path stroke="${glow}" stroke-width="4" d="M-115 0h236M0-123v-24m-10 59h20m-30 21h40M-33-17H38M-77-37v15m131-14v15"/>
      <circle cy="-46" r="10" stroke="${glow}" stroke-width="4" fill="none"/>
      <path stroke="#99ffef" stroke-width="4" opacity=".58" d="M-75 1v104m7-100v183m134-162v93m7-106v63M4 94v66"/>
    </g>`;
    return island(208, 148, .83) + island(656, 214, 1.13) + island(355, 52, .23);
  }
  function orbitalCity(glow) {
    return `<g fill="#0b112c">
      <path d="M101 322l5-158 17-30 8-55 8 55 17 30 5 158ZM182 331l17-102 17-12 16-47 11 50 37 35 8 76ZM566 330l48-167 16 43 19-76 16-98 16 98 35 86 15-73 51 187Z"/>
      <path d="M624 318l31-140 10-146 11 147 34 137ZM96 176l34-22 31 22m-30-97v-24" stroke="${glow}" stroke-width="3"/>
      <path d="M19 316Q75 230 270 222T840 39" stroke="#111938" fill="none" stroke-width="12"/>
      <path d="M19 316Q75 230 270 222T840 39" stroke="#a3e3ff" fill="none" stroke-width="3" stroke-dasharray="28 6"/>
      <g transform="rotate(-13 663 98)" fill="none" stroke="${glow}">
        <ellipse cx="663" cy="98" rx="148" ry="22" stroke-width="6"/>
        <ellipse cx="663" cy="98" rx="165" ry="30" opacity=".75" stroke-width="2"/>
        <ellipse cx="659" cy="121" rx="88" ry="15" stroke-width="3"/>
        <circle cx="523" cy="104" r="6" fill="white"/>
      </g>
    </g>`;
  }
  function coast(zone, compact = false) {
    const [sky, light, ocean, glow] = [
      ['#242155','#f48368','#432d58','#ffdd95'], ['#0f395d','#41c1bf','#074364','#b0ffe3'],
      ['#151332','#5646a9','#172048','#e8c8ff']][zone];
    const rand = YGOEngine.rng(1038 + zone);
    const buildings = Array.from({length: 48}, (_, i) => {
      const x = i * 18 - 8, h = Math.round((20 + rand() * 120) * (zone === 2 ? 1.2 : .72));
      const windows = Array.from({ length: Math.floor(h / 13) }, (_, k) =>
        `<path stroke="${glow}" opacity="${rand() > .55 ? '.65' : '.14'}" d="M4 ${k * 12 + 5}h4m4 0h4"/>`).join('');
      return `<g transform="translate(${x} ${269 - h})"><path fill="${i % 2 ? '#122844' : '#1a2e51'}" d="M0 0h22v${h}H0Z"/>
        <path d="M4 0v-6h7v6m4 0v-16" stroke="#193052" fill="#193052"/>${windows}</g>`;
    }).join('');
    const water = Array.from({length: 87}, () => `<path d="M${Math.floor(rand()*820)} ${Math.floor(274+rand()*155)}h${Math.floor(5+rand()*58)}" opacity="${(rand()*.43).toFixed(2)}"/>`).join('');
    return `<svg class="jr-coast" aria-hidden="true" viewBox="0 0 840 440" preserveAspectRatio="${compact ? 'xMidYMid slice' : 'none'}">
      <defs>
        <linearGradient id="jr-sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".58" stop-color="${light}"/><stop offset=".61" stop-color="${ocean}"/><stop offset="1" stop-color="#091629"/></linearGradient>
        <radialGradient id="jr-sun"><stop stop-color="${glow}" stop-opacity=".7"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient>
      </defs>
      <path fill="url(#jr-sky)" d="M0 0h840v440H0z"/>
      ${zone === 2 ? Array.from({length: 62}, () => `<circle cx="${Math.round(rand()*840)}" cy="${Math.round(rand()*132)}" r="${rand()+.4}" fill="#f5f2ff"/>`).join('') : ''}
      <circle cx="597" cy="145" r="228" fill="url(#jr-sun)"/><circle cx="597" cy="145" r="70" fill="${glow}"/>
      <path d="M511 175h180m-159 15h139M326 113h224m-186-5h107m112 27h244" stroke="${light}" stroke-width="3" opacity=".65"/>
      <path d="M0 113 94 141 169 115 267 180 353 156 474 209 618 181 714 147 766 166 840 71V270H0Z" fill="${sky}" opacity=".6"/>
      <g opacity=".84">${buildings}</g>
      <g stroke="${glow}" stroke-width="2">${water}</g>
      <path d="M0 238Q132 236 224 260T470 260 670 204L840 112" stroke="#0b1631" stroke-width="15" fill="none"/>
      <path d="M0 232Q132 230 224 254T470 254 670 198L840 106" stroke="${glow}" opacity=".85" stroke-width="2" fill="none"/>
      <path d="M52 236v81m94-66v70m87-57v36m177-31v18m223-66v72m135-140v128" stroke="#0b1631" stroke-width="12"/>
      <path d="M0 306 102 282 239 341 368 355 374 378H169L103 405H0ZM840 267 763 289 682 338 570 365 563 379H769L840 420Z" fill="#0a142b"/>
      ${zone === 1 ? skyCampus(glow) : zone === 2 ? orbitalCity(glow) : `<g fill="#09122a" stroke="#0a152a">
        <path d="M172 318l11-161h24l14 161ZM173 155v-10h43v10zm7-39 15-14 16 14v26h-31z"/>
        <path d="M195 114v-37m-9 20h18" stroke-width="3"/><path d="M181 121h27v18h-27z" fill="${glow}"/>
        <path d="M210 122 560 65 485 150 210 139Z" fill="${glow}" stroke="none" opacity=".18"/>
        <path d="M640 318l14-189 25-43 24 43 9 190ZM657 130h36v-7h-36Z"/>
        <path d="M678 112V39m-8 38h16m-28 87h42m-44 16h43" stroke-width="3"/>
      </g>
      <path d="M668 125h22m-23 9h24m-16-90h6M185 197h21m-21 6h21" stroke="${glow}" stroke-width="3"/>
      <path d="M701 84q9-9 20 0 11-8 19-3m-463 4q7-6 16 0 8-5 12-3" fill="none" stroke="#141933" stroke-width="2"/>`}
      <path d="M35 440 367 316 489 316 804 440Z" fill="#0a1429"/>
      <path d="M142 440 379 316M479 316 697 440" stroke="${light}" fill="none" stroke-width="3"/>
      <path d="M423 440 430 316" stroke="${glow}" stroke-width="3" stroke-dasharray="20 16"/>
    </svg>`;
  }
  function banner(s) {
    const { next, won, stars } = J.summary(s), zone = Math.floor(next / 4);
    const pending = J.goalsFor(s).filter(t => t.done && !t.paid).length;
    return `<section class="jr-banner">
      <button id="mWorld">${coast(zone, true)}<span><small>世界地图　 /　${J.districts[zone]}</small>
        <strong>${won ? won === 12 ? '重返赛场' : '继续旅程' : '开启决斗之旅'}　→</strong>
        <span>${J.stages[next].name}　·　${won}/12 关　·　★ ${stars}/36</span></span></button>
      <button id="mJourney"><small>单机联赛　 /　${rank(s)}</small><strong>生涯目标　↗</strong>
        <span>${pending ? pending + ' 项奖励待领取' : '查看里程碑与卡组熟练度'}</span></button>
    </section>`;
  }
  root.YGOJourneyUI = { banner, open };
  function open(ctx, start = 'map') {
    const el = ctx.root, s = P.get(), j = s.journey, decks = ctx.decks();
    const $ = q => el.querySelector(q);
    const bind = (q, fn) => el.querySelectorAll(q).forEach(b => { b.onclick = () => fn(b.dataset); });
    let tab = Object.hasOwn(tabs, start) ? start : 'map', stage = J.summary(s).next;
    let advancedKey = 'tideRitual', elite = false, notice = '', hard = false;
    let myKey = P.storage.getItem('ygo-journey-deck') || P.storage.getItem('ygo-mine');
    if (!decks.some(d => d.key === myKey)) myKey = 'yusei';
    let version = P.storage.getItem('ygo-journey-version');
    if (!variants.keys.includes(version)) version = 'standard';
    let seed = Date.now() >>> 0;
    const mine = () => J.known(myKey) ? J.deck(myKey, version) : decks.find(x => x.key === myKey)?.deck;
    const select = () => `<div class="jr-options"><label>我的卡组<select id="jrDeck">${decks.map(({ key, deck }) => option(key, deck.name, myKey)).join('')}</select></label>
      ${Object.hasOwn(PLAYER_DECKS, myKey) ? `<label>构筑<select id="jrBuild">${variants.keys.map(k => option(k, variants.labels[k], version)).join('')}</select></label>` : ''}</div>`;
    const save = msg => { P.save(); notice = msg || ''; render(); };
    function play(config) {
      const firstAttempt = config.mode === 'map' && !J.clear(s, stage);
      const back = () => { notice = ''; render(); };
      ctx.start({ mine: mine(), myKey, ...config, back,
        finish(result) {
          notice = result.win ? '挑战成功' : '挑战失败，可以再次尝试。';
          if (result.win && firstAttempt && J.clear(s, stage)) stage = J.summary(s).next;
          if (config.mode === 'expedition' && !j.run) seed = Date.now() >>> 0;
          if (config.practice) notice = result.win ? '练习完成，试试正式对局。' : '重新练习可恢复固定起手。';
          render();
        } });
    }
    function rival(config) {
      const { opp, oppLP, hard: difficult, riding } = config;
      return `<div class="jr-rival"><div><small>${difficult ? '困难' : '普通'} AI · ${riding ? '骑乘' : '标准'}决斗</small>
        <h3>${esc(variants.displayName(opp.name, opp.variant))}</h3>
        <div>${oppLP} LP</div><p>王牌　${esc(CARDS[opp.ace].name)}</p></div>${card(opp.ace)}</div>`;
    }
    function render() {
      const content = { map, advanced: summon, expedition, boss, league, career, mastery };
      el.innerHTML = `<main class="journey">${ctx.topBar('决斗之旅')}
        <nav aria-label="旅程">${Object.entries(tabs).map(([k, label]) => `<button data-page="${k}" aria-pressed="${k === tab}">${label}</button>`).join('')}</nav>
        <div role="status" class="jr-notice">${esc(notice)}</div><div id="jrContent"></div></main>`;
      ctx.bindTop();
      bind('[data-page]', d => { tab = d.page; notice = ''; render(); });
      content[tab]();
      if ($('#jrDeck')) $('#jrDeck').onchange = e => { myKey = e.target.value; P.storage.setItem('ygo-journey-deck', myKey); render(); };
      if ($('#jrBuild')) $('#jrBuild').onchange = e => { version = e.target.value; P.storage.setItem('ygo-journey-version', version); render(); };
    }

    function map() {
      const t = J.stages[stage], zone = Math.floor(stage / 4), f = j.flags[stage];
      const ready = J.unlocked(s, stage), rematch = J.eliteReady(s, stage);
      const config = J.mapMatch(s, stage, elite), totals = J.summary(s);
      const reason = !stage || stage % 4 ? (stage % 4 === 3 ? '先完成本区任意一条支线' : '先完成本区第一站') : '先完成上一个赛区的决赛';
      const dots = J.stages.slice(zone * 4, zone * 4 + 4).map((a, i) => {
        const id = a.id, n = J.countStars(j.flags[id]), on = J.unlocked(s, id);
        return `<button class="jr-stop ${on ? n ? 'won' : 'ready' : 'locked'}" data-stop="${id}"
          style="left:${positions[i][0]}%;top:${positions[i][1]}%" aria-pressed="${id === stage}">
          <i>${on ? pad(id + 1) : '◇'}</i><strong>${a.name}</strong>
          <small>${on ? '★'.repeat(n) + '☆'.repeat(3 - n) + (j.flags[id] & 8 ? ' ◆' : '') : '未解锁'}</small></button>`;
      }).join('');
      const stars = [ '赢下决斗', ...t.goals.map(g => J.goals[g][0]) ];
      const zoneStars = i => j.flags.slice(4*i,4*i+4).reduce((n, v) => n + J.countStars(v), 0);
      $('#jrContent').innerHTML = `<div class="jr-grid"><section>
        <header class="jr-title"><div><small>世界地图　/　${pad(zone + 1)}</small><h1>${J.districts[zone]}</h1></div>
        <b>★ ${totals.stars} / 36　◆ ${totals.elite} / 12</b></header>
        <div class="jr-areas">${J.districts.map((x,i) => `<button data-area="${i}" aria-pressed="${zone === i}">${x} <small>${zoneStars(i)} / 12</small></button>`).join('')}</div>
        <div class="jr-chart">${coast(zone)}
          <svg aria-hidden="true" class="jr-trail" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="M15 48Q28 21 49 21T85 48Q68 69 49 68T15 48Z"/>
          </svg>${dots}</div>
        <div class="jr-explain"><p>赢下任意一条支线即可挑战本区决赛。首通获得 80 宝石，每颗新星获得 10 碎片，目标可分局完成。</p>
        <button id="jrNext">定位下一站 →</button></div>
        ${totals.won === 12 ? '<p class="jr-end">全部航线已打通。渡轮驶回落日港，沿途的灯塔都换上了你的旗帜。重返各站，收集精英印章。</p>' : ''}
        </section><section class="jr-box jr-stage" tabindex="-1">
        <small>第 ${pad(stage + 1)} 站 · ${f & 1 ? '已通过' : ready ? '可挑战' : '未解锁'}</small>
        <h2>${t.name}</h2><p>${t.story}</p>
        ${ready ? rival(config) : `<div class="jr-lock">${reason}</div>`}
        <ul>${stars.map((label,i) => `<li class="${f & (1 << i) ? 'jr-achieved' : ''}">${f & (1 << i) ? '★' : '☆'}　${label}</li>`).join('')}</ul>
        ${rematch ? `<label class="jr-elite"><input type="checkbox" id="jrElite" ${elite ? 'checked' : ''}> 精英重赛 · +3000 LP · ${f & 8 ? '已获印章' : '首次奖励 150 宝石'}</label>`
          : ready ? '<small>通过本关和本区决赛后开放精英重赛</small>' : ''}
        ${ready ? select() + `<button class="jr-go" id="jrStart">${elite ? '精英重赛' : f ? '重新挑战' : '开始挑战'} →</button>` : ''}
        </section></div>`;
      function move(i, focus = false) {
        stage = i; elite = false; notice = ''; render();
        if (focus && innerWidth < 800) $('.jr-stage').focus();
      }
      bind('[data-area]', d => move(+d.area * 4));
      bind('[data-stop]', d => move(+d.stop, true));
      $('#jrNext').onclick = () => move(totals.next, true);
      if (rematch) $('#jrElite').onchange = e => { elite = e.target.checked; render(); };
      if (ready) $('#jrStart').onclick = () => play(config);
    }
    function summon() {
      const ritual = advancedKey === 'tideRitual', d = advanced[advancedKey];
      const cards = ritual ? ['tide_archon', 'tide_circle', 'tide_crown', 'tide_pearl', 'tide_oracle']
        : ['star_frame', 'star_relay', 'star_path', 'max_warrior', 'mirror_force'];
      const goal = ritual ? '发动「潮汐之仪」，解放合计 8 星的素材，仪式召唤潮汐领主。'
        : '通常召唤星轨架桥机，特召中继机，点击「超量召唤」叠放两只 4 星怪兽。';
      const oppKey = ritual ? 'starXyz' : 'tideRitual';
      $('#jrContent').innerHTML = `<div class="jr-grid"><section class="jr-box">
        <div class="jr-areas">${Object.entries(advanced).map(([k,d]) => `<button data-lesson="${k}" aria-pressed="${advancedKey === k}">${esc(d.name)}</button>`).join('')}</div>
        <h1>${d.name}</h1><p>${esc(d.plan)}</p>
        <div class="jr-hand">${cards.map(id => `<div>${card(id)}<small>${esc(CARDS[id].name)}</small></div>`).join('')}</div>
        <p>${goal}固定起手只用于练习，完成目标后立即结束。正式对战会重新洗牌，计入生涯。</p>
        <button class="jr-go" id="jrLesson">固定起手练习 →</button></section>
        <section class="jr-box"><small>进阶召唤　 /　实战</small><h2>${d.name}对阵${advanced[oppKey].name}</h2>
        ${rival({ opp: advanced[oppKey], oppLP: 8000, hard })}<label class="jr-elite"><input id="jrHard" type="checkbox" ${hard ? 'checked' : ''}> 困难 AI</label>
        <button class="jr-go" id="jrStart">正式对战 →</button>
        <button class="jr-sub" id="jrEdit">复制到组卡器</button><button class="jr-sub" id="jrTrain">起手训练</button>
        <p>在自由对战的「进阶召唤」分类里，可把这两套牌分别选为我方或对手。</p></section></div>`;
      bind('[data-lesson]', x => { advancedKey = x.lesson; notice = ''; render(); });
      $('#jrHard').onchange = e => { hard = e.target.checked; render(); };
      const config = { mine: d, myKey: advancedKey, opp: advanced[oppKey], oppKey, first: 0, mode: 'advanced', hard };
      $('#jrStart').onclick = () => play(config);
      $('#jrEdit').onclick = () => ctx.edit(d, render);
      $('#jrTrain').onclick = () => YGOTraining.open(ctx, { deck: d, key: advancedKey, back: render });
      $('#jrLesson').onclick = () => play({ ...config, practice: true, title: '固定起手', objective: goal,
        shuffle: false, success: d => (ritual ? d.stats[0].rituals : d.stats[0].xyzs).length > 0,
        expired: d => d.turn > 1, setup: YGOTutorial.setup({ label: '召唤练习', players: [{ hand: cards }, {}] }) });
    }
    function expedition() {
      const run = j.run, next = J.runMatch(s);
      const name = run ? J.deck(run.key).name : '选择出发卡组';
      const gauge = `<div class="jr-route">${J.route.map((_,i) =>
        `<b class="${run && run.wins === i ? 'here' : run && run.wins > i ? 'past' : ''}">${run && run.wins > i ? '✓' : pad(i+1)}</b>`).join('')}</div>`;
      let main = '';
      if (!run) {
        main = `<div class="jr-choices">${J.starters(seed).map(k => {
          const d = J.deck(k);
          return `<button data-starter="${k}">${card(d.ace)}<strong>${esc(d.name)}</strong>
            <small>主卡 ${d.main.length} · 额外 ${d.extra.length}</small></button>`;
        }).join('')}</div><button id="jrRefresh" class="jr-sub">换一批卡组</button>`;
      } else if (!next) {
        main = `<h3>第 ${run.wins} 站通过，选择一个补给</h3><div class="jr-supply">
          ${J.offers(run).map(k => k === 'repair'
            ? `<button data-supply="repair"><strong>维修　+${Math.min(3000,8000-run.hp)} LP</strong><small>保持现有卡组</small></button>`
            : `<button data-supply="${k}"><strong>＋ ${esc(CARDS[k].name)}</strong><small>${esc(CARDS[k].text)}</small></button>`).join('')}</div>`;
      } else {
        main = `${rival(next)}<p>第 ${run.wins+1} 站　·　${next.first ? '对手先攻' : '我方先攻'}</p>
          <button class="jr-go" id="jrStart">进入第 ${run.wins+1} 站 →</button>`;
      }
      $('#jrContent').innerHTML = `<div class="jr-grid"><section class="jr-box"><small>五站远征　/　个人最佳 ${P.stat('expeditionBest')} 站</small>
        <h1>${name}</h1>${gauge}${main}</section><section class="jr-box">
        <small>${run ? '剩余生命值' : '出发时生命值'}</small><h2>${run ? run.hp : 8000} LP</h2>
        <progress value="${run ? run.hp : 8000}" max="8000"></progress>
        <p>每站结束保留剩余 LP 并自动恢复 1000 点，上限为 8000。可额外恢复 3000 点，或把一张补给卡加入本次远征的主卡组。</p>
        <p>每场结束后保存。中途退出可按原牌序重开本场。战败即结束，通过第五站额外获得 240 宝石和 60 碎片。</p>
        ${run ? `<h3>已选补给</h3><p>${run.picks.map(k => k === 'repair' ? '维修' : esc(CARDS[k].name)).join('　·　') || '尚未选择'}</p>
          <details><summary>查看牌表 · ${J.runDeck(run).main.length} 张主卡</summary><p>${J.runDeck(run).main.map(k => esc(CARDS[k].name)).join('、')}</p></details>
          <button class="jr-sub" id="jrDrop">结束本次远征</button>` : ''}</section></div>`;
      bind('[data-starter]', d => { if (J.begin(s, seed, d.starter)) save(); });
      bind('[data-supply]', d => { if (J.pick(s, d.supply)) save('补给已加入，下一站已开放。'); });
      if (next) $('#jrStart').onclick = () => play({ ...next, custom: false });
      if (!run) $('#jrRefresh').onclick = () => { seed = (seed + 1) >>> 0; render(); };
      else $('#jrDrop').onclick = () => {
        if (confirm('结束本次远征并放弃剩余补给？已结算的奖励保留。')) {
          j.run = null; seed = Date.now() >>> 0; save();
        }
      };
    }

    function duelPage(config, body) {
      $('#jrContent').innerHTML = `<div class="jr-grid"><section class="jr-box">${body}</section>
        <section class="jr-box"><small>下一场对手</small>${rival(config)}${select()}
        <button class="jr-go" id="jrStart">开始挑战 →</button></section></div>`;
      $('#jrStart').onclick = () => {
        if (config.mode === 'boss' && config.ticket.week !== J.week()) {
          notice = '已进入新的一周，对手已刷新。'; render(); return;
        }
        play(config);
      };
    }
    function boss() {
      const config = J.boss(s);
      duelPage(config, `<small>每周一 0 点轮换　 /　相同构筑可复现牌序</small><h1>周首领</h1>
        <div class="jr-figures"><div>对手 LP<b>16,000</b></div><div>回合限制<b>16</b></div><div>累计击破<b>${P.stat('bossWins')}</b></div></div>
        <h3>${config.cleared ? '本周已击破' : '首次击破奖励'}</h3>
        <p>每周首次击破可额外获得 300 宝石与 60 碎片。由我方先攻，双方合计 16 回合内获胜。对手采用竞技版和困难 AI，可反复更换卡组尝试。</p>
        <details open><summary>首领打法</summary><p>${esc(config.opp.plan || config.opp.note || '留好反制手段，先处理王牌。')}</p></details>`);
    }
    function league() {
      const i = J.division(s), config = J.league(s), max = J.threshold[i + 1];
      duelPage(config, `<small>单机联赛　 /　${config.first ? '对手先攻' : '我方先攻'}</small><h1>${rank(s)} · ${j.points} 分</h1>
        <div class="jr-route">${J.divisions.map((x,k) => `<b class="${k === i ? 'here' : k < i ? 'past' : ''}">${x}</b>`).join('')}</div>
        <div class="jr-figures"><div>局数<b>${j.played}</b></div><div>胜场<b>${j.victories}</b></div>
          <div>${max ? '距下一段' : '当前段位'}<b>${max ? (max-j.points) + ' 分' : '最高'}</b></div></div>
        <p>胜利加 2 分，失败减 1 分，保留当前段位。每场轮换先后攻。进入白银后挑战困难 AI，白金起对手改用竞技构筑。</p>
        <p>${max ? `晋级奖励　${(i+1)*100} 宝石与 ${(i+1)*15} 碎片` : '已获得「天穹王者」称号，可在生涯与合成中佩戴。'}</p>`);
    }
    function career() {
      const tasks = J.goalsFor(s), count = tasks.filter(t => t.done).length;
      $('#jrContent').innerHTML = `<header class="jr-title"><div><small>决斗者档案　 /　Lv. ${P.profile().level} ${esc(P.profile().title)}</small>
        <h1>生涯目标</h1></div><b>${count} / ${tasks.length} 项</b></header>
        <progress max="${tasks.length}" value="${count}"></progress>
        <p>目标可以按任意顺序完成。每项可领取 100 宝石与 20 碎片。</p>
        <div class="jr-missions">${tasks.map((t,i) => `<article class="jr-box"><small>${pad(i+1)}　/　${t.count} · ${t.goal}</small><h3>${t.name}</h3>
          <p>${t.desc}</p><button ${t.done ? `data-loot="${i}" class="jr-go"` : `data-go="${i}" class="jr-sub"`} ${t.paid ? 'disabled' : ''}>${t.paid ? '已领取' : t.done ? '领取奖励' : '前往' + tabs[t.link] + ' →'}</button></article>`).join('')}</div>
        <button id="jrDaily" class="jr-sub">查看每日挑战、合成与称号 →</button>`;
      bind('[data-loot]', d => save(J.claim(s, +d.loot)));
      bind('[data-go]', d => {
        const i = +d.go;
        tab = tasks[i].link;
        if (tab === 'map') {
          stage = i === 3 && J.clear(s, 3) ? 0 : J.summary(s).next;
          elite = i === 3 && J.eliteReady(s, stage);
        }
        if (tab === 'advanced' && s.stats.rituals) advancedKey = 'starXyz';
        notice = ''; render();
      });
      $('#jrDaily').onclick = () => YGOCareer.open(ctx);
    }
    function mastery() {
      const keys = Object.keys({ ...PLAYER_DECKS, ...advanced });
      const rows = keys.map(k => {
        const v = j.mastery[k] || { games: 0, wins: 0, aces: 0, paid: 0 };
        const n = J.masteryLevel(v);
        return { k, v, n, claimable: v.paid < n };
      }).sort((a,b) => Number(b.claimable) - Number(a.claimable) || b.v.games - a.v.games);
      $('#jrContent').innerHTML = `<header class="jr-title"><div><small>熟练度　 /　${rows.filter(x => x.n).length} 套已使用</small>
        <h1>卡组熟练度</h1></div><b>精通 ${rows.filter(x => x.n === 3).length} / ${keys.length}</b></header>
        <p>完成一局、获得 3 胜、获得 10 胜各解锁一档奖励。三个构筑共享熟练度。从 v3.0 开始统计正式单机对局，自组、远征与练习不计入。</p>
        <div class="jr-grades">${rows.map(({k,v,n,claimable}) => `<article class="jr-box"><div><small>${['未使用','入门','熟练','精通'][n]} · ${v.wins} 胜 / ${v.games} 局</small>
          <h3>${esc(J.deck(k).name)}</h3><small>王牌登场 ${v.aces} 局</small></div>
          <button ${claimable ? `data-grade="${k}" class="jr-go"` : `data-use="${k}" class="jr-sub"`}>${claimable ? '领取' : '出战'}</button></article>`).join('')}</div>`;
      bind('[data-grade]', d => save(J.claimMastery(s, d.grade)));
      bind('[data-use]', d => { myKey = d.use; tab = 'league'; notice = ''; render(); window.scrollTo(0,0); });
    }
    render();
  }
})(globalThis);
