(function (root) {
  'use strict';
  // 进度：宝石、卡牌收藏、任务、剧情。存 localStorage（Node 测试里用内存）。
  const Cards = (typeof module !== 'undefined' && module.exports) ? require('./cards.js') : root.YGOCards;
  const { CARDS, DECKS, isExtra } = Cards;
  const Journey = (typeof module !== 'undefined' && module.exports) ? require('./journey') : root.YGOJourney;
  const KEY = 'ygo-progress-v1';
  // 浏览器可禁用存储，甚至读取 localStorage 属性本身也会抛出异常。
  const memory = new Map();
  let persistent;
  try { persistent = typeof localStorage !== 'undefined' ? localStorage : null; } catch (_) { persistent = null; }
  const store = {
    get temporary() { return !persistent || memory.size > 0; },
    getItem(k) {
      if (memory.has(k)) return memory.get(k);
      try { return persistent ? persistent.getItem(k) : null; } catch (_) { return null; }
    },
    setItem(k, v) {
      if (persistent) {
        try { persistent.setItem(k, v); memory.delete(k); return true; } catch (_) { /* 写入失败时本页仍可使用 */ }
      }
      memory.set(k, v);
      return false;
    },
    // 恢复备份时只改动需要替换的键。先缩减再增大，避免同时占用两份进度的配额。
    restore(entries) {
      if (!persistent) throw new Error('浏览器存储不可用，请在允许存储的设备上恢复');
      const changed = [];
      const write = (key, value) => value == null ? persistent.removeItem(key) : persistent.setItem(key, value);
      const edits = entries.map(([key, value]) => {
        const old = persistent.getItem(key);
        return { key, value, old, delta: (value?.length || 0) - (old?.length || 0) };
      }).sort((a, b) => a.delta - b.delta);
      try {
        for (const edit of edits) {
          if (edit.old === edit.value) continue;
          write(edit.key, edit.value);
          changed.push(edit);
        }
        for (const e of edits) memory.delete(e.key);
      } catch (_) {
        let recovered = true;
        for (const edit of changed.reverse()) {
          try { write(edit.key, edit.old); } catch (_) {
            if (!memory.has(edit.key)) memory.set(edit.key, edit.old);
            recovered = false;
          }
        }
        const error = new Error(recovered ? '存储空间不足或写入被拒绝。已撤销操作，原存档保留。'
          : '恢复失败，部分原进度只能保留在本页。请下载备份并检查浏览器存储。');
        error.memoryOnly = !recovered;
        throw error;
      }
    },
    removeItem(k) {
      memory.delete(k);
      try { if (persistent) persistent.removeItem(k); } catch (_) { memory.set(k, null); }
    },
  };

  // ---------- 剧情 ----------
  // 台词为本作原创改写，情节顺序参考《游戏王 5D's》动画前两季。
  const STORY = [
    { id: 'ch1', title: '第一章 · 卫星区的逃亡者', opp: 'trudge', oppLP: 8000, bg: '#1d2b44',
      intro: [
        { who: '旁白', text: '新童实野市与卫星区之间只有一条管道相连。不动游星骑着自己组装的 D-轮，冲过了管道的尽头。' },
        { who: '牛尾哲', text: '站住！擅自离开卫星区的家伙，我治安维持局的牛尾哲要亲手逮捕你！' },
        { who: '不动游星', text: '我要找回被夺走的东西。想拦住我，就用决斗说话。' },
        { who: '牛尾哲', text: '哼，卫星区的垃圾。让你见识一下御用卫士的厉害！速度世界，启动！' },
      ],
      outro: [
        { who: '牛尾哲', text: '可恶……一个卫星区来的家伙，怎么会有这种实力……' },
        { who: '不动游星', text: '卡组里的每一张卡，都是伙伴们托付给我的。我不会输。' },
      ],
      reward: { gems: 200, cards: ['p60410769', 'p50732780'] } },
    { id: 'ch2', title: '第二章 · 黑羽的义贼', opp: 'crow', oppLP: 8000, bg: '#14141f',
      // 初遇也能用疾风、伐他与黑旋风展开。只保留三只额外怪兽，泛用魔法换成单体应对。
      deck: { ...DECKS.crow, skill: 'gather_stars',
        main: DECKS.crow.main.map((id) => ({ p12580477: 'mst', p55144522: 'p14087893' })[id] || id)
          .concat('p22835145', 'p58131925', 'p58820853', 'p29401950', 'p12607053'),
        plan: '用黑旋风检索同伴，保留疾风削弱对手，再同调装甲之翼。',
        extra: ['p76913983', 'p69031175', 'p9012916'] },
      intro: [
        { who: '旁白', text: '回到卫星区的游星，遇见了昔日的伙伴克罗。克罗靠偷回治安局没收的卡，分给孩子们。' },
        { who: '克罗·霍根', text: '游星！好久不见。听说你去了新童实野市？让我看看你变强了多少！' },
        { who: '不动游星', text: '克罗……好，来吧。' },
        { who: '克罗·霍根', text: '我的黑羽会乘风而起，一口气连成同调！' },
      ],
      outro: [
        { who: '克罗·霍根', text: '哈哈，输了输了！你还是老样子，关键时刻总能找到出路。' },
        { who: '克罗·霍根', text: '拿着吧，这几张卡你更用得上。' },
      ],
      reward: { gems: 250, pack: 1 } },
    { id: 'ch3', title: '第三章 · 黑蔷薇的魔女', opp: 'aki', oppLP: 8000, bg: '#2a0f1f',
      intro: [
        { who: '旁白', text: '命运杯开幕。游星的第二回合对手，是被称为「黑蔷薇魔女」的十六夜秋。' },
        { who: '十六夜秋', text: '离我远一点。我的力量会伤害所有人……包括你。' },
        { who: '不动游星', text: '你手臂上的印记和我一样在发光。我想知道答案，所以我不会逃。' },
        { who: '十六夜秋', text: '那就被荆棘吞没吧！' },
      ],
      outro: [
        { who: '十六夜秋', text: '为什么……你明明可以恨我。' },
        { who: '不动游星', text: '决斗不是伤害别人的东西。你的卡也在等你重新相信它们。' },
      ],
      reward: { gems: 300, pack: 1 } },
    { id: 'ch4', title: '第四章 · 王者杰克·阿特拉斯', opp: 'jack', oppLP: 8000, bg: '#2b0d08',
      intro: [
        { who: '旁白', text: '命运杯决赛。王座上的决斗王杰克·阿特拉斯，曾是游星在卫星区的伙伴。' },
        { who: '杰克·阿特拉斯', text: '游星，你终于爬到这里了。可王者只有一个，就是我！' },
        { who: '不动游星', text: '杰克，把你从我这里拿走的东西还回来。还有……我们约好的那场决斗。' },
        { who: '杰克·阿特拉斯', text: '王者的鼓动，此刻就让你亲身感受！' },
      ],
      outro: [
        { who: '杰克·阿特拉斯', text: '……这就是你的力量吗。今天的王座，暂且交给你。' },
        { who: '不动游星', text: '我要的不是王座。是我们能再一起骑着 D-轮的日子。' },
      ],
      reward: { gems: 400, pack: 2 } },
    { id: 'ch5', title: '第五章 · 暗之同调者', opp: 'kiryu', oppLP: 10000, bg: '#12071d',
      intro: [
        { who: '旁白', text: '旧卫星区的夜空出现了巨大的地上绘。暗之同调者之中，有一个游星熟悉的身影。' },
        { who: '鬼柳京介', text: '好久不见啊，游星。被你们背叛之后，我在冥界里一直在等这一天。' },
        { who: '不动游星', text: '鬼柳……我们从来没有背叛你。让我证明给你看。' },
        { who: '鬼柳京介', text: '满足了吗？还没有。等地缚神把你吞下去，我才会满足！（对手 LP 10000）' },
      ],
      outro: [
        { who: '鬼柳京介', text: '原来……我想要的，只是和你们再决斗一次。' },
        { who: '不动游星', text: '鬼柳，下次我们在阳光下决斗。' },
      ],
      reward: { gems: 500, pack: 2 } },
    { id: 'ch6', title: '终章 · 赤龙降临', opp: 'jack', oppLP: 12000, bg: '#3a0a0a',
      intro: [
        { who: '旁白', text: '五位同调者的印记一齐发光，赤龙的身影出现在新童实野市上空。' },
        { who: '杰克·阿特拉斯', text: '游星！在一切结束之前，和我决一胜负。这一次，我以真正的王者之魂挑战你！' },
        { who: '不动游星', text: '我等这一天很久了，杰克。全力来吧！' },
        { who: '旁白', text: '（终章：对手 LP 12000，困难 AI）' },
      ],
      outro: [
        { who: '杰克·阿特拉斯', text: '哼……不愧是你。不过下一次，王者还会是我。' },
        { who: '不动游星', text: '随时奉陪。我们的决斗，还远远没有结束。' },
        { who: '旁白', text: '—— 剧情完。感谢游玩！可以继续用组卡和任务挑战更多对手。 ——' },
      ],
      reward: { gems: 1000, pack: 3 } },
  ];

  // ---------- 任务 ----------
  const SIG = { stardust: '星尘龙', red_dragon: '红莲魔龙', p73580471: '黑蔷薇龙', p9012916: '黑翼龙', ccapac_apu: '地缚神 Ccapac Apu' };
  const MISSIONS = [
    { id: 'win1', name: '第一场胜利', desc: '赢下 1 场决斗', stat: 'wins', goal: 1, gems: 50 },
    { id: 'win10', name: '常胜决斗者', desc: '赢下 10 场决斗', stat: 'wins', goal: 10, gems: 200 },
    { id: 'win50', name: '决斗王', desc: '赢下 50 场决斗', stat: 'wins', goal: 50, gems: 800 },
    { id: 'hard10', name: '挑战困难', desc: '在困难难度下赢 10 场', stat: 'hardWins', goal: 10, gems: 400 },
    { id: 'syn1', name: '初次调和', desc: '同调召唤 1 次', stat: 'synchros', goal: 1, gems: 50 },
    { id: 'syn20', name: '同调高手', desc: '累计同调召唤 20 次', stat: 'synchros', goal: 20, gems: 200 },
    { id: 'syn100', name: '加速同调', desc: '累计同调召唤 100 次', stat: 'synchros', goal: 100, gems: 600 },
    { id: 'fusion1', name: '初次融合', desc: '融合召唤 1 次', stat: 'fusions', goal: 1, gems: 50 },
    { id: 'fusion20', name: '融合高手', desc: '累计融合召唤 20 次', stat: 'fusions', goal: 20, gems: 200 },
    { id: 'fusion100', name: '融合大师', desc: '累计融合召唤 100 次', stat: 'fusions', goal: 100, gems: 600 },
    { id: 'ritual1', name: '潮汐回响', desc: '完成 1 次仪式召唤', stat: 'rituals', goal: 1, gems: 60 },
    { id: 'xyz1', name: '重叠星轨', desc: '完成 1 次超量召唤', stat: 'xyzs', goal: 1, gems: 60 },
    ...Object.entries(SIG).map(([id, n]) => ({ id: 'sig_' + id, name: `召唤${n}`, desc: `在决斗中召唤「${n}」`, stat: 'sig_' + id, goal: 1, gems: 150 })),
    { id: 'burst', name: '一击必杀', desc: '一个回合内给对手造成 3000 以上伤害', stat: 'bestTurnDamage', goal: 3000, gems: 200, max: true },
    { id: 'perfect', name: '完美决斗', desc: '在 LP 一点没少的情况下获胜', stat: 'perfects', goal: 1, gems: 300 },
    { id: 'quick', name: '速攻', desc: '在第 5 回合（含）之前获胜', stat: 'quickWins', goal: 1, gems: 200 },
    { id: 'kills50', name: '破坏者', desc: '累计破坏对方 50 只怪兽', stat: 'kills', goal: 50, gems: 250 },
    { id: 'traps20', name: '陷阱大师', desc: '累计发动 20 次陷阱卡', stat: 'traps', goal: 20, gems: 200 },
    { id: 'spells30', name: '魔法使', desc: '累计发动 30 次魔法卡', stat: 'spells', goal: 30, gems: 200 },
    ...Object.keys(DECKS).map((k) => ({ id: 'with_' + k, name: `${DECKS[k].name}的传承`, desc: `用「${DECKS[k].name}」卡组获胜`, stat: 'winWith_' + k, goal: 1, gems: 100 })),
    ...Object.keys(DECKS).map((k) => ({ id: 'beat_' + k, name: `击败${DECKS[k].name}`, desc: `战胜对手「${DECKS[k].name}」`, stat: 'beat_' + k, goal: 1, gems: 100 })),
    { id: 'custom', name: '我的卡组', desc: '保存 1 套自己组的卡组', stat: 'deckSaved', goal: 1, gems: 100 },
    { id: 'customWin', name: '自创流派', desc: '用自己组的卡组获胜 3 次', stat: 'customWins', goal: 3, gems: 300 },
    { id: 'pack5', name: '开包', desc: '打开 5 个卡包', stat: 'packs', goal: 5, gems: 150 },
    { id: 'coll500', name: '收藏家', desc: '收集 500 种卡', stat: 'collected', goal: 500, gems: 500 },
    { id: 'coll2000', name: '大收藏家', desc: '收集 2000 种卡', stat: 'collected', goal: 2000, gems: 1500 },
    ...STORY.map((c, i) => ({ id: 'story_' + c.id, name: `剧情 ${i + 1}`, desc: `通关「${c.title}」`, stat: 'story_' + c.id, goal: 1, gems: 0, storyReward: true })),
  ];

  const PACK_COST = 100, PACK_SIZE = 8, EXTRA_CARD_GEMS = 5;
  const DUEL_GEMS = { win: 50, hardWin: 75, loss: 20 };
  const pool = Object.values(CARDS).filter((c) => c.pool);
  const ready = pool.filter((c) => c.impl === 'full' || c.impl === 'custom');
  // 随机位覆盖整个扩展池。保底位只选主卡效果卡和同调怪兽。
  const guaranteed = ready.filter((c) => !isExtra(c) && c.fx?.length);
  const synchros = ready.filter((c) => c.mtype === 'synchro');

  function collect(s, cards) {
    let bonus = 0;
    for (const id of cards) {
      if ((s.coll[id] || 0) >= 3) bonus += EXTRA_CARD_GEMS;
      else s.coll[id] = (s.coll[id] || 0) + 1;
    }
    s.gems += bonus;
    return bonus;
  }

  // 生涯沿用同一份本地存档。日期按设备所在时区计算，离线时也能换日。
  const nat = (x) => Number.isSafeInteger(x) && x >= 0 ? x : 0;
  const object = (x) => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  function careerState(old, stats) {
    const c = object(old), day = object(c.daily);
    const legacyXP = nat(stats.duels) * 20 + nat(stats.wins) * 25 + nat(stats.hardWins) * 15 + (nat(stats.synchros) + nat(stats.fusions)) * 5;
    return {
      xp: c.xp == null ? legacyXP : nat(c.xp), shards: c.shards == null ? 40 : nat(c.shards),
      title: typeof c.title === 'string' ? c.title : 'rookie', streak: nat(c.streak),
      daily: { date: day.date, task: day.task, counts: object(day.counts), claimed: object(day.claimed) },
    };
  }
  const ACHIEVEMENTS = [
    ['rookie', '起跑线', '开启生涯', 'level', 1],
    ['first', '初露锋芒', '赢得对局', 'wins', 1],
    ['sync', '同调指挥', '累计同调召唤', 'synchros', 10],
    ['fusion', '融合专家', '累计融合召唤', 'fusions', 10],
    ['combo', '连胜车手', '最高连胜', 'bestStreak', 3],
    ['craft', '铸卡师', '合成卡牌', 'crafted', 3],
    ['daily', '准点出发', '领取每日挑战奖励', 'dailyClaims', 6],
    ['learn', '战术学员', '完成不同教程或残局', 'lessons', 10],
    ['quick', '极速先锋', '5 回合内取胜', 'quickWins', 5],
    ['builder', '独立构筑师', '用自组卡组取胜', 'customWins', 10],
    ['collector', '图鉴管理员', '收藏不同卡牌', 'collected', 300],
    ['hard', '逆风领航', '击败困难 AI', 'hardWins', 20],
    ['story', '旅程见证者', '完成本篇不同章节', 'chapters', 6],
    ['beacon', '守灯人', '达成「夜航线」的灯塔结局', 'beacon', 1],
    ['signal', '夜班调频员', '达成「夜航线」的电台结局', 'signal', 1],
    ['harbor', '长夜领航员', '完成「夜航线」全部章节', 'voyage', 6],
    ['tide', '观潮者', '累计仪式召唤', 'rituals', 10],
    ['orbit', '轨道技师', '累计超量召唤', 'xyzs', 10],
    ['route', '全域巡游', '完成地图不同关卡', 'mapWins', 12],
    ['stars', '摘星人', '收集地图星星', 'mapStars', 36],
    ['elite', '无畏者', '赢得不同精英重赛', 'mapElite', 12],
    ['boss', '破阵者', '击败周首领', 'bossWins', 1],
    ['expedition', '远征队长', '通过五站远征', 'expeditions', 1],
    ['league', '天穹王者', '提升单机联赛段位', 'leagueRank', 5],
    ['master', '首席决斗者', '生涯等级', 'level', 25],
  ].map(([id, name, desc, stat, goal]) => ({ id, name, desc, stat, goal }));
  const dailyPool = [
    ['sync', '累计同调召唤', 2], ['spells', '累计发动魔法', 3],
    ['kills', '累计破坏对手怪兽', 3], ['best', '单回合伤害达到', 2500],
    ['wins', '赢得任意对局', 1], ['traps', '累计发动陷阱', 2],
    ['fusion', '累计融合召唤', 2],
  ];
  const dayOpp = ['yusei', 'jack', 'trudge', 'kiryu', 'aki', 'crow'];
  function dailyState(s, date) {
    const y = date.getFullYear(), m = date.getMonth(), d = date.getDate();
    const local = [y, String(m + 1).padStart(2, '0'), String(d).padStart(2, '0')].join('-');
    const index = Math.floor(Date.UTC(y, m, d) / 86400000);
    const oppKey = dayOpp[(index % dayOpp.length + dayOpp.length) % dayOpp.length];
    if (s.career.daily.date !== local) {
      const task = dailyPool[(index % dailyPool.length + dailyPool.length) % dailyPool.length][0];
      s.career.daily = { date: local, task, counts: {}, claimed: {} };
    }
    const state = s.career.daily;
    // 升级当天沿用旧版六项轮换，保留已完成或已领取的任务。
    const [key, goal, n] = dailyPool.find(([id]) => id === state.task) || dailyPool[(index % 6 + 6) % 6];
    state.task = key;
    const tasks = [
      ['duels', '完成 1 场对局', 1, 10, 20],
      [key, goal + ' ' + n + (key === 'best' ? ' 点' : ' 次'), n, 15, 30],
      ['featured', '击败今日对手「' + DECKS[oppKey].name + '」', 1, 25, 50],
    ].map(([id, name, goal, shards, xp]) => {
      const cur = Math.min(goal, nat(state.counts[id]));
      return { id, name, cur, goal, done: cur >= goal, claimed: !!state.claimed[id], shards, xp };
    });
    return { date: local, oppKey, tasks };
  }
  function levelOf(xp) {
    let level = 1, progress = xp, needed = 80;
    while (level < 99 && progress >= needed) { progress -= needed; needed += 20; level++; }
    return { level, progress: level === 99 ? needed : progress, needed };
  }
  function achievements(s) {
    const stats = { ...s.stats, collected: Object.keys(s.coll).length,
      lessons: Object.values(s.tutorial).filter(Boolean).length, chapters: STORY.filter((x) => s.story[x.id]).length,
      level: levelOf(s.career.xp).level, voyage: Object.values(s.campaign.cleared).filter(Boolean).length,
      beacon: +!!s.campaign.cleared.beacon, signal: +!!s.campaign.cleared.signal };
    return ACHIEVEMENTS.map((a) => {
      const cur = Math.min(a.goal, nat(stats[a.stat]));
      return { ...a, cur, unlocked: cur >= a.goal };
    });
  }
  function craftCost(id) {
    const c = Object.hasOwn(CARDS, id) && CARDS[id];
    if (!c || !['custom', 'full'].includes(c.impl)) return 0;
    return isExtra(c) ? 60 : c.mtype === 'normal' ? 20 : 40;
  }

  function initial() {
    const coll = {};
    for (const d of Object.values(DECKS)) for (const id of d.main.concat(d.extra)) coll[id] = Math.max(coll[id] || 0, 3);
    return { v: 1, gems: 300, coll, stats: {}, claimed: {}, story: {}, tutorial: {}, history: [], replays: [],
      journey: Journey?.fresh(), career: careerState(null, {}), campaign: { cleared: {}, selected: 'dock' } };
  }

  const Progress = {
    STORY, MISSIONS, PACK_COST, PACK_SIZE, EXTRA_CARD_GEMS, DUEL_GEMS, storage: store,
    s: null,
    load() {
      this.trimmed = false;
      this.s = initial();
      let old;
      try { old = JSON.parse(store.getItem(KEY)); } catch (_) { return this.s; }
      if (!old || typeof old !== 'object') return this.s;
      if (Number.isFinite(old.gems) && old.gems >= 0) this.s.gems = old.gems;
      for (const field of ['coll', 'stats', 'claimed', 'story', 'tutorial']) {
        const value = old[field];
        if (value && typeof value === 'object' && !Array.isArray(value)) this.s[field] = value;
      }
      if (Journey?.valid(old.journey)) this.s.journey = old.journey;
      this.s.career = careerState(old.career, this.s.stats);
      const campaign = object(old.campaign);
      this.s.campaign = { cleared: object(campaign.cleared), selected: typeof campaign.selected === 'string' ? campaign.selected : 'dock' };
      if (Array.isArray(old.history)) this.s.history = old.history.slice(0, 30);
      if (Array.isArray(old.replays)) {
        this.s.replays = old.replays.filter((r) => r && typeof r.id === 'string' && Array.isArray(r.events)).slice(0, 8);
        for (const r of this.s.replays) delete r.turnGroups; // 旧版冗余的分组由战报页重新生成
      }
      return this.s;
    },
    save() {
      const s = this.get();
      const write = (candidate) => {
        try { return store.setItem(KEY, JSON.stringify(candidate)); } catch (_) { return false; }
      };
      if (write(s)) return true;
      if (!persistent) return false;
      // 仅在写入成功后裁剪内存数据。存储完全不可用时仍能在本页查看全部战报。
      for (let n = s.replays.length - 1; n >= -1; n--) {
        const replays = s.replays.slice(0, Math.max(n, 0)), history = n < 0 ? [] : s.history;
        if (!write({ ...s, replays, history })) continue;
        s.replays = replays; s.history = history; this.trimmed = true;
        return true;
      }
      write(s);
      return false;
    },
    reset() { store.removeItem(KEY); this.load(); },
    get() { if (!this.s) this.load(); return this.s; },
    stat(k) { const s = this.get(); if (k === 'collected') return Object.keys(s.coll).length; return s.stats[k] || 0; },
    bump(k, n, isMax) { const s = this.get(); s.stats[k] = isMax ? Math.max(s.stats[k] || 0, n) : (s.stats[k] || 0) + (n == null ? 1 : n); },
    event(k, n) { this.bump(k, n); this.save(); },
    // 生涯、每日挑战与收藏合成
    profile() {
      const s = this.get(), c = s.career;
      const title = achievements(s).find((x) => x.id === c.title && x.unlocked) || ACHIEVEMENTS[0];
      return { ...levelOf(c.xp), title: title.name, titleId: title.id, xp: c.xp, shards: c.shards, streak: c.streak };
    },
    achievements() { return achievements(this.get()); },
    equipTitle(id) {
      if (!this.achievements().some((x) => x.id === id && x.unlocked)) return false;
      this.get().career.title = id; this.save(); return true;
    },
    daily(date = new Date(Date.now())) { return dailyState(this.get(), date); },
    claimDaily(id, expectedDay, date = new Date(Date.now())) {
      const day = this.daily(date);
      const task = day.tasks.find((t) => t.id === id);
      if ((expectedDay && day.date !== expectedDay) || !task || !task.done || task.claimed) return null;
      const c = this.get().career;
      c.daily.claimed[id] = true;
      c.shards += task.shards; c.xp += task.xp; this.bump('dailyClaims'); this.save();
      return { shards: task.shards, xp: task.xp };
    },
    craftCost,
    craft(id) {
      const s = this.get(), cost = craftCost(id);
      if (!cost || nat(s.coll[id]) >= 3 || s.career.shards < cost) return false;
      s.career.shards -= cost;
      s.coll[id] = nat(s.coll[id]) + 1;
      this.bump('crafted'); this.save(); return true;
    },
    // 任务状态
    missions() {
      return MISSIONS.map((m) => {
        const cur = this.stat(m.stat);
        return Object.assign({}, m, { cur: Math.min(cur, m.goal), done: cur >= m.goal, claimed: !!this.get().claimed[m.id] });
      });
    },
    claimable() { return this.missions().filter((m) => m.done && !m.claimed && m.gems > 0); },
    claim(id) {
      const m = this.missions().find((x) => x.id === id);
      if (!m || !m.done || m.claimed) return 0;
      this.get().claimed[id] = true; this.get().gems += m.gems; this.save();
      return m.gems;
    },
    claimAll() { let n = 0; for (const m of this.claimable()) n += this.claim(m.id); return n; },
    // 卡包
    openPack(rand) {
      const s = this.get();
      if (s.gems < PACK_COST) return null;
      s.gems -= PACK_COST;
      const cards = this.rollPack(rand || Math.random);
      collect(s, cards);
      this.bump('packs');
      this.save();
      return cards;
    },
    rollPack(rand = Math.random) {
      const out = [];
      for (let i = 0; i < PACK_SIZE; i++) {
        let src = pool;
        if (i === PACK_SIZE - 1) src = synchros;
        else if (i >= PACK_SIZE - 3) src = guaranteed;
        out.push(src[Math.floor(rand() * src.length)].id);
      }
      return out;
    },
    // 对局结束结算
    recordDuel(r, date = new Date(Date.now())) {
      // r: { win, hard, myDeckKey, oppKey, custom, turns, lpLost, synchros:[ids], fusions:[ids], kills, traps, spells, bestTurnDamage, storyId }
      const s = this.get();
      const beforeTitles = new Set(this.achievements().filter((x) => x.unlocked).map((x) => x.id));
      const today = this.daily(date), c = s.career, level = levelOf(c.xp).level;
      const before = new Set(this.missions().filter((m) => m.done).map((m) => m.id));
      const gems = r.win ? (r.hard ? DUEL_GEMS.hardWin : DUEL_GEMS.win) : DUEL_GEMS.loss;
      s.gems += gems;
      this.bump('duels');
      if (r.win) {
        this.bump('wins');
        if (r.hard) this.bump('hardWins');
        if (r.myDeckKey && DECKS[r.myDeckKey]) this.bump('winWith_' + r.myDeckKey);
        if (r.oppKey) this.bump('beat_' + r.oppKey);
        if (r.custom) this.bump('customWins');
        if (r.lpLost <= 0) this.bump('perfects');
        if (r.turns <= 5) this.bump('quickWins');
      }
      const sync = r.synchros?.length || 0, fusion = r.fusions?.length || 0;
      const ritual = r.rituals?.length || 0, xyz = r.xyzs?.length || 0;
      this.bump('rituals', ritual);
      this.bump('xyzs', xyz);
      this.bump('synchros', sync);
      this.bump('fusions', fusion);
      for (const id of new Set([...(r.synchros || []), ...(r.summoned || [])])) if (SIG[id]) this.bump('sig_' + id);
      this.bump('kills', r.kills || 0);
      this.bump('traps', r.traps || 0);
      this.bump('spells', r.spells || 0);
      this.bump('bestTurnDamage', r.bestTurnDamage || 0, true);
      let story = null;
      if (r.storyId && r.win) story = this.clearStory(r.storyId);
      const variant = r.report?.decks?.[0]?.variant;
      s.history.unshift({ t: r.report?.time ?? Date.now(), win: !!r.win, opp: r.oppKey, mine: r.myDeckKey,
        turns: r.turns, ...(variant ? { variant } : {}) });
      s.history = s.history.slice(0, 30);
      if (r.report) { s.replays.unshift(r.report); s.replays = s.replays.slice(0, 8); }
      c.streak = r.win ? c.streak + 1 : 0;
      this.bump('bestStreak', c.streak, true);
      const xp = 20 + (r.win ? (r.hard ? 40 : 25) : 0) + Math.min(4, sync + fusion + ritual + xyz) * 5;
      const shards = r.win ? (r.hard ? 12 : 8) : 4;
      c.xp += xp; c.shards += shards;
      const counts = c.daily.counts;
      for (const [id, delta] of Object.entries({ duels: 1, wins: +!!r.win, sync, fusion, kills: r.kills, spells: r.spells, traps: r.traps,
        featured: +(r.win && r.oppKey === today.oppKey) })) counts[id] = nat(counts[id]) + nat(delta);
      counts.best = Math.max(nat(counts.best), nat(r.bestTurnDamage));
      const journey = Journey?.settle(s, r);
      const profile = this.profile();
      const career = { xp, shards, level: profile.level, title: profile.title, levelUp: profile.level > level,
        achievements: this.achievements().filter((a) => a.unlocked && !beforeTitles.has(a.id)).map((a) => a.name),
        dailyDone: this.daily(date).tasks.filter((t, i) => t.done && !today.tasks[i].done).length };
      const saved = this.save();
      const newly = this.missions().filter((m) => m.done && !before.has(m.id));
      return { newly, story, gems, saved, career, journey };
    },
    replays() { return this.get().replays || []; },
    replay(id) { return this.replays().find((r) => r.id === id) || null; },
    tutorialUnlocked(i, list) { return i === 0 || !!list?.[i]?.standalone || !!this.get().tutorial[list?.[i - 1]?.id]; },
    clearTutorial(id, reward) {
      const s = this.get(), first = !s.tutorial[id];
      s.tutorial[id] = (s.tutorial[id] || 0) + 1;
      if (first) s.gems += reward || 0;
      this.bump('tutorials'); this.save();
      return { first, gems: first ? (reward || 0) : 0 };
    },
    storyUnlocked(i) { return i === 0 || !!this.get().story[STORY[i - 1].id]; },
    clearStory(id) {
      const s = this.get();
      const ch = STORY.find((c) => c.id === id);
      const first = !s.story[id];
      s.story[id] = (s.story[id] || 0) + 1;
      this.bump('story_' + id);
      const got = { gems: 0, cards: [], packs: [], bonus: 0 };
      if (first && ch) {
        got.gems = ch.reward.gems || 0; s.gems += got.gems;
        got.cards = (ch.reward.cards || []).filter((id) => CARDS[id]);
        got.bonus += collect(s, got.cards);
        for (let k = 0; k < (ch.reward.pack || 0); k++) {
          const cards = this.rollPack(Math.random);
          got.bonus += collect(s, cards);
          this.bump('packs');
          got.packs.push(cards);
        }
      }
      return { first, got };
    },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Progress; else root.YGOProgress = Progress;
})(this);
