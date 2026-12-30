(function (root) {
  'use strict';
  const Cards = (typeof module !== 'undefined' && module.exports) ? require('./cards.js') : root.YGOCards;
  // 固定教学局面需要指定起手、额外与牌序。
  const { CARDS, CLASSIC_DECKS: DECKS, isExtra } = Cards;

  function deck(baseKey, required, extra) {
    const base = DECKS[baseKey];
    const main = base.main.slice(0, 20);
    const need = new Map();
    for (const id of required || []) {
      need.set(id, (need.get(id) || 0) + 1);
      if (main.filter((x) => x === id).length >= need.get(id)) continue;
      let i = main.length - 1;
      while (i >= 0 && required.includes(main[i])) i--;
      main[Math.max(0, i)] = id;
    }
    return { name: base.name, skill: base.skill, ace: (extra && extra[0]) || base.ace, main, extra: (extra || base.extra).slice(0, 6) };
  }

  function resetPlayer(d, p) {
    const pl = d.P(p);
    const cards = pl.deck.concat(pl.hand, pl.gy, pl.banished, pl.monsters.filter(Boolean), pl.st.filter(Boolean), pl.extra);
    for (const c of cards) {
      c.faceUp = isExtra(c.def); c.pos = 'atk'; c.atkMod = 0; c.defMod = 0; c.tempAtk = 0;
      c.summonTurn = -1; c.summonKind = null; c.attacks = 0; c.posChanged = false; c.setTurn = -1; c.used = {};
    }
    pl.deck = cards.filter((c) => !isExtra(c.def));
    pl.extra = cards.filter((c) => isExtra(c.def));
    pl.hand = []; pl.gy = []; pl.banished = [];
    pl.monsters = Array(5).fill(null); pl.st = Array(5).fill(null);
    return pl;
  }

  function take(pl, id, extra) {
    const src = extra ? pl.extra : pl.deck;
    const i = src.findIndex((c) => c.id === id);
    if (i < 0) throw new Error(`教程局面缺少卡牌：${id}`);
    return src.splice(i, 1)[0];
  }

  function setup(spec) {
    return function (d) {
      const ps = [resetPlayer(d, 0), resetPlayer(d, 1)];
      d.current = spec.first == null ? 0 : spec.first;
      d.turn = spec.turnBefore == null ? 0 : spec.turnBefore;
      d.pendingReturn = []; d.tempBanish = []; d.tempSteal = [];
      for (let p = 0; p < 2; p++) {
        const cfg = (spec.players && spec.players[p]) || {};
        const pl = ps[p];
        pl.lp = cfg.lp || 8000;
        for (const id of cfg.hand || []) pl.hand.push(take(pl, id));
        for (const id of cfg.gy || []) { const c = take(pl, id); c.faceUp = true; pl.gy.push(c); }
        for (const item of cfg.monsters || []) {
          const x = typeof item === 'string' ? { id: item } : item;
          const c = take(pl, x.id, isExtra(CARDS[x.id])); c.faceUp = x.faceUp !== false; c.pos = x.pos || 'atk';
          c.summonTurn = -1; c.summonKind = isExtra(c.def) ? c.def.mtype : 'special';
          pl.monsters[pl.monsters.indexOf(null)] = c; c.controller = p;
        }
        for (const item of cfg.st || []) {
          const x = typeof item === 'string' ? { id: item } : item;
          const c = take(pl, x.id); c.faceUp = !!x.faceUp; c.setTurn = -1;
          pl.st[pl.st.indexOf(null)] = c; c.controller = p;
        }
        if (cfg.deckTop) {
          const c = take(pl, cfg.deckTop); pl.deck.unshift(c);
        }
      }
      d.log(`🎓 教程局面：${spec.label}`);
      d.changed();
    };
  }

  function timedGoal(turn, test) {
    return { expired: (d) => d.turn > turn, check: (d) => d.turn === turn && test(d) };
  }

  function missedResponse(d) {
    return d.turn > 2 && !this.check(d);
  }

  const avian = 'p21844576', burst = 'p58932615', spark = 'p20721928';
  const poly = 'p24094653', wing = 'p35809262', shining = 'p25366484';
  const TUTORIALS = [
    {
      id: 'basic-summon', kind: '教程', icon: '①', title: '召唤第一只怪兽', lesson: '通常召唤与表示形式', reward: 80,
      desc: '从手牌通常召唤「疾行战士」，认识手牌、怪兽区和操作菜单。',
      steps: ['点击手牌中的「疾行战士」', '选择「通常召唤」', '确认怪兽进入自己的怪兽区'],
      hint: (d) => d.P(0).hand.some((c) => c.id === 'speed_warrior') ? '点击发光的「疾行战士」，选择通常召唤。' : '疾行战士已进入场地。',
      mine: deck('yusei', ['speed_warrior']), opp: deck('trudge', []), first: 0,
      setup: setup({ label: '通常召唤', first: 0, players: [{ hand: ['speed_warrior'] }, {}] }),
      check: (d) => d.P(0).monsters.some((c) => c && c.id === 'speed_warrior' && c.summonKind === 'normal'),
    },
    {
      id: 'tribute-summon', kind: '教程', icon: '②', title: '解放与上级召唤', lesson: '5～6 星怪兽需要解放 1 只', reward: 80,
      desc: '解放场上的「疾行战士」，上级召唤 5 星「毁灭龙」。',
      steps: ['点击手牌「毁灭龙」', '选择通常召唤', '选择疾行战士作为解放'],
      hint: () => '毁灭龙是 5 星怪兽。召唤它时，需要把场上 1 只怪兽解放。',
      mine: deck('jack', ['vice_dragon', 'speed_warrior']), opp: deck('trudge', []), first: 0,
      setup: setup({ label: '上级召唤', first: 0, players: [{ hand: ['vice_dragon'], monsters: ['speed_warrior'] }, {}] }),
      check: (d) => d.P(0).monsters.some((c) => c && c.id === 'vice_dragon' && c.summonKind === 'normal'),
    },
    {
      id: 'spell-trap', kind: '教程', icon: '③', title: '魔法与陷阱', lesson: '魔法立即发动，陷阱先盖放', reward: 100,
      desc: '发动「死者苏生」复活怪兽，再把「炸裂装甲」盖到魔陷区。',
      steps: ['发动死者苏生，选择墓地的疾行战士', '点击炸裂装甲并选择盖放', '观察魔法进入墓地、陷阱留在场上'],
      hint: (d) => d.P(0).gy.some((c) => c.id === 'monster_reborn') ? '魔法已经结算。现在盖放「炸裂装甲」。' : '先发动「死者苏生」，从墓地复活疾行战士。',
      mine: deck('yusei', ['monster_reborn', 'sakuretsu', 'speed_warrior']), opp: deck('trudge', []), first: 0,
      setup: setup({ label: '魔法与陷阱', first: 0, players: [{ hand: ['monster_reborn', 'sakuretsu'], gy: ['speed_warrior'] }, {}] }),
      check: (d) => d.P(0).gy.some((c) => c.id === 'monster_reborn') && d.P(0).st.some((c) => c && c.id === 'sakuretsu'),
    },
    {
      id: 'battle', kind: '教程', icon: '④', title: '战斗与伤害计算', lesson: '攻击力、守备力与战斗破坏', reward: 100,
      desc: '进入战斗阶段，用星尘龙击破对手的守备怪兽。',
      steps: ['点击「进入战斗」', '点击星尘龙并选择攻击', '选择对方的疾行战士'],
      hint: (d) => d.phase === 'main' ? '先点击「进入战斗」，再让星尘龙攻击。' : '星尘龙 ATK 2500，高于疾行战士 DEF 400。',
      mine: deck('yusei', [], ['stardust']), opp: deck('trudge', ['speed_warrior']), first: 0,
      setup: setup({ label: '战斗伤害', first: 0, turnBefore: 1, players: [{ monsters: [{ id: 'stardust', extra: true }] }, { monsters: [{ id: 'speed_warrior', pos: 'def' }] }] }),
      check: (d) => !d.P(1).monsters.some((c) => c && c.id === 'speed_warrior'),
    },
    {
      id: 'synchro-basic', kind: '教程', icon: '⑤', title: '调整与同调', lesson: '调整 + 非调整，等级合计一致', reward: 120,
      desc: '用 3 星调整「废品同调士」和 2 星「疾行战士」召唤 5 星废品战士。',
      steps: ['点击「同调召唤」', '选择「废品战士」', '确认 ★3 + ★2 = ★5'],
      hint: () => '绿色“调整”是同调核心：★3 调整 + ★2 非调整 = ★5 同调怪兽。',
      mine: deck('yusei', ['junk_synchron', 'speed_warrior'], ['junk_warrior']), opp: deck('trudge', []), first: 0,
      setup: setup({ label: '基础同调', first: 0, players: [{ monsters: ['junk_synchron', 'speed_warrior'] }, {}] }),
      check: (d) => d.P(0).monsters.some((c) => c && c.id === 'junk_warrior'),
    },
    {
      id: 'junk-combo', kind: '教程', icon: '⑥', title: '废品同调士的展开', lesson: '召唤效果连接同调召唤', reward: 150,
      desc: '召唤废品同调士，复活墓地的疾行战士，再召唤废品战士。',
      steps: ['通常召唤废品同调士', '选择墓地的疾行战士复活', '用两只怪兽同调召唤废品战士'],
      hint: (d) => d.P(0).monsters.some((c) => c && c.id === 'junk_synchron') ? '素材已经集齐，点击「同调召唤」。' : '召唤废品同调士，并同意发动它的复活效果。',
      mine: deck('yusei', ['junk_synchron', 'speed_warrior'], ['junk_warrior']), opp: deck('trudge', []), first: 0,
      setup: setup({ label: '废品展开', first: 0, players: [{ hand: ['junk_synchron'], gy: ['speed_warrior'] }, {}] }),
      check: (d) => d.P(0).monsters.some((c) => c && c.id === 'junk_warrior'),
    },
    {
      id: 'chain-order', kind: '教程', icon: '⑦', title: '连锁：后发先至', lesson: '反击对方魔法，连锁逆序结算', reward: 150,
      desc: '对手会发动「强欲之壶」。用盖放的「魔法干扰」连锁无效它。',
      steps: ['等待对手发动强欲之壶', '连锁询问时选择魔法干扰', '丢弃 1 张手牌作为代价，观察逆序结算'],
      hint: () => '你后发动的卡会先结算，所以能先把「强欲之壶」无效掉。',
      mine: deck('yusei', ['p77414722', 'speed_warrior']), opp: deck('jack', ['p55144522']), first: 1,
      setup: setup({ label: '连锁逆序结算', first: 1, turnBefore: 1, players: [{ hand: ['speed_warrior'], st: ['p77414722'] }, { hand: ['p55144522'] }] }),
      expired: missedResponse,
      check: (d) => d.logs.some((x) => /魔法干扰/.test(x) && /无效|发动/.test(x)) && d.P(1).gy.some((c) => c.id === 'p55144522'),
    },
    {
      id: 'stardust-negate', kind: '教程', icon: '⑧', title: '星尘龙：胜利之光', lesson: '解放自身，无效破坏并在结束阶段回归', reward: 180,
      desc: '对手发动雷击时，发动星尘龙效果保护场面。',
      steps: ['等待对手发动雷击', '选择发动星尘龙效果', '观察星尘龙解放自身并无效雷击'],
      hint: () => '雷击会破坏你的怪兽。发动星尘龙，把破坏效果无效。',
      mine: deck('yusei', [], ['stardust']), opp: deck('jack', ['p12580477']), first: 1,
      setup: setup({ label: '星尘龙无效', first: 1, turnBefore: 1, players: [{ monsters: [{ id: 'stardust', extra: true }] }, { hand: ['p12580477'] }] }),
      expired: missedResponse,
      check: (d) => d.pendingReturn.some((r) => r.card.id === 'stardust') || d.logs.some((x) => x.includes('胜利之光')),
    },
    {
      id: 'puzzle-otk', kind: '残局', icon: '⑨', title: '残局：本回合取胜', lesson: '规划攻击顺序，完成斩杀', reward: 220,
      desc: '对手 LP 2400，场上有 1 只守备怪兽。请在本回合击败对手。',
      steps: ['先用废品战士击破守备怪兽', '点击标有「直攻」的星尘龙即可攻击', '本回合把对手 LP 降到 0'],
      hint: () => '先清除挡在面前的怪兽，再用更高攻击力的怪兽直接攻击。',
      mine: deck('yusei', [], ['junk_warrior', 'stardust']), opp: deck('trudge', ['speed_warrior']), first: 0,
      setup: setup({ label: '本回合斩杀', first: 0, turnBefore: 1, players: [{ monsters: [{ id: 'junk_warrior', extra: true }, { id: 'stardust', extra: true }] }, { lp: 2400, monsters: [{ id: 'speed_warrior', pos: 'def' }] }] }),
      ...timedGoal(2, (d) => d.winner === 0),
    },
    {
      id: 'puzzle-stardust', kind: '残局', icon: '⑩', title: '残局：召唤星尘龙', lesson: '从三只素材中找出正确等级组合', reward: 250,
      desc: '本回合使用场上的 4 星调整、3 星和 1 星非调整怪兽，同调召唤星尘龙。',
      steps: ['观察三只怪兽的等级与调整标记', '点击同调召唤并选择星尘龙', '选择 ★4 + ★3 + ★1，合计 ★8'],
      hint: () => '碎片龙是 ★4 调整。加上 ★3 盾牌战士和 ★1 音速雏鸡，正好是 ★8。',
      mine: deck('yusei', ['debris_dragon', 'shield_warrior', 'sonic_chick'], ['stardust']), opp: deck('trudge', []), first: 0,
      setup: setup({ label: '指定素材召唤星尘龙', first: 0, players: [{ monsters: ['debris_dragon', 'shield_warrior', 'sonic_chick'] }, {}] }),
      ...timedGoal(1, (d) => d.P(0).monsters.some((c) => c && c.id === 'stardust' && c.summonKind === 'synchro')),
    },
    {
      id: 'fusion-basic', kind: '教程', standalone: true, icon: '⑪', title: '融合特训', lesson: '用技能补齐素材和融合魔法', reward: 120,
      desc: '手中已有羽毛人。使用「融合特训」，再从额外卡组融合召唤火焰翼人。',
      steps: ['点击「技能」展示火焰翼人', '将爆炎女郎和「融合」加入手牌', '发动「融合」，把两只素材送入墓地'],
      hint: (d) => d.P(0).skillUsed ? '点击「融合」并选择发动。素材可以直接从手牌使用，无需通常召唤。'
        : '先用技能拿到缺少的卡。每局只能使用一次技能，先看好额外怪兽所需的素材。',
      focus: [poly],
      mine: { ...deck('yusei', [avian, burst, poly], [wing]), name: '融合入门', skill: 'fusion_training' },
      opp: deck('trudge', []), first: 0,
      setup: setup({ label: '融合特训', first: 0, players: [{ hand: [avian] }, {}] }),
      check: (d) => d.P(0).skillUsed && d.stats[0].fusions.includes(wing),
    },
    {
      id: 'puzzle-fusion', kind: '残局', icon: '⑫', title: '两次融合', lesson: '用场上的融合怪兽继续融合', reward: 250,
      desc: '在本回合融合召唤火焰翼人，再用它与闪光人融合召唤闪耀光焰翼人。',
      steps: ['发动第一张「融合」', '保留场上的火焰翼人和手中的闪光人', '发动第二张「融合」完成进阶召唤'],
      hint: (d) => d.stats[0].fusions.includes(wing) ? '第二次融合可以同时选用场上和手中的素材。现在发动另一张「融合」。'
        : '先用羽毛人和爆炎女郎召唤火焰翼人。融合只需要卡片指定的素材，不用计算等级之和。',
      focus: [poly],
      mine: { ...deck('yusei', [avian, burst, spark, poly, poly], [shining, wing]), name: '进阶融合' },
      opp: deck('trudge', []), first: 0,
      setup: setup({ label: '两次融合', first: 0, players: [{ hand: [avian, burst, spark, poly, poly] }, {}] }),
      ...timedGoal(1, (d) => d.stats[0].fusions.includes(wing) && d.stats[0].fusions.includes(shining)),
    },
  ];

  const API = { TUTORIALS, setup, deck, cardName: (id) => CARDS[id] && CARDS[id].name };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.YGOTutorial = API;
})(this);
