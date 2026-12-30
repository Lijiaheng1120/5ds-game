// 单机巡回赛。只在正式对局结算时写入进度，所有赛程都可从编号和选择记录恢复。
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const { PLAYER_DECKS } = node ? require('./cards') : root.YGOCards;
  const variants = node ? require('./deck-variants') : root.DeckVariants;
  const advanced = node ? require('./advanced') : root.YGOAdvanced;
  const { rng } = node ? require('./engine') : root.YGOEngine;
  const deck = (key, version = 'standard') => variants.get(key, version) || advanced.decks[key];
  const known = k => Object.hasOwn(PLAYER_DECKS, k) || Object.hasOwn(advanced.decks, k);
  const districts = ['落日港湾', '浮岛学院', '星环都市'];
  const goals = {
    rush: ['双方合计 8 回合内取胜', r => r.turns <= 8],
    hit: ['单回合伤害达到 3000', r => r.bestTurnDamage >= 3000],
    field: ['破坏至少 2 只怪兽', r => r.kills >= 2],
    safe: ['胜利时保有 4000 LP', r => r.endLP >= 4000],
    spell: ['发动至少 2 张魔法', r => r.spells >= 2],
    trap: ['发动至少 1 张陷阱', r => r.traps >= 1],
    ace: ['让自己的王牌表侧登场', r => r.performance?.ace],
    fusion: ['完成融合召唤', r => r.fusions?.length],
    sync: ['完成同调召唤', r => r.synchros?.length],
    special: ['完成仪式或超量召唤', r => r.xyzs?.length || r.rituals?.length],
  };
  const stages = [
    ['码头初试', 'ojama', 'classic', 5000, 'spell', 'hit', '引航员给了你一张空白通行证。清出被堵住的码头，搭上今晚的第一班渡轮。'],
    ['风中的航标', 'harpie', 'standard', 6500, 'trap', 'rush', '急风卷起信号旗。后场很难留住，提前准备好能响应攻击的陷阱。'],
    ['废船修造场', 'magnetWarriors', 'standard', 6500, 'field', 'safe', '废船上的磁铁把零件拉回了甲板。注意对手墓地的素材，别给它们重组的时间。'],
    ['灯塔守卫', 'redEyes', 'classic', 8000, 'ace', 'hit', '灯塔守卫把通行证放在红灯下。让王牌登场，赢得开往学院的船票。'],
    ['入学实战', 'flameWingman', 'standard', 7000, 'fusion', 'spell', '空中训练场今天考融合。想拿全学分，带上融合卡组，留好素材再出手。'],
    ['地下试验室', 'cyberEnd', 'standard', 8000, 'safe', 'fusion', '反应堆开始过载。提防力量焊接，挡下攻击就可能靠反伤扳回局面。'],
    ['潮汐观测站', 'tideRitual', 'standard', 8000, 'special', 'field', '涨潮时海上的石阶逐级点亮。借一套进阶召唤卡组，试着用新的方式迎战。'],
    ['毕业挑战', 'ultimateGear', 'competitive', 9000, 'hit', 'rush', '大门每开一次就会损失能量。在巨人进入战斗前，先设法处理它。'],
    ['高架入口', 'jack', 'standard', 8000, 'sync', 'safe', '拿到通行证还不够。积攒速度指示物，沿着高架追上领跑者。'],
    ['轨道枢纽', 'starXyz', 'standard', 9000, 'special', 'hit', '两股相同的星轨在头顶交汇。对手凑齐两只 4 星怪兽之前就要做好准备。'],
    ['深夜赛道', 'redEyesFusion', 'competitive', 9000, 'sync', 'field', '赛道封闭前的最后一场夜赛。准备好无效或解放手段，别让对方的王牌站稳。'],
    ['天穹决赛', 'blueEyes', 'competitive', 10000, 'ace', 'rush', '环城灯带逐一点亮，第一班渡轮正在脚下靠岸。冲过终点，带着最后一枚印章回家。'],
  ].map(([name, key, version, lp, a, b, story], id) =>
    ({ id, name, key, version, lp, goals: [a, b], story, hard: id >= 5 || id === 3, riding: [8, 10, 11].includes(id) }));
  const clear = (s, id) => !!(s.journey.flags[id] & 1);
  function unlocked(s, id) {
    if (!Number.isInteger(id) || !stages[id]) return false;
    if (id === 0) return true;
    if (id % 4 === 3) return clear(s, id - 1) || clear(s, id - 2);
    return clear(s, id - (id % 4 === 2 ? 2 : 1));
  }
  const eliteReady = (s, id) => clear(s, id) && clear(s, Math.floor(id / 4) * 4 + 3);
  const countStars = n => +!!(n & 1) + +!!(n & 2) + +!!(n & 4);
  function summary(s) {
    const flags = s.journey.flags;
    const open = stages.filter(x => unlocked(s, x.id) && !clear(s, x.id));
    const district = Math.floor(open.at(-1)?.id / 4);
    const next = open.find(x => x.id % 4 === 3) || open.find(x => Math.floor(x.id / 4) === district) || stages.at(-1);
    return { next: next.id, stars: flags.reduce((n, f) => n + countStars(f), 0),
      won: flags.filter(f => f & 1).length, elite: flags.filter(f => f & 8).length };
  }
  function mapMatch(s, id, elite = false) {
    if (!unlocked(s, id) || (elite && !eliteReady(s, id))) return null;
    const t = stages[id], version = elite ? 'competitive' : t.version;
    return { ticket: { kind: 'map', id, elite }, opp: deck(t.key, version), oppKey: t.key,
      mode: 'map', hard: elite || t.hard, oppLP: t.lp + (elite ? 3000 : 0), riding: t.riding,
      title: (elite ? '精英 · ' : '') + t.name, objective: '获胜　/　' + t.goals.map(g => goals[g][0]).join('　/　') };
  }
  const pay = (s, gems, shards) => { s.gems += gems; s.career.shards += shards; return `宝石 +${gems} · 碎片 +${shards}`; };
  function settleMap(s, ticket, r) {
    const { id, elite } = ticket;
    if (!unlocked(s, id) || (elite && !eliteReady(s, id))) return '';
    if (!r.win) return '本次未过关。更换卡组后可以再战。';
    const t = stages[id], prev = s.journey.flags[id];
    let f = prev | 1 | (elite ? 8 : 0);
    t.goals.forEach((key, i) => { if (goals[key][1](r)) f |= 2 << i; });
    s.journey.flags[id] = f;
    const totals = summary(s);
    Object.assign(s.stats, { mapWins: totals.won, mapStars: totals.stars, mapElite: totals.elite });
    const gained = countStars(f) - countStars(prev), first = !(prev & 1), medal = !!((f ^ prev) & 8);
    const loot = gained || medal ? pay(s, (first ? 80 : 0) + (medal ? 150 : 0), gained * 10) : '';
    return [t.name, (first ? '首次通关 · ' : '') + countStars(f) + ' / 3 星', medal ? '获得精英印章' : '', loot].filter(Boolean).join('　');
  }

  // 周一换对手，日期按本机时区解释，跨周对局仍属于开局时的赛程。
  const bosses = ['darkMagician', 'redEyesFusion', 'cyberEnd', 'blueEyes', 'ultimateGear', 'aporia'];
  function week(date = new Date(Date.now())) {
    return Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000 - 4) / 7);
  }
  function boss(s, date) {
    const w = week(date), key = bosses[((w % bosses.length) + bosses.length) % bosses.length];
    const cleared = s.journey.bossWeek >= w;
    return { oppKey: key, opp: deck(key, 'competitive'), oppLP: 16000, first: 0, hard: true,
      seed: (w * 7919) >>> 0, title: '周首领', mode: 'boss', ticket: { kind: 'boss', week: w },
      objective: '双方合计 16 回合内获胜', expired: d => d.turn > 16, cleared };
  }

  // 五站远征。只保存初始牌组编号、种子、奖励序列和生命值，避免在存档里塞入任意卡片。
  const supplies = ['p55144522', 'mirror_force', 'monster_reborn', 'p14558127', 'p12580477', 'p55063751',
    'p77538567', 'p83326048', 'p70342110', 'p40619825', 'scrap_iron', 'mst'];
  const route = [['ojama', 'elementalHero', 'morphtronic'], ['cyberBlader', 'evilHero', 'destinyHero'],
    ['trudge', 'ancientGear', 'lightsworn'], ['cyberEnd', 'sixSamurai', 'crow'], ['blueEyes', 'darkMagician', 'redEyesFusion']];
  const starter = ['flameWingman','yusei','redEyes','cyberDragon','magnetWarriors','sixSamurai','crow','darkMagician','blueEyes'];
  function draw(list, seed, n) {
    const rand = rng(seed), pool = list.slice();
    return Array.from({ length: n }, () => pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  }
  const starters = seed => draw(starter, seed, 3);
  function begin(s, seed, key) {
    if (s.journey.run || !Number.isInteger(seed) || !starters(seed).includes(key)) return false;
    s.journey.run = { seed: seed >>> 0, key, hp: 8000, wins: 0, picks: [] };
    return true;
  }
  function runDeck(run) {
    const d = deck(run.key);
    d.main.push(...run.picks.filter(id => id !== 'repair'));
    return d;
  }
  function offers(run) {
    const d = runDeck(run);
    const cards = supplies.filter(id => d.main.length < 30 && d.main.filter(k => id === k).length < 3);
    return ['repair', ...draw(cards, run.seed + run.wins * 1741, Math.min(3, cards.length))];
  }
  function pick(s, id) {
    const run = s.journey.run;
    if (!run || run.wins !== run.picks.length + 1 || !offers(run).includes(id)) return false;
    run.picks.push(id);
    if (id === 'repair') run.hp = Math.min(8000, run.hp + 3000);
    return true;
  }
  function runMatch(s) {
    const run = s.journey.run;
    if (!run || run.picks.length !== run.wins) return null;
    const i = run.wins, oppKey = draw(route[i], run.seed + i * 2347, 1)[0];
    return { opp: deck(oppKey, i === 4 ? 'competitive' : 'standard'), mine: runDeck(run), oppKey,
      myKey: 'expedition-' + run.key, mode: 'expedition', hard: i >= 2, first: i % 2,
      myLP: run.hp, oppLP: 5000 + i * 1000, seed: (run.seed + i * 4567) >>> 0,
      title: '五站远征 · 第 ' + (i + 1) + ' 站', objective: '胜利后保留剩余 LP，恢复 1000 点',
      ticket: { kind: 'expedition', seed: run.seed, index: i } };
  }

  function settleRun(s, ticket, r) {
    const run = s.journey.run;
    if (!run || run.seed !== ticket.seed || run.wins !== ticket.index || run.picks.length !== run.wins) return '';
    if (!r.win) {
      s.journey.run = null;
      return '远征结束 · 通过 ' + run.wins + ' 站。可以重新选牌出发。';
    }
    run.wins++;
    s.stats.expeditionBest = Math.max(s.stats.expeditionBest || 0, run.wins);
    if (run.wins === 5) {
      s.journey.run = null;
      s.stats.expeditions = (s.stats.expeditions || 0) + 1;
      return '全程通关 · ' + pay(s, 240, 60);
    }
    run.hp = Math.min(8000, Math.max(0, r.endLP) + 1000);
    return '第 ' + run.wins + ' 站通过 · 下一站 ' + run.hp + ' LP · 请选择补给';
  }

  // 个人联赛用单独的积分。首胜与里程碑奖励可以在不同模式间累计。
  const divisions = ['新秀', '青铜', '白银', '黄金', '白金', '大师'];
  const threshold = [0, 3, 7, 12, 18, 25];
  function division(s) { return threshold.findLastIndex(n => s.journey.points >= n); }
  function league(s) {
    const j = s.journey, i = division(s);
    const key = draw([['ojama','flameWingman','destinyHero'], ['evilHero','ancientGear','trudge'],
      ['yusei','jack','scrap'], ['crow','sixSamurai','cyberEnd'], ['aporia','blueEyes','darkMagician'],
      ['redEyesFusion','blueEyes','darkMagician']][i], j.played * 1087 + 176, 1)[0];
    const version = i < 4 ? 'standard' : 'competitive';
    return { opp: deck(key, version), oppKey: key, oppLP: 8000, first: j.played % 2, hard: i >= 2,
      mode: 'league', title: '单机联赛 · ' + divisions[i], objective: '胜 +2 分，负 −1 分，保留当前段位',
      ticket: { kind: 'league', index: j.played } };
  }
  function settleLeague(s, ticket, r) {
    const j = s.journey;
    if (j.played !== ticket.index) return '';
    const old = division(s);
    j.played++;
    j.victories += +r.win;
    j.points = r.win ? j.points + 2 : Math.max(threshold[old], j.points - 1);
    const rank = division(s);
    s.stats.leagueRank = rank;
    const delta = rank > old ? '晋级' + divisions[rank] + ' · ' + pay(s, 100 * rank, 15 * rank) : divisions[rank];
    return '单机联赛 · ' + j.points + ' 分 · ' + delta;
  }
  function settle(s, r) {
    if (known(r.myDeckKey)) {
      const key = r.myDeckKey;
      const v = s.journey.mastery[key] ||= { games: 0, wins: 0, aces: 0, paid: 0 };
      v.games++;
      if (r.win) v.wins++;
      if (r.performance?.ace) v.aces++;
      s.stats.familiarDecks = Object.values(s.journey.mastery).filter(x => x.wins >= 3).length;
    }
    const ticket = r.ticket;
    if (!ticket) return '';
    if (ticket.kind === 'map') return settleMap(s, ticket, r);
    if (ticket.kind === 'expedition') return settleRun(s, ticket, r);
    if (ticket.kind === 'league') return settleLeague(s, ticket, r);
    if (ticket.kind === 'boss') {
      if (!r.win || r.turns > 16) return '未击破首领，换一套卡组再试试。';
      if (s.journey.bossWeek >= ticket.week) return '本周首领奖励已领取';
      s.journey.bossWeek = ticket.week;
      s.stats.bossWins = (s.stats.bossWins || 0) + 1;
      return '首领击破 · ' + pay(s, 300, 60);
    }
    return '';
  }
  const masteryLevel = v => !v ? 0 : v.wins >= 10 ? 3 : v.wins >= 3 ? 2 : +!!v.games;
  function claimMastery(s, key) {
    if (!known(key)) return '';
    const v = s.journey.mastery[key], n = masteryLevel(v);
    if (!v || n <= v.paid) return '';
    const amount = [0, 1, 3, 6];
    const units = amount[n] - amount[v.paid];
    v.paid = n;
    return pay(s, 25 * units, 5 * units);
  }
  const campaigns = [
    ['启程', '完成地图首站', 'mapWins', 1, 'map'],
    ['独当一面', '用同一套预设取得 3 胜', 'familiarDecks', 1, 'mastery'],
    ['双重奏', '完成一次仪式和一次超量召唤', 'both', 2, 'advanced'],
    ['第一枚印章', '完成 1 场精英重赛', 'mapElite', 1, 'map'],
    ['满载而归', '远征通过 3 站', 'expeditionBest', 3, 'expedition'],
    ['破阵', '击败一位周首领', 'bossWins', 1, 'boss'],
    ['天穹之上', '赢下天穹决赛', 'final', 1, 'map'],
    ['联赛之巅', '联赛晋级大师', 'leagueRank', 5, 'league'],
  ];
  function goalsFor(s) {
    const stats = { ...s.stats, final: +clear(s, 11), both: +!!s.stats.rituals + +!!s.stats.xyzs };
    return campaigns.map(([name, desc, field, goal, link], i) => {
      const count = Math.min(stats[field] || 0, goal);
      return { name, desc, count, goal, done: count === goal, paid: !!(s.journey.paid & (1 << i)), link };
    });
  }
  function claim(s, id) {
    const t = goalsFor(s)[id];
    if (!Number.isInteger(id) || !t?.done || t.paid) return '';
    s.journey.paid |= 1 << id;
    return pay(s, 100, 20);
  }
  function fresh() {
    return { flags: stages.map(() => 0), run: null, bossWeek: -1, mastery: {}, points: 0, played: 0, victories: 0, paid: 0 };
  }
  const nat = n => Number.isSafeInteger(n) && n >= 0;
  const obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  function validRun(r) {
    if (r === null) return true;
    if (!obj(r) || !nat(r.seed) || r.seed > 0xffffffff || !starters(r.seed).includes(r.key)
        || !nat(r.hp) || r.hp < 1 || r.hp > 8000 || !nat(r.wins) || r.wins > 4
        || !Array.isArray(r.picks) || ![r.wins, r.wins - 1].includes(r.picks.length)) return false;
    return r.picks.every((v, i) => offers({ ...r, wins: i + 1, picks: r.picks.slice(0, i) }).includes(v));
  }
  function valid(j) {
    if (!obj(j) || !Array.isArray(j.flags) || j.flags.length !== stages.length ||
      !j.flags.every((v, i) => v === 0 || (nat(v) && v < 16 && (v & 1) && unlocked({ journey: j }, i) &&
        (!(v & 8) || eliteReady({ journey: j }, i)))) || !validRun(j.run)) return false;
    return Number.isSafeInteger(j.bossWeek) && [j.points, j.played, j.victories, j.paid].every(nat) &&
      j.victories <= j.played && j.points <= 2 * j.victories && j.paid < 1 << campaigns.length &&
      obj(j.mastery) && Object.entries(j.mastery).every(([k, v]) => known(k) && obj(v)
        && [v.games, v.wins, v.aces, v.paid].every(nat) && v.wins <= v.games
        && v.aces <= v.games && v.paid <= masteryLevel(v));
  }
  const api = { stages, districts, goals, deck, known, unlocked, clear, eliteReady, summary, countStars,
    mapMatch, boss, week, starters, begin, pick, offers, runMatch, runDeck, route, division, divisions,
    threshold, league, settle, masteryLevel, claimMastery, goalsFor, claim, fresh, valid };
  if (node) module.exports = api; else root.YGOJourney = api;
})(globalThis);
