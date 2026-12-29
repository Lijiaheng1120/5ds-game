(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const P = node ? require('./progress') : root.YGOProgress;
  const { CARDS, SKILLS } = node ? require('./cards') : root.YGOCards;
  const deck = (name, skill, counts, ...extra) => ({
    name, skill, ace: extra[0], extra,
    main: Object.entries(counts).flatMap(([id, n]) => Array(n).fill(id)),
  });
  const episodes = [
    {
      id: 'dock', code: '01', title: '停航通知', role: '修理师', route: '起点', lp: 6500,
      intro: '末班渡轮困在雾里。旧港的灯塔和电台同时断了电，只剩修理棚里一台用决斗盘充电的发电机。',
      line: '先来一局，把它摇醒。听见第三声响，就把手柄推到底！',
      outro: '电流表弹了一下。修理师递来两块保险丝，一块送去堤岸，一块留给电台。你要先去哪里？',
      objective: '赢下决斗', gems: 100, shards: 15,
      deck: deck('罗栓', 'gather_stars', {
        nitro_synchron: 3, junk_synchron: 2, quillbolt: 3, p7359741: 3, shield_warrior: 2,
        max_warrior: 2, rush_recklessly: 2, double_summon: 1, defense_draw: 2, p26533075: 1,
      }, 'p97204936', 'magical_android', 'turbo_warrior'),
    },
    {
      id: 'shore', code: '02A', title: '潮线校准', role: '测深员', route: '灯塔线', lp: 7400,
      intro: '灯塔的导线埋在堤岸下。海水每次退去，只有几秒钟能看清接头。测深员把潮汐表摊在决斗盘旁。',
      line: '用两只怪兽的星级对齐我们的节拍。合上开关的时机就交给我。',
      outro: '一束白光扫过海面，照出水下的旧航标。测深员圈出一座桥，那里有控制灯塔转向的齿轮。',
      objective: '至少同调召唤 1 次并获胜', goal: (st) => st.synchros.length >= 1, gems: 160, shards: 20,
      deck: deck('岑汐', 'gather_stars', {
        dark_resonator: 3, red_resonator: 3, p23771716: 3, p36119641: 2, p42071342: 2, p49003308: 2,
        double_summon: 2, mst: 2, p14087893: 1, p12607053: 2, sakuretsu: 1,
      }, 'p65749035', 'brionac', 'p68124775'),
    },
    {
      id: 'radio', code: '02B', title: '无人应答', role: '报务员', route: '电台线', lp: 7400,
      intro: '电台一片寂静。报务员把一段旧天线接上决斗盘，想用卡片发动时的脉冲向外海发信。',
      line: '我来听回声。你试着发动一张魔法或陷阱，别让信号淹没在浪声里。',
      outro: '扬声器传来渡轮的汽笛声。报务员在地图上点了点，桥上的转发器能把声音送得更远。',
      objective: '至少发动 1 次魔法或陷阱并获胜', goal: (st) => st.spells + st.traps >= 1, gems: 160, shards: 20,
      deck: deck('叶弦', 'security', {
        p1315120: 3, p293542: 3, p7359741: 3, p60410769: 2, p2460565: 2,
        p4178474: 2, p26533075: 2, scrap_iron: 1, mst: 2, fissure: 1, monster_reborn: 1,
      }, 'p98637386', 'catastor', 'p63364266', 'p97204936'),
    },
    {
      id: 'junction', code: '03', title: '起桥之夜', role: '值桥员', route: '汇合', lp: 8000,
      intro: '通往外港的桥卡在半空。控制室的表盘显示，桥轴需要一股足够强的瞬时电流才能转动。',
      line: '慢慢蓄电没有用。抓住一个空隙，把全部的力气用在同一个回合！',
      outro: '桥缓缓升起。现在可以把灯光转向航道，也可以把渡轮的频率送到整个海湾。修好的设备都能用。',
      objective: '单回合造成至少 2000 伤害并获胜', goal: (st) => st.best >= 2000, gems: 200, shards: 25,
      deck: deck('辛铆', 'gather_stars', {
        junk_synchron: 3, red_resonator: 2, p2460565: 3, p10375182: 3, max_warrior: 2, quillbolt: 2,
        p40619825: 3, monster_reborn: 1, mst: 2, sakuretsu: 2, defense_draw: 1,
      }, 'p2403771', 'p83810690', 'p97204936', 'goyo', 'p76774528'),
    },
    {
      id: 'beacon', code: '04A', title: '三次闪光', role: '守灯人', route: '灯塔结局', lp: 9500, hard: true,
      intro: '渡轮只认三次连续的闪光。守灯人取下熄灭的灯泡，把决斗盘接到透镜下的铜环上。',
      line: '一场胜利足够供电一晚。要是能连续送出三次同调信号，船长就能立刻看到我们。',
      outro: '透镜在雾里投出三道清晰的光。船首穿过桥洞，渡轮上的孩子们挥着手电，一遍遍模仿灯塔的节奏。',
      objective: '正常获胜，或累计同调召唤 3 次立即获胜', success: (d) => d.stats[0].synchros.length >= 3,
      gems: 300, shards: 40,
      deck: deck('简照', 'rose_bloom', {
        p2986553: 3, p26118970: 2, p19642774: 2, p12213463: 3, p83011278: 3, p11091375: 2,
        p14087893: 2, monster_reborn: 1, double_summon: 2, mst: 1, mirror_force: 1, p12607053: 2,
      }, 'p25862681', 'p4290468', 'p73580471', 'brionac', 'p68124775'),
    },
    {
      id: 'signal', code: '04B', title: '最后的频率', role: '引航员', route: '电台结局', lp: 8000, hard: true,
      intro: '发射塔的电池只够再撑十四个回合。引航员把航道坐标编成短码，按住了通话键。',
      line: '我们共用一块电池。轮到我时，时钟也不会停。赶在它耗尽前击败我！',
      outro: '短码传了出去。海湾深处响起一声长笛，接着是渔船、拖轮和整条岸线的应答。末班船回家了。',
      objective: '双方合计 14 回合内获胜，进入第 15 回合即败北', expired: (d) => d.turn > 14,
      gems: 300, shards: 40,
      deck: deck('温驰', 'gather_stars', {
        red_resonator: 3, dark_resonator: 2, chain_resonator: 2, red_sprinter: 3, mad_archfiend: 3, p293542: 2,
        p46130346: 2, mst: 2, p97169186: 1, monster_reborn: 1, p4178474: 2, sakuretsu: 1,
      }, 'exploder', 'p68124775', 'catastor', 'thought_ruler', 'p76774528'),
    },
  ];

  const find = (id) => episodes.find((e) => e.id === id);
  function lockedReason(id) {
    const c = P.get().campaign.cleared;
    if (id === 'dock') return '';
    if (!c.dock) return '先完成起点';
    if (id === 'shore' || id === 'radio') return '';
    if (!c.shore && !c.radio) return '先完成任一分支';
    if (id === 'junction') return '';
    if (!c.junction) return '先完成起桥之夜';
    if (id === 'beacon') return c.shore ? '' : '先完成潮线校准';
    if (id === 'signal') return c.radio ? '' : '先完成无人应答';
    return '未知章节';
  }
  const unlocked = (id) => !!find(id) && !lockedReason(id);
  function complete(id, result) {
    const e = find(id);
    if (!unlocked(id)) return '章节尚未开放';
    if (!result.win || e.expired?.(result.duel)) return '本次未通关，返回航线可再次挑战。';
    if (e.goal && !e.goal(result.stats)) return '决斗获胜，但未完成章节目标。通关还需要' + e.objective + '。';
    const s = P.get();
    if (s.campaign.cleared[id]) return '再次通关 · ' + e.title + '。首通奖励已领取。';
    const before = new Set(P.achievements().filter((a) => a.unlocked).map((a) => a.id));
    s.campaign.cleared[id] = true;
    s.gems += e.gems; s.career.shards += e.shards;
    P.save();
    const titles = P.achievements().filter((a) => a.unlocked && !before.has(a.id)).map((a) => a.name);
    return '首次通关 · 宝石 +' + e.gems + ' · 碎片 +' + e.shards + (titles.length ? ' · 解锁称号 ' + titles.join('、') : '');
  }
  function retry(ctx, oppKey, myKey) {
    const e = episodes.find((x) => 'campaign-' + x.id === oppKey);
    if (!e) return null;
    let message = '';
    return {
      mode: 'campaign', objective: e.title + ' · ' + e.objective,
      success: e.success, expired: e.expired,
      settle(result) { message = complete(e.id, result); return message; },
      back() { open(ctx, e.id, myKey); },
      finish() { open(ctx, e.id, myKey, message); },
    };
  }

  // 原创港口剪影。两道灯光对应码头分出的两条航线。
  const harbor = `<svg viewBox="0 0 510 156" aria-hidden="true">
    <circle cx="372" cy="67" r="49" fill="#3994bc" opacity=".19"/>
    <circle cx="372" cy="67" r="41" fill="#65dbf1" opacity=".45"/>
    <path d="M10 119h86V98h19V74h15v28h9V57h12v41h10V84h36v32h33V71h18v42h38v-15h47v33H10Z" fill="#142947"/>
    <path d="M0 124Q89 106 147 121T282 113L346 104L391 115L444 76L482 90L510 62V156H0Z" fill="#091427"/>
    <path d="M322 51L65 3L88 65Z M329 51L510 24V68Z" fill="#fce29a" opacity=".26"/>
    <path d="M312 115L319 56H335L341 115Z M311 45L327 33L343 45Z" fill="#b8dee7"/>
    <path d="M316 67H336L338 80H315Z M314 90H339L340 104H312Z" fill="#e97e55"/>
    <path d="M312 56H342 M327 41V24 M116 117L194 73L250 121" stroke="#081931" stroke-width="4" fill="none"/>
    <path d="M317 46H337V55H317Z" fill="#fff1a7"/>
    <path d="M90 134H380M196 141H324M288 148H349M411 137H489" stroke="#58aed7" stroke-width="2" opacity=".44"/>
    <path d="M311 126H341M320 131H332M300 137H347M314 144H339" stroke="#efc384" stroke-width="2"/>
  </svg>`;
  function open(ctx, selected, myKey, message = '') {
    const { root: el } = ctx, V = root.YGOView, decks = ctx.decks();
    const state = P.get().campaign, cleared = (e) => !!state.cleared[e.id];
    const e = find(selected || state.selected) || episodes[0];
    const deck = e.deck, ace = CARDS[deck.ace], ready = unlocked(e.id);
    const next = episodes.filter((x) => !cleared(x) && unlocked(x.id));
    const count = episodes.filter(cleared).length;
    el.innerHTML = `<main class="cr-page">${ctx.topBar('分支剧情')}
      <header class="voy-sky">${harbor}<div><small>雾港外传 · 双结局</small><h1>夜航线</h1>
        <span>已完成 ${count} / 6 章 · 找回末班渡轮</span></div></header>
      <div class="voy-board"><nav class="cr-panel voy-list" aria-label="选择章节">
        <h2>航行记录</h2>
        ${episodes.map((x) => `<button data-episode="${x.id}" aria-pressed="${x === e}">
          <b>${x.code}</b><span>${x.title}<small>${lockedReason(x.id) || x.route}</small></span>
          <em>${cleared(x) ? '✓' : unlocked(x.id) ? '→' : '未开'}</em></button>`).join('')}
        <p class="cr-note">任选分支前进。完成汇合后可随时回到另一条线，开启第二个结局。</p>
      </nav><section class="cr-panel voy-log" tabindex="-1">
        <div class="cr-heading"><small>${e.route} · ${e.code}</small><small>${cleared(e) ? '已通关' : ready ? '可挑战' : lockedReason(e.id)}</small></div>
        <h2>${e.title}</h2>
        ${message ? '<p class="cr-notice" role="status">' + V.esc(message) + '</p>' : ''}
        ${cleared(e) ? `<div class="voy-outro"><strong>${e.route.endsWith('结局') ? e.route : '航行后记'}</strong><p>${e.outro}</p>
          ${next.map((x) => `<button data-episode="${x.id}">前往 · ${x.title} →</button>`).join('') || '两条航线均已完成，称号「长夜领航员」已解锁。'}</div>` : ''}
        <p class="voy-intro">${ready ? e.intro : '请先完成前置章节，解锁这段航行记录。'}</p>
        <div class="cr-rival"><div><small>${e.role} · ${deck.name} / LP ${e.lp} / ${e.hard ? '困难' : '普通'}</small>
          ${ready ? '<blockquote>「' + e.line + '」</blockquote>' : ''}
          <p>王牌 · ${V.esc(ace.name)}<br>技能 · ${V.esc(SKILLS[deck.skill].name)}</p></div>${V.defHTML(ace, 'md')}</div>
        <div class="voy-goal"><small>通关目标</small><strong>${e.objective}</strong>
          <span>首通${cleared(e) ? '已领取' : '奖励'} · 宝石 +${e.gems} · 碎片 +${e.shards}</span></div>
        <div class="voy-action"><label>我的卡组<select id="voyDeck">${decks.map(({ key, deck }) => `<option value="${V.esc(key)}" ${key === myKey ? 'selected' : ''}>${V.esc(deck.name)}</option>`).join('')}</select></label>
          <button class="primary" id="voyStart" ${ready && decks.length ? '' : 'disabled'}>${!ready ? lockedReason(e.id) : cleared(e) ? '重温本章' : '开始决斗'} →</button></div>
      </section></div></main>`;
    ctx.bindTop();
    const choose = () => el.querySelector('#voyDeck').value;
    el.querySelectorAll('[data-episode]').forEach((b) => { b.onclick = () => {
      state.selected = b.dataset.episode; P.save();
      open(ctx, state.selected, choose());
      el.querySelector('.voy-log').focus();
    }; });
    el.querySelector('#voyStart').onclick = () => {
      const mine = decks.find((d) => d.key === choose()), oppKey = 'campaign-' + e.id;
      if (!mine || !unlocked(e.id)) return;
      ctx.start({ mine: mine.deck, myKey: mine.key, opp: deck, oppKey, hard: !!e.hard, first: 0, oppLP: e.lp,
        ...retry(ctx, oppKey, mine.key) });
    };
  }
  const api = { open, retry, episodes, unlocked, complete };
  if (node) module.exports = api; else root.YGOCampaign = api;
})(this);
